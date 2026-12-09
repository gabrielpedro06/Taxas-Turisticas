// Arranque local (npm run dev / npm start). Na Vercel o ponto de entrada é api/index.js.
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import app from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(__dirname, '..', '..', 'client', 'dist');

const raiz = express();
raiz.use(app);
if (fs.existsSync(dist)) {
  raiz.use(express.static(dist));
  raiz.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

const PORT = Number(process.env.PORT) || 3001;
raiz.listen(PORT, () => console.log(`API Taxas Turísticas em http://localhost:${PORT}`));
