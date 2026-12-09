async function pedido(metodo, url, corpo) {
  const opts = { method: metodo, headers: {} };
  if (corpo instanceof FormData) opts.body = corpo;
  else if (corpo !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(corpo);
  }
  const r = await fetch('/api' + url, opts);
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(dados.erro || `Erro ${r.status}`);
  return dados;
}

export const api = {
  get: (u) => pedido('GET', u),
  post: (u, b) => pedido('POST', u, b ?? {}),
  put: (u, b) => pedido('PUT', u, b),
  del: (u) => pedido('DELETE', u),
};
