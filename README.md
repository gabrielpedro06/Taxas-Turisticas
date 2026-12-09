# Taxas Turísticas

App para gerir a declaração e o pagamento mensal da taxa turística por concelho (Algarve).

- **Frontend:** React (JSX) + Vite
- **Backend:** Node.js + Express (na Vercel corre como função em `api/index.js`)
- **Base de dados e login:** Supabase (Postgres + Supabase Auth)

## Configuração (uma vez)

1. Copia `.env.example` para `.env` e preenche:
   - `DATABASE_URL`: Supabase → **Connect** → *Session pooler* / Shared Pooler (**porta 5432**, não a 6543), com a palavra-passe da base de dados
   - `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`: Supabase → Project Settings → API Keys
2. `npm install`
3. Criar as tabelas:
   - para copiar os dados que já tinhas no SQLite local: `npm run db:migrar-local`
   - ou, para começar do zero com os concelhos e as casas iniciais: `npm run db:setup`
4. Supabase → **Authentication**:
   - *Sign In / Providers* → desliga **Allow new users to sign up**
   - *Users* → **Add user** → cria o teu email e palavra-passe (marca *Auto Confirm User*)

## Desenvolvimento

```bash
npm run dev
```
App em http://localhost:5173 (API em http://localhost:3001). Usa a mesma base de dados da Supabase.

## Deploy na Vercel

1. Importa o repositório do GitHub. Preset **Other**, Root Directory `./` (o `vercel.json` trata do resto).
2. Em *Environment Variables* põe as 3 variáveis do `.env`.
3. Deploy. Cada `git push` para `master` publica uma versão nova.

## Como funciona

1. **Importar reservas:** carregas o Excel (a folha com a coluna `N/Ref`). As reservas são identificadas pelo nº de
   reserva: importar o mesmo ficheiro outra vez atualiza-as, não as duplica. Uma reserva corrigida à mão não é
   substituída. Só se guardam os dados necessários para a taxa (sem nomes nem contactos de clientes).
2. **Liquidação mensal:** soma por concelho e casa as reservas do mês (o mês é o da **entrada**).
   Uma casa sem reservas aparece a zeros, porque também tem de ser declarada.
3. **Marcar declarado/pago:** por casa, ou várias de uma vez. Fica registado quem marcou.
4. **Painel:** alertas por concelho e mês, em atraso ou perto do prazo (calculados na hora de Lisboa).

### Regras de cálculo (por reserva)

| Campo | Fórmula |
|---|---|
| Total dormidas | Pax × noites (Pax = adultos + crianças; os bebés não contam) |
| Noites máx | mín(noites, limite do concelho) |
| Sujeitas | Adultos × noites máx (só as noites com tarifa > 0) |
| Isentas crianças | Crianças × noites |
| Isentas > limite | Adultos × (noites − noites máx) |
| Isentas época | noites com tarifa 0 (ex.: Albufeira na época baixa) |
| Valor | soma, noite a noite, de adultos × tarifa da época dessa noite |

Se uma linha vier sem adultos nem crianças, usa-se o Pax como adultos e a reserva fica assinalada.
As tarifas, as épocas, os limites, os prazos e os links são editáveis em **Concelhos e regras**.

## Estrutura

```
api/index.js            função da Vercel (usa server/src/app.js)
vercel.json             build do frontend + encaminhamento /api
server/src/
  app.js                rotas da API + verificação do login
  dev.js                arranque local
  db.js                 ligação ao Postgres e esquema das tabelas
  calc.js               regras de cálculo (funções puras)
  liquidacao.js         agrupamento por concelho/casa + alertas
  importar.js           leitura do Excel de reservas
  exportar.js           geração do Excel da liquidação
  dados-iniciais.js     concelhos e casas iniciais
server/scripts/
  setup-db.js           cria as tabelas e carrega os dados iniciais
  migrar-sqlite.js      copia a base de dados local antiga para a Supabase
client/src/             páginas, componentes e login
```
