import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Euro, CheckCircle2, AlertTriangle, CalendarClock, Clock, ArrowRight, PartyPopper } from 'lucide-react';
import { api } from '../api.js';
import { euro, num, nomePeriodo, data, mesAnterior } from '../util.js';
import { Prazo, PontoCor, LinkCamara, Erro, ACarregar } from '../components/ui.jsx';

export default function Painel() {
  const periodo = mesAnterior();
  const [alertas, setAlertas] = useState(null);
  const [liq, setLiq] = useState(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    Promise.all([api.get('/alertas'), api.get('/liquidacao/' + periodo)])
      .then(([a, l]) => { setAlertas(a); setLiq(l); })
      .catch((e) => setErro(e.message));
  }, [periodo]);

  if (erro) return <Erro msg={erro} />;
  if (!alertas || !liq) return <ACarregar />;

  const urgentes = alertas.itens.filter((i) => i.nivel === 'atraso' || i.nivel === 'aviso');
  const outros = alertas.itens.filter((i) => i.nivel !== 'atraso' && i.nivel !== 'aviso');
  const emAtraso = alertas.itens.filter((i) => i.nivel === 'atraso').length;

  const totalValor = liq.concelhos.reduce((s, c) => s + c.totais.valor, 0);
  const totalCasas = liq.concelhos.reduce((s, c) => s + c.n_casas, 0);
  const totalPagas = liq.concelhos.reduce((s, c) => s + c.pagas, 0);
  const totalReservas = liq.concelhos.reduce((s, c) => s + c.totais.reservas, 0);
  const proximo = alertas.itens
    .filter((i) => i.prazo && i.dias !== null && i.dias >= 0)
    .sort((a, b) => a.dias - b.dias)[0];

  return (
    <>
      <header className="topo">
        <div>
          <h1>Painel</h1>
          <p className="muted">Hoje é {data(alertas.hoje)} · mês a declarar: <strong>{nomePeriodo(periodo)}</strong></p>
        </div>
        <Link className="btn btn-primario" to={'/liquidacao/' + periodo}>Abrir liquidação <ArrowRight size={16} /></Link>
      </header>

      <div className="kpis">
        <div className="kpi">
          <div className="kpi-topo">Valor a pagar · {nomePeriodo(periodo)}<span className="kpi-icone"><Euro size={17} /></span></div>
          <div className="kpi-valor">{euro(totalValor)}</div>
          <div className="kpi-sub">{num(totalReservas)} reservas nas nossas casas</div>
        </div>
        <div className="kpi">
          <div className="kpi-topo">Casas pagas<span className="kpi-icone verde"><CheckCircle2 size={17} /></span></div>
          <div className="kpi-valor">{totalPagas}<span className="muted" style={{ fontSize: 16, fontWeight: 500 }}> / {totalCasas}</span></div>
          <div className="barra"><span style={{ width: (totalCasas ? (totalPagas / totalCasas) * 100 : 0) + '%' }} /></div>
        </div>
        <div className="kpi">
          <div className="kpi-topo">Declarações em atraso<span className={'kpi-icone ' + (emAtraso ? 'vermelho' : 'verde')}><AlertTriangle size={17} /></span></div>
          <div className="kpi-valor">{emAtraso}</div>
          <div className="kpi-sub">{emAtraso ? 'concelho(s) fora do prazo' : 'tudo dentro do prazo'}</div>
        </div>
        <div className="kpi">
          <div className="kpi-topo">Próximo prazo<span className="kpi-icone amarelo"><CalendarClock size={17} /></span></div>
          <div className="kpi-valor">{proximo ? data(proximo.prazo).slice(0, 5) : '—'}</div>
          <div className="kpi-sub">{proximo ? `${proximo.concelho} · ${proximo.dias === 0 ? 'hoje' : `faltam ${proximo.dias} dias`}` : 'nada pendente'}</div>
        </div>
      </div>

      <section>
        <div className="titulo-secao"><h2>Alertas de prazo</h2></div>
        {urgentes.length === 0 ? (
          <div className="cartao vazio"><PartyPopper size={18} /> Nenhuma declaração em atraso ou perto do prazo.</div>
        ) : (
          <div className="lista-alertas">
            {urgentes.map((a) => <LinhaAlerta key={a.periodo + a.concelho_id} a={a} />)}
          </div>
        )}
        {outros.length > 0 && (
          <details className="mais">
            <summary>Outras pendentes, ainda com tempo ({outros.length})</summary>
            <div className="lista-alertas">
              {outros.map((a) => <LinhaAlerta key={a.periodo + a.concelho_id} a={a} />)}
            </div>
          </details>
        )}
      </section>

      <section>
        <div className="titulo-secao">
          <h2>{nomePeriodo(periodo)} por concelho</h2>
        </div>
        <div className="grelha-cartoes">
          {liq.concelhos.map((co) => {
            const pct = co.n_casas ? Math.round((co.pagas / co.n_casas) * 100) : 0;
            return (
              <Link key={co.id} to={`/liquidacao/${periodo}#c${co.id}`} className="cartao cartao-concelho">
                <div className="cc-topo">
                  <span className="cc-nome"><PontoCor cor={co.cor} />{co.nome}</span>
                  <Prazo {...co.estado_prazo} />
                </div>
                <div className="cc-valor">{euro(co.totais.valor)}</div>
                <div className="muted pequeno">{num(co.totais.sujeitas)} dormidas sujeitas · {co.totais.reservas} reservas</div>
                <div className="barra"><span style={{ width: pct + '%' }} /></div>
                <div className="pequeno muted">{co.pagas} de {co.n_casas} casas pagas{co.prazo ? ` · prazo ${data(co.prazo)}` : ''}</div>
              </Link>
            );
          })}
        </div>
        {liq.sem_classificacao.length > 0 && (
          <p className="muted pequeno" style={{ marginTop: 12 }}>
            {liq.sem_classificacao.length} reservas deste mês não correspondem a nenhuma casa (outras zonas). <Link to="/importar">Ver</Link>
          </p>
        )}
      </section>
    </>
  );
}

function LinhaAlerta({ a }) {
  const Icone = a.nivel === 'atraso' ? AlertTriangle : Clock;
  return (
    <div className={'alerta alerta-' + a.nivel}>
      <span className="alerta-icone"><Icone size={19} /></span>
      <div className="alerta-texto">
        <div><PontoCor cor={a.cor} /> <strong>{a.concelho}</strong> <span className="muted">· {nomePeriodo(a.periodo)}</span></div>
        <div className="pequeno">
          {a.por_pagar} de {a.n_casas} casas por pagar ({a.por_declarar} por declarar) · {euro(a.valor)}
          {a.prazo && <> · prazo {data(a.prazo)}</>}
        </div>
      </div>
      <Prazo nivel={a.nivel} dias={a.dias} />
      <LinkCamara link={a.link} texto="Câmara" />
      <Link className="btn" to={`/liquidacao/${a.periodo}#c${a.concelho_id}`}>Ver</Link>
    </div>
  );
}
