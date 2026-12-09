import { NavLink, Route, Routes, Navigate, Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { LayoutDashboard, ReceiptText, Home, Landmark, Upload, Settings, LogOut, Palette } from 'lucide-react';
import { supabase, configurado } from './supabase.js';
import Login from './pages/Login.jsx';
import { ACarregar } from './components/ui.jsx';
import { Logo, DecoracoesFundo, DecoracaoLateral } from './components/Decoracoes.jsx';
import { useTema } from './tema.jsx';
import { api } from './api.js';
import Painel from './pages/Painel.jsx';
import Liquidacao from './pages/Liquidacao.jsx';
import Casas from './pages/Casas.jsx';
import CasaDetalhe from './pages/CasaDetalhe.jsx';
import Concelhos from './pages/Concelhos.jsx';
import Importar from './pages/Importar.jsx';
import Configuracoes from './pages/Configuracoes.jsx';

function ContadorAlertas() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const carregar = () =>
      api.get('/alertas').then((a) => setN(a.itens.filter((i) => i.nivel === 'atraso' || i.nivel === 'aviso').length)).catch(() => {});
    carregar();
    const t = setInterval(carregar, 60000);
    return () => clearInterval(t);
  }, []);
  return n ? <span className="contador">{n}</span> : null;
}

export default function App() {
  const [sessao, setSessao] = useState(undefined); // undefined = a verificar
  const { sincronizar } = useTema();
  const idUtilizador = sessao?.user?.id;

  useEffect(() => {
    if (!configurado) return;
    supabase.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // ao entrar, aplica o tema guardado na conta
  useEffect(() => {
    if (idUtilizador) sincronizar(sessao.user.user_metadata);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idUtilizador]);

  if (!configurado) {
    return (
      <div className="cartao aviso-config">
        <h2>Falta configurar a Supabase</h2>
        <p>Cria o ficheiro <code>.env</code> na raiz do projeto (vê <code>.env.example</code>) com
          <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>, e reinicia o <code>npm run dev</code>.</p>
      </div>
    );
  }
  if (sessao === undefined) return <ACarregar />;
  if (!sessao) return <><DecoracoesFundo semLateral /><Login /></>;

  return (
    <div className="app">
      <aside className="lateral">
        <div className="marca">
          <Logo tamanho={38} />
          <div>
            <strong>Taxas Turísticas</strong>
            <small>Algarve</small>
          </div>
        </div>
        <div className="nav-titulo">Menu</div>
        <nav>
          <NavLink to="/" end><LayoutDashboard size={18} />Painel <ContadorAlertas /></NavLink>
          <NavLink to="/liquidacao"><ReceiptText size={18} />Liquidação mensal</NavLink>
          <NavLink to="/casas"><Home size={18} />Casas</NavLink>
          <NavLink to="/concelhos"><Landmark size={18} />Concelhos e regras</NavLink>
          <NavLink to="/importar"><Upload size={18} />Importar reservas</NavLink>
          <NavLink to="/configuracoes"><Settings size={18} />Configurações</NavLink>
        </nav>
        <DecoracaoLateral />
        <div className="utilizador">
          <span title={sessao.user.email}>{sessao.user.email}</span>
          <Link className="btn-icone" to="/configuracoes#aparencia" aria-label="Mudar tema" title="Mudar tema"><Palette size={17} /></Link>
          <button className="btn-icone" onClick={() => supabase.auth.signOut()} aria-label="Sair" title="Sair"><LogOut size={17} /></button>
        </div>
      </aside>
      <main className="conteudo">
        <Routes>
          <Route path="/" element={<Painel />} />
          <Route path="/liquidacao" element={<Liquidacao />} />
          <Route path="/liquidacao/:periodo" element={<Liquidacao />} />
          <Route path="/casas" element={<Casas />} />
          <Route path="/casas/:id" element={<CasaDetalhe />} />
          <Route path="/concelhos" element={<Concelhos />} />
          <Route path="/importar" element={<Importar />} />
          <Route path="/configuracoes" element={<Configuracoes />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
      <DecoracoesFundo />
    </div>
  );
}
