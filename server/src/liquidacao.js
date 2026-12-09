import { sql, getConfig } from './db.js';
import { calcularReserva, somar, prazoPeriodo, hojeISO, diasEntre, listaPeriodos, periodoAnterior } from './calc.js';

export function estadoPrazo(estado, prazo, hoje, diasAviso) {
  if (estado === 'pago') return { nivel: 'ok', dias: null };
  if (!prazo) return { nivel: 'sem_prazo', dias: null };
  const dias = diasEntre(hoje, prazo);
  if (dias < 0) return { nivel: 'atraso', dias };
  if (dias <= diasAviso) return { nivel: 'aviso', dias };
  return { nivel: 'normal', dias };
}

/** Lê de uma vez tudo o que é preciso para os meses entre `de` e `ate`. */
async function carregarDados(de, ate) {
  const [cfg, concelhos, casas, reservas, declaracoes] = await Promise.all([
    getConfig(),
    sql`SELECT * FROM concelhos ORDER BY ordem, nome`,
    sql`SELECT * FROM casas ORDER BY codigo`,
    sql`SELECT * FROM reservas WHERE periodo BETWEEN ${de} AND ${ate} ORDER BY entrada`,
    sql`SELECT * FROM declaracoes WHERE periodo BETWEEN ${de} AND ${ate}`,
  ]);
  return { cfg, concelhos, casas, reservas, declaracoes };
}

/** Casa tem de declarar o mês se já estava ativa e ainda não tinha sido arquivada. */
function casaAtivaNoPeriodo(c, periodo) {
  const desde = !c.ativa_desde || c.ativa_desde <= periodo;
  const naoArquivada = !c.arquivada || (c.arquivada_em || '') >= periodo + '-01';
  return desde && naoArquivada;
}

/** Monta a liquidação de um mês (concelhos → casas → reservas) a partir dos dados carregados. */
function montar(periodo, d) {
  const { cfg } = d;
  const diasAviso = Number(cfg.dias_aviso) || 7;
  const hoje = hojeISO();
  // meses anteriores ao início do controlo não geram atrasos
  const foraControlo = Boolean(cfg.periodo_inicial) && periodo < cfg.periodo_inicial;
  const prazoDe = (estado, prazo) =>
    foraControlo && estado !== 'pago' ? { nivel: 'fora', dias: null } : estadoPrazo(estado, prazo, hoje, diasAviso);

  const porId = new Map(d.concelhos.map((c) => [c.id, { ...c, casas: [] }]));
  const casaPorCodigo = new Map();
  const todasCasas = new Map(d.casas.map((c) => [c.codigo, c]));

  for (const c of d.casas) {
    if (!casaAtivaNoPeriodo(c, periodo)) continue;
    const entry = { ...c, reservas: [], declaracao: null };
    casaPorCodigo.set(c.codigo, entry);
    porId.get(c.concelho_id)?.casas.push(entry);
  }

  const semClassificacao = [];
  for (const r of d.reservas) {
    if (r.periodo !== periodo) continue;
    let casa = casaPorCodigo.get(r.codigo);
    if (!casa && todasCasas.has(r.codigo)) {
      // casa arquivada antes deste mês mas com reservas nele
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

  const declPorCasa = new Map(d.declaracoes.filter((x) => x.periodo === periodo).map((x) => [x.casa_id, x]));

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

export async function liquidacao(periodo) {
  return montar(periodo, await carregarDados(periodo, periodo));
}

/** Alertas: todas as declarações por pagar desde o período inicial até ao mês passado. */
export async function alertas() {
  const cfg = await getConfig();
  const hoje = hojeISO();
  const ate = periodoAnterior(hoje.slice(0, 7));
  const de = cfg.periodo_inicial || ate;
  if (de > ate) return { hoje, itens: [] };

  const dados = await carregarDados(de, ate);
  const itens = [];
  for (const periodo of listaPeriodos(de, ate)) {
    const liq = montar(periodo, dados);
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
