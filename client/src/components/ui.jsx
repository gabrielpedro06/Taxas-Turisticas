import { useEffect } from 'react';
import { X, ChevronLeft, ChevronRight, ExternalLink, AlertTriangle, Clock, CheckCircle2, CircleDashed, AlertCircle, Loader2 } from 'lucide-react';
import { ESTADOS, nomePeriodo, mesAnterior, mesSeguinte, textoPrazo } from '../util.js';

export function Modal({ titulo, aberto, onFechar, children, largura = 520 }) {
  useEffect(() => {
    if (!aberto) return;
    const esc = (e) => e.key === 'Escape' && onFechar();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [aberto, onFechar]);
  if (!aberto) return null;
  return (
    <div className="modal-fundo" onMouseDown={onFechar}>
      <div className="modal" style={{ maxWidth: largura }} onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label={titulo}>
        <header>
          <h3>{titulo}</h3>
          <button className="btn-icone" onClick={onFechar} aria-label="Fechar"><X size={18} /></button>
        </header>
        <div className="modal-corpo">{children}</div>
      </div>
    </div>
  );
}

export function Estado({ estado }) {
  const e = ESTADOS[estado] || ESTADOS.pendente;
  return <span className={'badge ' + e.classe}>{e.texto}</span>;
}

const ICONE_PRAZO = { atraso: AlertTriangle, aviso: Clock, normal: Clock, sem_prazo: CircleDashed, fora: CircleDashed, ok: CheckCircle2 };

export function Prazo({ nivel, dias }) {
  const Icone = ICONE_PRAZO[nivel] || Clock;
  return <span className={'prazo prazo-' + nivel}><Icone size={13} strokeWidth={2.4} />{textoPrazo(nivel, dias)}</span>;
}

export function SeletorPeriodo({ periodo, onChange }) {
  return (
    <div className="seletor-periodo">
      <button className="btn-icone" onClick={() => onChange(mesAnterior(periodo))} aria-label="Mês anterior"><ChevronLeft size={18} /></button>
      <strong>{nomePeriodo(periodo)}</strong>
      <button className="btn-icone" onClick={() => onChange(mesSeguinte(periodo))} aria-label="Mês seguinte"><ChevronRight size={18} /></button>
      <input type="month" value={periodo} onChange={(e) => e.target.value && onChange(e.target.value)} aria-label="Escolher mês" title="Escolher mês" />
    </div>
  );
}

export function Campo({ label, children, ajuda }) {
  return (
    <label className="campo">
      <span>{label}</span>
      {children}
      {ajuda && <small>{ajuda}</small>}
    </label>
  );
}

export function Erro({ msg }) {
  return msg ? <div className="aviso-erro"><AlertCircle size={16} />{msg}</div> : null;
}

export function PontoCor({ cor }) {
  return <span className="ponto" style={{ background: cor || '#ccc' }} />;
}

export function LinkCamara({ link, texto = 'Abrir site da câmara' }) {
  if (!link) return <span className="muted pequeno">Sem link definido</span>;
  return (
    <a className="btn btn-link" href={link} target="_blank" rel="noreferrer">
      {texto} <ExternalLink size={14} />
    </a>
  );
}

export function ACarregar() {
  return <div className="carregar"><Loader2 size={18} /> A carregar…</div>;
}
