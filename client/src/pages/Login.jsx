import { useState } from 'react';
import { Euro, LogIn, AlertCircle } from 'lucide-react';
import { supabase } from '../supabase.js';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [erro, setErro] = useState('');
  const [aEntrar, setAEntrar] = useState(false);

  async function entrar(e) {
    e.preventDefault();
    setErro('');
    setAEntrar(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setAEntrar(false);
    if (error) setErro(error.message === 'Invalid login credentials' ? 'Email ou palavra-passe incorretos.' : error.message);
  }

  return (
    <div className="login-fundo">
      <form className="login-cartao" onSubmit={entrar}>
        <span className="marca-icone grande"><Euro size={24} strokeWidth={2.4} /></span>
        <h1>Taxas Turísticas</h1>
        <p className="muted">Entra com a tua conta para continuar.</p>
        <label className="campo">
          <span>Email</span>
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </label>
        <label className="campo">
          <span>Palavra-passe</span>
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {erro && <div className="aviso-erro"><AlertCircle size={16} />{erro}</div>}
        <button className="btn btn-primario largo" disabled={aEntrar}><LogIn size={16} />{aEntrar ? 'A entrar…' : 'Entrar'}</button>
      </form>
    </div>
  );
}
