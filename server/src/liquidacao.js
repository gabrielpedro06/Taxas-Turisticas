import { db, getConfig } from './db.js';
import { calcularReserva, somar, prazoPeriodo, hojeISO, diasEntre, listaPeriodos, periodoAnterior } from './calc.js';

/** Casas que têm de declarar num período (ativas nesse mês, mesmo que arquivadas depois). */
function casasDoPeriodo(periodo) {
  return db.prepare(`
    SELECT c.*, co.nome AS concelho_nome
    FROM casas c JOIN concelhos co ON co.id = c.concelho_id
    WHERE (c.ativa_desde IS NULL OR c.ativa_desde = '' OR c.ativa_desde <= ?)
      AND (c.arquivada = 0 OR c.arquivada_em >= ?)
    ORDER BY c.codigo
  `).all(periodo, periodo + '-01');
}

export function estadoPrazo(estado, prazo, hoje, diasAviso) {
  if (estado === 'pago') return { nivel: 'ok', dias: null };
  if (!prazo) return { nivel: 'sem_prazo', dias: null };
  const dias = diasEntre(hoje, prazo);
  if (dias < 0) return { nivel: 'atraso', dias };
  if (dias <= diasAviso) return { nivel: 'aviso', dias };
  return { nivel: 'normal', dias };
}

/** Liquidação completa de um mês: concelhos → casas → reservas. */
export function liquidacao(periodo) {
  const cfg = getConfig();
  const diasAviso = Number(cfg.dias_aviso) || 7;
  const hoje = hojeISO();
  // meses anteriores ao início do controlo não geram atrasos
  const foraControlo = Boolean(cfg.periodo_inicial) && periodo < cfg.periodo_inicial;
  const prazoDe = (estado, prazo) => (foraControlo && estado !== 'pago' ? { nivel: 'fora', dias: null } : estadoPrazo(estado, prazo, hoje, diasAviso));

  const concelhos = db.prepare('SELECT * FROM concelhos ORDER BY ordem, nome').all();
  const porId = new Map(concelhos.map((c) => [c.id, { ...c, casas: [] }]));

  const casas = casasDoPeriodo(periodo);
  const casaPorCodigo = new Map();
  for (const c of casas) {
    const entry = { ...c, reservas: [], declaracao: null };
    casaPorCodigo.set(c.codigo, entry);
    porId.get(c.concelho_id)?.casas.push(entry);
  }

  // casas arquivadas fora do período mas com reservas neste mês
  const todasCasas = new Map(db.prepare('SELECT * FROM casas').all().map((c) => [c.codigo, c]));

  const reservas = db.prepare('SELECT * FROM reservas WHERE periodo = ? ORDER BY entrada').all(periodo);
  const semClassificacao = [];
  for (const r of reservas) {
    let casa = casaPorCodigo.get(r.codigo);
    if (!casa && todasCasas.has(r.codigo)) {
      const c = todasCasas.get(r.codigo);
      casa = { ...c, reservas: [], declaracao: null };
      casaPorCodigo.set(c.codigo, casa);
      porId.get(c.concelho_id)?.casas.push(casa);
    }
    if (!casa) { semClassificacao.push(r); continue; }
    const concelho = porId.get(casa.concelho_id);
    const contar = !r.excluida && (r.estado || 'OK').toUpperCase() === 'OK';
    casa.reservas.push({ ...r, contar, calc: calcularReserva(r, concelho) });
  }

  const decls = db.prepare('SELECT * FROM declaracoes WHERE periodo = ?').all(periodo);
  const declPorCasa = new Map(decls.map((d) => [d.casa_id, d]));

  const resultado = [];
  for (const co of porId.values()) {
    if (co.arquivado && co.casas.length === 0) continue;
    const prazo = prazoPeriodo(periodo, co.dia_limite);
    for (const casa of co.casas) {
      casa.totais = somar(casa.reservas.filter((r) => r.contar).map((r) => r.calc));
      casa.declaracao = declPorCasa.get(casa.id) || { estado: 'pendente' };
      casa.prazo = prazoDe(casa.declaracao.estado, prazo);
    }
    co.casas.sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    const totais = somar(co.casas.map((c) => c.totais));
    totais.reservas = co.casas.reduce((s, c) => s + c.totais.reservas, 0);
    const pagas = co.casas.filter((c) => c.declaracao.estado === 'pago').length;
    const declaradas = co.casas.filter((c) => c.declaracao.estado !== 'pendente').length;
    resultado.push({
      ...co,
      prazo,
      estado_prazo: prazoDe(pagas === co.casas.length && co.casas.length > 0 ? 'pago' : 'pendente', prazo),
      totais,
      n_casas: co.casas.length,
      pagas,
      declaradas,
    });
  }

  return { periodo, hoje, fora_controlo: foraControlo, concelhos: resultado, sem_classificacao: semClassificacao };
}

/** Alertas: todas as declarações por pagar desde o período inicial até ao mês passado. */
export function alertas() {
  const cfg = getConfig();
  const hoje = hojeISO();
  const ate = periodoAnterior(hoje.slice(0, 7));
  const de = cfg.periodo_inicial || ate;
  if (de > ate) return { hoje, itens: [] };

  const itens = [];
  for (const periodo of listaPeriodos(de, ate)) {
    const liq = liquidacao(periodo);
    for (const co of liq.concelhos) {
      const porPagar = co.casas.filter((c) => c.declaracao.estado !== 'pago');
      if (porPagar.length === 0) continue;
      itens.push({
        periodo,
        concelho_id: co.id,
        concelho: co.nome,
        cor: co.cor,
        link: co.link,
        prazo: co.prazo,
        nivel: co.estado_prazo.nivel,
        dias: co.estado_prazo.dias,
        por_pagar: porPagar.length,
        por_declarar: porPagar.filter((c) => c.declaracao.estado === 'pendente').length,
        n_casas: co.n_casas,
        valor: Math.round(porPagar.reduce((s, c) => s + c.totais.valor, 0) * 100) / 100,
      });
    }
  }
  const ordem = { atraso: 0, aviso: 1, sem_prazo: 2, normal: 3 };
  itens.sort((a, b) => ordem[a.nivel] - ordem[b.nivel] || (a.prazo || '9').localeCompare(b.prazo || '9'));
  return { hoje, itens };
}
