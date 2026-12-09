// Cria as tabelas na base de dados (Supabase) e, se estiver vazia, carrega os concelhos e as casas iniciais.
// Uso: npm run db:setup
import { sql, SCHEMA, BLOQUEAR_API } from '../src/db.js';
import { CONCELHOS, CASAS, CONFIG_INICIAL } from '../src/dados-iniciais.js';

try {
  await sql.unsafe(SCHEMA);
  await sql.unsafe(BLOQUEAR_API);
  console.log('Tabelas prontas (acesso pela Data API bloqueado).');

  for (const [k, v] of Object.entries(CONFIG_INICIAL)) {
    await sql`INSERT INTO configuracoes (chave, valor) VALUES (${k}, ${v}) ON CONFLICT (chave) DO NOTHING`;
  }

  const [{ n }] = await sql`SELECT COUNT(*)::int AS n FROM concelhos`;
  if (n > 0) {
    console.log(`Já existem ${n} concelhos: dados iniciais não foram carregados.`);
  } else {
    await sql.begin(async (tx) => {
      for (const c of CONCELHOS) {
        await tx`INSERT INTO concelhos ${tx({
          nome: c.nome, camara: c.camara, link: c.link, contacto: c.contacto, dia_limite: c.dia_limite,
          limite_noites: c.limite_noites, tarifa_alta: c.tarifa_alta, tarifa_baixa: c.tarifa_baixa,
          cor: c.cor, notas: c.notas, ordem: c.ordem,
        })}`;
      }
      const ids = Object.fromEntries((await tx`SELECT id, nome FROM concelhos`).map((c) => [c.nome, c.id]));
      const casas = CASAS.map(([concelho, localidade, codigo, nome]) => ({ codigo, nome, localidade, concelho_id: ids[concelho] }));
      await tx`INSERT INTO casas ${tx(casas)}`;
    });
    console.log(`Carregados ${CONCELHOS.length} concelhos e ${CASAS.length} casas.`);
  }
} catch (e) {
  console.error('Erro:', e.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
