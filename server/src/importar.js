import ExcelJS from 'exceljs';
import { db, tx } from './db.js';
import { normalizarCodigo, diasEntre } from './calc.js';

// Cabeçalhos aceites (primeira coluna que coincidir).
const COLUNAS = {
  numero: ['Reservation No.', 'Reservation No', 'Nº Reserva'],
  res_no: ['Res-No'],
  estado: ['Book-Stat.', 'Book-Stat', 'Estado'],
  entrada: ['Reservation Start', 'Entrada', 'Check-in'],
  saida: ['Reservation End', 'Saída', 'Saida', 'Check-out'],
  noites: ['Res. duration', 'Noites'],
  codigo: ['N/Ref', 'OBJ'],
  pax: ['Pax'],
  adultos: ['Adult', 'Adults', 'Adultos'],
  criancas: ['Children', 'Crianças', 'Criancas'],
  bebes: ['Infants', 'Bebés', 'Bebes'],
  tipo: ['Company Type'],
};

const norm = (s) => String(s ?? '').trim().toLowerCase();

function valorCelula(v) {
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    if ('result' in v) return v.result;
    if ('text' in v) return v.text;
    if ('richText' in v) return v.richText.map((t) => t.text).join('');
  }
  return v;
}

function paraData(v) {
  v = valorCelula(v);
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'number') {
    // número de série do Excel
    const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000);
    return d.toISOString().slice(0, 10);
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return null;
}

const int = (v) => {
  const n = Number(valorCelula(v));
  return Number.isFinite(n) ? Math.round(n) : 0;
};

/** Escolhe a folha com cabeçalho "N/Ref" (de preferência "Listado reservas"). */
function encontrarFolha(wb) {
  const candidatas = wb.worksheets.filter((ws) => {
    for (let i = 1; i <= 5; i++) {
      const vals = (ws.getRow(i).values || []).map((v) => norm(valorCelula(v)));
      if (vals.includes('n/ref')) return true;
    }
    return false;
  });
  return candidatas.find((w) => /listado|reservas/i.test(w.name)) || candidatas[0];
}

export async function importarExcel(buffer, nomeFicheiro) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const ws = encontrarFolha(wb);
  if (!ws) throw new Error('Não encontrei nenhuma folha com a coluna "N/Ref".');

  // linha de cabeçalho
  let linhaCab = 1;
  for (let i = 1; i <= 5; i++) {
    if ((ws.getRow(i).values || []).some((v) => norm(valorCelula(v)) === 'n/ref')) { linhaCab = i; break; }
  }
  const cab = (ws.getRow(linhaCab).values || []).map((v) => String(valorCelula(v) ?? '').trim());
  const col = {};
  for (const [campo, nomes] of Object.entries(COLUNAS)) {
    const alvo = nomes.map(norm);
    const idx = cab.findIndex((h) => alvo.includes(norm(h)));
    if (idx > 0) col[campo] = idx;
  }
  const obrigatorias = ['numero', 'entrada', 'codigo', 'adultos'];
  const faltam = obrigatorias.filter((c) => !col[c]);
  if (faltam.length) {
    throw new Error('Faltam colunas no ficheiro: ' + faltam.map((c) => COLUNAS[c][0]).join(', '));
  }

  const linhas = [];
  const erros = [];
  ws.eachRow((row, n) => {
    if (n <= linhaCab) return;
    const v = row.values;
    const numero = String(valorCelula(v[col.numero]) ?? '').trim();
    const codigo = normalizarCodigo(valorCelula(v[col.codigo]));
    if (!numero && !codigo) return; // linha vazia
    const entrada = paraData(v[col.entrada]);
    const saida = col.saida ? paraData(v[col.saida]) : null;
    let noites = col.noites ? int(v[col.noites]) : 0;
    if (!noites && entrada && saida) noites = diasEntre(entrada, saida);
    if (!numero || !codigo || !entrada || noites <= 0) {
      erros.push({ linha: n, numero, codigo, motivo: 'Dados em falta (nº reserva, N/Ref, entrada ou noites)' });
      return;
    }
    const adultos = int(v[col.adultos]);
    const criancas = col.criancas ? int(v[col.criancas]) : 0;
    const original = {};
    cab.forEach((h, i) => { if (h && !(h in original)) original[h] = valorCelula(v[i]) ?? null; });
    linhas.push({
      numero,
      res_no: col.res_no ? String(valorCelula(v[col.res_no]) ?? '') : null,
      codigo,
      entrada,
      saida: saida || entrada,
      noites,
      periodo: entrada.slice(0, 7),
      estado: col.estado ? String(valorCelula(v[col.estado]) ?? '').trim() : 'OK',
      pax: col.pax ? int(v[col.pax]) : adultos + criancas,
      adultos,
      criancas,
      bebes: col.bebes ? int(v[col.bebes]) : 0,
      tipo: col.tipo ? String(valorCelula(v[col.tipo]) ?? '') : null,
      original: JSON.stringify(original),
    });
  });

  const existe = db.prepare('SELECT id, editada FROM reservas WHERE numero = ?');
  const ins = db.prepare(`INSERT INTO reservas
    (numero, res_no, codigo, entrada, saida, noites, periodo, estado, pax, adultos, criancas, bebes, tipo, importacao_id, original)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const upd = db.prepare(`UPDATE reservas SET res_no=?, codigo=?, entrada=?, saida=?, noites=?, periodo=?, estado=?,
    pax=?, adultos=?, criancas=?, bebes=?, tipo=?, importacao_id=?, original=? WHERE id=?`);
  const updEstado = db.prepare('UPDATE reservas SET estado=?, importacao_id=? WHERE id=?');

  return tx(() => {
    const imp = db.prepare('INSERT INTO importacoes (ficheiro, linhas) VALUES (?, ?)').run(nomeFicheiro, linhas.length);
    const impId = Number(imp.lastInsertRowid);
    let inseridas = 0, atualizadas = 0, mantidas = 0;
    const periodos = new Set();
    for (const l of linhas) {
      periodos.add(l.periodo);
      const e = existe.get(l.numero);
      if (!e) {
        ins.run(l.numero, l.res_no, l.codigo, l.entrada, l.saida, l.noites, l.periodo, l.estado, l.pax, l.adultos, l.criancas, l.bebes, l.tipo, impId, l.original);
        inseridas++;
      } else if (e.editada) {
        // reserva corrigida à mão: só atualiza o estado
        updEstado.run(l.estado, impId, e.id);
        mantidas++;
      } else {
        upd.run(l.res_no, l.codigo, l.entrada, l.saida, l.noites, l.periodo, l.estado, l.pax, l.adultos, l.criancas, l.bebes, l.tipo, impId, l.original, e.id);
        atualizadas++;
      }
    }
    db.prepare('UPDATE importacoes SET inseridas=?, atualizadas=? WHERE id=?').run(inseridas, atualizadas, impId);

    const codigosCasas = new Set(db.prepare('SELECT codigo FROM casas').all().map((c) => c.codigo));
    const semCasa = linhas.filter((l) => !codigosCasas.has(l.codigo)).length;
    const semAdultos = linhas.filter((l) => l.adultos + l.criancas === 0 && l.pax > 0)
      .map((l) => ({ numero: l.numero, codigo: l.codigo, pax: l.pax, entrada: l.entrada }));

    return {
      folha: ws.name,
      linhas: linhas.length,
      inseridas,
      atualizadas,
      mantidas_editadas: mantidas,
      sem_classificacao: semCasa,
      sem_adultos: semAdultos,
      periodos: [...periodos].sort(),
      erros,
    };
  });
}
