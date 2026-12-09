import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Sparkles, CalendarRange } from 'lucide-react';
import { api } from '../api.js';
import { Campo, Erro, ACarregar } from '../components/ui.jsx';
import { TEMAS, DESCRICAO_AUTO, temaAutomatico, useTema } from '../tema.jsx';

function MiniTema({ m }) {
  return (
    <div className="mini" style={{ background: m.fundo }}>
      <div className="mini-lado" style={{ background: m.lado, color: m.ladoTxt, borderRight: '1px solid rgba(0,0,0,.06)' }}>
        <span /><span /><span /><span />
      </div>
      <div className="mini-corpo">
        <div className="mini-cartao" style={{ background: m.cartao, boxShadow: '0 1px 2px rgba(0,0,0,.08)' }} />
        <div className="mini-botao" style={{ background: m.botao }} />
      </div>
    </div>
  );
}

function Aparencia() {
  const { escolha, ativo, animacoes, reduzir, setTema, setAnimacoes } = useTema();
  const mini = (id) => TEMAS.find((t) => t.id === id).mini;
  const nomeAuto = TEMAS.find((t) => t.id === temaAutomatico())?.nome;

  const cartao = (t) => (
    <button key={t.id} type="button" role="radio" aria-checked={escolha === t.id}
      className={'cartao-tema' + (escolha === t.id ? ' ativo' : '')} onClick={() => setTema(t.id)}>
      <MiniTema m={t.mini} />
      <span className="cartao-tema-nome">
        {t.nome}
        {t.animado && <small><Sparkles size={12} />animado</small>}
      </span>
    </button>
  );

  return (
    <section id="aparencia" className="cartao">
      <h2>Aparência</h2>
      <p className="muted pequeno" style={{ marginTop: -4 }}>
        O tema fica guardado na tua conta e acompanha-te em qualquer computador.
      </p>
      <div role="radiogroup" aria-label="Tema">
        <h3 className="titulo-grupo-temas">Cores</h3>
        <div className="grelha-temas">
          <button type="button" role="radio" aria-checked={escolha === 'auto'} className={'cartao-tema' + (escolha === 'auto' ? ' ativo' : '')} onClick={() => setTema('auto')}>
            <div className="mini mini-auto">
              <MiniTema m={mini('primavera')} /><MiniTema m={mini('verao')} /><MiniTema m={mini('halloween')} /><MiniTema m={mini('natal')} />
            </div>
            <span className="cartao-tema-nome">Automático <small><CalendarRange size={12} />agora: {nomeAuto}</small></span>
          </button>
          {TEMAS.filter((t) => !t.animado).map(cartao)}
        </div>
        <h3 className="titulo-grupo-temas">Animados, com bonecos</h3>
        <div className="grelha-temas">{TEMAS.filter((t) => t.animado).map(cartao)}</div>
      </div>
      <p className="muted pequeno">Automático: {DESCRICAO_AUTO} Tema ativo: <strong>{TEMAS.find((t) => t.id === ativo)?.nome}</strong>.</p>
      <label className="interruptor">
        <input type="checkbox" checked={animacoes} onChange={(e) => setAnimacoes(e.target.checked)} />
        Animações (neve, pétalas, morcegos, estrelas…)
      </label>
      {reduzir && <p className="muted pequeno">O teu sistema está configurado para reduzir movimento, por isso as animações ficam desligadas.</p>}
    </section>
  );
}

export default function Configuracoes() {
  const [f, setF] = useState(null);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState(false);
  const { hash } = useLocation();

  useEffect(() => { api.get('/configuracoes').then(setF).catch((e) => setErro(e.message)); }, []);
  useEffect(() => {
    if (hash) document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' });
  }, [hash, f]);

  async function gravar(e) {
    e.preventDefault();
    setErro('');
    try {
      setF(await api.put('/configuracoes', { dias_aviso: f.dias_aviso, periodo_inicial: f.periodo_inicial }));
      setOk(true);
      setTimeout(() => setOk(false), 2000);
    } catch (err) { setErro(err.message); }
  }

  return (
    <>
      <header className="topo"><h1>Configurações</h1></header>
      <Aparencia />
      {!f ? (erro ? <Erro msg={erro} /> : <ACarregar />) : (
        <form className="cartao" onSubmit={gravar} style={{ maxWidth: 560 }}>
          <h2>Prazos e alertas</h2>
          <Campo label="Avisar quantos dias antes do prazo" ajuda="O painel mostra em amarelo as declarações que terminam dentro destes dias.">
            <input type="number" min="0" value={f.dias_aviso} onChange={(e) => setF({ ...f, dias_aviso: e.target.value })} />
          </Campo>
          <Campo label="Controlar a partir do mês" ajuda="Os alertas verificam todos os meses desde este até ao mês passado.">
            <input type="month" value={f.periodo_inicial} onChange={(e) => setF({ ...f, periodo_inicial: e.target.value })} />
          </Campo>
          <Erro msg={erro} />
          <div className="acoes">
            {ok && <span className="badge b-pago">Gravado</span>}
            <span className="espaco" />
            <button className="btn btn-primario">Gravar</button>
          </div>
        </form>
      )}
    </>
  );
}
