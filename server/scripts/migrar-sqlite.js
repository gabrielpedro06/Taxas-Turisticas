// Copia os dados da base de dados local antiga (server/data/taxas.db, SQLite) para a Supabase.
// Uso: npm run db:migrar-local            (só se a Supabase estiver vazia)
//      npm run db:migrar-local -- --substituir   (apaga o que estiver na Supabase e copia tudo)
// Os dados pessoais dos clientes (coluna "original") NÃO são copiados.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql, SCHEMA, BLOQUEAR_API, TABELAS } from '../src/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ficheiro = process.env.SQLITE_PATH || path.resolve(__dirname, '..', 'data', 'taxas.db');
const substituir = process.argv.includes('--substituir');

if (!fs.existsSync(ficheiro)) {
  console.error('Não encontrei a base de dados local em', ficheiro);
  process.exit(1);
}

const local = new DatabaseSync(ficheiro, { readOnly: true });
const ler = (t) => local.prepare(`SELECT * FROM ${t}`).all();
const temColuna = (t, c) => local.prepare(`PRAGMA table_info(${t})`).all().some((x) => x.name === c);
const bool = (v) => Boolean(v);
const dataHora = (s) => (s ? new Date(String(s).replace(' ', 'T') + 'Z') : new Date());

try {
  await sql.unsafe(SCHEMA);
  await sql.unsafe(BLOQUEAR_API);

  const [{ n }] = await sql`SELECT COUNT(*)::int AS n FROM concelhos`;
  if (n > 0 && !substituir) {
    console.error(`A Supabase já tem ${n} concelhos. Para apagar e copiar tudo de novo: npm run db:migrar-local -- --substituir`);
    process.exitCode = 1;
  } else {
    const contagem = await sql.begin(async (tx) => {
      if (n > 0) await tx.unsafe(`TRUNCATE ${TABELAS.join(', ')} RESTART IDENTITY CASCADE`);

      const concelhos = ler('concelhos').map((c) => ({
        id: c.id, nome: c.nome, camara: c.camara, link: c.link, utilizador_portal: c.utilizador_portal,
        contacto: temColuna('concelhos', 'contacto') ? c.contacto : null, dia_limite: c.dia_limite,
        limite_noites: c.limite_noites, tarifa_alta: c.tarifa_alta, tarifa_baixa: c.tarifa_baixa,
        inicio_alta: c.inicio_alta, fim_alta: c.fim_alta, cor: c.cor, notas: c.notas, ordem: c.ordem, arquivado: bool(c.arquivado),
      }));
      const casas = ler('casas').map((c) => ({
        id: c.id, codigo: c.codigo, nome: c.nome, localidade: c.localidade, concelho_id: c.concelho_id,
        ativa_desde: c.ativa_desde || null, arquivada: bool(c.arquivada), arquivada_em: c.arquivada_em, notas: c.notas,
        criada_em: dataHora(c.criada_em),
      }));
      const importacoes = ler('importacoes').map((i) => ({
        id: i.id, ficheiro: i.ficheiro, importado_em: dataHora(i.importado_em), linhas: i.linhas,
        inseridas: i.inseridas, atualizadas: i.atualizadas,
      }));
      const reservas = ler('reservas').map((r) => ({
        id: r.id, numero: r.numero, res_no: r.res_no, codigo: r.codigo, entrada: r.entrada, saida: r.saida,
        noites: r.noites, periodo: r.periodo, estado: r.estado, pax: r.pax, adultos: r.adultos, criancas: r.criancas,
        bebes: r.bebes, tipo: r.tipo, excluida: bool(r.excluida), motivo_exclusao: r.motivo_exclusao,
        editada: bool(r.editada), importacao_id: r.importacao_id,
      }));
      const declaracoes = ler('declaracoes').map((d) => ({
        id: d.id, casa_id: d.casa_id, periodo: d.periodo, estado: d.estado, data_declaracao: d.data_declaracao,
        data_pagamento: d.data_pagamento, valor_pago: d.valor_pago, dormidas_declaradas: d.dormidas_declaradas,
        referencia: d.referencia, notas: d.notas, atualizado_em: dataHora(d.atualizado_em),
      }));
      const configuracoes = ler('configuracoes').filter((c) => c.chave !== 'dados_versao');

      const inserir = async (t, linhas) => {
        for (let i = 0; i < linhas.length; i += 500) await tx`INSERT INTO ${tx(t)} ${tx(linhas.slice(i, i + 500))}`;
        if (linhas.length && 'id' in linhas[0]) {
          await tx.unsafe(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), (SELECT MAX(id) FROM ${t}))`);
        }
      };
      await inserir('concelhos', concelhos);
      await inserir('casas', casas);
      await inserir('importacoes', importacoes);
      await inserir('reservas', reservas);
      await inserir('declaracoes', declaracoes);
      await inserir('configuracoes', configuracoes);
      return { concelhos: concelhos.length, casas: casas.length, importacoes: importacoes.length, reservas: reservas.length, declaracoes: declaracoes.length };
    });
    console.log('Copiado para a Supabase:', contagem);
  }
} catch (e) {
  console.error('Erro:', e.message);
  process.exitCode = 1;
} finally {
  local.close();
  await sql.end();
}
