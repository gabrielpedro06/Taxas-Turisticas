import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './supabase.js';

// Cores usadas nas pré-visualizações do seletor (lado, fundo, cartão, botão).
export const TEMAS = [
  { id: 'claro', nome: 'Claro', mini: { lado: '#ffffff', ladoTxt: '#4f46e5', fundo: '#f5f6fa', cartao: '#ffffff', botao: '#4f46e5' } },
  { id: 'escuro', nome: 'Escuro', mini: { lado: '#111a2b', ladoTxt: '#a5b4fc', fundo: '#0b1120', cartao: '#172236', botao: '#6366f1' } },
  { id: 'oceano', nome: 'Oceano', mini: { lado: '#ffffff', ladoTxt: '#0e7490', fundo: '#f0f7f9', cartao: '#ffffff', botao: '#0e7490' } },
  { id: 'floresta', nome: 'Floresta', mini: { lado: '#0f2a1b', ladoTxt: '#d1e7d8', fundo: '#f3f7f3', cartao: '#ffffff', botao: '#15803d' } },
  { id: 'por-do-sol', nome: 'Pôr-do-sol', mini: { lado: '#ffffff', ladoTxt: '#c2410c', fundo: '#fbf6f2', cartao: '#ffffff', botao: '#c2410c' } },
  { id: 'lavanda', nome: 'Lavanda', mini: { lado: '#ffffff', ladoTxt: '#7c3aed', fundo: '#f7f5fc', cartao: '#ffffff', botao: '#7c3aed' } },
  { id: 'azulejo', nome: 'Azulejo', mini: { lado: '#1e3a8a', ladoTxt: '#dbeafe', fundo: '#f3f6fb', cartao: '#ffffff', botao: '#1d4ed8' } },
  { id: 'grafite', nome: 'Grafite', mini: { lado: '#18181b', ladoTxt: '#e4e4e7', fundo: '#f4f4f5', cartao: '#ffffff', botao: '#27272a' } },
  { id: 'natal', nome: 'Natal', animado: true, mini: { lado: '#8f1d1d', ladoTxt: '#fde8e8', fundo: '#faf6f0', cartao: '#ffffff', botao: '#166534' } },
  { id: 'carnaval', nome: 'Carnaval', animado: true, mini: { lado: '#86198f', ladoTxt: '#fae8ff', fundo: '#fcf7fd', cartao: '#ffffff', botao: '#c026d3' } },
  { id: 'primavera', nome: 'Primavera', animado: true, mini: { lado: '#ffffff', ladoTxt: '#db2777', fundo: '#fdf6f8', cartao: '#ffffff', botao: '#db2777' } },
  { id: 'santos', nome: 'Santos Populares', animado: true, mini: { lado: '#9f1239', ladoTxt: '#ffe4e6', fundo: '#fffaf0', cartao: '#ffffff', botao: '#e11d48' } },
  { id: 'verao', nome: 'Verão Algarve', animado: true, mini: { lado: '#0c4a6e', ladoTxt: '#e0f2fe', fundo: '#fbf6ec', cartao: '#ffffff', botao: '#0369a1' } },
  { id: 'outono', nome: 'Outono', animado: true, mini: { lado: '#5b2a0d', ladoTxt: '#fde7d0', fundo: '#faf5ee', cartao: '#ffffff', botao: '#b45309' } },
  { id: 'halloween', nome: 'Halloween', animado: true, mini: { lado: '#1c0f2e', ladoTxt: '#fdba74', fundo: '#120d1d', cartao: '#1f1630', botao: '#ea580c' } },
  { id: 'noite', nome: 'Noite estrelada', animado: true, mini: { lado: '#0e1433', ladoTxt: '#fcd34d', fundo: '#0b1026', cartao: '#151d42', botao: '#5b6cff' } },
];
const IDS = new Set(TEMAS.map((t) => t.id));

/** Tema do modo "auto" para cada mês (índice 0 = janeiro). */
const POR_MES = ['claro', 'carnaval', 'primavera', 'primavera', 'primavera', 'santos', 'verao', 'verao', 'outono', 'halloween', 'outono', 'natal'];
export const DESCRICAO_AUTO =
  'Carnaval em fevereiro, Primavera de março a maio, Santos Populares em junho, Verão Algarve em julho e agosto, Outono em setembro e novembro, Halloween em outubro, Natal em dezembro e Claro em janeiro.';

export function temaAutomatico(data = new Date()) {
  return POR_MES[data.getMonth()];
}

const valido = (t) => (t === 'auto' || IDS.has(t) ? t : 'claro');
const lerLocal = () => ({
  escolha: valido(localStorage.getItem('tema') || 'claro'),
  animacoes: localStorage.getItem('animacoes') !== 'nao',
});

const TemaCtx = createContext(null);

export function TemaProvider({ children }) {
  const [{ escolha, animacoes }, setEstado] = useState(lerLocal);
  const ativo = escolha === 'auto' ? temaAutomatico() : escolha;
  const reduzir = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const animar = animacoes && !reduzir;

  useEffect(() => {
    const el = document.documentElement;
    el.dataset.tema = ativo;
    el.dataset.animacoes = animar ? 'sim' : 'nao';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(el).getPropertyValue('--primary').trim() || '#4f46e5');
  }, [ativo, animar]);

  // A preferência fica guardada na conta (Supabase) para acompanhar o utilizador noutros computadores.
  const atualRef = useRef({ escolha, animacoes });
  atualRef.current = { escolha, animacoes };
  const guardar = useCallback((novo) => {
    const atual = atualRef.current;
    const e = { ...atual, ...novo, escolha: valido(novo.escolha ?? atual.escolha) };
    setEstado(e);
    localStorage.setItem('tema', e.escolha);
    localStorage.setItem('animacoes', e.animacoes ? 'sim' : 'nao');
    supabase?.auth.getSession().then(({ data }) => {
      if (data.session) supabase.auth.updateUser({ data: { tema: e.escolha, animacoes: e.animacoes } }).catch(() => {});
    });
  }, []);

  /** Chamado depois do login: aplica a preferência guardada na conta, se existir. */
  const sincronizar = useCallback((metadata) => {
    if (!metadata?.tema) return;
    const e = { escolha: valido(metadata.tema), animacoes: metadata.animacoes !== false };
    localStorage.setItem('tema', e.escolha);
    localStorage.setItem('animacoes', e.animacoes ? 'sim' : 'nao');
    setEstado(e);
  }, []);

  const valor = useMemo(
    () => ({ escolha, ativo, animacoes, animar, reduzir, setTema: (t) => guardar({ escolha: t }), setAnimacoes: (a) => guardar({ animacoes: a }), sincronizar }),
    [escolha, ativo, animacoes, animar, reduzir, guardar, sincronizar],
  );
  return <TemaCtx.Provider value={valor}>{children}</TemaCtx.Provider>;
}

export const useTema = () => useContext(TemaCtx);
