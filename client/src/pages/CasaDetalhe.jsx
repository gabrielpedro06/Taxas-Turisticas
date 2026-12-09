import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, PencilLine, CheckCircle2 } from 'lucide-react';
import { api } from '../api.js';
import { euro, num, data, nomePeriodo, mesAnterior, mesSeguinte } from '../util.js';
import { Estado, Erro, LinkCamara, Modal, Campo, PontoCor, ACarregar } from '../components/ui.jsx';
import DeclaracaoModal from '../components/DeclaracaoModal.jsx';
import { CasaForm } from './Casas.jsx';

function somar(reservas) {
  const t = { reservas: 0, total: 0, sujeitas: 0, isentas: 0, valor: 0 };
  for (const r of reservas) {
    if (!r.contar) continue;
    t.reservas++;
    t.total += r.calc.total;
    t.sujeitas += r.calc.sujeitas;
    t.isentas += r.calc.isentas;
    t.valor += r.calc.valor;
  }
  t.valor = Math.round(t.valor * 100) / 100;
  return t;
}

export default function CasaDetalhe() {
  const { id } = useParams();
  const [casa, setCasa] = useState(null);
  const [cfg, setCfg] = useState(null);
  const [concelhos, setConcelhos] = useState([]);
  const [erro, setErro] = useState('');
  const [editarCasa, setEditarCasa] = useState(false);
  const [decl, setDecl] = useState(null); // { periodo, totais, declaracao }
  const [reserva, setReserva] = useState(null);

  const carregar = useCallback(() => {
    Promise.all([api.get('/casas/' + id), api.get('/configuracoes'), api.get('/concelhos')])
      .then(([c, g, co]) => { setCasa(c); setCfg(g); setConcelhos(co); })
      .catch((e) => setErro(e.message));
  }, [id]);
  useEffect(carregar, [carregar]);

  const meses = useMemo(() => {
    if (!casa || !cfg) return [];
    const set = new Set(casa.reservas.map((r) => r.periodo));
    casa.declaracoes.forEach((d) => set.add(d.periodo));
    // todos os meses a declarar desde o período inicial até ao mês passado
    let p = [cfg.periodo_inicial, casa.ativa_desde].filter(Boolean).sort().pop();
    const fim = casa.arquivada ? casa.arquivada_em.slice(0, 7) : mesAnterior();
    for (let i = 0; p && p <= fim && i < 240; i++, p = mesSeguinte(p)) set.add(p);
    return [...set].sort().reverse().map((periodo) => {
      const res = casa.reservas.filter((r) => r.periodo === periodo);
      return {
        periodo,
        reservas: res,
        totais: somar(res),
        declaracao: casa.declaracoes.find((d) => d.periodo === periodo) || { estado: 'pendente' },
      };
    });
  }, [casa, cfg]);

  if (erro) return <Erro msg={erro} />;
  if (!casa) return <ACarregar />;

  const atual = meses.find((m) => m.periodo === mesAnterior());

  return (
    <>
      <Link className="voltar" to="/casas"><ArrowLeft size={16} />Casas</Link>
      <header className="topo">
        <div>
          <h1>{casa.nome} {casa.arquivada ? <span className="badge b-arquivada">Arquivada em {data(casa.arquivada_em)}</span> : null}</h1>
          <p className="cabecalho-casa">
            <span className="mono">{casa.codigo}</span> · {casa.localidade} · <PontoCor cor={casa.concelho_cor} /> {casa.concelho_nome}
          </p>
          {casa.notas && <p className="pequeno">{casa.notas}</p>}
        </div>
        <div className="topo-acoes">
          <LinkCamara link={casa.concelho.link} />
          <button className="btn" onClick={() => setEditarCasa(true)}>Editar casa</button>
        </div>
      </header>

      {atual && (
        <section className="cartao destaque">
          <div className="destaque-linha">
            <div>
              <small className="muted">Mês a declarar agora</small>
              <h2>{nomePeriodo(atual.periodo)}</h2>
            </div>
            <div><small className="muted">Reservas</small><strong>{atual.totais.reservas}</strong></div>
            <div><small className="muted">Dormidas sujeitas</small><strong>{num(atual.totais.sujeitas)}</strong></div>
            <div><small className="muted">Valor</small><strong>{euro(atual.totais.valor)}</strong></div>
            <div><Estado estado={atual.declaracao.estado} /></div>
            <button className="btn btn-primario" onClick={() => setDecl(atual)}>
              <CheckCircle2 size={16} />{atual.declaracao.estado === 'pago' ? 'Editar pagamento' : 'Marcar pago'}
            </button>
          </div>
        </section>
      )}

      <section>
        <h2>Histórico por mês</h2>
        <div className="cartao sem-pad">
          <table className="tabela">
            <thead>
              <tr><th>Mês</th><th className="n">Reservas</th><th className="n">Total dormidas</th><th className="n">Sujeitas</th><th className="n">Isentas</th><th className="n">Valor calculado</th><th>Estado</th><th className="n">Valor pago</th><th>Referência</th><th></th></tr>
            </thead>
            <tbody>
              {meses.map((m) => (
                <tr key={m.periodo}>
                  <td><Link to={`/liquidacao/${m.periodo}#c${casa.concelho_id}`}>{nomePeriodo(m.periodo)}</Link></td>
                  <td className="n">{m.totais.reservas}</td>
                  <td className="n">{num(m.totais.total)}</td>
                  <td className="n">{num(m.totais.sujeitas)}</td>
                  <td className="n">{num(m.totais.isentas)}</td>
                  <td className="n">{euro(m.totais.valor)}</td>
                  <td><Estado estado={m.declaracao.estado} /></td>
                  <td className="n">{m.declaracao.valor_pago != null ? euro(m.declaracao.valor_pago) : ''}</td>
                  <td>{m.declaracao.referencia}</td>
                  <td className="n"><button className="btn btn-pequeno" onClick={() => setDecl(m)}>Editar</button></td>
                </tr>
              ))}
              {meses.length === 0 && <tr><td colSpan={10} className="muted">Sem histórico.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>Reservas ({casa.reservas.length})</h2>
        <div className="cartao sem-pad">
          <table className="tabela compacta">
            <thead>
              <tr><th>Reserva</th><th>Mês</th><th>Entrada</th><th>Saída</th><th className="n">Noites</th><th className="n">Adultos</th><th className="n">Crianças</th><th className="n">Sujeitas</th><th className="n">Valor</th><th>Estado</th><th></th></tr>
            </thead>
            <tbody>
              {casa.reservas.map((r) => (
                <tr key={r.id} className={r.contar ? '' : 'riscada'}>
                  <td>{r.numero}{r.editada ? <PencilLine size={13} className="editada" aria-label="Corrigida à mão" /> : null}</td>
                  <td>{nomePeriodo(r.periodo)}</td>
                  <td>{data(r.entrada)}</td><td>{data(r.saida)}</td>
                  <td className="n">{r.noites}</td><td className="n">{r.calc.assumido_pax ? <span className="aviso-pax" title="Adultos/Crianças vazios no ficheiro: assumido Pax como adultos. Edita a reserva para corrigir."><AlertTriangle size={13} /> {r.calc.adultos}</span> : r.adultos}</td><td className="n">{r.criancas}</td>
                  <td className="n">{r.calc.sujeitas}</td><td className="n">{euro(r.calc.valor)}</td>
                  <td>{r.excluida ? <span className="badge b-arquivada">Excluída</span> : r.estado}</td>
                  <td className="n"><button className="btn btn-pequeno" onClick={() => setReserva(r)}>Editar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <CasaForm aberto={editarCasa} casa={casa} concelhos={concelhos} onFechar={() => setEditarCasa(false)} onGravado={carregar} />
      <DeclaracaoModal
        aberto={!!decl}
        casa={casa}
        periodo={decl?.periodo}
        totais={decl?.totais}
        declaracao={decl?.declaracao}
        onFechar={() => setDecl(null)}
        onGravado={carregar}
      />
      <ReservaModal reserva={reserva} onFechar={() => setReserva(null)} onGravado={carregar} />
    </>
  );
}

export function ReservaModal({ reserva, onFechar, onGravado }) {
  const [f, setF] = useState({});
  const [erro, setErro] = useState('');
  useEffect(() => {
    if (reserva) {
      setErro('');
      setF({
        codigo: reserva.codigo, entrada: reserva.entrada, saida: reserva.saida, noites: reserva.noites,
        adultos: reserva.adultos, criancas: reserva.criancas, bebes: reserva.bebes,
        excluida: !!reserva.excluida, motivo_exclusao: reserva.motivo_exclusao || '',
      });
    }
  }, [reserva]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function gravar(e) {
    e.preventDefault();
    try {
      await api.put('/reservas/' + reserva.id, f);
      onGravado(); onFechar();
    } catch (err) { setErro(err.message); }
  }

  return (
    <Modal aberto={!!reserva} onFechar={onFechar} titulo={'Reserva ' + (reserva?.numero || '')}>
      <form onSubmit={gravar}>
        <p className="muted pequeno">Uma reserva corrigida à mão não é substituída quando voltares a importar o ficheiro (só o estado é atualizado).</p>
        <div className="grelha-2">
          <Campo label="N/Ref (casa)"><input value={f.codigo || ''} onChange={set('codigo')} /></Campo>
          <Campo label="Noites"><input type="number" min="0" value={f.noites ?? ''} onChange={set('noites')} /></Campo>
          <Campo label="Entrada" ajuda="Define o mês da declaração"><input type="date" value={f.entrada || ''} onChange={set('entrada')} /></Campo>
          <Campo label="Saída"><input type="date" value={f.saida || ''} onChange={set('saida')} /></Campo>
          <Campo label="Adultos"><input type="number" min="0" value={f.adultos ?? ''} onChange={set('adultos')} /></Campo>
          <Campo label="Crianças"><input type="number" min="0" value={f.criancas ?? ''} onChange={set('criancas')} /></Campo>
        </div>
        <label className="check">
          <input type="checkbox" checked={!!f.excluida} onChange={set('excluida')} /> Excluir esta reserva das contas
        </label>
        {f.excluida && <Campo label="Motivo"><input value={f.motivo_exclusao} onChange={set('motivo_exclusao')} placeholder="Ex.: cancelada, duplicada…" /></Campo>}
        <Erro msg={erro} />
        <div className="acoes">
          <span className="espaco" />
          <button type="button" className="btn" onClick={onFechar}>Cancelar</button>
          <button className="btn btn-primario">Gravar</button>
        </div>
      </form>
    </Modal>
  );
}
