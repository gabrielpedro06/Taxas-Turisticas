import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Campo, Erro } from '../components/ui.jsx';

export default function Configuracoes() {
  const [f, setF] = useState(null);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState(false);

  useEffect(() => { api.get('/configuracoes').then(setF).catch((e) => setErro(e.message)); }, []);

  async function gravar(e) {
    e.preventDefault();
    setErro('');
    try {
      setF(await api.put('/configuracoes', { dias_aviso: f.dias_aviso, periodo_inicial: f.periodo_inicial }));
      setOk(true);
      setTimeout(() => setOk(false), 2000);
    } catch (err) { setErro(err.message); }
  }

  if (!f) return <Erro msg={erro} />;
  return (
    <>
      <header className="topo"><h1>Configurações</h1></header>
      <form className="cartao" onSubmit={gravar} style={{ maxWidth: 560 }}>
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
    </>
  );
}
