// Regras de cálculo da taxa turística.
// Regra geral (confirmada):
//   - Crianças não pagam em nenhum concelho (Crianças × noites = isentas).
//   - Bebés não entram no Pax nem nas contas.
//   - Cada adulto paga até ao limite de noites do concelho.
//   - O valor é calculado noite a noite com a tarifa da época dessa noite.
//   - Uma noite com tarifa 0 (ex.: Albufeira em época baixa) não é sujeita.
//   - A reserva conta para o mês de entrada.

export function normalizarCodigo(v) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/ /g, '').replace(/\s+/g, '').toUpperCase();
}

export function addDias(iso, n) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function diasEntre(a, b) {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}

export function eEpocaAlta(iso, concelho) {
  const md = iso.slice(5, 10);
  const { inicio_alta: ini, fim_alta: fim } = concelho;
  return ini <= fim ? md >= ini && md <= fim : md >= ini || md <= fim;
}

export function tarifaNoite(iso, concelho) {
  return eEpocaAlta(iso, concelho) ? Number(concelho.tarifa_alta) : Number(concelho.tarifa_baixa);
}

const r2 = (n) => Math.round(n * 100) / 100;

/** Calcula uma reserva. Devolve dormidas e valor. */
export function calcularReserva(res, concelho) {
  const noites = Math.max(0, Number(res.noites) || 0);
  let adultos = Math.max(0, Number(res.adultos) || 0);
  const criancas = Math.max(0, Number(res.criancas) || 0);
  // Algumas linhas do ficheiro vêm com Adult/Children vazios e só o Pax preenchido:
  // nesse caso assume-se que todo o Pax são adultos (e a reserva fica sinalizada).
  const paxFicheiro = Math.max(0, Number(res.pax) || 0);
  const assumidoPax = adultos + criancas === 0 && paxFicheiro > 0;
  if (assumidoPax) adultos = paxFicheiro;
  const pax = adultos + criancas;
  const limite = Number(concelho?.limite_noites) || 0;
  const noitesMax = limite > 0 ? Math.min(noites, limite) : noites;

  let noitesSujeitas = 0; // noites dentro do limite e com tarifa > 0
  let valor = 0;
  if (concelho) {
    for (let i = 0; i < noitesMax; i++) {
      const t = tarifaNoite(addDias(res.entrada, i), concelho);
      if (t > 0) {
        noitesSujeitas++;
        valor += adultos * t;
      }
    }
  }

  const total = pax * noites;
  const sujeitas = adultos * noitesSujeitas;
  const isentasCriancas = criancas * noites;
  const isentasLimite = adultos * (noites - noitesMax);
  const isentasEpoca = adultos * (noitesMax - noitesSujeitas);

  return {
    noites,
    noites_max: noitesMax,
    pax,
    adultos,
    assumido_pax: assumidoPax,
    total,
    sujeitas,
    isentas_criancas: isentasCriancas,
    isentas_limite: isentasLimite,
    isentas_epoca: isentasEpoca,
    isentas: total - sujeitas,
    valor: r2(valor),
  };
}

export function somar(lista) {
  const z = { reservas: 0, total: 0, sujeitas: 0, isentas: 0, isentas_criancas: 0, isentas_limite: 0, isentas_epoca: 0, valor: 0 };
  for (const c of lista) {
    z.reservas++;
    for (const k of ['total', 'sujeitas', 'isentas', 'isentas_criancas', 'isentas_limite', 'isentas_epoca', 'valor']) z[k] += c[k];
  }
  z.valor = r2(z.valor);
  return z;
}

/** Prazo da declaração de um período (YYYY-MM): dia X do mês seguinte. */
export function prazoPeriodo(periodo, diaLimite) {
  if (!diaLimite) return null;
  const [a, m] = periodo.split('-').map(Number);
  const ano = m === 12 ? a + 1 : a;
  const mes = m === 12 ? 1 : m + 1;
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const dia = Math.min(Number(diaLimite), ultimo);
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

export function periodoAnterior(iso) {
  const [a, m] = iso.split('-').map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
}

export function listaPeriodos(de, ate) {
  const out = [];
  let [a, m] = de.split('-').map(Number);
  const [a2, m2] = ate.split('-').map(Number);
  while (a < a2 || (a === a2 && m <= m2)) {
    out.push(`${a}-${String(m).padStart(2, '0')}`);
    m++;
    if (m > 12) { m = 1; a++; }
  }
  return out;
}

// Data de hoje em Portugal (os servidores na nuvem correm em UTC).
const FMT_LISBOA = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' });
export function hojeISO() {
  return FMT_LISBOA.format(new Date()); // YYYY-MM-DD
}
