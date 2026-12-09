const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export const euro = (n) =>
  (Number(n) || 0).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });

export const num = (n) => (Number(n) || 0).toLocaleString('pt-PT');

export function nomePeriodo(p) {
  if (!p) return '';
  const [a, m] = p.split('-').map(Number);
  const s = MESES[m - 1];
  return s.charAt(0).toUpperCase() + s.slice(1) + ' ' + a;
}

export function data(iso) {
  if (!iso) return '';
  const [a, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

export function hoje() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function mesAnterior(p = hoje().slice(0, 7)) {
  const [a, m] = p.split('-').map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
}

export function mesSeguinte(p) {
  const [a, m] = p.split('-').map(Number);
  return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, '0')}`;
}

export const ESTADOS = {
  pendente: { texto: 'Por declarar', classe: 'b-pendente' },
  declarado: { texto: 'Declarado', classe: 'b-declarado' },
  pago: { texto: 'Pago', classe: 'b-pago' },
};

export function textoPrazo(nivel, dias) {
  if (nivel === 'ok') return 'Pago';
  if (nivel === 'sem_prazo') return 'Sem prazo definido';
  if (nivel === 'fora') return 'Mês não controlado';
  if (nivel === 'atraso') return `Em atraso há ${-dias} dia${dias === -1 ? '' : 's'}`;
  if (dias === 0) return 'Termina hoje';
  return `Faltam ${dias} dia${dias === 1 ? '' : 's'}`;
}

export function textoDiaLimite(dia) {
  if (!dia) return 'Sem prazo';
  if (Number(dia) >= 31) return 'Último dia do mês seguinte';
  return `Até dia ${dia} do mês seguinte`;
}
