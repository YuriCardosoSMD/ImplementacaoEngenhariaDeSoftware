/** @typedef {import('../data/dados.js').Resumo} Resumo */
/** @typedef {import('../data/dados.js').OrigemParticipante} OrigemParticipante */
/** @typedef {import('../data/dados.js').Avaliacao} Avaliacao */
/** @typedef {import('../data/dados.js').Comentario} Comentario */

/**
 * Uma linha da planilha: cada coluna vira uma chave do objeto.
 * @typedef {{ _linha: number, _aba?: string, [chave: string]: string | number | undefined }} Registro
 */

/**
 * @typedef {object} DadosForms
 * @property {Resumo} resumo
 * @property {OrigemParticipante[]} origemParticipantes
 * @property {Avaliacao[]} filtrosAvaliacao
 * @property {Comentario[]} comentarios
 */

const CACHE_KEY_PREFIX = 'ufc-comunidade:forms-cache:';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutos

const CORES_ORIGEM = {
  WhatsApp: 'var(--green)',
  Instagram: 'var(--indigo)',
  Indicação: 'var(--mint)',
  Outros: 'var(--pink)',
};

const OFICINAS_PADRAO = [
  { id: 1, nome: 'Oficina 1 - Tema ABC' },
  { id: 2, nome: 'Oficina 2 - Tema DEF' },
  { id: 3, nome: 'Oficina 3 - Tema GHI' },
  { id: 4, nome: 'Oficina 4 - Tema JKL' },
];

function obterCacheKey(urls) {
  return `${CACHE_KEY_PREFIX}${urls.join('|')}`;
}

/** @returns {DadosForms | null} */
function lerCache(chave) {
  try {
    const salvo = window.sessionStorage.getItem(chave);
    if (!salvo) return null;

    const payload = JSON.parse(salvo);
    if (Date.now() - payload.timestamp > CACHE_TTL_MS) {
      window.sessionStorage.removeItem(chave);
      return null;
    }

    return payload.dados;
  } catch (erro) {
    console.warn('Não foi possível ler o cache da sessão:', erro);
    return null;
  }
}

/** @param {DadosForms} dados */
function salvarCache(chave, dados) {
  try {
    const payload = {
      timestamp: Date.now(),
      dados,
    };
    window.sessionStorage.setItem(chave, JSON.stringify(payload));
  } catch (erro) {
    console.warn('Não foi possível salvar os dados em cache na sessão:', erro);
  }
}

/**
 * @param {string} csvText
 * @returns {Registro[]}
 */
function parseCSV(csvText) {
  const linhas = [];
  let linhaAtual = [];
  let campoAtual = '';
  let dentroDeAspas = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const prox = csvText[i + 1];

    if (char === '"' && dentroDeAspas && prox === '"') {
      campoAtual += '"';
      i++;
    } else if (char === '"') {
      dentroDeAspas = !dentroDeAspas;
    } else if (char === ',' && !dentroDeAspas) {
      linhaAtual.push(campoAtual.trim());
      campoAtual = '';
    } else if ((char === '\n' || (char === '\r' && prox === '\n')) && !dentroDeAspas) {
      if (char === '\r') i++;
      linhaAtual.push(campoAtual.trim());
      if (linhaAtual.some((c) => c !== '')) linhas.push(linhaAtual);
      linhaAtual = [];
      campoAtual = '';
    } else {
      campoAtual += char;
    }
  }

  if (campoAtual || linhaAtual.length > 0) {
    linhaAtual.push(campoAtual.trim());
    if (linhaAtual.some((c) => c !== '')) linhas.push(linhaAtual);
  }

  if (linhas.length <= 1) return [];

  const cabecalhos = linhas[0];
  return linhas.slice(1).map((valores, idx) => {
    const obj = { _linha: idx + 1 };
    cabecalhos.forEach((col, i) => {
      obj[col] = valores[i] ?? '';
    });
    return obj;
  });
}

/**
 * @param {Registro} registro
 * @param {string[]} palavrasChave
 * @returns {string}
 */
function obterValorPorPalavraChave(registro, palavrasChave) {
  const chaves = Object.keys(registro);

  for (const palavra of palavrasChave) {
    const exata = chaves.find((k) => k.trim().toLowerCase() === palavra.toLowerCase());
    if (exata !== undefined && registro[exata] !== '') return String(registro[exata] ?? '');
  }

  for (const palavra of palavrasChave) {
    const parcial = chaves.find((k) => k.toLowerCase().includes(palavra.toLowerCase()));
    if (parcial !== undefined && registro[parcial] !== '') return String(registro[parcial] ?? '');
  }

  return '';
}

function identificarOficinaId(textoOficina, nomeAba = '') {
  const alvo = `${textoOficina} ${nomeAba}`;
  const match = alvo.match(/oficina\s*(\d+)/i) || alvo.match(/^(\d+)/);
  if (match) return Number(match[1]);
  return 1;
}

/**
 * @param {string[]} urls
 * @returns {Promise<Registro[]>}
 */
async function tentarBuscarRegistros(urls) {
  let ultimoErro = null;

  for (const url of urls) {
    if (!url) continue;
    try {
      // Adiciona um timestamp na URL para impedir que o navegador use versão em cache
      const separador = url.includes('?') ? '&' : '?';
      const urlSemCache = `${url}${separador}t=${Date.now()}`;

      // Adiciona headers forçando o não-uso de cache
      const resposta = await fetch(urlSemCache, {
        redirect: 'follow',
        cache: 'no-store'
      });

      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);

      const texto = (await resposta.text()).trim();

      if (texto.startsWith('<!DOCTYPE html>') || texto.startsWith('<html')) {
        throw new Error(
          'Permissão negada pelo Google (retornou tela de login). Verifique se a planilha está como "Qualquer pessoa com o link" ou se o Apps Script está aberto para "Qualquer pessoa".'
        );
      }

      const registros = texto.startsWith('[') ? JSON.parse(texto) : parseCSV(texto);
      return registros;
    } catch (err) {
      const erro = err instanceof Error ? err : new Error(String(err));
      console.warn(`Tentativa falhou na URL (${url}):`, erro.message);
      ultimoErro = erro;
    }
  }

  throw ultimoErro || new Error('Não foi possível conectar ao Google Forms/Sheets.');
}

/**
 * Busca as respostas do Google Forms (CSV publicado do Sheets ou JSON),
 * consolida os indicadores do painel e guarda o resultado em cache na sessão.
 *
 * @param {string | string[]} urls
 * @param {boolean} [ignorarCache]
 * @returns {Promise<DadosForms>}
 */
export async function buscarDadosDoForms(urls, ignorarCache = false) {
  const listaUrls = Array.isArray(urls) ? urls : [urls];
  const chaveCache = obterCacheKey(listaUrls);

  if (!ignorarCache) {
    const dadosEmCache = lerCache(chaveCache);
    if (dadosEmCache) {
      return dadosEmCache;
    }
  }

  const registros = await tentarBuscarRegistros(listaUrls);

  const contagemOrigem = {
    WhatsApp: 0,
    Instagram: 0,
    Indicação: 0,
    Outros: 0,
  };

  const mapaOficinas = new Map(
    OFICINAS_PADRAO.map((o) => [o.id, { ...o, notas: [0, 0, 0, 0, 0] }])
  );

  const comentarios = [];
  const participantesIdentificados = new Set();
  let possuiCampoIdentificacao = false;

  registros.forEach((reg, index) => {
    const idAluno = obterValorPorPalavraChave(reg, [
      'matrícula',
      'matricula',
      'e-mail',
      'email',
      'endereço de e-mail',
      'nome',
    ]);

    if (idAluno) {
      possuiCampoIdentificacao = true;
      participantesIdentificados.add(String(idAluno).toLowerCase().trim());
    }

    const comoConheceu = String(
      obterValorPorPalavraChave(reg, ['Como conheceu o projeto?', 'como conheceu', 'origem'])
    ).trim();

    const oficinaResp = String(
      obterValorPorPalavraChave(reg, [
        'Qual oficina você está avaliando?',
        'qual oficina',
        'oficina avaliada',
        'tema',
      ])
    ).trim();

    const notaResp = Number(
      obterValorPorPalavraChave(reg, ['Nota da oficina', 'nota', 'avaliação', 'escala'])
    );

    const comentarioTexto = String(
      obterValorPorPalavraChave(reg, ['Comentário', 'comentario', 'sugestão', 'feedback'])
    ).trim();

    if (comoConheceu) {
      if (/whatsapp/i.test(comoConheceu)) contagemOrigem.WhatsApp++;
      else if (/instagram/i.test(comoConheceu)) contagemOrigem.Instagram++;
      else if (/indica/i.test(comoConheceu)) contagemOrigem.Indicação++;
      else contagemOrigem.Outros++;
    }

    const oficinaId = identificarOficinaId(oficinaResp, reg._aba);

    if (!mapaOficinas.has(oficinaId)) {
      mapaOficinas.set(oficinaId, {
        id: oficinaId,
        nome: oficinaResp || `Oficina ${oficinaId}`,
        notas: [0, 0, 0, 0, 0],
      });
    }

    const oficina = mapaOficinas.get(oficinaId);
    if (!oficina) {
      throw new Error(`Não foi possível preparar a oficina ${oficinaId}.`);
    }

    if (oficinaResp) {
      oficina.nome = oficinaResp;
    }

    if (notaResp >= 1 && notaResp <= 5) {
      oficina.notas[notaResp - 1]++;
    }

    if (comentarioTexto) {
      comentarios.push({
        id: String(index + 1).padStart(2, '0'),
        oficina: oficinaId,
        texto: comentarioTexto,
      });
    }
  });

  const oficinas = Array.from(mapaOficinas.values()).sort((a, b) => a.id - b.id);

  const notasGerais = oficinas.reduce(
    (acc, o) => acc.map((v, i) => v + o.notas[i]),
    [0, 0, 0, 0, 0]
  );

  const filtrosAvaliacao = [
    { id: 'geral', nome: 'Notas gerais', notas: notasGerais },
    ...oficinas,
  ];

  const origemParticipantes = Object.entries(contagemOrigem).map(([label, valor]) => ({
    label,
    valor,
    cor: CORES_ORIGEM[label],
  }));

  const respostasPorOficina = oficinas.map((o) => o.notas.reduce((a, b) => a + b, 0));
  const maxRespostasNumaOficina = Math.max(...respostasPorOficina, 0);

  const totalParticipantes = possuiCampoIdentificacao
    ? participantesIdentificados.size
    : registros.length;

  const baseParticipantesAssiduidade = possuiCampoIdentificacao
    ? participantesIdentificados.size
    : maxRespostasNumaOficina;

  const totalOficinas = oficinas.length;

  const assiduidadeCalculada =
    baseParticipantesAssiduidade > 0 && totalOficinas > 0
      ? `${Math.min(
          100,
          Math.round((registros.length / (baseParticipantesAssiduidade * totalOficinas)) * 100)
        )}%`
      : '0%';

  const resumo = {
    participantes: totalParticipantes,
    oficinas: totalOficinas,
    assiduidade: assiduidadeCalculada,
  };

  /** @type {DadosForms} */
  const resultado = {
    resumo,
    origemParticipantes,
    filtrosAvaliacao,
    comentarios,
  };

  salvarCache(chaveCache, resultado);

  return resultado;
}
