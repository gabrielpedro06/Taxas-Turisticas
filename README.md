# Taxas Turísticas

App para gerir a declaração e o pagamento mensal da taxa turística por concelho (Algarve).

- **Backend:** Node.js + Express + SQLite (`node:sqlite`, já vem com o Node ≥ 22.5; não precisa de instalar nada)
- **Frontend:** React (JSX) + Vite

## Arrancar

```bash
npm install
npm run dev
```

- App: http://localhost:5173
- API: http://localhost:3001

Na primeira vez, a base de dados (`server/data/taxas.db`) é criada com os 6 concelhos e as 107 casas ativas.

Produção (um só processo): `npm run build` e depois `npm start` → http://localhost:3001

## Como funciona

1. **Importar reservas:** carrega o Excel que te mandam (a folha com a coluna `N/Ref`). As reservas são
   identificadas pelo nº de reserva, por isso podes importar o mesmo ficheiro várias vezes sem duplicar.
2. **Liquidação mensal:** para cada concelho e casa, soma todas as reservas do mês (o mês é o da **entrada**).
   Uma casa sem reservas aparece a zeros, porque também tem de ser declarada.
3. **Marcar declarado/pago:** por casa, ou várias de uma vez (fica o valor calculado, a data e a referência).
4. **Painel:** alertas por concelho e mês: em atraso (vermelho) ou perto do prazo (amarelo).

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

As tarifas, as épocas, os limites, os prazos e os links são editáveis em **Concelhos e regras**.

## Estrutura

```
server/src/
  index.js        rotas da API
  db.js           esquema SQLite
  calc.js         regras de cálculo (funções puras)
  liquidacao.js   agrupamento por concelho/casa + alertas
  importar.js     leitura do Excel de reservas
  exportar.js     geração do Excel da liquidação
  seed.js         concelhos e casas iniciais
client/src/
  pages/          Painel, Liquidação, Casas, Ficha da casa, Concelhos, Importar, Configurações
  components/     UI partilhada e modal de declaração
```

## Cópia de segurança

Todos os dados estão em `server/data/taxas.db`. Basta copiar esse ficheiro (com a app parada).
