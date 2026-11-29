#!/usr/bin/env node
/**
 * remover-senha-comentarios.mjs
 * Remove a senha e o botão "Sair" da página "Adicionar comentários por participantes".
 *
 * PRÉ-REQUISITO: o aplicar-comentarios.mjs já ter sido executado no projeto.
 *
 * Uso (na raiz do projeto):
 *   node remover-senha-comentarios.mjs             -> aplica (faz backup antes)
 *   node remover-senha-comentarios.mjs --desfazer  -> restaura o backup
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const RAIZ = process.cwd();
const PASTA_BACKUP = path.join(RAIZ, '.backup-sem-senha');
const args = new Set(process.argv.slice(2));

const NOVO_SERVER = "import express from 'express';\nimport { fileURLToPath } from 'node:url';\n\nconst app = express();\nconst PORT = process.env.PORT || 3000;\nconst PASTA_PUBLICA = fileURLToPath(new URL('./public/', import.meta.url));\n\nconst APPS_SCRIPT_URL = (process.env.APPS_SCRIPT_URL ?? '').trim();\nconst APPS_SCRIPT_TOKEN = (process.env.APPS_SCRIPT_TOKEN ?? '').trim();\nconst LIMITES = { participante: 120, oficina: 200, comentario: 2000 };\n\n// Necessário em hospedagens atrás de proxy (Render, Railway etc.) para obter o IP real.\nif (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);\n\napp.disable('x-powered-by');\napp.use((req, res, next) => {\n  res.set({\n    'X-Content-Type-Options': 'nosniff',\n    'X-Frame-Options': 'DENY',\n    'Referrer-Policy': 'same-origin',\n  });\n  next();\n});\n\n// Expõe ao navegador apenas a configuração necessária (lida do .env).\n// O token do Apps Script NUNCA é enviado ao navegador.\napp.get('/config.js', (req, res) => {\n  const config = {\n    sheetCsvUrl: process.env.SHEET_CSV_URL ?? '',\n    oficinasCsvUrl: process.env.OFICINAS_CSV_URL ?? '',\n  };\n  res.type('application/javascript');\n  res.set('Cache-Control', 'no-store');\n  res.send(`window.APP_CONFIG = ${JSON.stringify(config)};\\n`);\n});\n\n// ===== API de comentários dos bolsistas (proxy para o Apps Script) =====\n\n/** Limitador simples em memória: { chave -> { total, inicio } } */\nfunction criarLimitador({ janelaMs, maximo }) {\n  const registros = new Map();\n  setInterval(() => {\n    const agora = Date.now();\n    for (const [chave, r] of registros) if (agora - r.inicio > janelaMs) registros.delete(chave);\n  }, janelaMs).unref();\n\n  return {\n    excedido(chave) {\n      const r = registros.get(chave);\n      return Boolean(r && Date.now() - r.inicio <= janelaMs && r.total > maximo);\n    },\n    registrar(chave) {\n      const agora = Date.now();\n      const r = registros.get(chave);\n      if (!r || agora - r.inicio > janelaMs) registros.set(chave, { total: 1, inicio: agora });\n      else r.total++;\n    },\n  };\n}\n\n// Sem senha: limita o volume por IP para evitar abuso automatizado.\nconst limiteRequisicoes = criarLimitador({ janelaMs: 60 * 1000, maximo: 60 });\n\nfunction verificarAcesso(req, res, next) {\n  const ip = req.ip ?? 'desconhecido';\n  limiteRequisicoes.registrar(ip);\n  if (limiteRequisicoes.excedido(ip)) {\n    return res.status(429).json({ erro: 'Muitas requisições. Aguarde um minuto e tente novamente.' });\n  }\n  if (!APPS_SCRIPT_URL || !APPS_SCRIPT_TOKEN) {\n    return res.status(503).json({\n      erro: 'Comentários indisponíveis: configure APPS_SCRIPT_URL e APPS_SCRIPT_TOKEN no .env.',\n    });\n  }\n  next();\n}\n\n/** Valida e normaliza o corpo de criação/edição. */\nfunction validarComentario(corpo) {\n  const dados = {};\n  for (const [campo, limite] of Object.entries(LIMITES)) {\n    const valor = typeof corpo?.[campo] === 'string' ? corpo[campo].trim() : '';\n    if (!valor) return { erro: `O campo \"${campo}\" é obrigatório.` };\n    if (valor.length > limite) return { erro: `O campo \"${campo}\" passa de ${limite} caracteres.` };\n    dados[campo] = valor;\n  }\n  return { dados };\n}\n\nconst ID_VALIDO = /^[a-zA-Z0-9-]{1,64}$/;\n\n/**\n * Chama o Web App do Apps Script e devolve { status, corpo }.\n * O Apps Script sempre responde HTTP 200, por isso o status real vem no JSON.\n */\nasync function chamarAppsScript(acao, dados = {}) {\n  let resposta;\n  try {\n    resposta = await fetch(APPS_SCRIPT_URL, {\n      method: 'POST',\n      headers: { 'Content-Type': 'application/json' },\n      body: JSON.stringify({ token: APPS_SCRIPT_TOKEN, acao, ...dados }),\n      redirect: 'follow',\n      signal: AbortSignal.timeout(20000),\n    });\n  } catch (erro) {\n    console.error('Falha ao contatar o Apps Script:', erro);\n    return { status: 502, corpo: { erro: 'Não foi possível contatar a planilha. Tente novamente.' } };\n  }\n\n  const texto = await resposta.text();\n  let json;\n  try {\n    json = JSON.parse(texto);\n  } catch {\n    console.error('Resposta inesperada do Apps Script:', texto.slice(0, 300));\n    return {\n      status: 502,\n      corpo: { erro: 'A planilha respondeu em formato inesperado. Verifique a implantação do Apps Script.' },\n    };\n  }\n\n  if (!json.ok) {\n    const status = json.status === 401 ? 502 : json.status || 502; // 401 aqui = token do servidor errado\n    if (json.status === 401) console.error('APPS_SCRIPT_TOKEN não confere com API_TOKEN do Apps Script.');\n    return { status, corpo: { erro: json.status === 401 ? 'Erro de configuração do servidor.' : json.erro } };\n  }\n  const { ok, status, ...resto } = json;\n  return { status: 200, corpo: resto };\n}\n\nconst api = express.Router();\napi.use(express.json({ limit: '20kb' }));\napi.use(verificarAcesso);\n\napi.get('/comentarios', async (req, res) => {\n  const { status, corpo } = await chamarAppsScript('listar');\n  res.set('Cache-Control', 'no-store').status(status).json(corpo);\n});\n\napi.post('/comentarios', async (req, res) => {\n  const { dados, erro } = validarComentario(req.body);\n  if (erro) return res.status(400).json({ erro });\n  const { status, corpo } = await chamarAppsScript('criar', dados);\n  res.status(status === 200 ? 201 : status).json(corpo);\n});\n\napi.put('/comentarios/:id', async (req, res) => {\n  if (!ID_VALIDO.test(req.params.id)) return res.status(400).json({ erro: 'ID inválido.' });\n  const { dados, erro } = validarComentario(req.body);\n  if (erro) return res.status(400).json({ erro });\n  const { status, corpo } = await chamarAppsScript('editar', { id: req.params.id, ...dados });\n  res.status(status).json(corpo);\n});\n\napi.delete('/comentarios/:id', async (req, res) => {\n  if (!ID_VALIDO.test(req.params.id)) return res.status(400).json({ erro: 'ID inválido.' });\n  const { status, corpo } = await chamarAppsScript('excluir', { id: req.params.id });\n  res.status(status).json(corpo);\n});\n\napi.use((erro, req, res, next) => {\n  if (erro?.type === 'entity.too.large') return res.status(413).json({ erro: 'Conteúdo grande demais.' });\n  if (erro?.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido.' });\n  console.error(erro);\n  res.status(500).json({ erro: 'Erro interno.' });\n});\n\napp.use('/api', api);\n\n// Redireciona rotas legadas para a view correspondente na SPA por hash.\napp.get(['/participantes.html', '/participantes'], (req, res) => {\n  res.redirect('/#participantes');\n});\n\napp.use(express.static(PASTA_PUBLICA));\n\napp.listen(PORT, () => {\n  console.log(`Servidor rodando em http://localhost:${PORT}`);\n});\n";
const NOVO_SERVICO = "  // ===== services/comentariosBolsistaService.js =====\n\n  class ErroApi extends Error {\n    /**\n     * @param {string} mensagem\n     * @param {number} status\n     */\n    constructor(mensagem, status) {\n      super(mensagem);\n      this.status = status;\n    }\n  }\n\n  /**\n   * @param {'GET' | 'POST' | 'PUT' | 'DELETE'} metodo\n   * @param {string} caminho\n   * @param {object} [corpo]\n   */\n  async function requisitarApi(metodo, caminho, corpo) {\n    let resposta;\n    try {\n      resposta = await fetch(caminho, {\n        method: metodo,\n        cache: 'no-store',\n        headers: { 'Content-Type': 'application/json' },\n        body: corpo ? JSON.stringify(corpo) : undefined,\n      });\n    } catch {\n      throw new ErroApi('Sem conexão com o servidor. Verifique sua internet.', 0);\n    }\n\n    let dados = null;\n    try {\n      dados = await resposta.json();\n    } catch {\n      dados = null;\n    }\n    if (!resposta.ok) {\n      throw new ErroApi(dados?.erro || `Erro ${resposta.status} ao falar com o servidor.`, resposta.status);\n    }\n    return dados ?? {};\n  }\n\n  const comentariosBolsistaApi = {\n    /** @returns {Promise<ComentarioBolsista[]>} */\n    listar: () => requisitarApi('GET', '/api/comentarios').then((d) => d.comentarios ?? []),\n    /** @param {DadosComentarioBolsista} dados @returns {Promise<ComentarioBolsista>} */\n    criar: (dados) => requisitarApi('POST', '/api/comentarios', dados).then((d) => d.comentario),\n    /** @param {string} id @param {DadosComentarioBolsista} dados @returns {Promise<ComentarioBolsista>} */\n    editar: (id, dados) =>\n      requisitarApi('PUT', `/api/comentarios/${encodeURIComponent(id)}`, dados).then((d) => d.comentario),\n    /** @param {string} id */\n    excluir: (id) => requisitarApi('DELETE', `/api/comentarios/${encodeURIComponent(id)}`),\n  };\n\n  // ===== useComentariosBolsista.js =====\n\n  /** @param {ComentarioBolsista[]} lista */\n  function ordenarComentarios(lista) {\n    return [...lista].sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)));\n  }\n\n  /**\n   * Estado dos comentários dos bolsistas (lista, carregamento e mensagens).\n   * @param {() => void} aoMudar\n   */\n  function useComentariosBolsista(aoMudar) {\n    const estado = {\n      /** @type {ComentarioBolsista[]} */\n      comentarios: [],\n      carregando: false,\n      salvando: false,\n      /** @type {string} */\n      erro: '',\n      /** @type {string} */\n      mensagem: '',\n    };\n\n    function definirEstado(parcial) {\n      Object.assign(estado, parcial);\n      aoMudar();\n    }\n\n    function tratarErro(erro) {\n      const texto = erro instanceof Error ? erro.message : String(erro);\n      definirEstado({ erro: texto, mensagem: '' });\n    }\n\n    async function carregar() {\n      definirEstado({ carregando: true, erro: '' });\n      try {\n        const lista = await comentariosBolsistaApi.listar();\n        definirEstado({ comentarios: ordenarComentarios(lista) });\n      } catch (erro) {\n        tratarErro(erro);\n      } finally {\n        definirEstado({ carregando: false });\n      }\n    }\n\n    /**\n     * Executa uma operação de escrita. Retorna true em caso de sucesso.\n     * @param {() => Promise<void>} operacao\n     * @param {string} mensagemSucesso\n     */\n    async function escrever(operacao, mensagemSucesso) {\n      if (estado.salvando) return false;\n      definirEstado({ salvando: true, erro: '', mensagem: '' });\n      try {\n        await operacao();\n        definirEstado({ mensagem: mensagemSucesso });\n        return true;\n      } catch (erro) {\n        tratarErro(erro);\n        return false;\n      } finally {\n        definirEstado({ salvando: false });\n      }\n    }\n\n    /** @param {DadosComentarioBolsista} dados */\n    function adicionar(dados) {\n      return escrever(async () => {\n        const novo = await comentariosBolsistaApi.criar(dados);\n        estado.comentarios = ordenarComentarios([novo, ...estado.comentarios]);\n      }, 'Comentário adicionado e salvo na planilha.');\n    }\n\n    /** @param {string} id @param {DadosComentarioBolsista} dados */\n    function editar(id, dados) {\n      return escrever(async () => {\n        const atualizado = await comentariosBolsistaApi.editar(id, dados);\n        estado.comentarios = estado.comentarios.map((c) => (c.id === id ? atualizado : c));\n      }, 'Comentário atualizado na planilha.');\n    }\n\n    /** @param {string} id */\n    function excluir(id) {\n      return escrever(async () => {\n        await comentariosBolsistaApi.excluir(id);\n        estado.comentarios = estado.comentarios.filter((c) => c.id !== id);\n      }, 'Comentário excluído da planilha.');\n    }\n\n    return {\n      obterEstado: () => estado,\n      carregar,\n      adicionar,\n      editar,\n      excluir,\n    };\n  }\n\n";
const NOVA_PAGINA = "  // ===== participantes.js (Lógica da página Participantes) =====\n\n  /**\n   * @param {HTMLElement} mainParticipantes\n   * @param {{ obterEstado: () => any, aoAtualizar: (fn: (e: any) => void) => void }} painel\n   */\n  function iniciarPaginaParticipantes(mainParticipantes, painel) {\n    const comentarios = useComentariosBolsista(renderizarParticipantes);\n\n    // Barra de ações\n    const barra = document.createElement('div');\n    barra.className = 'part-barra';\n\n    const botaoAdicionar = document.createElement('button');\n    botaoAdicionar.type = 'button';\n    botaoAdicionar.className = 'part-btn part-btn--primario';\n    botaoAdicionar.textContent = '+ Adicionar comentário';\n\n    const botaoAtualizar = document.createElement('button');\n    botaoAtualizar.type = 'button';\n    botaoAtualizar.className = 'part-btn';\n\n    barra.append(botaoAdicionar, botaoAtualizar);\n\n    // Mensagens (sucesso/erro) anunciadas por leitores de tela\n    const status = document.createElement('p');\n    status.className = 'part-status';\n    status.setAttribute('role', 'status');\n    status.setAttribute('aria-live', 'polite');\n\n    const formulario = FormularioComentario({\n      onSalvar: async (dados, id) => {\n        const ok = id ? await comentarios.editar(id, dados) : await comentarios.adicionar(dados);\n        if (ok) {\n          formulario.fechar();\n          botaoAdicionar.focus();\n        }\n        return ok;\n      },\n      onCancelar: () => {\n        formulario.fechar();\n        botaoAdicionar.focus();\n      },\n    });\n\n    const tabela = ParticipantsTable({\n      comentarios: [],\n      onEditar: (c) => {\n        formulario.abrir(c);\n        formulario.scrollIntoView({ block: 'nearest', behavior: 'smooth' });\n      },\n      onExcluir: async (c) => {\n        const confirmou = window.confirm(\n          `Excluir o comentário sobre \"${c.participante}\" (${c.oficina})?\\nEssa ação remove a linha da planilha.`\n        );\n        if (!confirmou) return;\n        await comentarios.excluir(c.id);\n      },\n    });\n\n    mainParticipantes.append(status, barra, formulario, tabela);\n\n    botaoAdicionar.addEventListener('click', () => formulario.abrir());\n    botaoAtualizar.addEventListener('click', () => comentarios.carregar());\n\n    /** Oficinas e nomes vêm das respostas do formulário (já carregadas pelo painel). */\n    function opcoesDoPainel() {\n      const e = painel.obterEstado();\n      return {\n        oficinas: e.filtrosAvaliacao.filter((f) => f.id !== 'geral').map((f) => f.nome),\n        nomes: e.nomesParticipantes ?? [],\n      };\n    }\n\n    function renderizarParticipantes() {\n      const e = comentarios.obterEstado();\n      const ocupado = e.carregando || e.salvando;\n\n      botaoAdicionar.disabled = ocupado;\n      botaoAtualizar.disabled = ocupado;\n      botaoAtualizar.textContent = e.carregando ? 'Atualizando...' : 'Atualizar lista';\n\n      status.textContent = e.erro || e.mensagem;\n      status.classList.toggle('part-status--erro', Boolean(e.erro));\n      status.hidden = !status.textContent;\n\n      formulario.atualizar({ ...opcoesDoPainel(), salvando: e.salvando });\n      tabela.atualizar({ comentarios: e.comentarios, ocupado, carregando: e.carregando });\n    }\n\n    painel.aoAtualizar(() => {\n      formulario.atualizar({ ...opcoesDoPainel(), salvando: comentarios.obterEstado().salvando });\n    });\n\n    renderizarParticipantes();\n    comentarios.carregar();\n\n    const titulo = mainParticipantes.querySelector('.pagina-header h1');\n\n    return {\n      focarTitulo() {\n        // Leva o foco ao título ao abrir a view (ajuda leitores de tela).\n        titulo?.focus();\n      },\n    };\n  }\n\n";

const ok = (m) => console.log('  OK  ' + m);
const aviso = (m) => console.log('  !!  ' + m);
const falhar = (m) => { console.error('\nERRO: ' + m); process.exit(1); };

const ARQUIVOS = ['server.js', 'public/app.js', 'public/style.css', 'README.md', '.env.example'];

if (!fs.existsSync(path.join(RAIZ, 'package.json')) || !fs.existsSync(path.join(RAIZ, 'public'))) {
  falhar('Rode este script na raiz do projeto (pasta com package.json e public/).');
}

function restaurarBackup() {
  const manifesto = JSON.parse(fs.readFileSync(path.join(PASTA_BACKUP, 'manifesto.json'), 'utf8'));
  for (const [rel, existia] of Object.entries(manifesto)) {
    if (existia) fs.copyFileSync(path.join(PASTA_BACKUP, rel), path.join(RAIZ, rel));
    ok('restaurado: ' + rel);
  }
}

if (args.has('--desfazer')) {
  if (!fs.existsSync(path.join(PASTA_BACKUP, 'manifesto.json'))) falhar('Nenhum backup em .backup-sem-senha/.');
  restaurarBackup();
  console.log('\nBackup restaurado (a senha voltou a ser exigida).');
  process.exit(0);
}

console.log('\nRemovendo a senha da página de participantes...\n');

// ----- Lê tudo (normalizando CRLF) -----
const lidos = {};
const usavaCrlf = {};
for (const rel of ARQUIVOS) {
  const p = path.join(RAIZ, rel);
  if (!fs.existsSync(p)) continue;
  const bruto = fs.readFileSync(p, 'utf8');
  usavaCrlf[rel] = bruto.includes('\r\n');
  lidos[rel] = bruto.replace(/\r\n/g, '\n');
}

const app = lidos['public/app.js'] ?? '';
if (!app.includes('function useComentariosBolsista') || !lidos['server.js']?.includes('chamarAppsScript')) {
  falhar('O aplicar-comentarios.mjs ainda não foi executado neste projeto. Rode-o primeiro.');
}
if (!app.includes('function AcessoBolsista') && !lidos['server.js'].includes('SENHA_BOLSISTAS')) {
  ok('a senha já foi removida; nada a fazer.');
  process.exit(0);
}

/** Substitui o trecho entre dois marcadores (o início é incluído, o fim é mantido). */
function trocarEntre(texto, inicio, fim, novo, nome) {
  const i = texto.indexOf(inicio);
  const j = i < 0 ? -1 : texto.indexOf(fim, i + inicio.length);
  if (i < 0 || j < 0) falhar(`Não encontrei o trecho "${nome}" em public/app.js. Nada foi alterado.`);
  return texto.slice(0, i) + novo + texto.slice(j);
}

// ----- Calcula todas as mudanças em memória (tudo ou nada) -----
const novos = {};
novos['server.js'] = NOVO_SERVER;

let novoApp = app;
novoApp = trocarEntre(novoApp, '  // ===== services/comentariosBolsistaService.js =====',
  '  // ===== useDashboardData.js =====', NOVO_SERVICO, 'serviço de comentários');
if (novoApp.includes('  // ===== components/AcessoBolsista.js =====')) {
  novoApp = trocarEntre(novoApp, '  // ===== components/AcessoBolsista.js =====',
    '  // ===== components/FormularioComentario.js =====', '', 'tela de senha');
}
novoApp = trocarEntre(novoApp, '  // ===== participantes.js (Lógica da página Participantes) =====',
  '  // ===== Inicialização e Roteamento', NOVA_PAGINA, 'página de participantes');
novos['public/app.js'] = novoApp;

/** Remoções/ajustes de texto opcionais (CSS e documentação). */
function ajustar(rel, trocas) {
  if (lidos[rel] == null) return;
  let t = lidos[rel];
  for (const [de, para] of trocas) {
    if (t.includes(de)) t = t.split(de).join(para);
  }
  if (t !== lidos[rel]) novos[rel] = t;
}

ajustar('public/style.css', [
  ['#view-participantes .part-btn--discreto { background: transparent; border-color: transparent; font-weight: 400; }\n', ''],
  ['#view-participantes .part-barra .part-btn--discreto { margin-left: auto; }\n\n', ''],
  ['#view-participantes .part-acesso { max-width: 420px; }\n', ''],
]);

ajustar('README.md', [
  ['SENHA_BOLSISTAS=senha_compartilhada_com_a_equipe\n', ''],
  ['Navegador ──(senha)──▶ server.js', 'Navegador ──▶ server.js'],
  ['- O navegador **nunca** recebe o token do Apps Script; ele só envia a senha da equipe, que fica guardada apenas na aba aberta (`sessionStorage`).',
   '- A página é de **acesso livre** (sem senha): qualquer pessoa com o link pode adicionar, editar e excluir comentários.\n- O navegador **nunca** recebe o token do Apps Script.'],
  ['limita tentativas de senha (10 erros a cada 15 min por IP)', 'limita a 60 requisições por minuto por IP'],
  [', o mesmo token para `APPS_SCRIPT_TOKEN` e defina uma `SENHA_BOLSISTAS` forte.', ' e o mesmo token para `APPS_SCRIPT_TOKEN`.'],
  ['- Troque a `SENHA_BOLSISTAS` quando alguém sair da equipe. Se o token vazar,', '- Se o token vazar,'],
]);

ajustar('.env.example', [
  ['# Senha compartilhada com os bolsistas para acessar a página de participantes\nSENHA_BOLSISTAS=\n', ''],
]);

// ----- Backup -----
fs.rmSync(PASTA_BACKUP, { recursive: true, force: true });
const manifesto = {};
for (const rel of Object.keys(novos)) {
  manifesto[rel] = true;
  fs.mkdirSync(path.dirname(path.join(PASTA_BACKUP, rel)), { recursive: true });
  fs.copyFileSync(path.join(RAIZ, rel), path.join(PASTA_BACKUP, rel));
}
fs.writeFileSync(path.join(PASTA_BACKUP, 'manifesto.json'), JSON.stringify(manifesto, null, 2));
ok('backup salvo em .backup-sem-senha/');

// ----- Grava (mantendo o tipo de quebra de linha original) -----
for (const [rel, texto] of Object.entries(novos)) {
  fs.writeFileSync(path.join(RAIZ, rel), usavaCrlf[rel] ? texto.replace(/\n/g, '\r\n') : texto, 'utf8');
  ok('atualizado: ' + rel);
}

// ----- .gitignore -----
const caminhoGit = path.join(RAIZ, '.gitignore');
const git = fs.existsSync(caminhoGit) ? fs.readFileSync(caminhoGit, 'utf8') : '';
if (!git.split(/\r?\n/).some((l) => l.trim().replace(/^\//, '').replace(/\/$/, '') === '.backup-sem-senha')) {
  fs.writeFileSync(caminhoGit, git + (git && !git.endsWith('\n') ? '\n' : '') + '.backup-sem-senha/\n');
  ok('.gitignore: adicionado .backup-sem-senha/');
}

// ----- Verificação de sintaxe (desfaz sozinho se der erro) -----
for (const rel of ['server.js', 'public/app.js']) {
  try {
    execFileSync(process.execPath, ['--check', path.join(RAIZ, rel)], { stdio: 'pipe' });
    ok('sintaxe OK: ' + rel);
  } catch (e) {
    restaurarBackup();
    falhar('Erro de sintaxe em ' + rel + '. As alterações foram desfeitas.\n' + e.stderr);
  }
}

if (fs.existsSync(path.join(RAIZ, '.env')) && /^\s*SENHA_BOLSISTAS\s*=/m.test(fs.readFileSync(path.join(RAIZ, '.env'), 'utf8'))) {
  aviso('a variável SENHA_BOLSISTAS no .env não é mais usada; pode apagar essa linha.');
}

console.log(`
Pronto! A página de participantes não pede mais senha.
Reinicie o servidor (npm start). Para desfazer: node remover-senha-comentarios.mjs --desfazer
`);
