import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, Archive, ArchiveRestore, Pencil } from 'lucide-react';
import { api } from '../api.js';
import { data } from '../util.js';
import { Modal, Campo, Erro, PontoCor } from '../components/ui.jsx';

export function CasaForm({ aberto, casa, concelhos, onFechar, onGravado }) {
  const [f, setF] = useState({});
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (!aberto) return;
    setErro('');
    setF({
      codigo: casa?.codigo || '',
      nome: casa?.nome || '',
      localidade: casa?.localidade || '',
      concelho_id: casa?.concelho_id || concelhos[0]?.id || '',
      ativa_desde: casa?.ativa_desde || '',
      notas: casa?.notas || '',
    });
  }, [aberto, casa, concelhos]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function gravar(e) {
    e.preventDefault();
    try {
      const body = { ...f, concelho_id: Number(f.concelho_id) };
      if (casa?.id) await api.put('/casas/' + casa.id, body);
      else await api.post('/casas', body);
      onGravado();
      onFechar();
    } catch (err) {
      setErro(err.message);
    }
  }

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo={casa?.id ? 'Editar casa' : 'Nova casa'}>
      <form onSubmit={gravar}>
        <div className="grelha-2">
          <Campo label="Código OBJ (N/Ref)"><input value={f.codigo} onChange={set('codigo')} placeholder="PT6800.156.1" required /></Campo>
          <Campo label="Concelho">
            <select value={f.concelho_id} onChange={set('concelho_id')}>
              {concelhos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </Campo>
        </div>
        <Campo label="Nome da casa"><input value={f.nome} onChange={set('nome')} required /></Campo>
        <div className="grelha-2">
          <Campo label="Localidade"><input value={f.localidade} onChange={set('localidade')} /></Campo>
          <Campo label="Ativa desde (opcional)" ajuda="Primeiro mês que tem de declarar">
            <input type="month" value={f.ativa_desde} onChange={set('ativa_desde')} />
          </Campo>
        </div>
        <Campo label="Notas"><textarea rows={2} value={f.notas} onChange={set('notas')} /></Campo>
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

export default function Casas() {
  const [params] = useSearchParams();
  const [casas, setCasas] = useState([]);
  const [concelhos, setConcelhos] = useState([]);
  const [busca, setBusca] = useState('');
  const [filtroConcelho, setFiltroConcelho] = useState('');
  const [verArquivadas, setVerArquivadas] = useState(false);
  const [editar, setEditar] = useState(null);
  const [erro, setErro] = useState('');

  const carregar = useCallback(() => {
    Promise.all([api.get('/casas'), api.get('/concelhos')])
      .then(([c, co]) => { setCasas(c); setConcelhos(co); })
      .catch((e) => setErro(e.message));
  }, []);
  useEffect(carregar, [carregar]);

  // "Criar casa" a partir de uma reserva sem classificação
  useEffect(() => {
    const novo = params.get('novo');
    if (novo && concelhos.length) setEditar({ codigo: novo });
  }, [params, concelhos]);

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return casas.filter((c) =>
      (verArquivadas ? c.arquivada : !c.arquivada) &&
      (!filtroConcelho || String(c.concelho_id) === filtroConcelho) &&
      (!q || [c.codigo, c.nome, c.localidade].some((s) => (s || '').toLowerCase().includes(q))));
  }, [casas, busca, filtroConcelho, verArquivadas]);

  async function arquivar(c) {
    if (!confirm(`Arquivar "${c.nome}"?\n\nDeixa de aparecer nas próximas liquidações, mas o histórico fica guardado. Podes restaurar quando quiseres.`)) return;
    try { await api.post(`/casas/${c.id}/arquivar`); carregar(); } catch (e) { setErro(e.message); }
  }
  async function restaurar(c) {
    try { await api.post(`/casas/${c.id}/restaurar`); carregar(); } catch (e) { setErro(e.message); }
  }

  const nArq = casas.filter((c) => c.arquivada).length;

  return (
    <>
      <header className="topo">
        <div>
          <h1>Casas</h1>
          <p className="muted">{casas.length - nArq} ativas · {nArq} arquivadas</p>
        </div>
        <button className="btn btn-primario" onClick={() => setEditar({})}><Plus size={16} />Nova casa</button>
      </header>
      <Erro msg={erro} />

      <div className="filtros">
        <div className="busca"><Search size={16} /><input type="search" placeholder="Procurar por código, nome ou localidade…" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
        <select value={filtroConcelho} onChange={(e) => setFiltroConcelho(e.target.value)}>
          <option value="">Todos os concelhos</option>
          {concelhos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
        <div className="segmentado">
          <button className={!verArquivadas ? 'ativo' : ''} onClick={() => setVerArquivadas(false)}>Ativas</button>
          <button className={verArquivadas ? 'ativo' : ''} onClick={() => setVerArquivadas(true)}>Arquivadas ({nArq})</button>
        </div>
      </div>

      <div className="cartao sem-pad">
        <table className="tabela">
          <thead>
            <tr><th>Concelho</th><th>OBJ</th><th>Casa</th><th>Localidade</th><th className="n">Reservas</th>{verArquivadas && <th>Arquivada em</th>}<th></th></tr>
          </thead>
          <tbody>
            {lista.map((c) => (
              <tr key={c.id}>
                <td><PontoCor cor={c.concelho_cor} /> {c.concelho_nome}</td>
                <td className="mono">{c.codigo}</td>
                <td><Link className="nome-casa" to={'/casas/' + c.id}>{c.nome}</Link></td>
                <td>{c.localidade}</td>
                <td className="n">{c.n_reservas}</td>
                {verArquivadas && <td>{data(c.arquivada_em)}</td>}
                <td className="n nowrap">
                  <button className="btn btn-pequeno" onClick={() => setEditar(c)}><Pencil size={13} />Editar</button>{' '}
                  {c.arquivada
                    ? <button className="btn btn-pequeno" onClick={() => restaurar(c)}><ArchiveRestore size={13} />Restaurar</button>
                    : <button className="btn btn-pequeno" onClick={() => arquivar(c)}><Archive size={13} />Arquivar</button>}
                </td>
              </tr>
            ))}
            {lista.length === 0 && <tr><td colSpan={7} className="muted">Nenhuma casa encontrada.</td></tr>}
          </tbody>
        </table>
      </div>

      <CasaForm aberto={!!editar} casa={editar} concelhos={concelhos} onFechar={() => setEditar(null)} onGravado={carregar} />
    </>
  );
}
