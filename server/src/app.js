import express from 'express';
import multer from 'multer';
import { sql, getConfig } from './db.js';
import { normalizarCodigo, calcularReserva, hojeISO } from './calc.js';
import { liquidacao, alertas } from './liquidacao.js';
import { importarExcel } from './importar.js';
import { exportarPeriodo } from './exportar.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
// A Vercel aceita pedidos até 4,5 MB.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024 } });

class ErroPedido extends Error {
  constructor(msg, status = 400) { super(msg); this.status = status; }
}
const PERIODO = /^\d{4}-(0[1-9]|1[0-2])$/;
const checkPeriodo = (p) => { if (!PERIODO.test(p || '')) throw new ErroPedido('Período inválido (AAAA-MM).'); return p; };
const vazioNull = (v) => (v === '' || v === undefined ? null : v);
const idNum = (v) => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) throw new ErroPedido('Identificador inválido.'); return n; };

// ============ LOGIN (Supabase Auth) ============
const SUPA_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const SUPA_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const sessoes = new Map(); // token -> { utilizador, ate }

async function autenticar(req, res, next) {
  if (!SUPA_URL || !SUPA_KEY) {
    return res.status(500).json({ erro: 'Login não configurado: faltam as variáveis da Supabase.' });
  }
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ erro: 'Sessão terminada. Entra novamente.' });

  const s = sessoes.get(token);
  if (s && s.ate > Date.now()) { req.utilizador = s.utilizador; return next(); }

  try {
    const r = await fetch(`${SUPA_URL}/auth/v1/user`, { headers: { apikey: SUPA_KEY, Authorization: `Bearer ${token}` } });
    if (!r.ok) return res.status(401).json({ erro: 'Sessão terminada. Entra novamente.' });
    const u = await r.json();
    const utilizador = { id: u.id, email: u.email };
    if (sessoes.size > 500) sessoes.clear();
    sessoes.set(token, { utilizador, ate: Date.now() + 60_000 });
    req.utilizador = utilizador;
    next();
  } catch {
    res.status(503).json({ erro: 'Não foi possível validar a sessão. Tenta de novo.' });
  }
}
app.use('/api', autenticar);

app.get('/api/eu', (req, res) => res.json(req.utilizador));

// ============ CONCELHOS ============
const CAMPOS_CONCELHO = ['nome', 'camara', 'link', 'utilizador_portal', 'contacto', 'dia_limite', 'limite_noites', 'tarifa_alta',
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

/** Objeto só com os campos permitidos e presentes no pedido. */
function escolher(b, campos) {
  const o = {};
  for (const k of campos) if (b[k] !== undefined) o[k] = vazioNull(b[k]);
  return o;
}

app.get('/api/concelhos', async (req, res) => {
  res.json(await sql`SELECT co.*,
      (SELECT COUNT(*)::int FROM casas c WHERE c.concelho_id = co.id AND NOT c.arquivada) AS casas_ativas,
      (SELECT COUNT(*)::int FROM casas c WHERE c.concelho_id = co.id AND c.arquivada) AS casas_arquivadas
    FROM concelhos co ORDER BY ordem, nome`);
});

app.post('/api/concelhos', async (req, res) => {
  const b = req.body;
  validarConcelho({ nome: b.nome ?? '', ...b });
  const dados = escolher(b, CAMPOS_CONCELHO);
  const [novo] = await sql`INSERT INTO concelhos ${sql(dados)} RETURNING *`;
  res.status(201).json(novo);
});

app.put('/api/concelhos/:id', async (req, res) => {
  const b = req.body;
  validarConcelho(b);
  const dados = escolher(b, CAMPOS_CONCELHO);
  const id = idNum(req.params.id);
  if (Object.keys(dados).length) await sql`UPDATE concelhos SET ${sql(dados)} WHERE id = ${id}`;
  const [c] = await sql`SELECT * FROM concelhos WHERE id = ${id}`;
  res.json(c);
});

// ============ CASAS ============
const CAMPOS_CASA = ['codigo', 'nome', 'localidade', 'concelho_id', 'ativa_desde', 'notas'];

app.get('/api/casas', async (req, res) => {
  res.json(await sql`SELECT c.*, co.nome AS concelho_nome, co.cor AS concelho_cor,
      (SELECT COUNT(*)::int FROM reservas r WHERE r.codigo = c.codigo) AS n_reservas
    FROM casas c JOIN concelhos co ON co.id = c.concelho_id
    ORDER BY co.ordem, co.nome, c.nome`);
});

app.get('/api/casas/:id', async (req, res) => {
  const id = idNum(req.params.id);
  const [casa] = await sql`SELECT c.*, co.nome AS concelho_nome, co.cor AS concelho_cor
    FROM casas c JOIN concelhos co ON co.id = c.concelho_id WHERE c.id = ${id}`;
  if (!casa) throw new ErroPedido('Casa não encontrada.', 404);
  const [[concelho], reservas, declaracoes] = await Promise.all([
    sql`SELECT * FROM concelhos WHERE id = ${casa.concelho_id}`,
    sql`SELECT * FROM reservas WHERE codigo = ${casa.codigo} ORDER BY entrada DESC`,
    sql`SELECT * FROM declaracoes WHERE casa_id = ${casa.id} ORDER BY periodo DESC`,
  ]);
  res.json({
    ...casa,
    concelho,
    reservas: reservas.map((r) => ({ ...r, contar: !r.excluida && (r.estado || 'OK').toUpperCase() === 'OK', calc: calcularReserva(r, concelho) })),
    declaracoes,
  });
});

async function validarCasa(b, id) {
  if (b.codigo !== undefined) {
    b.codigo = normalizarCodigo(b.codigo);
    if (!b.codigo) throw new ErroPedido('O código OBJ é obrigatório.');
    const [dup] = await sql`SELECT id FROM casas WHERE codigo = ${b.codigo} AND id IS DISTINCT FROM ${id ?? null}`;
    if (dup) throw new ErroPedido(`Já existe uma casa com o código ${b.codigo}.`);
  }
  if (b.nome !== undefined && !String(b.nome).trim()) throw new ErroPedido('O nome da casa é obrigatório.');
  if (b.ativa_desde && !PERIODO.test(b.ativa_desde)) throw new ErroPedido('"Ativa desde" no formato AAAA-MM.');
  if (b.concelho_id !== undefined) b.concelho_id = idNum(b.concelho_id);
}

app.post('/api/casas', async (req, res) => {
  const b = req.body;
  if (!b.codigo || !b.nome || !b.concelho_id) throw new ErroPedido('Código, nome e concelho são obrigatórios.');
  await validarCasa(b);
  const [nova] = await sql`INSERT INTO casas ${sql(escolher(b, CAMPOS_CASA))} RETURNING *`;
  res.status(201).json(nova);
});

app.put('/api/casas/:id', async (req, res) => {
  const id = idNum(req.params.id);
  const b = req.body;
  await validarCasa(b, id);
  const dados = escolher(b, CAMPOS_CASA);
  if (Object.keys(dados).length) await sql`UPDATE casas SET ${sql(dados)} WHERE id = ${id}`;
  const [c] = await sql`SELECT * FROM casas WHERE id = ${id}`;
  res.json(c);
});

app.post('/api/casas/:id/arquivar', async (req, res) => {
  const data = req.body?.data || hojeISO();
  await sql`UPDATE casas SET arquivada = true, arquivada_em = ${data} WHERE id = ${idNum(req.params.id)}`;
  res.json({ ok: true });
});

app.post('/api/casas/:id/restaurar', async (req, res) => {
  await sql`UPDATE casas SET arquivada = false, arquivada_em = NULL WHERE id = ${idNum(req.params.id)}`;
  res.json({ ok: true });
});

// ============ RESERVAS ============
app.post('/api/reservas/importar', upload.single('ficheiro'), async (req, res) => {
  if (!req.file) throw new ErroPedido('Escolhe um ficheiro Excel (.xlsx).');
  const nome = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
  let resultado;
  try {
    resultado = await importarExcel(req.file.buffer, nome, req.utilizador?.email);
  } catch (e) {
    if (e.code) throw e; // erro da base de dados
    throw new ErroPedido(e.message || 'Não foi possível ler o ficheiro.');
  }
  res.json(resultado);
});

app.get('/api/reservas', async (req, res) => {
  const { periodo, codigo, sem_casa } = req.query;
  const f = [sql`true`];
  if (periodo) f.push(sql`r.periodo = ${checkPeriodo(periodo)}`);
  if (codigo) f.push(sql`r.codigo = ${normalizarCodigo(codigo)}`);
  if (sem_casa === '1') f.push(sql`c.id IS NULL`);
  const onde = f.reduce((a, b) => sql`${a} AND ${b}`);
  res.json(await sql`SELECT r.id, r.numero, r.codigo, r.entrada, r.saida, r.noites, r.periodo, r.estado, r.pax,
      r.adultos, r.criancas, r.bebes, r.tipo, r.excluida, r.motivo_exclusao, r.editada, c.nome AS casa_nome
    FROM reservas r LEFT JOIN casas c ON c.codigo = r.codigo
    WHERE ${onde} ORDER BY r.entrada`);
});

app.put('/api/reservas/:id', async (req, res) => {
  const id = idNum(req.params.id);
  const b = req.body;
  const [atual] = await sql`SELECT * FROM reservas WHERE id = ${id}`;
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
  const mudou = ['entrada', 'saida', 'noites', 'adultos', 'criancas', 'bebes', 'codigo'].some((k) => String(novo[k]) !== String(atual[k]));
  const [r] = await sql`UPDATE reservas SET codigo = ${novo.codigo}, entrada = ${novo.entrada}, saida = ${novo.saida},
      noites = ${novo.noites}, periodo = ${novo.periodo}, pax = ${novo.pax}, adultos = ${novo.adultos},
      criancas = ${novo.criancas}, bebes = ${novo.bebes}, excluida = ${Boolean(novo.excluida)},
      motivo_exclusao = ${vazioNull(novo.motivo_exclusao) ?? null}, editada = ${mudou || atual.editada}
    WHERE id = ${id} RETURNING *`;
  res.json(r);
});

app.delete('/api/reservas/:id', async (req, res) => {
  await sql`DELETE FROM reservas WHERE id = ${idNum(req.params.id)}`;
  res.json({ ok: true });
});

app.get('/api/importacoes', async (req, res) => {
  res.json(await sql`SELECT * FROM importacoes ORDER BY id DESC LIMIT 50`);
});

// ============ LIQUIDAÇÃO / DECLARAÇÕES ============
app.get('/api/liquidacao/:periodo', async (req, res) => {
  res.json(await liquidacao(checkPeriodo(req.params.periodo)));
});

app.get('/api/alertas', async (req, res) => res.json(await alertas()));

const ESTADOS = ['pendente', 'declarado', 'pago'];

async function gravarDeclaracao(db, b, utilizador) {
  if (!ESTADOS.includes(b.estado)) throw new ErroPedido('Estado inválido.');
  checkPeriodo(b.periodo);
  const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
  const d = {
    casa_id: idNum(b.casa_id),
    periodo: b.periodo,
    estado: b.estado,
    data_declaracao: vazioNull(b.data_declaracao) ?? null,
    data_pagamento: vazioNull(b.data_pagamento) ?? null,
    valor_pago: num(b.valor_pago),
    dormidas_declaradas: num(b.dormidas_declaradas),
    referencia: vazioNull(b.referencia) ?? null,
    notas: vazioNull(b.notas) ?? null,
    atualizado_por: utilizador || null,
  };
  const [r] = await db`INSERT INTO declaracoes ${db(d)}
    ON CONFLICT (casa_id, periodo) DO UPDATE SET estado = excluded.estado, data_declaracao = excluded.data_declaracao,
      data_pagamento = excluded.data_pagamento, valor_pago = excluded.valor_pago, dormidas_declaradas = excluded.dormidas_declaradas,
      referencia = excluded.referencia, notas = excluded.notas, atualizado_por = excluded.atualizado_por, atualizado_em = now()
    RETURNING *`;
  return r;
}

app.put('/api/declaracoes', async (req, res) => {
  res.json(await gravarDeclaracao(sql, req.body, req.utilizador?.email));
});

// Marca várias casas de uma vez (usa os valores calculados de cada casa).
app.post('/api/declaracoes/lote', async (req, res) => {
  const { periodo, casa_ids, estado, data } = req.body;
  checkPeriodo(periodo);
  if (!Array.isArray(casa_ids) || !casa_ids.length) throw new ErroPedido('Nenhuma casa selecionada.');
  const liq = await liquidacao(periodo);
  const casas = new Map(liq.concelhos.flatMap((co) => co.casas).map((c) => [c.id, c]));
  const dia = data || hojeISO();
  await sql.begin(async (tx) => {
    for (const id of casa_ids) {
      const c = casas.get(Number(id));
      if (!c) continue;
      const d = c.declaracao.id ? c.declaracao : {};
      await gravarDeclaracao(tx, {
        ...d,
        casa_id: c.id,
        periodo,
        estado,
        data_declaracao: estado === 'pendente' ? null : d.data_declaracao || dia,
        data_pagamento: estado === 'pago' ? d.data_pagamento || dia : null,
        valor_pago: estado === 'pago' ? d.valor_pago ?? c.totais.valor : null,
        dormidas_declaradas: estado === 'pendente' ? null : d.dormidas_declaradas ?? c.totais.sujeitas,
      }, req.utilizador?.email);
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
const CHAVES_CONFIG = ['dias_aviso', 'periodo_inicial'];
app.get('/api/configuracoes', async (req, res) => res.json(await getConfig()));
app.put('/api/configuracoes', async (req, res) => {
  const b = req.body || {};
  if (b.periodo_inicial !== undefined) checkPeriodo(b.periodo_inicial);
  if (b.dias_aviso !== undefined && !(Number(b.dias_aviso) >= 0)) throw new ErroPedido('Dias de aviso inválidos.');
  for (const k of CHAVES_CONFIG) {
    if (b[k] === undefined) continue;
    await sql`INSERT INTO configuracoes (chave, valor) VALUES (${k}, ${String(b[k])})
      ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor`;
  }
  res.json(await getConfig());
});

app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  let status = err.status || 500;
  let msg = err.message;
  if (err.code === '23505') { status = 400; msg = 'Já existe um registo com esses dados.'; }
  else if (err.code === '23503') { status = 400; msg = 'Referência inválida (concelho ou casa inexistente).'; }
  else if (err.code === 'LIMIT_FILE_SIZE') { status = 400; msg = 'Ficheiro demasiado grande (máx. 4 MB).'; }
  if (status === 500) console.error(err);
  res.status(status).json({ erro: status === 500 ? 'Erro interno: ' + msg : msg });
});

export default app;
