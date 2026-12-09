import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { UploadCloud, FileSpreadsheet, CheckCircle2, AlertTriangle, Plus } from 'lucide-react';
import { api } from '../api.js';
import { data, nomePeriodo } from '../util.js';
import { Erro } from '../components/ui.jsx';

export default function Importar() {
  const [ficheiro, setFicheiro] = useState(null);
  const [aImportar, setAImportar] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [erro, setErro] = useState('');
  const [historico, setHistorico] = useState([]);
  const [semCasa, setSemCasa] = useState([]);
  const [arrastar, setArrastar] = useState(false);

  const carregar = useCallback(() => {
    api.get('/importacoes').then(setHistorico).catch(() => {});
    api.get('/reservas?sem_casa=1').then(setSemCasa).catch(() => {});
  }, []);
  useEffect(carregar, [carregar]);

  async function importar(e) {
    e.preventDefault();
    if (!ficheiro) return;
    setAImportar(true); setErro(''); setResultado(null);
    const fd = new FormData();
    fd.append('ficheiro', ficheiro);
    try {
      setResultado(await api.post('/reservas/importar', fd));
      carregar();
    } catch (err) { setErro(err.message); }
    finally { setAImportar(false); }
  }

  // agrupa reservas sem casa por código
  const porCodigo = useMemo(() => {
    const m = new Map();
    for (const r of semCasa) {
      const g = m.get(r.codigo) || { codigo: r.codigo, n: 0, periodos: new Set() };
      g.n++; g.periodos.add(r.periodo);
      m.set(r.codigo, g);
    }
    return [...m.values()].sort((a, b) => a.codigo.localeCompare(b.codigo));
  }, [semCasa]);

  return (
    <>
      <header className="topo">
        <div>
          <h1>Importar reservas</h1>
          <p className="muted">Carrega o Excel que te enviam (folha com a coluna <strong>N/Ref</strong>). Cada reserva conta para o mês de entrada.</p>
        </div>
      </header>

      <form onSubmit={importar} style={{ marginBottom: 20 }}>
        <label
          className={'zona-upload' + (arrastar ? ' arrastar' : '')}
          onDragOver={(e) => { e.preventDefault(); setArrastar(true); }}
          onDragLeave={() => setArrastar(false)}
          onDrop={(e) => { e.preventDefault(); setArrastar(false); const f = e.dataTransfer.files[0]; if (f) setFicheiro(f); }}
        >
          <span className="zu-icone">{ficheiro ? <FileSpreadsheet size={24} /> : <UploadCloud size={24} />}</span>
          <strong>{ficheiro ? ficheiro.name : 'Arrasta o Excel para aqui ou clica para escolher'}</strong>
          <span className="muted pequeno">{ficheiro ? `${(ficheiro.size / 1024).toFixed(0)} KB` : 'Ficheiros .xlsx ou .xlsm'}</span>
          <input type="file" accept=".xlsx,.xlsm" onChange={(e) => setFicheiro(e.target.files[0] || null)} />
        </label>
        <div className="importar-acoes">
          <button className="btn btn-primario" disabled={!ficheiro || aImportar}><UploadCloud size={16} />{aImportar ? 'A importar…' : 'Importar reservas'}</button>
        </div>
        <p className="muted pequeno importar-ajuda">
          Podes importar o mesmo ficheiro mais do que uma vez: as reservas são identificadas pelo nº de reserva e atualizadas, não duplicadas.
          Colunas usadas: Reservation No., Book-Stat., Reservation Start/End, Res. duration, N/Ref, Pax, Adult, Children, Infants.
        </p>
      </form>
      <Erro msg={erro} />

      {resultado && (
        <section className="cartao ok-cartao">
          <CheckCircle2 size={20} style={{ marginTop: 1 }} />
          <div>
          <h2>Importação concluída</h2>
          <ul>
            <li>Folha lida: <strong>{resultado.folha}</strong> · {resultado.linhas} reservas</li>
            <li>{resultado.inseridas} novas · {resultado.atualizadas} atualizadas{resultado.mantidas_editadas ? ` · ${resultado.mantidas_editadas} mantidas (corrigidas à mão)` : ''}</li>
            <li>{resultado.sem_classificacao} sem casa correspondente (outras zonas ou casas por adicionar)</li>
            {resultado.sem_adultos?.length > 0 && (
              <li className="aviso-pax">
                <AlertTriangle size={14} /> {resultado.sem_adultos.length} reservas com Adult/Children vazios — assumido o Pax como adultos:{' '}
                {resultado.sem_adultos.map((x) => `${x.numero} (${x.codigo}, ${x.pax} pax)`).join(', ')}
              </li>
            )}
            <li>
              Meses: {resultado.periodos.map((p) => (
                <Link key={p} className="btn btn-pequeno" to={'/liquidacao/' + p}>{nomePeriodo(p)}</Link>
              ))}
            </li>
          </ul>
          {resultado.erros.length > 0 && (
            <>
              <h3>Linhas ignoradas ({resultado.erros.length})</h3>
              <table className="tabela compacta">
                <thead><tr><th>Linha</th><th>Reserva</th><th>N/Ref</th><th>Motivo</th></tr></thead>
                <tbody>{resultado.erros.map((x) => <tr key={x.linha}><td>{x.linha}</td><td>{x.numero}</td><td>{x.codigo}</td><td>{x.motivo}</td></tr>)}</tbody>
              </table>
            </>
          )}
          </div>
        </section>
      )}

      <section>
        <h2>Códigos sem casa ({porCodigo.length})</h2>
        <p className="muted pequeno">Reservas cujo N/Ref não é de nenhuma casa registada. Normalmente são de outras zonas e podes ignorar. Se alguma for nossa, cria a casa.</p>
        <div className="cartao sem-pad lista-limitada">
          <table className="tabela compacta">
            <thead><tr><th>N/Ref</th><th className="n">Reservas</th><th>Meses</th><th></th></tr></thead>
            <tbody>
              {porCodigo.map((g) => (
                <tr key={g.codigo}>
                  <td className="mono">{g.codigo}</td>
                  <td className="n">{g.n}</td>
                  <td>{[...g.periodos].sort().map(nomePeriodo).join(', ')}</td>
                  <td className="n"><Link className="btn btn-pequeno" to={'/casas?novo=' + encodeURIComponent(g.codigo)}><Plus size={13} />Criar casa</Link></td>
                </tr>
              ))}
              {porCodigo.length === 0 && <tr><td colSpan={4} className="muted">Nada por classificar.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>Últimas importações</h2>
        <div className="cartao sem-pad">
          <table className="tabela compacta">
            <thead><tr><th>Data</th><th>Ficheiro</th><th className="n">Linhas</th><th className="n">Novas</th><th className="n">Atualizadas</th></tr></thead>
            <tbody>
              {historico.map((h) => (
                <tr key={h.id}><td>{new Date(h.importado_em).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' })}{h.importado_por ? <div className="muted pequeno">{h.importado_por}</div> : null}</td><td>{h.ficheiro}</td><td className="n">{h.linhas}</td><td className="n">{h.inseridas}</td><td className="n">{h.atualizadas}</td></tr>
              ))}
              {historico.length === 0 && <tr><td colSpan={5} className="muted">Ainda não importaste nenhum ficheiro.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
