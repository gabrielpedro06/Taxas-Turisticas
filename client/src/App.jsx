import { NavLink, Route, Routes, Navigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { LayoutDashboard, ReceiptText, Home, Landmark, Upload, Settings, Euro } from 'lucide-react';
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
  return (
    <div className="app">
      <aside className="lateral">
        <div className="marca">
          <span className="marca-icone"><Euro size={19} strokeWidth={2.4} /></span>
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
        <div className="lateral-rodape">Algarve · taxa turística municipal</div>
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
    </div>
  );
}
