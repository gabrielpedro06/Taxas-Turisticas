import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Modal, Campo, Erro } from './ui.jsx';
import { euro, hoje, nomePeriodo, num } from '../util.js';

/** Editar o estado de uma casa num mês: declarado / pago, data, valor, referência. */
export default function DeclaracaoModal({ aberto, casa, periodo, totais, declaracao, onFechar, onGravado }) {
  const [f, setF] = useState({});
  const [erro, setErro] = useState('');
  const [aGravar, setAGravar] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    const d = declaracao || {};
    setErro('');
    setF({
      estado: d.estado === 'pendente' || !d.estado ? 'pago' : d.estado,
      data_declaracao: d.data_declaracao || hoje(),
      data_pagamento: d.data_pagamento || hoje(),
      valor_pago: d.valor_pago ?? totais?.valor ?? 0,
      dormidas_declaradas: d.dormidas_declaradas ?? totais?.sujeitas ?? 0,
      referencia: d.referencia || '',
      notas: d.notas || '',
    });
  }, [aberto, declaracao, totais]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function gravar(estado = f.estado) {
    setAGravar(true);
    setErro('');
    try {
      await api.put('/declaracoes', {
        ...f,
        estado,
        casa_id: casa.id,
        periodo,
        data_declaracao: estado === 'pendente' ? null : f.data_declaracao,
        data_pagamento: estado === 'pago' ? f.data_pagamento : null,
        valor_pago: estado === 'pago' ? f.valor_pago : null,
      });
      onGravado?.();
      onFechar();
    } catch (e) {
      setErro(e.message);
    } finally {
      setAGravar(false);
    }
  }

  if (!casa) return null;
  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo={`${casa.nome} · ${nomePeriodo(periodo)}`}>
      <p className="muted pequeno">
        {casa.codigo} · Calculado: <strong>{num(totais?.sujeitas)}</strong> dormidas sujeitas ·{' '}
        <strong>{euro(totais?.valor)}</strong>
        {totais?.reservas === 0 && ' · Sem reservas — declarar a zeros'}
      </p>
      <div className="grelha-2">
        <Campo label="Estado">
          <select value={f.estado} onChange={set('estado')}>
            <option value="pendente">Por declarar</option>
            <option value="declarado">Declarado (falta pagar)</option>
            <option value="pago">Pago</option>
          </select>
        </Campo>
        <Campo label="Data da declaração">
          <input type="date" value={f.data_declaracao || ''} onChange={set('data_declaracao')} disabled={f.estado === 'pendente'} />
        </Campo>
        <Campo label="Dormidas declaradas">
          <input type="number" min="0" value={f.dormidas_declaradas} onChange={set('dormidas_declaradas')} disabled={f.estado === 'pendente'} />
        </Campo>
        <Campo label="Data de pagamento">
          <input type="date" value={f.data_pagamento || ''} onChange={set('data_pagamento')} disabled={f.estado !== 'pago'} />
        </Campo>
        <Campo label="Valor pago (€)">
          <input type="number" step="0.01" min="0" value={f.valor_pago} onChange={set('valor_pago')} disabled={f.estado !== 'pago'} />
        </Campo>
        <Campo label="Referência / guia">
          <input value={f.referencia} onChange={set('referencia')} placeholder="Ex.: ref. MB, nº guia" />
        </Campo>
      </div>
      <Campo label="Notas">
        <textarea rows={2} value={f.notas} onChange={set('notas')} />
      </Campo>
      <Erro msg={erro} />
      <div className="acoes">
        {declaracao?.id && declaracao.estado !== 'pendente' && (
          <button className="btn" onClick={() => gravar('pendente')} disabled={aGravar}>Voltar a "por declarar"</button>
        )}
        <span className="espaco" />
        <button className="btn" onClick={onFechar}>Cancelar</button>
        <button className="btn btn-primario" onClick={() => gravar()} disabled={aGravar}>Gravar</button>
      </div>
    </Modal>
  );
}
