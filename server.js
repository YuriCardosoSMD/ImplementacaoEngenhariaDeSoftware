import express from 'express';
import { fileURLToPath } from 'node:url';

const app = express();
const PORT = process.env.PORT || 3000;
const PASTA_PUBLICA = fileURLToPath(new URL('./public/', import.meta.url));

// Expõe ao navegador apenas a configuração necessária (lida do .env).
app.get('/config.js', (req, res) => {
  const config = {
    sheetCsvUrl: process.env.SHEET_CSV_URL ?? '',
    oficinasCsvUrl: process.env.OFICINAS_CSV_URL ?? '',
  };

  res.type('application/javascript');
  res.set('Cache-Control', 'no-store');
  res.send(`window.APP_CONFIG = ${JSON.stringify(config)};\n`);
});

// Redireciona rotas legadas para a view correspondente na SPA por hash.
app.get(['/participantes.html', '/participantes'], (req, res) => {
  res.redirect('/#participantes');
});

app.use(express.static(PASTA_PUBLICA));

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
