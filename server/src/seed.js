// Dados iniciais: concelhos (regras) e casas ativas.
// Corre automaticamente quando a base de dados está vazia, ou à mão com `npm run seed`.
import { fileURLToPath } from 'node:url';
import { db, tx } from './db.js';

// dia_limite: dia do mês seguinte até ao qual se declara/paga. 31 = último dia do mês seguinte.
const ZEROS = 'Mesmo sem dormidas é obrigatório declarar o mês a zeros.';
const CONCELHOS = [
  {
    nome: 'Portimão', camara: 'Câmara Municipal de Portimão', cor: '#dce6f1', ordem: 1,
    limite_noites: 7, tarifa_alta: 2, tarifa_baixa: 1, dia_limite: 31,
    link: 'https://maisfacil.cm-portimao.pt/area-de-municipe/autenticacao#',
    contacto: null,
    notas: `Prazo: até ao final do mês seguinte.
Época alta (1/abr–31/out): 2€; época baixa (1/nov–31/mar): 1€ por pessoa/dormida.
Máx. 7 noites seguidas por hóspede com mais de 13 anos.
${ZEROS}`,
  },
  {
    nome: 'Lagoa', camara: 'Câmara Municipal de Lagoa', cor: '#ffff00', ordem: 2,
    limite_noites: 7, tarifa_alta: 2, tarifa_baixa: 1, dia_limite: 10,
    link: 'https://tmtlagoa.cm-lagoa.pt/ptt/login.xhtml',
    contacto: '282 380 458',
    notas: `Prazo: até dia 10 do mês seguinte.
Época alta (1/abr–31/out): 2€; época baixa (1/nov–31/mar): 1€ por pessoa/dormida.
Hóspedes com 13 anos ou mais. Máx. 7 noites seguidas por pessoa.
${ZEROS}`,
  },
  {
    nome: 'Loulé', camara: 'Câmara Municipal de Loulé', cor: '#7fdc85', ordem: 3,
    limite_noites: 5, tarifa_alta: 2, tarifa_baixa: 1, dia_limite: 31,
    link: 'https://servicosonline.cm-loule.pt/autenticacao#',
    contacto: '289 400 829',
    notas: `Prazo: até ao fim do mês seguinte.
Época alta (1/abr–31/out): 2€; época baixa (1/nov–31/mar): 1€ por pessoa/noite.
Máx. 5 noites consecutivas por estadia, por pessoa.
${ZEROS}`,
  },
  {
    nome: 'Albufeira', camara: 'Câmara Municipal de Albufeira', cor: '#5ccaf3', ordem: 4,
    limite_noites: 7, tarifa_alta: 2, tarifa_baixa: 0, dia_limite: 31,
    link: 'https://taxaturistica.cm-albufeira.pt/ptt/login.xhtml',
    contacto: null,
    notas: `Prazo: até ao final do mês seguinte.
Época alta (1/abr–31/out): 2€ por pessoa/noite. Época baixa: a taxa não é aplicada.
Pessoas com idade superior a 13 anos. Máx. 7 noites consecutivas por hóspede e por estadia.
${ZEROS}`,
  },
  {
    nome: 'Olhão', camara: 'Câmara Municipal de Olhão', cor: '#d9f2d0', ordem: 5,
    limite_noites: 5, tarifa_alta: 2, tarifa_baixa: 1, dia_limite: 8,
    link: 'https://servicosonline.cm-olhao.pt/',
    contacto: null,
    notas: `Prazo: até dia 8 do mês seguinte.
Época alta (1/abr–31/out): 2€; época baixa (1/nov–31/mar): 1€ por pessoa/dormida.
Máx. 5 noites por estadia e por pessoa. Não sujeita a IVA.
Isentos: menores de 16 anos, incapacidade ≥ 60% e acompanhante de pessoa em tratamento médico.
${ZEROS}`,
  },
  {
    nome: 'Vila Real de Santo António', camara: 'Câmara Municipal de Vila Real de Santo António', cor: '#f4b183', ordem: 6,
    limite_noites: 7, tarifa_alta: 1, tarifa_baixa: 1, dia_limite: 15,
    link: 'https://taxaturistica.cm-vrsa.pt/?redirect_uri=declarations',
    contacto: '281 510 000 · geral@cm-vrsa.pt',
    notas: `Prazo: até dia 15 do mês seguinte.
1€ por pessoa/noite todo o ano. Máx. 7 noites consecutivas.
Isentos até aos 10 anos (inclusive); 11–13 anos pagam 50% (0,50€). Campismo: 0,50€.
${ZEROS}`,
  },
];

// [concelho, localidade, OBJ, nome]
const CASAS = [
  ['Portimão', 'Alvor', 'PT6630.905.1', 'Alvor Bay Dream'],
  ['Portimão', 'Portimão', 'PT6650.6.1', 'Casa Ninho do Mocho'],
  ['Portimão', 'Portimão', 'PT6650.8.1', 'Apartamento do Tio_ Algarve Mor_418'],
  ['Portimão', 'Portimão', 'PT6650.9.1', 'T1 Mirasol 9 C'],
  ['Portimão', 'Portimão', 'PT6650.161.1', 'Vista Park Residence'],
  ['Lagoa', 'Ferragudo', 'PT6690.600.1', 'Sol'],
  ['Lagoa', 'Porches', 'PT6700.22.1', 'Be my Guest'],
  ['Lagoa', 'Porches', 'PT6700.300.1', 'Casa dos Pombinhos'],
  ['Lagoa', 'Porches', 'PT6700.500.1', 'Algarve Treasure'],
  ['Lagoa', 'Porches', 'PT6700.502.1', 'Ocean Mood'],
  ['Loulé', 'Vilamoura', 'PT6760.59.1', 'The Residence at Victoria'],
  ['Loulé', 'Vilamoura', 'PT6760.90.1', 'Mediterrâneo'],
  ['Loulé', 'Vilamoura', 'PT6760.171.1', 'Pine Hills Esmeralda'],
  ['Loulé', 'Vilamoura', 'PT6760.171.2', 'Pine Hills Ametista'],
  ['Loulé', 'Vilamoura', 'PT6760.171.3', 'Pine Hills Rubi'],
  ['Loulé', 'Vilamoura', 'PT6760.171.5', 'Pine Hills Pérola'],
  ['Loulé', 'Vilamoura', 'PT6760.171.7', 'Pine Hills Turquesa'],
  ['Loulé', 'Vilamoura', 'PT6760.171.8', 'Pine Hills Ambar'],
  ['Loulé', 'Vilamoura', 'PT6760.171.9', 'Pine Hills Cristal'],
  ['Loulé', 'Vilamoura', 'PT6760.171.12', 'Pine Hills Diamante'],
  ['Loulé', 'Vilamoura', 'PT6760.171.14', 'Pine Hills Reva'],
  ['Loulé', 'Vilamoura', 'PT6760.171.15', 'Pine Hills Jade'],
  ['Loulé', 'Vilamoura', 'PT6760.171.16', 'Pine Hills Diadema'],
  ['Loulé', 'Vilamoura', 'PT6760.385.1', 'Brisa dos Pinheiros'],
  ['Loulé', 'Vilamoura', 'PT6760.402.1', 'Vilas Mouriscas'],
  ['Loulé', 'Vilamoura', 'PT6760.568.1', 'Villa Vera V4'],
  ['Loulé', 'Vilamoura', 'PT6760.584.1', 'T2 Cassias'],
  ['Loulé', 'Loulé', 'PT6860.140.1', 'Villa Rosa'],
  ['Loulé', 'Boliqueime', 'PT6801.500.1', 'Recanto Murta V6'],
  ['Loulé', 'Boliqueime', 'PT6801.510.1', 'Monte Sol V6'],
  ['Albufeira', 'Albufeira', 'PT6800.36.1', 'Vista mar'],
  ['Albufeira', 'Albufeira', 'PT6800.80.1', 'Villa Genoveva'],
  ['Albufeira', 'Albufeira', 'PT6800.156.1', 'Apartamento Dream View'],
  ['Albufeira', 'Albufeira', 'PT6800.199.1', 'Casa do Miguel'],
  ['Albufeira', 'Albufeira', 'PT6800.212.2', 'Colina View'],
  ['Albufeira', 'Albufeira', 'PT6800.213.1', 'Villa Areias'],
  ['Albufeira', 'Albufeira', 'PT6800.360.1', 'Casa Rocha'],
  ['Albufeira', 'Albufeira', 'PT6800.361.1', 'Casa Antonica'],
  ['Albufeira', 'Albufeira', 'PT6800.456.1', 'Cristal V4'],
  ['Albufeira', 'Albufeira', 'PT6800.503.1', 'Monte da Eira'],
  ['Albufeira', 'Albufeira', 'PT6800.522.1', 'Casa das Camélias V5 Lote 32'],
  ['Albufeira', 'Albufeira', 'PT6800.531.1', 'Corcovada V4'],
  ['Albufeira', 'Albufeira', 'PT6800.532.1', 'Villa Corcovada Lote 28'],
  ['Albufeira', 'Albufeira', 'PT6800.533.1', 'Nannoush - VIP Properties'],
  ['Albufeira', 'Albufeira', 'PT6800.567.1', 'Villa Rosa Sesmarias-Albufeira'],
  ['Albufeira', 'Albufeira', 'PT6800.701.1', 'Casa Roberts'],
  ['Albufeira', 'Albufeira', 'PT6800.702.1', 'Aladdin V5 - VIP Properties'],
  ['Albufeira', 'Albufeira', 'PT6800.703.1', 'Vila das Amendoeiras V6 Lote 47 Marina'],
  ['Albufeira', 'Albufeira', 'PT6800.705.1', 'Casa Galé 600m from the beach'],
  ['Albufeira', 'Albufeira', 'PT6800.707.2', 'Villa Mathilda'],
  ['Albufeira', 'Albufeira', 'PT6800.708.1', 'Villa Pescada'],
  ['Albufeira', 'Albufeira', 'PT6800.709.1', 'Happy Moments'],
  ['Albufeira', 'Albufeira', 'PT6800.712.1', 'Penthouse Milea'],
  ['Albufeira', 'Albufeira', 'PT6800.713.1', 'Villa Monteiro V4'],
  ['Albufeira', 'Albufeira', 'PT6800.717.1', 'Villa Fernandes'],
  ['Albufeira', 'Albufeira', 'PT6800.718.1', 'Villa Maria'],
  ['Albufeira', 'Albufeira', 'PT6800.728.1', 'Jenny Nº4 V4'],
  ['Albufeira', 'Albufeira', 'PT6800.754.1', 'Villa Jacaranda V3'],
  ['Albufeira', 'Albufeira', 'PT6800.755.1', 'Vila Parra'],
  ['Albufeira', 'Albufeira', 'PT6800.756.1', 'Villa Encosta dos Salgados'],
  ['Albufeira', 'Albufeira', 'PT6800.758.1', 'Libertos V4'],
  ['Albufeira', 'Albufeira', 'PT6800.761.1', 'V3 Caliços - Elisia'],
  ['Albufeira', 'Albufeira', 'PT6800.770.1', 'Casa LY V3'],
  ['Albufeira', 'Albufeira', 'PT6800.808.1', 'Casa da Marina V4 Lote 42'],
  ['Albufeira', 'Albufeira', 'PT6800.832.1', 'Casa Lima V6'],
  ['Albufeira', 'Albufeira', 'PT6800.840.1', 'Vila Nobre V4'],
  ['Albufeira', 'Albufeira', 'PT6800.856.1', 'V3 Falésia'],
  ['Albufeira', 'Albufeira', 'PT6800.858.1', 'Villa Magna Apt 401'],
  ['Albufeira', 'Albufeira', 'PT6800.868.1', 'Sol Salgado'],
  ['Albufeira', 'Albufeira', 'PT6800.881.1', 'Aguia M T2'],
  ['Albufeira', 'Albufeira', 'PT6800.882.1', 'Demi Lote 18 V5'],
  ['Albufeira', 'Albufeira', 'PT6800.883.1', 'Cerro Aguia AM V2'],
  ['Albufeira', 'Albufeira', 'PT6800.885.1', 'V3 Aguia M'],
  ['Albufeira', 'Albufeira', 'PT6800.886.1', 'Casa Sónia V3 Lote 69'],
  ['Albufeira', 'Albufeira', 'PT6800.886.2', 'Casa Vitória V3 Lote 68'],
  ['Albufeira', 'Albufeira', 'PT6800.886.3', 'Vila Linda Lote 67'],
  ['Albufeira', 'Albufeira', 'PT6800.887.1', 'Jardins Marina T2'],
  ['Albufeira', 'Albufeira', 'PT6800.889.1', 'The LightHouse'],
  ['Albufeira', 'Albufeira', 'PT6800.890.1', 'Casa Pires V3 Lote 79'],
  ['Albufeira', 'Albufeira', 'PT6800.895.1', 'V2 Caliços'],
  ['Albufeira', 'Albufeira', 'PT6800.910.1', 'Vila Carmen V5'],
  ['Albufeira', 'Albufeira', 'PT6800.982.1', 'Safira V2'],
  ['Albufeira', 'Albufeira', 'PT6800.985.1', 'Viva One - Vip Properties'],
  ['Albufeira', 'Albufeira', 'PT6800.987.1', 'V8 Villa Bastos'],
  ['Albufeira', 'Albufeira', 'PT6800.988.1', 'Valmangude T2 Sunny Escape'],
  ['Albufeira', 'Galé', 'PT6802.14.1', 'Casa Flor de Maio'],
  ['Albufeira', 'Galé', 'PT6802.15.1', 'Casa Colibri'],
  ['Albufeira', 'Galé', 'PT6802.16.1', 'Villa Blue Ocean'],
  ['Albufeira', 'Galé', 'PT6802.19.1', 'Villa Inês'],
  ['Albufeira', 'Galé', 'PT6802.20.1', 'Salgados Beach & Golf Apartment'],
  ['Albufeira', 'Galé', 'PT6802.20.2', 'Algarve Sun-Sea Retreat'],
  ['Albufeira', 'Galé', 'PT6802.20.3', 'Salgados Golden Coast'],
  ['Albufeira', 'Galé', 'PT6802.23.1', 'Casa Pierre V2'],
  ['Albufeira', 'Galé', 'PT6802.24.1', 'V3 Paulo Galé'],
  ['Albufeira', 'Galé', 'PT6802.25.1', 'Villa Mariana'],
  ['Albufeira', 'Galé', 'PT6802.26.1', 'Villa dos Sonhos'],
  ['Albufeira', 'Galé', 'PT6802.600.1', 'Casa do Sol'],
  ['Albufeira', 'Guia', 'PT6805.100.1', 'Villa Natura'],
  ['Albufeira', 'Guia', 'PT6805.300.1', 'Arribas Villa'],
  ['Albufeira', 'Paderne', 'PT6815.300.1', 'Vivenda Flor de Lis'],
  ['Albufeira', 'Ferreiras', 'PT6820.100.1', 'Villa Bela Vitta'],
  ['Olhão', 'Olhão', 'PT6900.50.1', 'Apartment Olhão'],
  ['Olhão', 'Olhão', 'PT6900.70.1', 'Magnolia'],
  ['Olhão', 'Olhão', 'PT6900.80.1', 'Casa da felicidade'],
  ['Olhão', 'Olhão', 'PT6900.607.1', 'Wave Dream'],
  ['Vila Real de Santo António', 'Manta Rota', 'PT6980.100.1', 'Manta Rota 450m from the Beach'],
  ['Vila Real de Santo António', 'Vila Nova de Cacela', 'PT6945.660.1', 'Orchidée'],
];

export function seed() {
  tx(() => {
    const insC = db.prepare(`INSERT OR IGNORE INTO concelhos
      (nome, camara, link, contacto, dia_limite, limite_noites, tarifa_alta, tarifa_baixa, cor, notas, ordem)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
    for (const c of CONCELHOS) {
      insC.run(c.nome, c.camara, c.link, c.contacto, c.dia_limite, c.limite_noites, c.tarifa_alta, c.tarifa_baixa, c.cor, c.notas, c.ordem);
    }
    const ids = Object.fromEntries(db.prepare('SELECT id, nome FROM concelhos').all().map((c) => [c.nome, c.id]));
    const insCasa = db.prepare('INSERT OR IGNORE INTO casas (codigo, nome, localidade, concelho_id) VALUES (?,?,?,?)');
    for (const [concelho, localidade, codigo, nome] of CASAS) insCasa.run(codigo, nome, localidade, ids[concelho]);
  });
}

/**
 * Atualizações de dados que correm uma única vez em bases de dados já existentes.
 * v2 (2026-12-04): prazos, links, contactos e notas confirmados para os 6 concelhos.
 */
function atualizarDados() {
  const feito = db.prepare("SELECT valor FROM configuracoes WHERE chave = 'dados_versao'").get();
  if (Number(feito?.valor) >= 2) return;
  tx(() => {
    const upd = db.prepare('UPDATE concelhos SET dia_limite = ?, link = ?, contacto = ?, notas = ? WHERE nome = ?');
    for (const c of CONCELHOS) upd.run(c.dia_limite, c.link, c.contacto, c.notas, c.nome);
    db.prepare("INSERT INTO configuracoes (chave, valor) VALUES ('dados_versao', '2') ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor").run();
  });
  console.log('Concelhos atualizados: prazos, links e contactos.');
}

export function seedSeVazio() {
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM concelhos').get();
  if (n === 0) {
    seed();
    db.prepare("INSERT OR REPLACE INTO configuracoes (chave, valor) VALUES ('dados_versao', '2')").run();
    console.log(`Base de dados criada com ${CONCELHOS.length} concelhos e ${CASAS.length} casas.`);
  } else {
    atualizarDados();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  seed();
  console.log('Seed concluído (registos existentes não foram alterados).');
}
