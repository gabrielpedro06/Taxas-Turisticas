import ExcelJS from 'exceljs';
import { sql } from './db.js';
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

export async function importarExcel(buffer, nomeFicheiro, utilizador) {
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
    });
  });

  // A mesma reserva repetida no ficheiro: fica a última linha.
  const porNumero = new Map();
  for (const l of linhas) porNumero.set(l.numero, l);
  const unicas = [...porNumero.values()];
  const periodos = [...new Set(unicas.map((l) => l.periodo))].sort();

  return sql.begin(async (tx) => {
    const [imp] = await tx`INSERT INTO importacoes (ficheiro, linhas, importado_por)
      VALUES (${nomeFicheiro}, ${unicas.length}, ${utilizador || null}) RETURNING id`;
    let inseridas = 0, atualizadas = 0, mantidas = 0;

    // Uma reserva corrigida à mão (editada) só tem o estado atualizado.
    const manter = (c) => tx.unsafe(`CASE WHEN reservas.editada THEN reservas.${c} ELSE excluded.${c} END`);
    for (let i = 0; i < unicas.length; i += 500) {
      const lote = unicas.slice(i, i + 500).map((l) => ({ ...l, importacao_id: imp.id }));
      const res = await tx`
        INSERT INTO reservas ${tx(lote, 'numero', 'res_no', 'codigo', 'entrada', 'saida', 'noites', 'periodo', 'estado',
          'pax', 'adultos', 'criancas', 'bebes', 'tipo', 'importacao_id')}
        ON CONFLICT (numero) DO UPDATE SET
          estado = excluded.estado,
          importacao_id = excluded.importacao_id,
          res_no = ${manter('res_no')}, codigo = ${manter('codigo')}, entrada = ${manter('entrada')},
          saida = ${manter('saida')}, noites = ${manter('noites')}, periodo = ${manter('periodo')},
          pax = ${manter('pax')}, adultos = ${manter('adultos')}, criancas = ${manter('criancas')},
          bebes = ${manter('bebes')}, tipo = ${manter('tipo')}
        RETURNING (xmax::text = '0') AS inserida, editada`;
      for (const r of res) {
        if (r.inserida) inseridas++;
        else if (r.editada) mantidas++;
        else atualizadas++;
      }
    }
    await tx`UPDATE importacoes SET inseridas = ${inseridas}, atualizadas = ${atualizadas + mantidas} WHERE id = ${imp.id}`;

    const codigosCasas = new Set((await tx`SELECT codigo FROM casas`).map((c) => c.codigo));
    const semCasa = unicas.filter((l) => !codigosCasas.has(l.codigo)).length;
    const semAdultos = unicas.filter((l) => l.adultos + l.criancas === 0 && l.pax > 0)
      .map((l) => ({ numero: l.numero, codigo: l.codigo, pax: l.pax, entrada: l.entrada }));

    return {
      folha: ws.name,
      linhas: unicas.length,
      inseridas,
      atualizadas,
      mantidas_editadas: mantidas,
      sem_classificacao: semCasa,
      sem_adultos: semAdultos,
      periodos,
      erros,
    };
  });
}
