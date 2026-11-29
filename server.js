import express from 'express';
import { fileURLToPath } from 'node:url';

const app = express();
const PORT = process.env.PORT || 3000;
const PASTA_PUBLICA = fileURLToPath(new URL('./public/', import.meta.url));

const APPS_SCRIPT_URL = (process.env.APPS_SCRIPT_URL ?? '').trim();
const APPS_SCRIPT_TOKEN = (process.env.APPS_SCRIPT_TOKEN ?? '').trim();
const LIMITES = { participante: 120, oficina: 200, comentario: 2000 };

// Necessário em hospedagens atrás de proxy (Render, Railway etc.) para obter o IP real.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
  });
  next();
});

// Expõe ao navegador apenas a configuração necessária (lida do .env).
// O token do Apps Script NUNCA é enviado ao navegador.
app.get('/config.js', (req, res) => {
  const config = {
    sheetCsvUrl: process.env.SHEET_CSV_URL ?? '',
    oficinasCsvUrl: process.env.OFICINAS_CSV_URL ?? '',
  };
  res.type('application/javascript');
  res.set('Cache-Control', 'no-store');
  res.send(`window.APP_CONFIG = ${JSON.stringify(config)};\n`);
});

// ===== API de comentários dos bolsistas (proxy para o Apps Script) =====

/** Limitador simples em memória: { chave -> { total, inicio } } */
function criarLimitador({ janelaMs, maximo }) {
  const registros = new Map();
  setInterval(() => {
    const agora = Date.now();
    for (const [chave, r] of registros) if (agora - r.inicio > janelaMs) registros.delete(chave);
  }, janelaMs).unref();

  return {
    excedido(chave) {
      const r = registros.get(chave);
      return Boolean(r && Date.now() - r.inicio <= janelaMs && r.total > maximo);
    },
    registrar(chave) {
      const agora = Date.now();
      const r = registros.get(chave);
      if (!r || agora - r.inicio > janelaMs) registros.set(chave, { total: 1, inicio: agora });
      else r.total++;
    },
  };
}

// Sem senha: limita o volume por IP para evitar abuso automatizado.
const limiteRequisicoes = criarLimitador({ janelaMs: 60 * 1000, maximo: 60 });

function verificarAcesso(req, res, next) {
  const ip = req.ip ?? 'desconhecido';
  limiteRequisicoes.registrar(ip);
  if (limiteRequisicoes.excedido(ip)) {
    return res.status(429).json({ erro: 'Muitas requisições. Aguarde um minuto e tente novamente.' });
  }
  if (!APPS_SCRIPT_URL || !APPS_SCRIPT_TOKEN) {
    return res.status(503).json({
      erro: 'Comentários indisponíveis: configure APPS_SCRIPT_URL e APPS_SCRIPT_TOKEN no .env.',
    });
  }
  next();
}

/** Valida e normaliza o corpo de criação/edição. */
function validarComentario(corpo) {
  const dados = {};
  for (const [campo, limite] of Object.entries(LIMITES)) {
    const valor = typeof corpo?.[campo] === 'string' ? corpo[campo].trim() : '';
    if (!valor) return { erro: `O campo "${campo}" é obrigatório.` };
    if (valor.length > limite) return { erro: `O campo "${campo}" passa de ${limite} caracteres.` };
    dados[campo] = valor;
  }
  return { dados };
}

const ID_VALIDO = /^[a-zA-Z0-9-]{1,64}$/;

/**
 * Chama o Web App do Apps Script e devolve { status, corpo }.
 * O Apps Script sempre responde HTTP 200, por isso o status real vem no JSON.
 */
async function chamarAppsScript(acao, dados = {}) {
  let resposta;
  try {
    resposta = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: APPS_SCRIPT_TOKEN, acao, ...dados }),
      redirect: 'follow',
      signal: AbortSignal.timeout(20000),
    });
  } catch (erro) {
    console.error('Falha ao contatar o Apps Script:', erro);
    return { status: 502, corpo: { erro: 'Não foi possível contatar a planilha. Tente novamente.' } };
  }

  const texto = await resposta.text();
  let json;
  try {
    json = JSON.parse(texto);
  } catch {
    console.error('Resposta inesperada do Apps Script:', texto.slice(0, 300));
    return {
      status: 502,
      corpo: { erro: 'A planilha respondeu em formato inesperado. Verifique a implantação do Apps Script.' },
    };
  }

  if (!json.ok) {
    const status = json.status === 401 ? 502 : json.status || 502; // 401 aqui = token do servidor errado
    if (json.status === 401) console.error('APPS_SCRIPT_TOKEN não confere com API_TOKEN do Apps Script.');
    return { status, corpo: { erro: json.status === 401 ? 'Erro de configuração do servidor.' : json.erro } };
  }
  const { ok, status, ...resto } = json;
  return { status: 200, corpo: resto };
}

const api = express.Router();
api.use(express.json({ limit: '20kb' }));
api.use(verificarAcesso);

api.get('/comentarios', async (req, res) => {
  const { status, corpo } = await chamarAppsScript('listar');
  res.set('Cache-Control', 'no-store').status(status).json(corpo);
});

api.post('/comentarios', async (req, res) => {
  const { dados, erro } = validarComentario(req.body);
  if (erro) return res.status(400).json({ erro });
  const { status, corpo } = await chamarAppsScript('criar', dados);
  res.status(status === 200 ? 201 : status).json(corpo);
});

api.put('/comentarios/:id', async (req, res) => {
  if (!ID_VALIDO.test(req.params.id)) return res.status(400).json({ erro: 'ID inválido.' });
  const { dados, erro } = validarComentario(req.body);
  if (erro) return res.status(400).json({ erro });
  const { status, corpo } = await chamarAppsScript('editar', { id: req.params.id, ...dados });
  res.status(status).json(corpo);
});

api.delete('/comentarios/:id', async (req, res) => {
  if (!ID_VALIDO.test(req.params.id)) return res.status(400).json({ erro: 'ID inválido.' });
  const { status, corpo } = await chamarAppsScript('excluir', { id: req.params.id });
  res.status(status).json(corpo);
});

api.use((erro, req, res, next) => {
  if (erro?.type === 'entity.too.large') return res.status(413).json({ erro: 'Conteúdo grande demais.' });
  if (erro?.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido.' });
  console.error(erro);
  res.status(500).json({ erro: 'Erro interno.' });
});

app.use('/api', api);

// Redireciona rotas legadas para a view correspondente na SPA por hash.
app.get(['/participantes.html', '/participantes'], (req, res) => {
  res.redirect('/#participantes');
});

app.use(express.static(PASTA_PUBLICA));

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
