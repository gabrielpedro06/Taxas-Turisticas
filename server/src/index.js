import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db, getConfig, tx } from './db.js';
import { normalizarCodigo, calcularReserva, hojeISO } from './calc.js';
import { liquidacao, alertas } from './liquidacao.js';
import { importarExcel } from './importar.js';
import { exportarPeriodo } from './exportar.js';
import { seedSeVazio } from './seed.js';

seedSeVazio();

const app = express();
app.use(express.json());
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 30 * 1024 * 1024 } });

class ErroPedido extends Error {
  constructor(msg, status = 400) { super(msg); this.status = status; }
}
const PERIODO = /^\d{4}-(0[1-9]|1[0-2])$/;
const checkPeriodo = (p) => { if (!PERIODO.test(p || '')) throw new ErroPedido('Período inválido (AAAA-MM).'); return p; };
const vazioNull = (v) => (v === '' || v === undefined ? null : v);

// ============ CONCELHOS ============
const CAMPOS_CONCELHO = ['nome', 'camara', 'link', 'utilizador_portal', 'contacto','dia_limite', 'limite_noites', 'tarifa_alta',
  'tarifa_baixa', 'inicio_alta', 'fim_alta', 'cor', 'notas', 'ordem', 'arquivado'];

function validarConcelho(b) {
  if (b.nome !== undefined && !String(b.nome).trim()) throw new ErroPedido('O nome do concelho é obrigatório.');
  for (const k of ['inicio_alta', 'fim_alta']) {
    if (b[k] !== undefined && !/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(b[k])) throw new ErroPedido('Datas da época no formato MM-DD.');
  }
  if (b.dia_limite !== undefined && b.dia_limite !== null && b.dia_limite !== '') {
    const d = Number(b.dia_limite);
    if (!Number.isInteger(d) || d < 1 || d > 31) throw new ErroPedido('Dia limite entre 1 e 31.');
  }
}

app.get('/api/concelhos', (req, res) => {
  const rows = db.prepare(`SELECT co.*,
      (SELECT COUNT(*) FROM casas c WHERE c.concelho_id = co.id AND c.arquivada = 0) AS casas_ativas,
      (SELECT COUNT(*) FROM casas c WHERE c.concelho_id = co.id AND c.arquivada = 1) AS casas_arquivadas
    FROM concelhos co ORDER BY ordem, nome`).all();
  res.json(rows);
});

app.post('/api/concelhos', (req, res) => {
  const b = req.body;
  validarConcelho({ nome: b.nome ?? '', ...b });
  const campos = CAMPOS_CONCELHO.filter((k) => b[k] !== undefined);
  const r = db.prepare(`INSERT INTO concelhos (${campos.join(',')}) VALUES (${campos.map(() => '?').join(',')})`)
    .run(...campos.map((k) => vazioNull(b[k])));
  res.status(201).json(db.prepare('SELECT * FROM concelhos WHERE id = ?').get(r.lastInsertRowid));
});

app.put('/api/concelhos/:id', (req, res) => {
  const b = req.body;
  validarConcelho(b);
  const campos = CAMPOS_CONCELHO.filter((k) => b[k] !== undefined);
  if (campos.length) {
    db.prepare(`UPDATE concelhos SET ${campos.map((k) => k + '=?').join(',')} WHERE id = ?`)
      .run(...campos.map((k) => vazioNull(b[k])), req.params.id);
  }
  res.json(db.prepare('SELECT * FROM concelhos WHERE id = ?').get(req.params.id));
});

// ============ CASAS ============
const CAMPOS_CASA = ['codigo', 'nome', 'localidade', 'concelho_id', 'ativa_desde', 'notas'];

app.get('/api/casas', (req, res) => {
  const rows = db.prepare(`SELECT c.*, co.nome AS concelho_nome, co.cor AS concelho_cor,
      (SELECT COUNT(*) FROM reservas r WHERE r.codigo = c.codigo) AS n_reservas
    FROM casas c JOIN concelhos co ON co.id = c.concelho_id
    ORDER BY co.ordem, co.nome, c.nome`).all();
  res.json(rows);
});

app.get('/api/casas/:id', (req, res) => {
  const casa = db.prepare(`SELECT c.*, co.nome AS concelho_nome, co.cor AS concelho_cor
    FROM casas c JOIN concelhos co ON co.id = c.concelho_id WHERE c.id = ?`).get(req.params.id);
  if (!casa) throw new ErroPedido('Casa não encontrada.', 404);
  const concelho = db.prepare('SELECT * FROM concelhos WHERE id = ?').get(casa.concelho_id);
  const reservas = db.prepare('SELECT * FROM reservas WHERE codigo = ? ORDER BY entrada DESC').all(casa.codigo)
    .map((r) => ({ ...r, original: undefined, contar: !r.excluida && (r.estado || 'OK').toUpperCase() === 'OK', calc: calcularReserva(r, concelho) }));
  const declaracoes = db.prepare('SELECT * FROM declaracoes WHERE casa_id = ? ORDER BY periodo DESC').all(casa.id);
  res.json({ ...casa, concelho, reservas, declaracoes });
});

function validarCasa(b, id) {
  if (b.codigo !== undefined) {
    b.codigo = normalizarCodigo(b.codigo);
    if (!b.codigo) throw new ErroPedido('O código OBJ é obrigatório.');
    const dup = db.prepare('SELECT id FROM casas WHERE codigo = ? AND id IS NOT ?').get(b.codigo, id ?? null);
    if (dup) throw new ErroPedido(`Já existe uma casa com o código ${b.codigo}.`);
  }
  if (b.nome !== undefined && !String(b.nome).trim()) throw new ErroPedido('O nome da casa é obrigatório.');
  if (b.ativa_desde && !PERIODO.test(b.ativa_desde)) throw new ErroPedido('"Ativa desde" no formato AAAA-MM.');
}

app.post('/api/casas', (req, res) => {
  const b = req.body;
  if (!b.codigo || !b.nome || !b.concelho_id) throw new ErroPedido('Código, nome e concelho são obrigatórios.');
  validarCasa(b);
  const campos = CAMPOS_CASA.filter((k) => b[k] !== undefined);
  const r = db.prepare(`INSERT INTO casas (${campos.join(',')}) VALUES (${campos.map(() => '?').join(',')})`)
    .run(...campos.map((k) => vazioNull(b[k])));
  res.status(201).json(db.prepare('SELECT * FROM casas WHERE id = ?').get(r.lastInsertRowid));
});

app.put('/api/casas/:id', (req, res) => {
  const b = req.body;
  validarCasa(b, Number(req.params.id));
  const campos = CAMPOS_CASA.filter((k) => b[k] !== undefined);
  if (campos.length) {
    db.prepare(`UPDATE casas SET ${campos.map((k) => k + '=?').join(',')} WHERE id = ?`)
      .run(...campos.map((k) => vazioNull(b[k])), req.params.id);
  }
  res.json(db.prepare('SELECT * FROM casas WHERE id = ?').get(req.params.id));
});

app.post('/api/casas/:id/arquivar', (req, res) => {
  const data = req.body?.data || hojeISO();
  db.prepare('UPDATE casas SET arquivada = 1, arquivada_em = ? WHERE id = ?').run(data, req.params.id);
  res.json({ ok: true });
});

app.post('/api/casas/:id/restaurar', (req, res) => {
  db.prepare('UPDATE casas SET arquivada = 0, arquivada_em = NULL WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ============ RESERVAS ============
app.post('/api/reservas/importar', upload.single('ficheiro'), async (req, res) => {
  if (!req.file) throw new ErroPedido('Escolhe um ficheiro Excel (.xlsx).');
  const nome = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
  try {
    res.json(await importarExcel(req.file.buffer, nome));
  } catch (e) {
    throw new ErroPedido(e.message || 'Não foi possível ler o ficheiro.');
  }
});

app.get('/api/reservas', (req, res) => {
  const { periodo, codigo, sem_casa } = req.query;
  const where = [];
  const args = [];
  if (periodo) { where.push('r.periodo = ?'); args.push(checkPeriodo(periodo)); }
  if (codigo) { where.push('r.codigo = ?'); args.push(normalizarCodigo(codigo)); }
  if (sem_casa === '1') where.push('c.id IS NULL');
  const rows = db.prepare(`SELECT r.id, r.numero, r.codigo, r.entrada, r.saida, r.noites, r.periodo, r.estado, r.pax,
      r.adultos, r.criancas, r.bebes, r.tipo, r.excluida, r.motivo_exclusao, r.editada, c.nome AS casa_nome
    FROM reservas r LEFT JOIN casas c ON c.codigo = r.codigo
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY r.entrada`).all(...args);
  res.json(rows);
});

app.put('/api/reservas/:id', (req, res) => {
  const b = req.body;
  const atual = db.prepare('SELECT * FROM reservas WHERE id = ?').get(req.params.id);
  if (!atual) throw new ErroPedido('Reserva não encontrada.', 404);
  const novo = { ...atual };
  for (const k of ['entrada', 'saida', 'noites', 'adultos', 'criancas', 'bebes', 'excluida', 'motivo_exclusao', 'codigo']) {
    if (b[k] !== undefined) novo[k] = b[k];
  }
  novo.codigo = normalizarCodigo(novo.codigo);
  for (const k of ['noites', 'adultos', 'criancas', 'bebes']) {
    novo[k] = Number(novo[k]);
    if (!Number.isInteger(novo[k]) || novo[k] < 0) throw new ErroPedido('Noites, adultos e crianças têm de ser números inteiros ≥ 0.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(novo.entrada)) throw new ErroPedido('Data de entrada inválida.');
  novo.periodo = novo.entrada.slice(0, 7);
  novo.pax = novo.adultos + novo.criancas;
  const dadosMudaram = ['entrada', 'saida', 'noites', 'adultos', 'criancas', 'bebes', 'codigo'].some((k) => String(novo[k]) !== String(atual[k]));
  db.prepare(`UPDATE reservas SET codigo=?, entrada=?, saida=?, noites=?, periodo=?, pax=?, adultos=?, criancas=?, bebes=?,
      excluida=?, motivo_exclusao=?, editada=? WHERE id=?`)
    .run(novo.codigo, novo.entrada, novo.saida, novo.noites, novo.periodo, novo.pax, novo.adultos, novo.criancas, novo.bebes,
      novo.excluida ? 1 : 0, vazioNull(novo.motivo_exclusao), dadosMudaram || atual.editada ? 1 : 0, req.params.id);
  res.json(db.prepare('SELECT * FROM reservas WHERE id = ?').get(req.params.id));
});

app.delete('/api/reservas/:id', (req, res) => {
  db.prepare('DELETE FROM reservas WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.get('/api/importacoes', (req, res) => {
  res.json(db.prepare('SELECT * FROM importacoes ORDER BY id DESC LIMIT 50').all());
});

// ============ LIQUIDAÇÃO / DECLARAÇÕES ============
app.get('/api/liquidacao/:periodo', (req, res) => {
  res.json(liquidacao(checkPeriodo(req.params.periodo)));
});

app.get('/api/alertas', (req, res) => res.json(alertas()));

const ESTADOS = ['pendente', 'declarado', 'pago'];
const upsertDecl = db.prepare(`INSERT INTO declaracoes
    (casa_id, periodo, estado, data_declaracao, data_pagamento, valor_pago, dormidas_declaradas, referencia, notas, atualizado_em)
  VALUES (?,?,?,?,?,?,?,?,?, datetime('now'))
  ON CONFLICT(casa_id, periodo) DO UPDATE SET estado=excluded.estado, data_declaracao=excluded.data_declaracao,
    data_pagamento=excluded.data_pagamento, valor_pago=excluded.valor_pago, dormidas_declaradas=excluded.dormidas_declaradas,
    referencia=excluded.referencia, notas=excluded.notas, atualizado_em=datetime('now')`);

function gravarDeclaracao(b) {
  if (!ESTADOS.includes(b.estado)) throw new ErroPedido('Estado inválido.');
  checkPeriodo(b.periodo);
  const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
  upsertDecl.run(Number(b.casa_id), b.periodo, b.estado, vazioNull(b.data_declaracao), vazioNull(b.data_pagamento),
    num(b.valor_pago), num(b.dormidas_declaradas), vazioNull(b.referencia), vazioNull(b.notas));
}

app.put('/api/declaracoes', (req, res) => {
  gravarDeclaracao(req.body);
  res.json(db.prepare('SELECT * FROM declaracoes WHERE casa_id = ? AND periodo = ?').get(req.body.casa_id, req.body.periodo));
});

// Marca várias casas de uma vez (usa os valores calculados de cada casa).
app.post('/api/declaracoes/lote', (req, res) => {
  const { periodo, casa_ids, estado, data } = req.body;
  checkPeriodo(periodo);
  if (!Array.isArray(casa_ids) || !casa_ids.length) throw new ErroPedido('Nenhuma casa selecionada.');
  const liq = liquidacao(periodo);
  const casas = new Map(liq.concelhos.flatMap((co) => co.casas).map((c) => [c.id, c]));
  const dia = data || hojeISO();
  tx(() => {
    for (const id of casa_ids) {
      const c = casas.get(Number(id));
      if (!c) continue;
      const d = c.declaracao.id ? c.declaracao : {};
      gravarDeclaracao({
        ...d,
        casa_id: c.id,
        periodo,
        estado,
        data_declaracao: estado === 'pendente' ? null : d.data_declaracao || dia,
        data_pagamento: estado === 'pago' ? d.data_pagamento || dia : null,
        valor_pago: estado === 'pago' ? d.valor_pago ?? c.totais.valor : null,
        dormidas_declaradas: estado === 'pendente' ? null : d.dormidas_declaradas ?? c.totais.sujeitas,
      });
    }
  });
  res.json({ ok: true });
});

app.get('/api/exportar/:periodo', async (req, res) => {
  const periodo = checkPeriodo(req.params.periodo);
  const buf = await exportarPeriodo(periodo);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="LIQUIDACOES_PT_${periodo.replace('-', '_')}.xlsx"`);
  res.send(Buffer.from(buf));
});

// ============ CONFIGURAÇÕES ============
app.get('/api/configuracoes', (req, res) => res.json(getConfig()));
app.put('/api/configuracoes', (req, res) => {
  const b = req.body || {};
  if (b.periodo_inicial !== undefined) checkPeriodo(b.periodo_inicial);
  if (b.dias_aviso !== undefined && !(Number(b.dias_aviso) >= 0)) throw new ErroPedido('Dias de aviso inválidos.');
  const st = db.prepare('INSERT INTO configuracoes (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor');
  for (const [k, v] of Object.entries(b)) st.run(k, String(v));
  res.json(getConfig());
});

// ============ FRONTEND (produção) ============
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, req, res, _next) => {
  const status = err.status || (err.code === 'ERR_SQLITE_ERROR' && /constraint/i.test(err.message) ? 400 : 500);
  if (status === 500) console.error(err);
  res.status(status).json({ erro: status === 500 ? 'Erro interno: ' + err.message : err.message });
});

const PORT = Number(process.env.PORT) || 3001;
app.listen(PORT, () => console.log(`API Taxas Turísticas em http://localhost:${PORT}`));
