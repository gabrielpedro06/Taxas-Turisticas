import { supabase } from './supabase.js';

async function token() {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token;
}

async function pedido(metodo, url, corpo, { blob = false } = {}) {
  const opts = { method: metodo, headers: {} };
  const t = await token();
  if (t) opts.headers.Authorization = 'Bearer ' + t;
  if (corpo instanceof FormData) opts.body = corpo;
  else if (corpo !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(corpo);
  }
  const r = await fetch('/api' + url, opts);
  if (r.status === 401) {
    await supabase.auth.signOut();
    throw new Error('Sessão terminada. Entra novamente.');
  }
  if (blob && r.ok) return r.blob();
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(dados.erro || `Erro ${r.status}`);
  return dados;
}

export const api = {
  get: (u) => pedido('GET', u),
  post: (u, b) => pedido('POST', u, b ?? {}),
  put: (u, b) => pedido('PUT', u, b),
  del: (u) => pedido('DELETE', u),
  /** Descarrega um ficheiro da API (com sessão) e guarda-o com o nome indicado. */
  async descarregar(u, nome) {
    const b = await pedido('GET', u, undefined, { blob: true });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(b);
    link.download = nome;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  },
};
