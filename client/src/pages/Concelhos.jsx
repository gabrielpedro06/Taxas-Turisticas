import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil } from 'lucide-react';
import { api } from '../api.js';
import { euro, textoDiaLimite } from '../util.js';
import { Campo, Erro, LinkCamara, PontoCor } from '../components/ui.jsx';

const VAZIO = {
  nome: '', camara: '', link: '', utilizador_portal: '', contacto: '', dia_limite: '', limite_noites: 7,
  tarifa_alta: 2, tarifa_baixa: 1, inicio_alta: '04-01', fim_alta: '10-31', cor: '#cccccc', notas: '', ordem: 99,
};

export default function Concelhos() {
  const [lista, setLista] = useState([]);
  const [erro, setErro] = useState('');
  const [novo, setNovo] = useState(false);

  const carregar = useCallback(() => {
    api.get('/concelhos').then(setLista).catch((e) => setErro(e.message));
  }, []);
  useEffect(carregar, [carregar]);

  return (
    <>
      <header className="topo">
        <div>
          <h1>Concelhos e regras</h1>
          <p className="muted">Tudo é editável. As alterações aplicam-se logo a todos os cálculos (incluindo meses anteriores ainda não pagos).</p>
        </div>
        <button className="btn btn-primario" onClick={() => setNovo(true)}><Plus size={16} />Novo concelho</button>
      </header>
      <Erro msg={erro} />
      {novo && <FichaConcelho concelho={VAZIO} aberto onGravado={() => { setNovo(false); carregar(); }} onCancelar={() => setNovo(false)} />}
      {lista.map((c) => <FichaConcelho key={c.id} concelho={c} onGravado={carregar} />)}
    </>
  );
}

function FichaConcelho({ concelho, aberto = false, onGravado, onCancelar }) {
  const [editar, setEditar] = useState(aberto);
  const [f, setF] = useState(concelho);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState(false);

  useEffect(() => setF(concelho), [concelho]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function gravar(e) {
    e.preventDefault();
    setErro('');
    const body = {
      nome: f.nome, camara: f.camara, link: f.link, utilizador_portal: f.utilizador_portal, contacto: f.contacto,
      dia_limite: f.dia_limite === '' || f.dia_limite == null ? null : Number(f.dia_limite),
      limite_noites: Number(f.limite_noites) || 0,
      tarifa_alta: Number(f.tarifa_alta) || 0, tarifa_baixa: Number(f.tarifa_baixa) || 0,
      inicio_alta: f.inicio_alta, fim_alta: f.fim_alta, cor: f.cor, notas: f.notas, ordem: Number(f.ordem) || 0,
    };
    try {
      if (concelho.id) await api.put('/concelhos/' + concelho.id, body);
      else await api.post('/concelhos', body);
      setEditar(false);
      setOk(true);
      setTimeout(() => setOk(false), 2000);
      onGravado();
    } catch (err) {
      setErro(err.message);
    }
  }

  if (!editar) {
    return (
      <section className="cartao concelho">
        <div className="concelho-topo">
          <div className="concelho-titulo">
            <h2><PontoCor cor={concelho.cor} />{concelho.nome} {ok && <span className="badge b-pago">Gravado</span>}</h2>
            <div className="muted pequeno">{concelho.camara} · {concelho.casas_ativas} casas ativas{concelho.casas_arquivadas ? ` · ${concelho.casas_arquivadas} arquivadas` : ''}</div>
          </div>
          <div className="concelho-resumo">
            <div><small>Época alta ({fmtMD(concelho.inicio_alta)}–{fmtMD(concelho.fim_alta)})</small><strong>{euro(concelho.tarifa_alta)}</strong></div>
            <div><small>Época baixa</small><strong>{Number(concelho.tarifa_baixa) ? euro(concelho.tarifa_baixa) : 'Não cobra'}</strong></div>
            <div><small>Limite noites</small><strong>{concelho.limite_noites || 'Sem limite'}</strong></div>
            <div><small>Prazo</small><strong>{textoDiaLimite(concelho.dia_limite)}</strong></div>
          </div>
          <div className="concelho-acoes">
            <LinkCamara link={concelho.link} />
            <button className="btn" onClick={() => setEditar(true)}><Pencil size={14} />Editar</button>
          </div>
        </div>
        {(concelho.contacto || concelho.utilizador_portal) && (
          <p className="pequeno">
            {concelho.contacto && <>Contactos: <strong>{concelho.contacto}</strong></>}
            {concelho.contacto && concelho.utilizador_portal && ' · '}
            {concelho.utilizador_portal && <>Utilizador do portal: <strong>{concelho.utilizador_portal}</strong></>}
          </p>
        )}
        {concelho.notas && <p className="pequeno notas">{concelho.notas}</p>}
      </section>
    );
  }

  return (
    <form className="cartao concelho" onSubmit={gravar}>
      <h2>{concelho.id ? 'Editar ' + concelho.nome : 'Novo concelho'}</h2>
      <div className="grelha-3">
        <Campo label="Nome"><input value={f.nome} onChange={set('nome')} required /></Campo>
        <Campo label="Câmara"><input value={f.camara || ''} onChange={set('camara')} /></Campo>
        <Campo label="Cor"><input type="color" value={f.cor || '#cccccc'} onChange={set('cor')} /></Campo>
        <Campo label="Link do site da câmara"><input type="url" value={f.link || ''} onChange={set('link')} placeholder="https://…" /></Campo>
        <Campo label="Utilizador do portal" ajuda="Não guardes aqui a palavra-passe"><input value={f.utilizador_portal || ''} onChange={set('utilizador_portal')} /></Campo>
        <Campo label="Prazo: dia do mês seguinte" ajuda="Ex.: 8 → outubro paga-se até 8 de novembro. 31 = último dia do mês seguinte."><input type="number" min="1" max="31" value={f.dia_limite ?? ''} onChange={set('dia_limite')} /></Campo>
        <Campo label="Contactos" ajuda="Telefone, email…"><input value={f.contacto || ''} onChange={set('contacto')} /></Campo>
        <Campo label="Tarifa época alta (€)"><input type="number" step="0.01" min="0" value={f.tarifa_alta} onChange={set('tarifa_alta')} /></Campo>
        <Campo label="Tarifa época baixa (€)" ajuda="0 = não cobra na época baixa"><input type="number" step="0.01" min="0" value={f.tarifa_baixa} onChange={set('tarifa_baixa')} /></Campo>
        <Campo label="Limite de noites por pessoa" ajuda="0 = sem limite"><input type="number" min="0" value={f.limite_noites} onChange={set('limite_noites')} /></Campo>
        <Campo label="Início época alta (MM-DD)"><input value={f.inicio_alta} onChange={set('inicio_alta')} pattern="\d{2}-\d{2}" /></Campo>
        <Campo label="Fim época alta (MM-DD)"><input value={f.fim_alta} onChange={set('fim_alta')} pattern="\d{2}-\d{2}" /></Campo>
        <Campo label="Ordem"><input type="number" value={f.ordem} onChange={set('ordem')} /></Campo>
      </div>
      <Campo label="Notas / regras"><textarea rows={3} value={f.notas || ''} onChange={set('notas')} /></Campo>
      <Erro msg={erro} />
      <div className="acoes">
        <span className="espaco" />
        <button type="button" className="btn" onClick={() => { setF(concelho); setEditar(false); onCancelar?.(); }}>Cancelar</button>
        <button className="btn btn-primario">Gravar</button>
      </div>
    </form>
  );
}

function fmtMD(md) {
  if (!md) return '';
  const [m, d] = md.split('-');
  return `${d}/${m}`;
}
