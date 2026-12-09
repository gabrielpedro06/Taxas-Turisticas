import { Fragment, useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Download, ChevronRight, AlertTriangle, PencilLine, CheckCheck, FileCheck2, Undo2, ArrowRight } from 'lucide-react';
import { api } from '../api.js';
import { euro, num, data, mesAnterior, nomePeriodo, hoje } from '../util.js';
import { Estado, Prazo, SeletorPeriodo, LinkCamara, Erro, PontoCor, ACarregar } from '../components/ui.jsx';
import DeclaracaoModal from '../components/DeclaracaoModal.jsx';

export default function Liquidacao() {
  const { periodo = mesAnterior() } = useParams();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const [liq, setLiq] = useState(null);
  const [erro, setErro] = useState('');
  const [aberta, setAberta] = useState(null); // casa id com detalhe aberto
  const [editar, setEditar] = useState(null); // { casa }
  const [selecao, setSelecao] = useState(new Set());

  const carregar = useCallback(() => {
    api.get('/liquidacao/' + periodo).then(setLiq).catch((e) => setErro(e.message));
  }, [periodo]);

  useEffect(() => { setLiq(null); setSelecao(new Set()); carregar(); }, [carregar]);

  useEffect(() => {
    if (liq && hash) document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' });
  }, [liq, hash]);

  async function lote(casaIds, estado) {
    try {
      await api.post('/declaracoes/lote', { periodo, casa_ids: casaIds, estado, data: hoje() });
      setSelecao(new Set());
      carregar();
    } catch (e) { setErro(e.message); }
  }

  const alternar = (id) => {
    const s = new Set(selecao);
    s.has(id) ? s.delete(id) : s.add(id);
    setSelecao(s);
  };

  if (!liq) return <>{erro ? <Erro msg={erro} /> : <ACarregar />}</>;

  return (
    <>
      <header className="topo">
        <div>
          <h1>Liquidação mensal</h1>
          <p className="muted">Uma declaração por casa e por mês (todas as reservas somadas). Casas sem reservas declaram-se a zeros.</p>
        </div>
        <div className="topo-acoes">
          <SeletorPeriodo periodo={periodo} onChange={(p) => navigate('/liquidacao/' + p)} />
          <button className="btn" onClick={() => api.descarregar(`/exportar/${periodo}`, `LIQUIDACOES_PT_${periodo.replace('-', '_')}.xlsx`).catch((e) => setErro(e.message))}><Download size={16} />Exportar Excel</button>
        </div>
      </header>
      <Erro msg={erro} />
      {liq.fora_controlo && (
        <div className="cartao pequeno muted">Este mês é anterior ao início do controlo (ver <Link to="/configuracoes">Configurações</Link>): não gera alertas nem atrasos.</div>
      )}

      {selecao.size > 0 && (
        <div className="barra-selecao">
          <strong>{selecao.size} casa(s) selecionada(s)</strong>
          <button className="btn" onClick={() => lote([...selecao], 'declarado')}><FileCheck2 size={15} />Marcar declaradas</button>
          <button className="btn btn-primario" onClick={() => lote([...selecao], 'pago')}><CheckCheck size={15} />Marcar pagas (valor calculado)</button>
          <button className="btn" onClick={() => lote([...selecao], 'pendente')}><Undo2 size={15} />Voltar a por declarar</button>
          <button className="btn-texto" onClick={() => setSelecao(new Set())}>Limpar</button>
        </div>
      )}

      {liq.concelhos.map((co) => {
        const todasSel = co.casas.length > 0 && co.casas.every((c) => selecao.has(c.id));
        return (
          <section key={co.id} id={'c' + co.id} className="cartao concelho">
            <header className="concelho-topo">
              <div className="concelho-titulo">
                <h2><PontoCor cor={co.cor} />{co.nome}</h2>
                <div className="muted pequeno">
                  Limite {co.limite_noites || '∞'} noites · alta {euro(co.tarifa_alta)} · baixa {euro(co.tarifa_baixa)}
                  {co.prazo ? <> · prazo <strong>{data(co.prazo)}</strong></> : <> · <Link to="/concelhos">definir prazo</Link></>}
                  {co.contacto && <> · {co.contacto}</>}
                </div>
              </div>
              <div className="concelho-resumo">
                <div><small>Dormidas sujeitas</small><strong>{num(co.totais.sujeitas)}</strong></div>
                <div><small>Isentas</small><strong>{num(co.totais.isentas)}</strong></div>
                <div><small>Valor</small><strong>{euro(co.totais.valor)}</strong></div>
                <div><small>Pagas</small><strong>{co.pagas}/{co.n_casas}</strong></div>
              </div>
              <div className="concelho-acoes">
                <Prazo {...co.estado_prazo} />
                <LinkCamara link={co.link} />
              </div>
            </header>

            <table className="tabela">
              <thead>
                <tr>
                  <th className="col-check">
                    <input
                      type="checkbox"
                      checked={todasSel}
                      onChange={() => {
                        const s = new Set(selecao);
                        co.casas.forEach((c) => (todasSel ? s.delete(c.id) : s.add(c.id)));
                        setSelecao(s);
                      }}
                      aria-label="Selecionar todas"
                    />
                  </th>
                  <th>OBJ</th>
                  <th>Casa</th>
                  <th className="n">Reservas</th>
                  <th className="n">Total dormidas</th>
                  <th className="n">Sujeitas</th>
                  <th className="n">Isentas</th>
                  <th className="n">Valor</th>
                  <th>Estado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {co.casas.map((c) => (
                  <Fragment key={c.id}>
                    <tr className={'linha-casa' + (c.totais.reservas === 0 ? ' zero' : '') + (aberta === c.id ? ' aberta' : '')} onClick={() => setAberta(aberta === c.id ? null : c.id)}>
                      <td className="col-check" onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" checked={selecao.has(c.id)} onChange={() => alternar(c.id)} aria-label={'Selecionar ' + c.nome} />
                      </td>
                      <td className="mono"><ChevronRight size={15} className="chevron" />{c.codigo}</td>
                      <td>
                        <span className="nome-casa">{c.nome}</span>
                        {c.arquivada ? <span className="badge b-arquivada">Arquivada</span> : null}
                        <div className="muted pequeno">{c.localidade}</div>
                      </td>
                      <td className="n">{c.totais.reservas}</td>
                      <td className="n">{num(c.totais.total)}</td>
                      <td className="n"><strong>{num(c.totais.sujeitas)}</strong></td>
                      <td className="n">{num(c.totais.isentas)}</td>
                      <td className="n"><strong>{euro(c.totais.valor)}</strong></td>
                      <td>
                        <Estado estado={c.declaracao.estado} />
                        {c.declaracao.estado === 'pago' && (
                          <div className="muted pequeno">{data(c.declaracao.data_pagamento)} · {euro(c.declaracao.valor_pago)}</div>
                        )}
                      </td>
                      <td className="n" onClick={(e) => e.stopPropagation()}>
                        <button className="btn btn-pequeno" onClick={() => setEditar({ casa: c })}>
                          {c.declaracao.estado === 'pago' ? 'Editar' : 'Marcar pago'}
                        </button>
                      </td>
                    </tr>
                    {aberta === c.id && (
                      <tr className="detalhe">
                        <td colSpan={10}>
                          <DetalheReservas casa={c} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
                {co.casas.length === 0 && (
                  <tr><td colSpan={10} className="muted">Sem casas neste concelho para este mês.</td></tr>
                )}
              </tbody>
            </table>
          </section>
        );
      })}

      {liq.sem_classificacao.length > 0 && (
        <section className="cartao">
          <h2>Sem classificação ({liq.sem_classificacao.length})</h2>
          <p className="muted pequeno">
            Reservas de {nomePeriodo(periodo)} cujo N/Ref não corresponde a nenhuma casa. Se alguma devia contar,
            adiciona a casa em <Link to="/casas">Casas</Link> e ela passa a aparecer aqui automaticamente.
          </p>
          <details>
            <summary>Ver lista</summary>
            <table className="tabela compacta">
              <thead><tr><th>N/Ref</th><th>Reserva</th><th>Entrada</th><th className="n">Noites</th><th className="n">Pax</th></tr></thead>
              <tbody>
                {liq.sem_classificacao.map((r) => (
                  <tr key={r.id}><td className="mono">{r.codigo}</td><td>{r.numero}</td><td>{data(r.entrada)}</td><td className="n">{r.noites}</td><td className="n">{r.pax}</td></tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>
      )}

      <DeclaracaoModal
        aberto={!!editar}
        casa={editar?.casa}
        periodo={periodo}
        totais={editar?.casa.totais}
        declaracao={editar?.casa.declaracao}
        onFechar={() => setEditar(null)}
        onGravado={carregar}
      />
    </>
  );
}

function DetalheReservas({ casa }) {
  if (!casa.reservas.length) {
    return <p className="muted pequeno">Sem reservas neste mês — declarar a zeros.</p>;
  }
  return (
    <>
      <table className="tabela compacta">
        <thead>
          <tr>
            <th>Reserva</th><th>Entrada</th><th>Saída</th>
            <th className="n">Noites</th><th className="n">Noites máx</th>
            <th className="n">Adultos</th><th className="n">Crianças</th>
            <th className="n">Total</th><th className="n">Sujeitas</th>
            <th className="n">Isentas crianças</th><th className="n">Isentas &gt; limite</th><th className="n">Isentas época</th>
            <th className="n">Valor</th>
          </tr>
        </thead>
        <tbody>
          {casa.reservas.map((r) => (
            <tr key={r.id} className={r.contar ? '' : 'riscada'} title={r.contar ? '' : r.motivo_exclusao || 'Não conta (estado ' + r.estado + ')'}>
              <td>{r.numero}{r.editada ? <PencilLine size={13} className="editada" aria-label="Corrigida à mão" /> : null}</td>
              <td>{data(r.entrada)}</td><td>{data(r.saida)}</td>
              <td className="n">{r.calc.noites}</td><td className="n">{r.calc.noites_max}</td>
              <td className="n">{r.calc.assumido_pax ? <span className="aviso-pax" title="Adultos/Crianças vazios no ficheiro: assumido Pax como adultos. Edita a reserva para corrigir."><AlertTriangle size={13} /> {r.calc.adultos}</span> : r.adultos}</td><td className="n">{r.criancas}</td>
              <td className="n">{r.calc.total}</td><td className="n"><strong>{r.calc.sujeitas}</strong></td>
              <td className="n">{r.calc.isentas_criancas}</td><td className="n">{r.calc.isentas_limite}</td><td className="n">{r.calc.isentas_epoca}</td>
              <td className="n">{euro(r.calc.valor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Link className="pequeno" to={'/casas/' + casa.id}>Ficha da casa e editar reservas <ArrowRight size={13} style={{ verticalAlign: -2 }} /></Link>
    </>
  );
}
