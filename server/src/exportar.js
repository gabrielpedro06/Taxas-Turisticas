import ExcelJS from 'exceljs';
import { liquidacao } from './liquidacao.js';

const ESTADOS = { pendente: 'Pendente', declarado: 'Declarado', pago: 'Pago' };
const VERDE = 'FFA9D08E';
const VERDE_CLARO = 'FFE2EFDA';

function cabecalho(ws) {
  const r = ws.getRow(1);
  r.font = { bold: true };
  r.eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: VERDE } }; });
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } };
}

function nomeFolha(s, usados) {
  let base = s.replace(/[\\/?*[\]:]/g, '-').slice(0, 31);
  let nome = base, n = 2;
  while (usados.has(nome.toLowerCase())) { const suf = ` (${n++})`; nome = base.slice(0, 31 - suf.length) + suf; }
  usados.add(nome.toLowerCase());
  return nome;
}

export async function exportarPeriodo(periodo) {
  const liq = await liquidacao(periodo);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Taxas Turísticas';
  const usados = new Set();

  // ---- Resumo: uma linha por casa (é isto que se declara)
  const res = wb.addWorksheet(nomeFolha('RESUMO ' + periodo, usados));
  res.columns = [
    { header: 'Concelho', key: 'concelho', width: 26 },
    { header: 'Localidade', key: 'localidade', width: 18 },
    { header: 'OBJ', key: 'codigo', width: 16 },
    { header: 'Casa', key: 'nome', width: 36 },
    { header: 'Reservas', key: 'reservas', width: 10 },
    { header: 'Total dormidas', key: 'total', width: 15 },
    { header: 'Sujeitas a taxa', key: 'sujeitas', width: 15 },
    { header: 'Isentas crianças', key: 'isentas_criancas', width: 16 },
    { header: 'Isentas > limite', key: 'isentas_limite', width: 16 },
    { header: 'Isentas época', key: 'isentas_epoca', width: 14 },
    { header: 'Total isentas', key: 'isentas', width: 14 },
    { header: 'Valor (€)', key: 'valor', width: 12, style: { numFmt: '#,##0.00 €' } },
    { header: 'Estado', key: 'estado', width: 12 },
    { header: 'Data pagamento', key: 'data_pagamento', width: 15 },
    { header: 'Valor pago (€)', key: 'valor_pago', width: 14, style: { numFmt: '#,##0.00 €' } },
    { header: 'Referência', key: 'referencia', width: 18 },
    { header: 'Prazo', key: 'prazo', width: 12 },
  ];
  for (const co of liq.concelhos) {
    for (const c of co.casas) {
      res.addRow({
        concelho: co.nome, localidade: c.localidade, codigo: c.codigo, nome: c.nome,
        ...c.totais,
        estado: ESTADOS[c.declaracao.estado] || c.declaracao.estado,
        data_pagamento: c.declaracao.data_pagamento || '',
        valor_pago: c.declaracao.valor_pago ?? null,
        referencia: c.declaracao.referencia || '',
        prazo: co.prazo || '',
      });
    }
    if (co.casas.length) {
      const t = res.addRow({ concelho: `TOTAL ${co.nome}`, ...co.totais });
      t.font = { bold: true };
      t.eachCell((cell) => { cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: VERDE_CLARO } }; });
    }
  }
  cabecalho(res);

  // ---- Detalhe por concelho
  for (const co of liq.concelhos) {
    const linhas = co.casas.flatMap((c) => c.reservas.map((r) => ({ c, r })));
    if (!linhas.length) continue;
    const ws = wb.addWorksheet(nomeFolha('PT - ' + co.nome, usados));
    ws.columns = [
      { header: 'OBJ', key: 'codigo', width: 16 },
      { header: 'Casa', key: 'nome', width: 32 },
      { header: 'Nº Reserva', key: 'numero', width: 12 },
      { header: 'Entrada', key: 'entrada', width: 12 },
      { header: 'Saída', key: 'saida', width: 12 },
      { header: 'Noites', key: 'noites', width: 8 },
      { header: 'Noites máx', key: 'noites_max', width: 11 },
      { header: 'Pax', key: 'pax', width: 6 },
      { header: 'Adultos', key: 'adultos', width: 8 },
      { header: 'Crianças', key: 'criancas', width: 9 },
      { header: 'Total dormidas', key: 'total', width: 15 },
      { header: 'Sujeitas', key: 'sujeitas', width: 10 },
      { header: 'Isentas crianças', key: 'isentas_criancas', width: 16 },
      { header: 'Isentas > limite', key: 'isentas_limite', width: 16 },
      { header: 'Isentas época', key: 'isentas_epoca', width: 14 },
      { header: 'Valor (€)', key: 'valor', width: 12, style: { numFmt: '#,##0.00 €' } },
      { header: 'Conta', key: 'conta', width: 10 },
    ];
    for (const { c, r } of linhas) {
      ws.addRow({
        codigo: c.codigo, nome: c.nome, numero: r.numero, entrada: r.entrada, saida: r.saida,
        adultos: r.adultos, criancas: r.criancas, ...r.calc, conta: r.contar ? 'Sim' : 'Não',
      });
    }
    cabecalho(ws);
  }

  // ---- Sem classificação
  if (liq.sem_classificacao.length) {
    const ws = wb.addWorksheet(nomeFolha('SEM CLASSIFICAÇÃO', usados));
    ws.columns = [
      { header: 'N/Ref', key: 'codigo', width: 16 },
      { header: 'Nº Reserva', key: 'numero', width: 12 },
      { header: 'Entrada', key: 'entrada', width: 12 },
      { header: 'Saída', key: 'saida', width: 12 },
      { header: 'Noites', key: 'noites', width: 8 },
      { header: 'Pax', key: 'pax', width: 6 },
      { header: 'Adultos', key: 'adultos', width: 8 },
      { header: 'Crianças', key: 'criancas', width: 9 },
    ];
    liq.sem_classificacao.forEach((r) => ws.addRow(r));
    cabecalho(ws);
  }

  return wb.xlsx.writeBuffer();
}
