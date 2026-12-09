import { useId, useMemo } from 'react';
import { useTema } from '../tema.jsx';

/** Logótipo com as cores do tema ativo (variáveis --logo-a / --logo-b). */
export function Logo({ tamanho = 38 }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className="logo" width={tamanho} height={tamanho} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={`f${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--logo-a)' }} />
          <stop offset="1" style={{ stopColor: 'var(--logo-b)' }} />
        </linearGradient>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#f${id})`} />
      <circle cx="47" cy="17" r="7" fill={`url(#s${id})`} />
      <path d="M12.5 33.5 29 19.5l16.5 14" fill="none" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M17.5 30v13.5h23V30" fill="none" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M26 43.5v-6.5a3 3 0 0 1 6 0v6.5" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M10 51.5c3.7-3 7.3-3 11 0s7.3 3 11 0 7.3-3 11 0 7.3 3 11 0" fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Peças reutilizáveis                                                */
/* ------------------------------------------------------------------ */

const aleatorio = (min, max) => min + Math.random() * (max - min);

/** Coisas a cair do céu (neve, pétalas, folhas, confetis). */
function Queda({ quantidade = 26, Forma, cores = ['currentColor'], tamanho = [8, 18], duracao = [11, 23], girar = false, opacidade = 0.8 }) {
  const itens = useMemo(
    () => Array.from({ length: quantidade }, (_, i) => ({
      left: aleatorio(0, 100),
      tamanho: aleatorio(tamanho[0], tamanho[1]),
      dur: aleatorio(duracao[0], duracao[1]),
      atraso: -aleatorio(0, 20),
      balanco: aleatorio(2.5, 5.5),
      giro: aleatorio(3, 8),
      cor: cores[i % cores.length],
    })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [quantidade],
  );
  return (
    <div className="deco deco-queda" aria-hidden="true">
      {itens.map((f, i) => (
        <span key={i} className="particula"
          style={{ left: f.left + '%', opacity: opacidade, animationDuration: `${f.dur}s, ${f.balanco}s`, animationDelay: `${f.atraso}s, ${f.atraso}s` }}>
          <span className={girar ? 'giro' : undefined} style={girar ? { animationDuration: `${f.giro}s` } : undefined}>
            <Forma tamanho={f.tamanho} cor={f.cor} />
          </span>
        </span>
      ))}
    </div>
  );
}

/** Fio de ponta a ponta no topo, com peças penduradas (luzes, bandeirinhas). */
function Fio({ semLateral, n = 24, curvas = 8, corFio, Peca, cores, classe }) {
  const d = 'M0 4' + Array.from({ length: curvas }, (_, i) => ` Q${(i + 0.5) * (100 / curvas)} 16 ${(i + 1) * (100 / curvas)} 4`).join('');
  const pecas = Array.from({ length: n }, (_, i) => {
    const x = (i + 0.5) * (100 / n);
    const t = (x % (100 / curvas)) / (100 / curvas);
    return { x, y: 4 + 24 * t * (1 - t), cor: cores[i % cores.length] };
  });
  return (
    <div className={'deco deco-fio ' + (classe || '')} style={semLateral ? { left: 0 } : undefined} aria-hidden="true">
      <svg className="fio" viewBox="0 0 100 34" preserveAspectRatio="none">
        <path d={d} fill="none" stroke={corFio} strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
      </svg>
      {pecas.map((p, i) => <Peca key={i} {...p} i={i} />)}
    </div>
  );
}

/** Bichos a atravessar o ecrã (gaivota, morcegos). */
function Voadores({ quantidade = 1, Forma, cor, topo = [60, 70], duracao = [24, 30], classe = '' }) {
  const itens = useMemo(
    () => Array.from({ length: quantidade }, (_, i) => ({
      top: aleatorio(topo[0], topo[1]),
      dur: aleatorio(duracao[0], duracao[1]),
      atraso: -(i * (duracao[0] / quantidade)) - aleatorio(0, 3),
      escala: aleatorio(0.75, 1.15),
    })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [quantidade],
  );
  return itens.map((v, i) => (
    <div key={i} className={'deco deco-voador ' + classe} aria-hidden="true"
      style={{ top: v.top, color: cor, animationDuration: `${v.dur}s`, animationDelay: `${v.atraso}s` }}>
      <div style={{ transform: `scale(${v.escala})` }}><Forma /></div>
    </div>
  ));
}

/* ------------------------------------------------------------------ */
/* Natal                                                              */
/* ------------------------------------------------------------------ */

function Floco({ tamanho, cor }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke={cor} strokeWidth="2" strokeLinecap="round">
      <path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5" />
    </svg>
  );
}

function Luz({ x, y, cor, i }) {
  return (
    <svg className="luz" width="10" height="16" viewBox="0 0 10 16"
      style={{ position: 'absolute', left: `calc(${x}% - 5px)`, top: y - 1, color: cor, animationDelay: `${-(i % 5) * 0.31}s` }}>
      <rect x="3" y="0" width="4" height="4" rx="1" fill="#3f3f46" />
      <ellipse cx="5" cy="9.5" rx="4" ry="5.5" fill="currentColor" />
      <ellipse cx="3.6" cy="8" rx="1.1" ry="1.8" fill="#fff" opacity=".55" />
    </svg>
  );
}

function BonecoDeNeve() {
  return (
    <svg className="boneco" width="62" height="78" viewBox="0 0 62 78" aria-hidden="true">
      <path d="M14 44 3 36M5 38l-3-4M48 44l11-8M57 38l3-4" stroke="#7c4a1e" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <circle cx="31" cy="58" r="17" fill="#fff" stroke="#dbe4ee" strokeWidth="1.5" />
      <circle cx="31" cy="31" r="12" fill="#fff" stroke="#dbe4ee" strokeWidth="1.5" />
      <circle cx="31" cy="51" r="1.8" fill="#334155" /><circle cx="31" cy="58" r="1.8" fill="#334155" /><circle cx="31" cy="65" r="1.8" fill="#334155" />
      <circle cx="27" cy="29" r="1.5" fill="#1e293b" /><circle cx="35" cy="29" r="1.5" fill="#1e293b" />
      <path d="M31 32l7 2-7 1.2z" fill="#f97316" />
      <path d="M27 36q4 2.5 8 0" stroke="#1e293b" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <path d="M20 40q11 5 22 0v4q-11 5-22 0z" fill="#16a34a" />
      <path d="M36 43l3 10h-5l-1-9z" fill="#16a34a" />
      <path d="M24 41.5v4M29 42.5v4M34 42.5v4" stroke="#facc15" strokeWidth="1.4" />
      <rect x="19" y="18" width="24" height="3.5" rx="1.5" fill="#1f2937" />
      <rect x="23" y="5" width="16" height="14" rx="2" fill="#1f2937" />
      <rect x="23" y="14" width="16" height="3" fill="#dc2626" />
    </svg>
  );
}

function Arvore() {
  return (
    <svg width="54" height="78" viewBox="0 0 54 78" aria-hidden="true">
      <rect x="23" y="64" width="8" height="10" rx="1.5" fill="#7c4a1e" />
      <path d="M27 14 8 42h9L5 60h44L37 42h9z" fill="#15803d" />
      <path d="M27 14 17 30h20z" fill="#16a34a" />
      <circle cx="20" cy="38" r="2.3" fill="#ef4444" /><circle cx="33" cy="34" r="2.3" fill="#facc15" />
      <circle cx="16" cy="54" r="2.3" fill="#3b82f6" /><circle cx="28" cy="49" r="2.3" fill="#ef4444" />
      <circle cx="39" cy="55" r="2.3" fill="#facc15" />
      <path className="estrela" d="m27 3 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" fill="#facc15" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Verão Algarve                                                      */
/* ------------------------------------------------------------------ */

function Sol() {
  return (
    <svg width="70" height="70" viewBox="0 0 70 70" aria-hidden="true">
      <g className="raios" stroke="#fcd34d" strokeWidth="3" strokeLinecap="round">
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i * Math.PI) / 6;
          return <line key={i} x1={35 + Math.cos(a) * 21} y1={35 + Math.sin(a) * 21} x2={35 + Math.cos(a) * 30} y2={35 + Math.sin(a) * 30} />;
        })}
      </g>
      <circle cx="35" cy="35" r="15" fill="#fbbf24" />
      <circle cx="30" cy="32" r="1.8" fill="#92400e" /><circle cx="40" cy="32" r="1.8" fill="#92400e" />
      <path d="M29 39q6 5 12 0" stroke="#92400e" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function Barco() {
  return (
    <svg className="boneco" width="54" height="56" viewBox="0 0 54 56" aria-hidden="true">
      <path d="M27 6v34" stroke="#e0f2fe" strokeWidth="2" />
      <path d="M29 8l17 28H29z" fill="#fff" />
      <path d="M25 12 12 36h13z" fill="#fca5a5" />
      <path d="M8 41h38l-6 8H14z" fill="#f59e0b" />
      <path d="M2 52q6-4 12 0t12 0 12 0 12 0" stroke="#7dd3fc" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function Ondas({ semLateral }) {
  const onda = (y, amp) => {
    let d = `M0 ${y}`;
    for (let i = 0; i < 6; i++) d += ` q60 ${-amp} 120 0 t120 0`;
    return d + ' V90 H0 Z';
  };
  return (
    <div className="deco deco-ondas" style={semLateral ? { left: 0 } : undefined} aria-hidden="true">
      <svg className="onda tras" viewBox="0 0 1440 90" preserveAspectRatio="none"><path d={onda(42, 18)} fill="#38bdf8" opacity=".35" /></svg>
      <svg className="onda" viewBox="0 0 1440 90" preserveAspectRatio="none"><path d={onda(56, 14)} fill="#0ea5e9" opacity=".22" /></svg>
    </div>
  );
}

const Gaivota = () => (
  <svg className="asa-bater" width="34" height="14" viewBox="0 0 34 14"><path d="M2 11q7-10 15-1 8-9 15 1" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
);

/* ------------------------------------------------------------------ */
/* Primavera                                                          */
/* ------------------------------------------------------------------ */

const Petala = ({ tamanho, cor }) => (
  <svg width={tamanho} height={tamanho} viewBox="0 0 14 14"><path d="M7 1C11.5 4 11.5 10 7 13 2.5 10 2.5 4 7 1z" fill={cor} /><path d="M7 3v8" stroke="#fff" strokeWidth=".8" opacity=".5" /></svg>
);

function Flores() {
  const flor = (x, y, cor, r = 5) => (
    <g key={x}>
      <path d={`M${x} ${y + r}V74`} stroke="#4d7c0f" strokeWidth="2" />
      {Array.from({ length: 5 }, (_, i) => {
        const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
        return <circle key={i} cx={x + Math.cos(a) * r} cy={y + Math.sin(a) * r} r={r * 0.75} fill={cor} />;
      })}
      <circle cx={x} cy={y} r={r * 0.6} fill="#facc15" />
    </g>
  );
  return (
    <svg className="boneco" width="64" height="78" viewBox="0 0 64 78" aria-hidden="true">
      <path d="M18 60q-8-4-10-12 8 2 10 12M44 58q6-6 14-6-4 8-14 6" fill="#65a30d" />
      {flor(14, 40, '#f472b6')}
      {flor(32, 26, '#fb7185', 6)}
      {flor(50, 42, '#c084fc')}
      <path d="M2 76q30-8 60 0" stroke="#65a30d" strokeWidth="4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function Borboleta() {
  return (
    <svg className="flutuar" width="56" height="60" viewBox="0 0 56 60" aria-hidden="true">
      <g className="asas-borboleta">
        <path d="M28 28C18 8 4 10 6 22s14 10 22 6z" fill="#f9a8d4" />
        <path d="M28 30C16 32 8 44 16 50s12-10 12-20z" fill="#f472b6" />
        <path d="M28 28C38 8 52 10 50 22s-14 10-22 6z" fill="#f9a8d4" />
        <path d="M28 30C40 32 48 44 40 50s-12-10-12-20z" fill="#f472b6" />
        <circle cx="14" cy="20" r="3" fill="#fff" opacity=".7" /><circle cx="42" cy="20" r="3" fill="#fff" opacity=".7" />
      </g>
      <rect x="26.3" y="20" width="3.4" height="24" rx="1.7" fill="#4c1d95" />
      <path d="M27 21q-4-8-8-10M29 21q4-8 8-10" stroke="#4c1d95" strokeWidth="1.3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Santos Populares                                                   */
/* ------------------------------------------------------------------ */

function Bandeirinha({ x, y, cor, i }) {
  return (
    <svg className="bandeirinha" width="16" height="20" viewBox="0 0 16 20"
      style={{ position: 'absolute', left: `calc(${x}% - 8px)`, top: y - 2, animationDelay: `${-(i % 6) * 0.4}s` }}>
      <path d="M0 0h16L8 19z" fill={cor} />
      <path d="M3 3h10" stroke="#fff" strokeWidth="1" opacity=".5" />
    </svg>
  );
}

function Sardinha() {
  return (
    <svg className="nadar" width="72" height="40" viewBox="0 0 72 40" aria-hidden="true">
      <path d="M6 20Q24 6 52 16l12-9-3 13 3 13-12-9Q24 34 6 20z" fill="#cbd5e1" />
      <path d="M6 20Q24 6 52 16l12-9-3 13H8z" fill="#64748b" opacity=".55" />
      <path d="M18 13q3 7 0 14" stroke="#475569" strokeWidth="1.3" fill="none" />
      <circle cx="12" cy="18" r="2.2" fill="#fff" /><circle cx="12.4" cy="18" r="1.2" fill="#0f172a" />
      <path d="M24 22h22" stroke="#94a3b8" strokeWidth="1" strokeDasharray="2 2" />
    </svg>
  );
}

function Manjerico() {
  return (
    <svg className="boneco" width="58" height="80" viewBox="0 0 58 80" aria-hidden="true">
      {/* vaso */}
      <path d="M12 52h34l-4 24H16z" fill="#c2410c" />
      <rect x="10" y="49" width="38" height="7" rx="2" fill="#ea580c" />
      {/* manjerico */}
      {[[29, 36, 13], [18, 42, 9], [40, 42, 9], [24, 28, 8], [35, 28, 8], [29, 20, 8]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={i % 2 ? '#16a34a' : '#22c55e'} />
      ))}
      {/* cravo de papel */}
      <path d="M44 34V8" stroke="#166534" strokeWidth="1.6" />
      <circle cx="44" cy="8" r="6" fill="#e11d48" /><circle cx="41" cy="6" r="3" fill="#fb7185" /><circle cx="47" cy="9" r="3" fill="#be123c" />
      {/* bandeirinha com a quadra */}
      <path d="M14 38V14" stroke="#78716c" strokeWidth="1.4" />
      <rect x="2" y="14" width="12" height="9" fill="#fff" stroke="#e5e7eb" />
      <path d="M4 17h8M4 20h6" stroke="#2563eb" strokeWidth="1" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Outono                                                             */
/* ------------------------------------------------------------------ */

const Folha = ({ tamanho, cor }) => (
  <svg width={tamanho} height={tamanho} viewBox="0 0 16 16">
    <path d="M8 1l2 4 4-1-2 4 3 2-5 1-1 4-1-3-1 3-1-4-5-1 3-2-2-4 4 1z" fill={cor} />
    <path d="M8 5v10" stroke="#7c2d12" strokeWidth=".8" opacity=".5" />
  </svg>
);

function Ourico() {
  return (
    <svg className="boneco" width="70" height="50" viewBox="0 0 70 50" aria-hidden="true">
      <path d="M8 40 4 30l7 1-2-9 8 4 1-9 7 6 4-8 5 7 6-6 2 8 7-4v9l7-2-3 8 7 2-6 6z" fill="#78350f" />
      <path d="M50 44c0-12 6-18 12-16s6 8 4 12-8 6-16 4z" fill="#d6a76b" />
      <ellipse cx="34" cy="42" rx="28" ry="7" fill="#92400e" />
      <circle cx="67.5" cy="38" r="2.2" fill="#1c1917" />
      <circle cx="60" cy="34" r="1.6" fill="#1c1917" />
      <circle cx="56" cy="39" r="2" fill="#f9a8a8" opacity=".7" />
      <path d="M20 48v2M44 48v2" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function Cogumelo() {
  return (
    <svg width="44" height="54" viewBox="0 0 44 54" aria-hidden="true">
      <path d="M16 28h12l2 22H14z" fill="#fef3c7" />
      <path d="M2 30C2 12 42 12 42 30z" fill="#dc2626" />
      <circle cx="14" cy="22" r="3" fill="#fff" /><circle cx="26" cy="18" r="2.4" fill="#fff" /><circle cx="33" cy="25" r="2.2" fill="#fff" /><circle cx="8" cy="28" r="1.6" fill="#fff" />
      <path d="M0 52q22-5 44 0" stroke="#a16207" strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Halloween                                                          */
/* ------------------------------------------------------------------ */

const Morcego = () => (
  <svg className="asa-bater" width="40" height="20" viewBox="0 0 40 20">
    <path d="M20 8c-2-3-4-3-5 0-3-5-9-7-15-5 4 2 5 6 4 9 3-2 6-2 8 1 1-3 3-4 5-2 1 1 2 3 3 5 1-2 2-4 3-5 2-2 4-1 5 2 2-3 5-3 8-1-1-3 0-7 4-9-6-2-12 0-15 5-1-3-3-3-5 0z" fill="currentColor" />
  </svg>
);

function Abobora() {
  return (
    <svg width="66" height="62" viewBox="0 0 66 62" aria-hidden="true">
      <path d="M33 14q0-8 6-11" stroke="#4d7c0f" strokeWidth="4" fill="none" strokeLinecap="round" />
      <ellipse cx="20" cy="38" rx="17" ry="21" fill="#ea580c" />
      <ellipse cx="46" cy="38" rx="17" ry="21" fill="#ea580c" />
      <ellipse cx="33" cy="38" rx="15" ry="23" fill="#f97316" />
      <g className="chama" fill="#fde047">
        <path d="M18 32l7-7 4 9z" /><path d="M48 32l-7-7-4 9z" />
        <path d="M14 44q19 14 38 0l-5 2-3-3-4 4-4-4-4 4-4-4-3 3z" />
      </g>
    </svg>
  );
}

function Fantasma() {
  return (
    <svg className="flutuar" width="50" height="64" viewBox="0 0 50 64" aria-hidden="true">
      <path d="M4 28C4 12 14 4 25 4s21 8 21 24v30l-6-5-5 6-5-6-5 6-5-6-6 5-5-5z" fill="#f8fafc" />
      <ellipse cx="18" cy="26" rx="3" ry="4.5" fill="#1e1b4b" /><ellipse cx="32" cy="26" rx="3" ry="4.5" fill="#1e1b4b" />
      <ellipse cx="25" cy="37" rx="4" ry="5" fill="#1e1b4b" />
      <path d="M4 34l-4 6M46 34l4 6" stroke="#f8fafc" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

function Teia() {
  return (
    <div className="deco deco-atras deco-teia" aria-hidden="true">
      <svg width="120" height="120" viewBox="0 0 120 120" fill="none" stroke="#c4b5fd" strokeWidth=".9" opacity=".55">
        <path d="M120 0 20 0M120 0 30 50M120 0 60 90M120 0l0 100M120 0 0 20" />
        {[22, 44, 66, 88].map((r) => (
          <path key={r} d={`M${120 - r} 0Q${120 - r * 0.85} ${r * 0.25} ${120 - r * 0.82} ${r * 0.45}Q${120 - r * 0.6} ${r * 0.62} ${120 - r * 0.5} ${r * 0.78}Q${120 - r * 0.25} ${r * 0.85} 120 ${r}`} />
        ))}
      </svg>
      <div className="aranha">
        <svg width="20" height="64" viewBox="0 0 20 64">
          <path d="M10 0v46" stroke="#c4b5fd" strokeWidth=".8" />
          <path d="M3 48l-3-4M3 52H-1M3 56l-3 4M17 48l3-4M17 52h4M17 56l3 4" stroke="#a78bfa" strokeWidth="1.3" />
          <ellipse cx="10" cy="53" rx="7" ry="8" fill="#2e1065" />
          <circle cx="7.5" cy="51" r="1.4" fill="#fde047" /><circle cx="12.5" cy="51" r="1.4" fill="#fde047" />
        </svg>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Noite estrelada                                                    */
/* ------------------------------------------------------------------ */

function Estrelas({ quantidade = 55 }) {
  const itens = useMemo(
    () => Array.from({ length: quantidade }, () => ({
      left: aleatorio(0, 100), top: aleatorio(0, 100), r: aleatorio(1, 2.6), dur: aleatorio(2, 5), atraso: -aleatorio(0, 5),
    })),
    [quantidade],
  );
  return (
    <div className="deco deco-atras deco-estrelas" aria-hidden="true">
      {itens.map((e, i) => (
        <span key={i} className="estrelinha"
          style={{ left: e.left + '%', top: e.top + '%', width: e.r * 2, height: e.r * 2, animationDuration: `${e.dur}s`, animationDelay: `${e.atraso}s` }} />
      ))}
      <span className="estrela-cadente" />
      <span className="estrela-cadente" style={{ top: '38%', left: '55%', animationDelay: '-6s', animationDuration: '13s' }} />
    </div>
  );
}

function Lua() {
  return (
    <svg width="60" height="64" viewBox="0 0 60 64" aria-hidden="true">
      <path d="M38 6a26 26 0 1 0 16 44A22 22 0 1 1 38 6z" fill="#fde68a" />
      <circle cx="20" cy="40" r="2.5" fill="#fcd34d" /><circle cx="28" cy="50" r="1.8" fill="#fcd34d" />
      <path d="M17 30q2.5 2 5 0M29 33q2.5 2 5 0" stroke="#92400e" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M22 39q3 2.5 6 0" stroke="#92400e" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <text x="48" y="14" fontSize="9" fill="#e0e7ff" fontWeight="700" className="zzz">z</text>
      <text x="54" y="6" fontSize="7" fill="#e0e7ff" fontWeight="700" className="zzz" style={{ animationDelay: '-1s' }}>z</text>
    </svg>
  );
}

function Coruja() {
  return (
    <svg className="boneco" width="54" height="72" viewBox="0 0 54 72" aria-hidden="true">
      <path d="M2 66h50" stroke="#78350f" strokeWidth="4" strokeLinecap="round" />
      <path d="M8 22 6 8l10 8M46 22l2-14-10 8" fill="#8b5e34" />
      <ellipse cx="27" cy="40" rx="21" ry="25" fill="#8b5e34" />
      <ellipse cx="27" cy="48" rx="13" ry="15" fill="#d6b48a" />
      <path d="M20 44l2 3 2-3M26 49l2 3 2-3M32 44l2 3 2-3M23 55l2 3 2-3M29 55l2 3 2-3" stroke="#8b5e34" strokeWidth="1.2" fill="none" />
      <circle cx="18" cy="28" r="8" fill="#fff" /><circle cx="36" cy="28" r="8" fill="#fff" />
      <circle cx="18" cy="28" r="4" fill="#1c1917" /><circle cx="36" cy="28" r="4" fill="#1c1917" />
      <g className="piscar-olhos" fill="#8b5e34"><rect x="9" y="19" width="18" height="18" /><rect x="27" y="19" width="18" height="18" /></g>
      <path d="M24 34l3 5 3-5z" fill="#f59e0b" />
      <path d="M18 64v4M36 64v4M15 64v3M39 64v3" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Carnaval                                                           */
/* ------------------------------------------------------------------ */

const Confeti = ({ tamanho, cor }) => (
  <svg width={tamanho * 0.6} height={tamanho} viewBox="0 0 6 10"><rect width="6" height="10" rx="1" fill={cor} /></svg>
);

function Mascara() {
  return (
    <svg className="boneco" width="76" height="66" viewBox="0 0 76 66" aria-hidden="true">
      <path d="M58 22q4-18 14-20-4 10-8 22" fill="#22d3ee" />
      <path d="M60 24q10-12 16-10-8 6-12 14" fill="#facc15" />
      <path d="M4 26q16-10 34 0 18-10 34 0-2 18-16 20-10 1-18-8-8 9-18 8C6 44 4 32 4 26z" fill="#a21caf" />
      <path d="M4 26q16-10 34 0 18-10 34 0" stroke="#facc15" strokeWidth="2.4" fill="none" />
      <path d="M14 31q6-6 13 0-6 6-13 0zM49 31q7-6 13 0-6 6-13 0z" fill="#1e1b4b" />
      <circle cx="38" cy="38" r="2.4" fill="#facc15" />
      <path d="M8 40q-6 10-2 24" stroke="#facc15" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function Baloes() {
  return (
    <svg className="flutuar" width="48" height="78" viewBox="0 0 48 78" aria-hidden="true">
      <path d="M14 34q4 20 10 40M34 30q-2 22-10 44" stroke="#e5e7eb" strokeWidth="1.2" fill="none" />
      <ellipse cx="14" cy="20" rx="11" ry="14" fill="#f43f5e" /><path d="M12 34h4l-2 3z" fill="#f43f5e" />
      <ellipse cx="34" cy="17" rx="11" ry="14" fill="#facc15" /><path d="M32 31h4l-2 3z" fill="#facc15" />
      <ellipse cx="10" cy="14" rx="2.5" ry="4" fill="#fff" opacity=".5" /><ellipse cx="30" cy="11" rx="2.5" ry="4" fill="#fff" opacity=".5" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */

const FUNDO = {
  natal: ({ semLateral, animar }) => (
    <>
      <Fio semLateral={semLateral} corFio="#2f4a33" cores={['#ef4444', '#facc15', '#22c55e', '#3b82f6']} Peca={Luz} />
      {animar && <Queda Forma={Floco} cores={['#9fb8d6']} opacidade={0.7} />}
    </>
  ),
  verao: ({ semLateral, animar }) => (
    <>
      <Ondas semLateral={semLateral} />
      {animar && <Voadores Forma={Gaivota} cor="rgba(12,74,110,.55)" />}
    </>
  ),
  primavera: ({ animar }) => animar && (
    <Queda Forma={Petala} quantidade={22} cores={['#f9a8d4', '#fbcfe8', '#f472b6', '#fecdd3']} tamanho={[14, 22]} girar />
  ),
  santos: ({ semLateral }) => (
    <Fio semLateral={semLateral} n={30} corFio="#78716c" cores={['#e11d48', '#f59e0b', '#16a34a', '#2563eb', '#f97316', '#a855f7']} Peca={Bandeirinha} />
  ),
  outono: ({ animar }) => animar && (
    <Queda Forma={Folha} quantidade={20} cores={['#ea580c', '#dc2626', '#d97706', '#eab308', '#9a3412']} tamanho={[16, 26]} duracao={[12, 22]} girar opacidade={0.85} />
  ),
  halloween: ({ animar }) => (
    <>
      <Teia />
      {animar && <Voadores quantidade={3} Forma={Morcego} cor="#a78bfa" topo={[50, 260]} duracao={[18, 26]} classe="morcego" />}
    </>
  ),
  noite: () => <Estrelas />,
  carnaval: ({ animar }) => animar && (
    <Queda Forma={Confeti} quantidade={34} cores={['#f43f5e', '#facc15', '#22d3ee', '#a855f7', '#22c55e', '#fb923c']} tamanho={[8, 13]} duracao={[8, 16]} girar opacidade={0.9} />
  ),
};

const LATERAL = {
  natal: () => <><Arvore /><BonecoDeNeve /></>,
  verao: () => <><Sol /><Barco /></>,
  primavera: () => <><Flores /><Borboleta /></>,
  santos: () => <><Sardinha /><Manjerico /></>,
  outono: () => <><Cogumelo /><Ourico /></>,
  halloween: () => <><Abobora /><Fantasma /></>,
  noite: () => <><Lua /><Coruja /></>,
  carnaval: () => <><Mascara /><Baloes /></>,
};

/** Decorações por cima da página (neve, luzes, pétalas…). */
export function DecoracoesFundo({ semLateral = false }) {
  const { ativo, animar } = useTema();
  const F = FUNDO[ativo];
  return F ? <F semLateral={semLateral} animar={animar} /> : null;
}

/** Bonecos no fundo do menu lateral. */
export function DecoracaoLateral() {
  const { ativo } = useTema();
  const L = LATERAL[ativo];
  return L ? <div className="deco-lateral"><L /></div> : null;
}
