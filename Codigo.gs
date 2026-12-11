/**
 * Apps Script — Comentários dos bolsistas (UFC e a Comunidade)
 *
 * Grava os comentários em uma ABA SEPARADA da mesma planilha das respostas do
 * formulário, sem tocar na aba "Respostas ao formulário 1".
 *
 * Como instalar (resumo — veja o README):
 *  1. Na planilha: Extensões > Apps Script. Cole este arquivo inteiro e salve.
 *  2. Configurações do projeto (engrenagem) > Propriedades do script >
 *     adicione API_TOKEN com um valor longo e aleatório (o mesmo do .env).
 *  3. Implantar > Nova implantação > Tipo "App da Web":
 *       Executar como: Eu  |  Quem pode acessar: Qualquer pessoa
 *  4. Copie a URL terminada em /exec para APPS_SCRIPT_URL no .env.
 *
 * Toda requisição precisa do token. O navegador NUNCA fala direto com este
 * script: quem chama é o server.js, que guarda o token no .env.
 */

const NOME_ABA = 'Comentarios_Bolsistas';
const CABECALHOS = ['ID', 'Criado em', 'Atualizado em', 'Participante', 'Oficina', 'Comentário'];
const LIMITES = { participante: 120, oficina: 200, comentario: 2000 };

function doGet() {
  return resposta_({ ok: false, status: 405, erro: 'Use POST.' });
}

function doPost(e) {
  try {
    const corpo = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const tokenEsperado = PropertiesService.getScriptProperties().getProperty('API_TOKEN');

    if (!tokenEsperado) {
      return resposta_({ ok: false, status: 500, erro: 'API_TOKEN não configurado nas propriedades do script.' });
    }
    if (!compararSeguro_(String(corpo.token || ''), tokenEsperado)) {
      return resposta_({ ok: false, status: 401, erro: 'Token inválido.' });
    }

    switch (corpo.acao) {
      case 'listar':
        return resposta_({ ok: true, comentarios: listar_() });
      case 'criar':
        return comTrava_(() => resposta_({ ok: true, comentario: criar_(validar_(corpo)) }));
      case 'editar':
        return comTrava_(() => {
          const comentario = editar_(validarId_(corpo.id), validar_(corpo));
          return comentario
            ? resposta_({ ok: true, comentario })
            : resposta_({ ok: false, status: 404, erro: 'Comentário não encontrado.' });
        });
      case 'excluir':
        return comTrava_(() =>
          excluir_(validarId_(corpo.id))
            ? resposta_({ ok: true })
            : resposta_({ ok: false, status: 404, erro: 'Comentário não encontrado.' })
        );
      default:
        return resposta_({ ok: false, status: 400, erro: 'Ação inválida.' });
    }
  } catch (erro) {
    const status = erro && erro.status ? erro.status : 500;
    return resposta_({ ok: false, status, erro: String((erro && erro.message) || erro) });
  }
}

/**
 * Rode esta função UMA VEZ pelo editor (botão "Executar") para autorizar o
 * acesso à planilha e criar a aba Comentarios_Bolsistas.
 */
function configurarAba() {
  obterAba_();
  Logger.log('Aba "' + NOME_ABA + '" pronta. API_TOKEN configurado: ' +
    Boolean(PropertiesService.getScriptProperties().getProperty('API_TOKEN')));
}

// ===== Operações =====

function listar_() {
  const aba = obterAba_();
  const ultimaLinha = aba.getLastRow();
  if (ultimaLinha < 2) return [];

  return aba
    .getRange(2, 1, ultimaLinha - 1, CABECALHOS.length)
    .getValues()
    .filter((linha) => String(linha[0]).trim() !== '')
    .map(linhaParaObjeto_);
}

function criar_(dados) {
  const aba = obterAba_();
  const agora = new Date();
  const linha = [Utilities.getUuid(), agora, agora, dados.participante, dados.oficina, dados.comentario];
  const destino = aba.getLastRow() + 1;
  escreverLinha_(aba, destino, linha);
  return linhaParaObjeto_(linha);
}

function editar_(id, dados) {
  const aba = obterAba_();
  const linha = encontrarLinha_(aba, id);
  if (!linha) return null;

  const atual = aba.getRange(linha, 1, 1, CABECALHOS.length).getValues()[0];
  const nova = [id, atual[1], new Date(), dados.participante, dados.oficina, dados.comentario];
  escreverLinha_(aba, linha, nova);
  return linhaParaObjeto_(nova);
}

function excluir_(id) {
  const aba = obterAba_();
  const linha = encontrarLinha_(aba, id);
  if (!linha) return false;
  aba.deleteRow(linha);
  return true;
}

// ===== Auxiliares =====

function obterAba_() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  let aba = planilha.getSheetByName(NOME_ABA);
  if (!aba) aba = planilha.insertSheet(NOME_ABA);
  if (aba.getLastRow() === 0) {
    aba.getRange(1, 1, 1, CABECALHOS.length).setValues([CABECALHOS]).setFontWeight('bold');
    aba.setFrozenRows(1);
  }
  return aba;
}

function escreverLinha_(aba, numeroLinha, valores) {
  // Colunas de texto gravadas como texto puro para impedir que algo como
  // "=IMPORTXML(...)" vire fórmula.
  aba.getRange(numeroLinha, 1).setNumberFormat('@');
  aba.getRange(numeroLinha, 4, 1, 3).setNumberFormat('@');
  aba.getRange(numeroLinha, 2, 1, 2).setNumberFormat('dd/MM/yyyy HH:mm:ss');
  aba.getRange(numeroLinha, 1, 1, valores.length).setValues([valores]);
}

function encontrarLinha_(aba, id) {
  const ultimaLinha = aba.getLastRow();
  if (ultimaLinha < 2) return null;
  const achado = aba
    .getRange(2, 1, ultimaLinha - 1, 1)
    .createTextFinder(id)
    .matchEntireCell(true)
    .findNext();
  return achado ? achado.getRow() : null;
}

function linhaParaObjeto_(linha) {
  const paraIso = (valor) => (valor instanceof Date ? valor.toISOString() : String(valor || ''));
  return {
    id: String(linha[0]),
    criadoEm: paraIso(linha[1]),
    atualizadoEm: paraIso(linha[2]),
    participante: String(linha[3]),
    oficina: String(linha[4]),
    comentario: String(linha[5]),
  };
}

function validar_(corpo) {
  const dados = {};
  for (const campo of Object.keys(LIMITES)) {
    const valor = String(corpo[campo] == null ? '' : corpo[campo]).trim();
    if (!valor) throw erroHttp_(400, 'O campo "' + campo + '" é obrigatório.');
    if (valor.length > LIMITES[campo]) {
      throw erroHttp_(400, 'O campo "' + campo + '" passa de ' + LIMITES[campo] + ' caracteres.');
    }
    dados[campo] = valor;
  }
  return dados;
}

function validarId_(id) {
  const limpo = String(id || '').trim();
  if (!/^[a-zA-Z0-9-]{1,64}$/.test(limpo)) throw erroHttp_(400, 'ID inválido.');
  return limpo;
}

function comTrava_(fn) {
  const trava = LockService.getScriptLock();
  if (!trava.tryLock(10000)) {
    return resposta_({ ok: false, status: 503, erro: 'Planilha ocupada. Tente novamente em instantes.' });
  }
  try {
    return fn();
  } finally {
    trava.releaseLock();
  }
}

function compararSeguro_(a, b) {
  if (a.length !== b.length) return false;
  let diferenca = 0;
  for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferenca === 0;
}

function erroHttp_(status, mensagem) {
  const erro = new Error(mensagem);
  erro.status = status;
  return erro;
}

function resposta_(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}
