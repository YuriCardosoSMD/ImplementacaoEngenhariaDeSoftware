(() => {
  'use strict';

  // ===== data/dados.js =====

  /**
   * @typedef {object} Resumo
   * @property {number} participantes
   * @property {number} oficinas
   * @property {string} assiduidade
   */

  /**
   * @typedef {object} OrigemParticipante
   * @property {string} label
   * @property {number} valor
   * @property {string} cor
   */

  /**
   * @typedef {object} EscalaNotas
   * @property {number} min
   * @property {number} max
   */

  /**
   * @typedef {object} Avaliacao
   * @property {number | 'geral'} id
   * @property {string} nome
   * @property {number} participantes
   * @property {number[]} notas
   * @property {Record<string, number[]>} notasPorCriterio
   */

  /**
   * @typedef {object} Comentario
   * @property {string} id
   * @property {number} oficina
   * @property {string} texto
   */

  const CRITERIO_TODOS = 'Todos os critérios';

  // Cores-base da escala de notas (do menor para o maior valor)
  const CORES_NOTAS = ['var(--red)', 'var(--orange)', 'var(--yellow)', 'var(--green)', 'var(--cyan)'];

  const FALLBACK_HEX_CORES = {
    'var(--red)': '#ff383c',
    'var(--orange)': '#ff8d28',
    'var(--yellow)': '#ffcc00',
    'var(--green)': '#34c759',
    'var(--cyan)': '#00c0e8',
  };

  /**
   * Converte uma cor hexadecimal (#rgb ou #rrggbb) em [r, g, b].
   * @param {string} hex
   * @returns {[number, number, number]}
   */
  function hexParaRgb(hex) {
    const limpo = hex.replace('#', '').trim();
    const expandido =
      limpo.length === 3
        ? limpo
            .split('')
            .map((c) => c + c)
            .join('')
        : limpo;
    const inteiro = Number.parseInt(expandido, 16);
    return [(inteiro >> 16) & 255, (inteiro >> 8) & 255, inteiro & 255];
  }

  /**
   * Resolve cada entrada de `CORES_NOTAS` para RGB, lendo as variáveis CSS quando disponíveis.
   * @returns {Array<[number, number, number]>}
   */
  function obterParadasRgbNotas() {
    let estiloRaiz = null;
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function' && document?.documentElement) {
      try {
        estiloRaiz = window.getComputedStyle(document.documentElement);
      } catch {
        estiloRaiz = null;
      }
    }

    return CORES_NOTAS.map((cor) => {
      const matchVar = cor.match(/^var\((--[a-zA-Z0-9_-]+)\)$/);
      let hex = FALLBACK_HEX_CORES[cor] || '#00c0e8';
      if (matchVar && estiloRaiz) {
        const valorCss = estiloRaiz.getPropertyValue(matchVar[1]).trim();
        if (valorCss.startsWith('#')) hex = valorCss;
      } else if (cor.startsWith('#')) {
        hex = cor;
      }
      return hexParaRgb(hex);
    });
  }

  /**
   * Gera `quantidade` cores interpolando linearmente a paleta `CORES_NOTAS`.
   * Para escala de 5 pontos, preserva exatamente as variáveis originais de `CORES_NOTAS`.
   *
   * @param {number} quantidade
   * @returns {string[]}
   */
  function gerarCoresEscala(quantidade) {
    if (quantidade <= 0) return [];
    if (quantidade === 1) return [CORES_NOTAS[CORES_NOTAS.length - 1]];
    if (quantidade === CORES_NOTAS.length) return [...CORES_NOTAS];

    const paradas = obterParadasRgbNotas();
    const ultimoIndice = paradas.length - 1;

    return Array.from({ length: quantidade }, (_, i) => {
      const t = i / (quantidade - 1);
      const posicao = t * ultimoIndice;
      const idxBase = Math.min(Math.floor(posicao), ultimoIndice - 1);
      const fracao = posicao - idxBase;

      if (fracao === 0) return CORES_NOTAS[idxBase];
      if (posicao >= ultimoIndice) return CORES_NOTAS[ultimoIndice];

      const [r1, g1, b1] = paradas[idxBase];
      const [r2, g2, b2] = paradas[idxBase + 1];
      const r = Math.round(r1 + (r2 - r1) * fracao);
      const g = Math.round(g1 + (g2 - g1) * fracao);
      const b = Math.round(b1 + (b2 - b1) * fracao);
      return `rgb(${r}, ${g}, ${b})`;
    });
  }

  // Estado inicial vazio/zerado exibido apenas enquanto a planilha está carregando (sem oficinas fictícias)
  const dadosDashboardPadrao = (() => {
    /** @type {EscalaNotas} */
    const escala = { min: 1, max: 5 };
    const notasVazias = [0, 0, 0, 0, 0];

    /** @type {Resumo} */
    const resumo = {
      participantes: 0,
      oficinas: 0,
      assiduidade: '0%',
    };

    /** @type {OrigemParticipante[]} */
    const origemParticipantes = [
      { label: 'WhatsApp', valor: 0, cor: 'var(--green)' },
      { label: 'Instagram', valor: 0, cor: 'var(--indigo)' },
      { label: 'Indicação', valor: 0, cor: 'var(--mint)' },
      { label: 'Outros', valor: 0, cor: 'var(--pink)' },
    ];

    /** @type {Avaliacao[]} */
    const filtrosAvaliacao = [
      {
        id: 'geral',
        nome: 'Notas gerais',
        participantes: 0,
        notas: [...notasVazias],
        notasPorCriterio: { [CRITERIO_TODOS]: [...notasVazias] },
      },
    ];

    return {
      resumo,
      origemParticipantes,
      criterios: /** @type {string[]} */ ([]),
      escala,
      filtrosAvaliacao,
      comentarios: /** @type {Comentario[]} */ ([]),
      nomesParticipantes: /** @type {string[]} */ ([]),
      todasOficinas: /** @type {string[]} */ ([]),
    };
  })();

  // ===== data/comentariosBolsista.js =====

  /**
   * Comentário de um bolsista sobre um participante, salvo na aba
   * "Comentarios_Bolsistas" da planilha (via server.js → Apps Script).
   *
   * @typedef {object} ComentarioBolsista
   * @property {string} id
   * @property {string} criadoEm ISO 8601
   * @property {string} atualizadoEm ISO 8601
   * @property {string} participante
   * @property {string} oficina Nome completo da oficina (ex.: "Oficina 1 - Tema ABC")
   * @property {string} comentario
   */

  /** @typedef {{ participante: string, oficina: string, comentario: string }} DadosComentarioBolsista */

  const LIMITES_COMENTARIO_BOLSISTA = { participante: 120, oficina: 200, comentario: 2000 };

  // ===== utils/estatisticas.js =====

  /**
   * @typedef {object} Estatisticas
   * @property {number | null} media
   * @property {number | null} moda
   * @property {number | null} mediana
   */

  /**
   * @typedef {object} Nivel
   * @property {number | null} valor
   * @property {string} rotulo
   * @property {string} cor
   */

  // Faixas do "Frame 323" do Figma (escala normalizada de 0 a 10)
  const NIVEIS = [
    { min: 9, rotulo: 'Muito bom', cor: 'rgba(0, 192, 232, 0.6)' },
    { min: 7, rotulo: 'Bom', cor: 'rgba(52, 199, 89, 0.6)' },
    { min: 5, rotulo: 'Mediano', cor: 'rgba(255, 204, 0, 0.6)' },
    { min: 3, rotulo: 'Ruim', cor: 'rgba(255, 141, 40, 0.6)' },
    { min: 0, rotulo: 'Muito ruim', cor: 'rgba(255, 56, 60, 0.6)' },
  ];

  /**
   * Calcula média, moda e mediana para qualquer escala inteira contínua (nota = min + índice).
   *
   * @param {number[]} notas Contagem de avaliações para cada ponto da escala.
   * @param {number} [min=1] Menor nota da escala.
   * @returns {Estatisticas}
   */
  function calcularEstatisticas(notas, min = 1) {
    const total = notas.reduce((a, b) => a + b, 0);
    if (total === 0) return { media: null, moda: null, mediana: null };

    const soma = notas.reduce((acc, qtd, i) => acc + qtd * (min + i), 0);
    const media = soma / total;

    const maior = Math.max(...notas);
    const moda = min + notas.indexOf(maior);

    const notaNaPosicao = (pos) => {
      let acumulado = 0;
      for (let i = 0; i < notas.length; i++) {
        acumulado += notas[i];
        if (acumulado >= pos) return min + i;
      }
      return null;
    };

    const mediana =
      total % 2 === 1
        ? notaNaPosicao((total + 1) / 2)
        : ((notaNaPosicao(total / 2) ?? 0) + (notaNaPosicao(total / 2 + 1) ?? 0)) / 2;

    return { media, moda, mediana };
  }

  /**
   * Normaliza a média da escala [min, max] para [0, 10] via ((media - min) / (max - min)) * 10.
   *
   * @param {number | null} media
   * @param {number} [min=1]
   * @param {number} [max=5]
   * @returns {Nivel}
   */
  function obterNivel(media, min = 1, max = 5) {
    if (media == null) return { valor: null, rotulo: 'Sem dados', cor: 'var(--bg-grouped)' };
    const bruto = max <= min ? 10 : ((media - min) / (max - min)) * 10;
    const valor = Math.min(10, Math.max(0, bruto));
    const faixa = NIVEIS.find((f) => valor >= f.min);
    return { valor, ...(faixa ?? NIVEIS[NIVEIS.length - 1]) };
  }

  /** @param {number | null} numero */
  function formatar(numero) {
    if (numero == null || Number.isNaN(numero)) return '–';
    return numero.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  }

  // ===== services/googleFormsService.js =====

  /**
   * Uma linha da planilha: cada coluna vira uma chave do objeto.
   * @typedef {{ _linha: number, _aba?: string, [chave: string]: string | number | undefined }} Registro
   */

  /**
   * @typedef {object} DadosTabelaBruta
   * @property {string[]} cabecalhos
   * @property {Registro[]} registros
   */

  /**
   * @typedef {object} TabelaBrutaForms
   * @property {string[]} cabecalhos
   * @property {Registro[]} registros
   * @property {string[]} oficinasConfiguradas
   */

  /**
   * @typedef {object} DadosForms
   * @property {Resumo} resumo
   * @property {OrigemParticipante[]} origemParticipantes
   * @property {string[]} criterios
   * @property {EscalaNotas} escala
   * @property {Avaliacao[]} filtrosAvaliacao
   * @property {Comentario[]} comentarios
   * @property {string[]} nomesParticipantes Nomes informados nas respostas (sugestões na página de participantes)
   * @property {string[]} [todasOficinas] Lista completa de oficinas sem filtro de período
   */

  const CACHE_KEY_PREFIX = 'ufc-comunidade:forms-cache:v4:';
  const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutos

  const CORES_ORIGEM = {
    WhatsApp: 'var(--green)',
    Instagram: 'var(--indigo)',
    Indicação: 'var(--mint)',
    Outros: 'var(--pink)',
  };

  // Palavras que desqualificam um cabeçalho numérico como critério (comparadas como palavras inteiras)
  const PALAVRAS_IGNORADAS_CRITERIO_REGEX =
    /(?:^|[^a-zA-ZÀ-ÿ])(idade|matrícula|matricula|telefone|cpf|e-mail|email)(?:$|[^a-zA-ZÀ-ÿ])/i;

  function obterCacheKey(urls, oficinasCsvUrl = '') {
    return `${CACHE_KEY_PREFIX}${urls.join('|')}::${oficinasCsvUrl}`;
  }

  /** @returns {TabelaBrutaForms | null} */
  function lerCache(chave) {
    try {
      const salvo = window.sessionStorage.getItem(chave);
      if (!salvo) return null;

      const payload = JSON.parse(salvo);
      if (
        !payload ||
        Date.now() - payload.timestamp > CACHE_TTL_MS ||
        !Array.isArray(payload.dados?.cabecalhos) ||
        !Array.isArray(payload.dados?.registros) ||
        !Array.isArray(payload.dados?.oficinasConfiguradas)
      ) {
        window.sessionStorage.removeItem(chave);
        return null;
      }

      return payload.dados;
    } catch (erro) {
      console.warn('Não foi possível ler o cache da sessão:', erro);
      return null;
    }
  }

  /** @param {TabelaBrutaForms} dados */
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
   * Verifica se ano, mês e dia formam uma data real no calendário gregoriano.
   *
   * @param {number} ano
   * @param {number} mes 1 a 12
   * @param {number} dia 1 a 31
   * @returns {boolean}
   */
  function ehDataCalendarioValida(ano, mes, dia) {
    if (!Number.isInteger(ano) || !Number.isInteger(mes) || !Number.isInteger(dia)) return false;
    if (ano < 1900 || ano > 9999 || mes < 1 || mes > 12 || dia < 1 || dia > 31) return false;
    const data = new Date(Date.UTC(ano, mes - 1, dia));
    return (
      data.getUTCFullYear() === ano &&
      data.getUTCMonth() === mes - 1 &&
      data.getUTCDate() === dia
    );
  }

  /**
   * Formata ano, mês e dia no padrão ISO 'AAAA-MM-DD' caso a data exista.
   *
   * @param {number} ano
   * @param {number} mes
   * @param {number} dia
   * @returns {string | null}
   */
  function formatarDataIso(ano, mes, dia) {
    if (!ehDataCalendarioValida(ano, mes, dia)) return null;
    return `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  }

  /**
   * Verifica se uma string está no formato 'AAAA-MM-DD' e representa uma data real.
   *
   * @param {string} texto
   * @returns {boolean}
   */
  function ehDataIsoValida(texto) {
    if (typeof texto !== 'string') return false;
    const match = texto.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return false;
    return ehDataCalendarioValida(Number(match[1]), Number(match[2]), Number(match[3]));
  }

  /**
   * Valida o par de datas do período (existência no calendário e ordem inicial <= final).
   *
   * @param {string} dataInicial
   * @param {string} dataFinal
   * @returns {{ valido: boolean, erro: string }}
   */
  function validarPeriodo(dataInicial, dataFinal) {
    const inicialInvalida = Boolean(dataInicial && !ehDataIsoValida(dataInicial));
    const finalInvalida = Boolean(dataFinal && !ehDataIsoValida(dataFinal));

    if (inicialInvalida && finalInvalida) {
      return { valido: false, erro: 'Data inicial e data final inválidas.' };
    }
    if (inicialInvalida) {
      return { valido: false, erro: 'Data inicial inválida.' };
    }
    if (finalInvalida) {
      return { valido: false, erro: 'Data final inválida.' };
    }
    if (dataInicial && dataFinal && dataInicial > dataFinal) {
      return { valido: false, erro: 'A data inicial não pode ser maior que a data final.' };
    }
    return { valido: true, erro: '' };
  }

  /**
   * Faz o parse de uma data vinda da planilha nos formatos "dd/mm/aaaa",
   * "dd/mm/aaaa hh:mm:ss" ou "aaaa-mm-dd", ignorando a parte da hora.
   *
   * @param {string | number | undefined} texto
   * @returns {string | null} Data normalizada em 'AAAA-MM-DD' ou null se inválida/vazia.
   */
  function parseDataPlanilha(texto) {
    const limpo = String(texto ?? '').trim();
    if (!limpo) return null;

    const matchBr = limpo.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?$/);
    if (matchBr) {
      return formatarDataIso(Number(matchBr[3]), Number(matchBr[2]), Number(matchBr[1]));
    }

    const matchIso = limpo.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/);
    if (matchIso) {
      return formatarDataIso(Number(matchIso[1]), Number(matchIso[2]), Number(matchIso[3]));
    }

    return null;
  }

  /**
   * Faz o parse de um CSV respeitando aspas escapadas e quebras de linha internas.
   *
   * @param {string} csvText
   * @returns {DadosTabelaBruta}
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

    if (linhas.length === 0) return { cabecalhos: [], registros: [] };

    const cabecalhos = linhas[0];
    if (linhas.length === 1) return { cabecalhos, registros: [] };

    const registros = linhas.slice(1).map((valores, idx) => {
      const obj = { _linha: idx + 1 };
      cabecalhos.forEach((col, i) => {
        obj[col] = valores[i] ?? '';
      });
      return obj;
    });

    return { cabecalhos, registros };
  }

  /**
   * Localiza o nome de uma coluna nos cabeçalhos usando correspondência exata primeiro e parcial depois.
   *
   * @param {string[]} cabecalhos
   * @param {string[]} exatas
   * @param {string[]} [parciais]
   * @returns {string | null}
   */
  function encontrarColuna(cabecalhos, exatas, parciais = []) {
    for (const alvo of exatas) {
      const achada = cabecalhos.find((c) => c.trim().toLowerCase() === alvo.toLowerCase());
      if (achada !== undefined) return achada;
    }
    for (const alvo of parciais) {
      const achada = cabecalhos.find((c) => c.toLowerCase().includes(alvo.toLowerCase()));
      if (achada !== undefined) return achada;
    }
    return null;
  }

  /**
   * @param {Registro} registro
   * @param {string[]} palavrasChave
   * @returns {string}
   */
  function obterValorPorPalavraChave(registro, palavrasChave) {
    const chaves = Object.keys(registro).filter((k) => !k.startsWith('_'));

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

  /**
   * Extrai o número explícito quando o nome contém "Oficina N".
   * Retorna `null` caso não haja número explícito (nunca usa 1 como fallback).
   *
   * @param {string} textoOficina
   * @returns {number | null}
   */
  function extrairNumeroOficina(textoOficina) {
    const match = textoOficina.match(/\boficina\s*(\d+)/i);
    if (!match) return null;
    const numero = Number(match[1]);
    return Number.isInteger(numero) && numero > 0 ? numero : null;
  }

  /**
   * Extrai o rótulo exibido para uma coluna de critério.
   * No formato de grade do Google Forms ("Pergunta [Item]"), retorna apenas "Item".
   *
   * @param {string} cabecalho
   * @returns {string}
   */
  function extrairNomeCriterio(cabecalho) {
    const limpo = cabecalho.trim();
    const matchGrade = limpo.match(/^.+?\[([^\[\]]+)\]\s*$/);
    if (matchGrade && matchGrade[1].trim() !== '') {
      return matchGrade[1].trim();
    }
    return limpo;
  }

  /**
   * Verifica se uma string não vazia representa um número inteiro válido.
   * @param {string} texto
   * @returns {boolean}
   */
  function ehInteiroValido(texto) {
    return /^-?\d+$/.test(texto) && Number.isSafeInteger(Number(texto));
  }

  /**
   * Identifica as colunas conhecidas da planilha (que não são critérios de nota).
   * @param {string[]} cabecalhos
   */
  function mapearColunasConhecidas(cabecalhos) {
    const dataOficina = encontrarColuna(
      cabecalhos,
      ['data da oficina', 'data oficina'],
      ['data da oficina']
    );
    const dataHora = encontrarColuna(
      cabecalhos,
      ['carimbo de data/hora', 'data/hora', 'timestamp', 'data'],
      ['carimbo de data', 'data/hora', 'timestamp']
    );
    const origem = encontrarColuna(
      cabecalhos,
      ['como conheceu o projeto?', 'como conheceu', 'origem'],
      ['como conheceu', 'conheceu o projeto', 'origem']
    );
    const oficina = encontrarColuna(
      cabecalhos,
      ['qual oficina você está avaliando?', 'qual oficina voce esta avaliando?', 'oficina', 'oficina avaliada', 'tema'],
      ['qual oficina', 'oficina avaliada', 'tema da oficina']
    );
    const comentario = encontrarColuna(
      cabecalhos,
      ['comentário', 'comentario', 'comentários', 'comentarios', 'sugestão', 'sugestao', 'feedback'],
      ['comentário', 'comentario', 'sugestão', 'sugestao', 'feedback']
    );
    const nome = encontrarColuna(
      cabecalhos,
      ['nome', 'nome completo', 'participante', 'qual seu nome? por favor, escreva sem acentos.'],
      ['qual seu nome', 'seu nome', 'nome completo', 'nome do participante']
    );

    const conjunto = new Set([dataOficina, dataHora, origem, oficina, comentario, nome].filter(Boolean));
    return { dataOficina, dataHora, origem, oficina, comentario, nome, conjunto };
  }

  /**
   * Verifica se o cabeçalho deve ser ignorado na detecção automática de critérios.
   *
   * @param {string} cabecalho
   * @param {Set<string>} colunasConhecidas
   * @returns {boolean}
   */
  function deveIgnorarColunaComoCriterio(cabecalho, colunasConhecidas) {
    const limpo = cabecalho.trim();
    if (!limpo || limpo.startsWith('_')) return true;
    if (colunasConhecidas.has(cabecalho)) return true;

    const minusculo = limpo.toLowerCase();
    const padroesConhecidos = [
      'data da oficina',
      'carimbo de data',
      'data/hora',
      'timestamp',
      'como conheceu',
      'qual oficina',
      'oficina avaliada',
      'comentário',
      'comentario',
      'sugestão',
      'sugestao',
      'feedback',
      'qual seu nome',
      'nome completo',
      'nome do participante',
    ];
    if (
      ['data', 'nome', 'oficina', 'origem'].includes(minusculo) ||
      padroesConhecidos.some((p) => minusculo.includes(p))
    ) {
      return true;
    }

    return PALAVRAS_IGNORADAS_CRITERIO_REGEX.test(limpo);
  }

  /**
   * Detecta dinamicamente todas as colunas de critério e a escala global [min, max].
   *
   * @param {string[]} cabecalhos
   * @param {Registro[]} registros
   * @param {Set<string>} colunasConhecidas
   * @returns {{ colunasCriterio: Array<{ coluna: string, nome: string }>, escala: EscalaNotas }}
   */
  function detectarCriteriosEEscala(cabecalhos, registros, colunasConhecidas) {
    /** @type {Array<{ coluna: string, nome: string }>} */
    const colunasCriterio = [];
    const nomesUsados = new Set([CRITERIO_TODOS]);
    let menorNota = Infinity;
    let maiorNota = -Infinity;

    for (const coluna of cabecalhos) {
      if (deveIgnorarColunaComoCriterio(coluna, colunasConhecidas)) continue;

      let preenchidos = 0;
      let todosInteiros = true;
      let minColuna = Infinity;
      let maxColuna = -Infinity;

      for (const reg of registros) {
        const valorTexto = String(reg[coluna] ?? '').trim();
        if (valorTexto === '') continue;

        if (!ehInteiroValido(valorTexto)) {
          todosInteiros = false;
          break;
        }

        const numero = Number(valorTexto);
        preenchidos++;
        if (numero < minColuna) minColuna = numero;
        if (numero > maxColuna) maxColuna = numero;
      }

      if (todosInteiros && preenchidos >= 1) {
        const nomeBase = extrairNomeCriterio(coluna);
        let nomeFinal = nomeBase;
        let sufixo = 2;
        while (nomesUsados.has(nomeFinal)) {
          nomeFinal = `${nomeBase} (${sufixo++})`;
        }
        nomesUsados.add(nomeFinal);

        colunasCriterio.push({ coluna, nome: nomeFinal });
        if (minColuna < menorNota) menorNota = minColuna;
        if (maxColuna > maiorNota) maiorNota = maxColuna;
      }
    }

    const escala =
      menorNota !== Infinity && maiorNota !== -Infinity
        ? { min: menorNota, max: maiorNota }
        : { min: 1, max: 5 };

    return { colunasCriterio, escala };
  }

  /**
   * Constrói o mapa de oficinas distintas atribuindo IDs explícitos ("Oficina N")
   * primeiro e IDs sequenciais sem colisão para as demais, em ordem de primeira aparição.
   *
   * @param {string[]} nomesEmOrdem
   * @param {string[]} nomesCriterios
   * @param {number} tamanhoEscala
   */
  function construirMapaOficinas(nomesEmOrdem, nomesCriterios, tamanhoEscala) {
    const nomesDistintos = [];
    const vistos = new Set();

    for (const bruto of nomesEmOrdem) {
      const limpo = bruto.trim();
      if (!limpo || vistos.has(limpo)) continue;
      vistos.add(limpo);
      nomesDistintos.push(limpo);
    }

    /** @type {Map<string, number>} */
    const idsPorNome = new Map();
    const idsUsados = new Set();

    // Passo 1: reserva os números explícitos de "Oficina N"
    for (const nome of nomesDistintos) {
      const explicito = extrairNumeroOficina(nome);
      if (explicito !== null && !idsUsados.has(explicito)) {
        idsPorNome.set(nome, explicito);
        idsUsados.add(explicito);
      }
    }

    // Passo 2: atribui IDs sequenciais estáveis sem colidir com números já existentes
    let proximoId = 1;
    for (const nome of nomesDistintos) {
      if (idsPorNome.has(nome)) continue;
      while (idsUsados.has(proximoId)) {
        proximoId++;
      }
      idsPorNome.set(nome, proximoId);
      idsUsados.add(proximoId);
      proximoId++;
    }

    const criarNotasZeradasPorCriterio = () => {
      /** @type {Record<string, number[]>} */
      const mapa = { [CRITERIO_TODOS]: Array(tamanhoEscala).fill(0) };
      for (const c of nomesCriterios) {
        mapa[c] = Array(tamanhoEscala).fill(0);
      }
      return mapa;
    };

    const mapaOficinas = new Map();
    for (const nome of nomesDistintos) {
      mapaOficinas.set(nome, {
        id: /** @type {number} */ (idsPorNome.get(nome)),
        nome,
        respostas: 0,
        participantesSet: new Set(),
        notasPorCriterio: criarNotasZeradasPorCriterio(),
      });
    }

    return mapaOficinas;
  }

  /**
   * @param {string[]} urls
   * @returns {Promise<DadosTabelaBruta>}
   */
  async function tentarBuscarTabela(urls) {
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
          cache: 'no-store',
        });

        if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);

        const texto = (await resposta.text()).trim();

        if (texto.startsWith('<!DOCTYPE html>') || texto.startsWith('<html')) {
          throw new Error(
            'Permissão negada pelo Google (retornou tela de login). Verifique se a planilha está como "Qualquer pessoa com o link" ou se o Apps Script está aberto para "Qualquer pessoa".'
          );
        }

        if (texto.startsWith('[')) {
          /** @type {Registro[]} */
          const registros = JSON.parse(texto);
          const cabecalhosSet = new Set();
          for (const reg of registros) {
            for (const chave of Object.keys(reg)) {
              if (!chave.startsWith('_')) cabecalhosSet.add(chave);
            }
          }
          return { cabecalhos: Array.from(cabecalhosSet), registros };
        }

        return parseCSV(texto);
      } catch (err) {
        const erro = err instanceof Error ? err : new Error(String(err));
        console.warn(`Tentativa falhou na URL (${url}):`, erro.message);
        ultimoErro = erro;
      }
    }

    throw ultimoErro || new Error('Não foi possível conectar ao Google Forms/Sheets.');
  }

  /**
   * Busca opcionalmente uma aba de configuração contendo a coluna "Oficina".
   * Qualquer falha é ignorada para que o painel siga normalmente com as respostas.
   *
   * @param {string} [oficinasCsvUrl]
   * @returns {Promise<string[]>}
   */
  async function buscarOficinasConfiguradas(oficinasCsvUrl) {
    if (!oficinasCsvUrl || !oficinasCsvUrl.trim()) return [];

    try {
      const { cabecalhos, registros } = await tentarBuscarTabela([oficinasCsvUrl.trim()]);
      const colOficina =
        encontrarColuna(cabecalhos, ['oficina', 'nome da oficina', 'oficinas'], ['oficina']) ??
        cabecalhos[0] ??
        null;
      if (!colOficina) return [];

      return registros
        .map((r) => String(r[colOficina] ?? '').trim())
        .filter(Boolean);
    } catch (erro) {
      console.warn('Não foi possível ler OFICINAS_CSV_URL; seguindo apenas com as respostas:', erro);
      return [];
    }
  }

  /**
   * Busca a tabela bruta do Google Forms (CSV publicado do Sheets ou JSON) e as oficinas
   * configuradas, salvando apenas os dados brutos em cache na sessão.
   *
   * @param {string | string[]} urls
   * @param {boolean} [ignorarCache]
   * @param {string} [oficinasCsvUrl]
   * @returns {Promise<TabelaBrutaForms>}
   */
  async function buscarTabelaBruta(urls, ignorarCache = false, oficinasCsvUrl = '') {
    const listaUrls = Array.isArray(urls) ? urls : [urls];
    const chaveCache = obterCacheKey(listaUrls, oficinasCsvUrl);

    if (!ignorarCache) {
      const tabelaEmCache = lerCache(chaveCache);
      if (tabelaEmCache) {
        return tabelaEmCache;
      }
    }

    const [{ cabecalhos, registros }, oficinasConfiguradas] = await Promise.all([
      tentarBuscarTabela(listaUrls),
      buscarOficinasConfiguradas(oficinasCsvUrl),
    ]);

    /** @type {TabelaBrutaForms} */
    const tabela = {
      cabecalhos,
      registros,
      oficinasConfiguradas,
    };

    salvarCache(chaveCache, tabela);
    return tabela;
  }

  /**
   * Agrega oficinas, critérios, escala, origem, comentários, resumo e assiduidade
   * a partir da tabela bruta, filtrando os registros pelo período quando válido.
   *
   * @param {TabelaBrutaForms} tabela
   * @param {{ dataInicial?: string, dataFinal?: string }} [periodo]
   * @returns {DadosForms}
   */
  function agregarDados(tabela, periodo = {}) {
    const { cabecalhos, registros, oficinasConfiguradas } = tabela;
    const dataInicialBruta = periodo.dataInicial ?? '';
    const dataFinalBruta = periodo.dataFinal ?? '';
    const periodoValido = validarPeriodo(dataInicialBruta, dataFinalBruta).valido;
    const dataInicial = periodoValido && ehDataIsoValida(dataInicialBruta) ? dataInicialBruta : '';
    const dataFinal = periodoValido && ehDataIsoValida(dataFinalBruta) ? dataFinalBruta : '';
    const filtroAtivo = Boolean(dataInicial || dataFinal);

    const colunasConhecidas = mapearColunasConhecidas(cabecalhos);
    const { colunasCriterio, escala } = detectarCriteriosEEscala(
      cabecalhos,
      registros,
      colunasConhecidas.conjunto
    );
    const nomesCriterios = colunasCriterio.map((c) => c.nome);
    const tamanhoEscala = Math.max(1, escala.max - escala.min + 1);

    const obterDataRegistro = (reg) => {
      if (colunasConhecidas.dataOficina) {
        const valorOficina = String(reg[colunasConhecidas.dataOficina] ?? '').trim();
        if (valorOficina !== '') return parseDataPlanilha(valorOficina);
      }
      if (colunasConhecidas.dataHora) {
        return parseDataPlanilha(reg[colunasConhecidas.dataHora]);
      }
      return null;
    };

    const obterOficinaDoRegistro = (reg) => {
      if (colunasConhecidas.oficina) {
        return String(reg[colunasConhecidas.oficina] ?? '').trim();
      }
      return obterValorPorPalavraChave(reg, [
        'Qual oficina você está avaliando?',
        'qual oficina',
        'oficina avaliada',
        'tema da oficina',
      ]).trim();
    };

    /** @type {Map<string, string>} nome em minúsculas -> nome como escrito */
    const nomesParticipantes = new Map();
    if (colunasConhecidas.nome) {
      for (const reg of registros) {
        const nome = String(reg[colunasConhecidas.nome] ?? '').trim();
        if (nome && !nomesParticipantes.has(nome.toLowerCase())) {
          nomesParticipantes.set(nome.toLowerCase(), nome);
        }
      }
    }

    const nomesOficinasTodasRespostas = registros.map(obterOficinaDoRegistro).filter(Boolean);
    const mapaOficinas = construirMapaOficinas(
      [...oficinasConfiguradas, ...nomesOficinasTodasRespostas],
      nomesCriterios,
      tamanhoEscala
    );
    const todasOficinas = Array.from(mapaOficinas.values())
      .sort((a, b) => a.id - b.id)
      .map((o) => o.nome);

    const registrosAtivos = filtroAtivo
      ? registros.filter((reg) => {
          const dataReg = obterDataRegistro(reg);
          if (!dataReg) return false;
          if (dataInicial && dataReg < dataInicial) return false;
          if (dataFinal && dataReg > dataFinal) return false;
          return true;
        })
      : registros;

    const contagemOrigem = {
      WhatsApp: 0,
      Instagram: 0,
      Indicação: 0,
      Outros: 0,
    };

    const comentarios = [];
    const participantesIdentificados = new Set();
    let possuiCampoIdentificacao = false;

    registrosAtivos.forEach((reg, index) => {
      const idAluno =
        (colunasConhecidas.nome ? String(reg[colunasConhecidas.nome] ?? '').trim() : '') ||
        obterValorPorPalavraChave(reg, [
          'matrícula',
          'matricula',
          'e-mail',
          'email',
          'endereço de e-mail',
          'qual seu nome',
          'nome',
        ]).trim();

      if (idAluno) {
        possuiCampoIdentificacao = true;
        participantesIdentificados.add(idAluno.toLowerCase());
      }

      const comoConheceu = (
        colunasConhecidas.origem
          ? String(reg[colunasConhecidas.origem] ?? '')
          : obterValorPorPalavraChave(reg, ['Como conheceu o projeto?', 'como conheceu', 'origem'])
      ).trim();

      if (comoConheceu) {
        if (/whatsapp/i.test(comoConheceu)) contagemOrigem.WhatsApp++;
        else if (/instagram/i.test(comoConheceu)) contagemOrigem.Instagram++;
        else if (/indica/i.test(comoConheceu)) contagemOrigem.Indicação++;
        else contagemOrigem.Outros++;
      }

      const oficinaResp = obterOficinaDoRegistro(reg);
      const oficina = oficinaResp ? mapaOficinas.get(oficinaResp) : null;
      if (!oficina) return;

      oficina.respostas++;
      if (idAluno) {
        oficina.participantesSet.add(idAluno.toLowerCase());
      }

      for (const { coluna, nome: nomeCriterio } of colunasCriterio) {
        const valorTexto = String(reg[coluna] ?? '').trim();
        if (valorTexto === '') continue;

        const nota = Number(valorTexto);
        const indiceNota = nota - escala.min;
        if (indiceNota >= 0 && indiceNota < tamanhoEscala) {
          oficina.notasPorCriterio[nomeCriterio][indiceNota]++;
          oficina.notasPorCriterio[CRITERIO_TODOS][indiceNota]++;
        }
      }

      const comentarioTexto = (
        colunasConhecidas.comentario
          ? String(reg[colunasConhecidas.comentario] ?? '')
          : obterValorPorPalavraChave(reg, ['Comentário', 'comentario', 'sugestão', 'feedback'])
      ).trim();

      if (comentarioTexto) {
        comentarios.push({
          id: String(index + 1).padStart(2, '0'),
          oficina: oficina.id,
          texto: comentarioTexto,
        });
      }
    });

    const oficinasBrutas = Array.from(mapaOficinas.values());
    const oficinasVisiveis = filtroAtivo
      ? oficinasBrutas.filter((o) => o.respostas > 0)
      : oficinasBrutas;

    /** @type {Avaliacao[]} */
    const oficinas = oficinasVisiveis
      .sort((a, b) => a.id - b.id)
      .map((o) => ({
        id: o.id,
        nome: o.nome,
        participantes: possuiCampoIdentificacao ? o.participantesSet.size : o.respostas,
        notas: o.notasPorCriterio[CRITERIO_TODOS],
        notasPorCriterio: o.notasPorCriterio,
      }));

    /** @type {Record<string, number[]>} */
    const notasPorCriterioGeral = {};
    for (const chave of [CRITERIO_TODOS, ...nomesCriterios]) {
      notasPorCriterioGeral[chave] = oficinas.reduce(
        (acc, o) => acc.map((v, i) => v + (o.notasPorCriterio[chave]?.[i] ?? 0)),
        Array(tamanhoEscala).fill(0)
      );
    }

    const totalParticipantes = possuiCampoIdentificacao
      ? participantesIdentificados.size
      : registrosAtivos.length;

    /** @type {Avaliacao[]} */
    const filtrosAvaliacao = [
      {
        id: 'geral',
        nome: 'Notas gerais',
        participantes: totalParticipantes,
        notas: notasPorCriterioGeral[CRITERIO_TODOS],
        notasPorCriterio: notasPorCriterioGeral,
      },
      ...oficinas,
    ];

    const origemParticipantes = Object.entries(contagemOrigem).map(([label, valor]) => ({
      label,
      valor,
      cor: CORES_ORIGEM[label],
    }));

    const maxParticipantesNumaOficina = Math.max(...oficinas.map((o) => o.participantes), 0);
    const baseParticipantesAssiduidade = possuiCampoIdentificacao
      ? participantesIdentificados.size
      : maxParticipantesNumaOficina;

    const totalOficinas = oficinas.length;
    const totalRespostasComOficina = oficinasVisiveis.reduce(
      (acc, o) => acc + o.respostas,
      0
    );

    const assiduidadeCalculada =
      baseParticipantesAssiduidade > 0 && totalOficinas > 0
        ? `${Math.min(
            100,
            Math.round(
              (totalRespostasComOficina / (baseParticipantesAssiduidade * totalOficinas)) * 100
            )
          )}%`
        : '0%';

    const resumo = {
      participantes: totalParticipantes,
      oficinas: totalOficinas,
      assiduidade: assiduidadeCalculada,
    };

    return {
      resumo,
      origemParticipantes,
      criterios: nomesCriterios,
      escala,
      filtrosAvaliacao,
      comentarios,
      nomesParticipantes: Array.from(nomesParticipantes.values()).sort((a, b) =>
        a.localeCompare(b, 'pt-BR')
      ),
      todasOficinas,
    };
  }

  // ===== services/comentariosBolsistaService.js =====

  class ErroApi extends Error {
    /**
     * @param {string} mensagem
     * @param {number} status
     */
    constructor(mensagem, status) {
      super(mensagem);
      this.status = status;
    }
  }

  /**
   * @param {'GET' | 'POST' | 'PUT' | 'DELETE'} metodo
   * @param {string} caminho
   * @param {object} [corpo]
   */
  async function requisitarApi(metodo, caminho, corpo) {
    let resposta;
    try {
      resposta = await fetch(caminho, {
        method: metodo,
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: corpo ? JSON.stringify(corpo) : undefined,
      });
    } catch {
      throw new ErroApi('Sem conexão com o servidor. Verifique sua internet.', 0);
    }

    let dados = null;
    try {
      dados = await resposta.json();
    } catch {
      dados = null;
    }
    if (!resposta.ok) {
      throw new ErroApi(dados?.erro || `Erro ${resposta.status} ao falar com o servidor.`, resposta.status);
    }
    return dados ?? {};
  }

  const comentariosBolsistaApi = {
    /** @returns {Promise<ComentarioBolsista[]>} */
    listar: () => requisitarApi('GET', '/api/comentarios').then((d) => d.comentarios ?? []),
    /** @param {DadosComentarioBolsista} dados @returns {Promise<ComentarioBolsista>} */
    criar: (dados) => requisitarApi('POST', '/api/comentarios', dados).then((d) => d.comentario),
    /** @param {string} id @param {DadosComentarioBolsista} dados @returns {Promise<ComentarioBolsista>} */
    editar: (id, dados) =>
      requisitarApi('PUT', `/api/comentarios/${encodeURIComponent(id)}`, dados).then((d) => d.comentario),
    /** @param {string} id */
    excluir: (id) => requisitarApi('DELETE', `/api/comentarios/${encodeURIComponent(id)}`),
  };

  // ===== useComentariosBolsista.js =====

  /** @param {ComentarioBolsista[]} lista */
  function ordenarComentarios(lista) {
    return [...lista].sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)));
  }

  /**
   * Estado dos comentários dos bolsistas (lista, carregamento e mensagens).
   * @param {() => void} aoMudar
   */
  function useComentariosBolsista(aoMudar) {
    const estado = {
      /** @type {ComentarioBolsista[]} */
      comentarios: [],
      carregando: false,
      salvando: false,
      /** @type {string} */
      erro: '',
      /** @type {string} */
      mensagem: '',
    };

    function definirEstado(parcial) {
      Object.assign(estado, parcial);
      aoMudar();
    }

    function tratarErro(erro) {
      const texto = erro instanceof Error ? erro.message : String(erro);
      definirEstado({ erro: texto, mensagem: '' });
    }

    async function carregar() {
      definirEstado({ carregando: true, erro: '' });
      try {
        const lista = await comentariosBolsistaApi.listar();
        definirEstado({ comentarios: ordenarComentarios(lista) });
      } catch (erro) {
        tratarErro(erro);
      } finally {
        definirEstado({ carregando: false });
      }
    }

    /**
     * Executa uma operação de escrita. Retorna true em caso de sucesso.
     * @param {() => Promise<void>} operacao
     * @param {string} mensagemSucesso
     */
    async function escrever(operacao, mensagemSucesso) {
      if (estado.salvando) return false;
      definirEstado({ salvando: true, erro: '', mensagem: '' });
      try {
        await operacao();
        definirEstado({ mensagem: mensagemSucesso });
        return true;
      } catch (erro) {
        tratarErro(erro);
        return false;
      } finally {
        definirEstado({ salvando: false });
      }
    }

    /** @param {DadosComentarioBolsista} dados */
    function adicionar(dados) {
      return escrever(async () => {
        const novo = await comentariosBolsistaApi.criar(dados);
        estado.comentarios = ordenarComentarios([novo, ...estado.comentarios]);
      }, 'Comentário adicionado e salvo na planilha.');
    }

    /** @param {string} id @param {DadosComentarioBolsista} dados */
    function editar(id, dados) {
      return escrever(async () => {
        const atualizado = await comentariosBolsistaApi.editar(id, dados);
        estado.comentarios = estado.comentarios.map((c) => (c.id === id ? atualizado : c));
      }, 'Comentário atualizado na planilha.');
    }

    /** @param {string} id */
    function excluir(id) {
      return escrever(async () => {
        await comentariosBolsistaApi.excluir(id);
        estado.comentarios = estado.comentarios.filter((c) => c.id !== id);
      }, 'Comentário excluído da planilha.');
    }

    return {
      obterEstado: () => estado,
      carregar,
      adicionar,
      editar,
      excluir,
    };
  }

  // ===== useDashboardData.js =====

  const DEFAULT_SHEET_CSV_URL =
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vQ5zMtphOi_Xelj5wMo-H-w7YggO3jslwU9iBNCRdDNjRJDXdXJ8VwrWAsOPmAb16yQYhpYk5o8dtLn/pub?output=csv';

  const SHEET_CSV_URL = window.APP_CONFIG?.sheetCsvUrl || DEFAULT_SHEET_CSV_URL;
  const OFICINAS_CSV_URL = window.APP_CONFIG?.oficinasCsvUrl || '';

  const DATA_INICIAL_STORAGE_KEY = 'ufc-comunidade:data-inicial';
  const DATA_FINAL_STORAGE_KEY = 'ufc-comunidade:data-final';
  const DATA_OFICINA_LEGACY_STORAGE_KEY = 'ufc-comunidade:data-oficina';

  /**
   * Salva ou remove uma data no localStorage. Datas inválidas ou vazias são removidas.
   *
   * @param {string} chave
   * @param {string} valor
   */
  function salvarDataStorage(chave, valor) {
    try {
      if (valor && ehDataIsoValida(valor)) {
        window.localStorage.setItem(chave, valor);
      } else {
        window.localStorage.removeItem(chave);
      }
    } catch (erro) {
      console.error('Não foi possível salvar a data do período:', erro);
    }
  }

  /**
   * Lê as datas inicial e final salvas e migra a chave legada `ufc-comunidade:data-oficina`
   * para `ufc-comunidade:data-inicial`, removendo a chave antiga.
   *
   * @returns {{ dataInicial: string, dataFinal: string }}
   */
  function lerPeriodoSalvo() {
    try {
      const legado = window.localStorage.getItem(DATA_OFICINA_LEGACY_STORAGE_KEY);
      let dataInicial = window.localStorage.getItem(DATA_INICIAL_STORAGE_KEY) ?? '';
      let dataFinal = window.localStorage.getItem(DATA_FINAL_STORAGE_KEY) ?? '';

      if (legado !== null) {
        if (!dataInicial && ehDataIsoValida(legado)) {
          dataInicial = legado;
          window.localStorage.setItem(DATA_INICIAL_STORAGE_KEY, legado);
        }
        window.localStorage.removeItem(DATA_OFICINA_LEGACY_STORAGE_KEY);
      }

      if (dataInicial && !ehDataIsoValida(dataInicial)) {
        dataInicial = '';
        window.localStorage.removeItem(DATA_INICIAL_STORAGE_KEY);
      }
      if (dataFinal && !ehDataIsoValida(dataFinal)) {
        dataFinal = '';
        window.localStorage.removeItem(DATA_FINAL_STORAGE_KEY);
      }

      return { dataInicial, dataFinal };
    } catch (erro) {
      console.error('Não foi possível recuperar o período salvo:', erro);
      return { dataInicial: '', dataFinal: '' };
    }
  }

  /**
   * Gerencia o estado do painel (tabela bruta, filtros de oficina, critério e período)
   * e notifica `aoMudar` sempre que houver atualização.
   *
   * @param {() => void} aoMudar
   */
  function useDashboardData(aoMudar) {
    const periodoInicial = lerPeriodoSalvo();

    const estado = {
      /** @type {Avaliacao['id']} */
      filtro: 'geral',
      /** @type {string} */
      criterio: CRITERIO_TODOS,
      dataInicial: periodoInicial.dataInicial,
      dataFinal: periodoInicial.dataFinal,
      /** @type {TabelaBrutaForms | null} */
      tabelaBruta: null,
      /** @type {Record<string, number>} */
      participantesPorFiltro: {},
      dados: {
        resumo: dadosDashboardPadrao.resumo,
        origemParticipantes: dadosDashboardPadrao.origemParticipantes,
        criterios: dadosDashboardPadrao.criterios,
        escala: dadosDashboardPadrao.escala,
        filtrosAvaliacao: dadosDashboardPadrao.filtrosAvaliacao,
        comentarios: dadosDashboardPadrao.comentarios,
        nomesParticipantes: dadosDashboardPadrao.nomesParticipantes,
        todasOficinas: dadosDashboardPadrao.todasOficinas,
      },
      carregando: true,
      /** @type {string | null} */
      erroConexao: null,
    };

    function definirEstado(parcial) {
      Object.assign(estado, parcial);
      aoMudar();
    }

    /**
     * Recalcula os dados agregados em memória sem refazer fetch da planilha.
     *
     * @param {TabelaBrutaForms | null} tabela
     * @param {string} dataInicial
     * @param {string} dataFinal
     */
    function recalcularDados(tabela, dataInicial, dataFinal) {
      if (!tabela) {
        return {
          dados: estado.dados,
          filtro: estado.filtro,
          participantesPorFiltro: estado.participantesPorFiltro,
        };
      }

      const validacao = validarPeriodo(dataInicial, dataFinal);
      const periodoAplicado = validacao.valido
        ? { dataInicial, dataFinal }
        : { dataInicial: '', dataFinal: '' };
      const novosDados = agregarDados(tabela, periodoAplicado);
      const filtroValido = novosDados.filtrosAvaliacao.some((f) => f.id === estado.filtro)
        ? estado.filtro
        : 'geral';

      return {
        dados: novosDados,
        filtro: filtroValido,
        participantesPorFiltro: {},
      };
    }

    /** @param {Avaliacao['id']} filtro */
    function setFiltro(filtro) {
      definirEstado({ filtro });
    }

    /** @param {string} criterio */
    function setCriterio(criterio) {
      definirEstado({ criterio });
    }

    /** @param {string} dataInicial */
    function setDataInicial(dataInicial) {
      salvarDataStorage(DATA_INICIAL_STORAGE_KEY, dataInicial);
      const recalculado = recalcularDados(estado.tabelaBruta, dataInicial, estado.dataFinal);
      definirEstado({ dataInicial, ...recalculado });
    }

    /** @param {string} dataFinal */
    function setDataFinal(dataFinal) {
      salvarDataStorage(DATA_FINAL_STORAGE_KEY, dataFinal);
      const recalculado = recalcularDados(estado.tabelaBruta, estado.dataInicial, dataFinal);
      definirEstado({ dataFinal, ...recalculado });
    }

    function limparPeriodo() {
      salvarDataStorage(DATA_INICIAL_STORAGE_KEY, '');
      salvarDataStorage(DATA_FINAL_STORAGE_KEY, '');
      const recalculado = recalcularDados(estado.tabelaBruta, '', '');
      definirEstado({ dataInicial: '', dataFinal: '', ...recalculado });
    }

    function carregarDados(ignorarCache = false) {
      definirEstado({ carregando: true });
      buscarTabelaBruta(SHEET_CSV_URL, ignorarCache, OFICINAS_CSV_URL)
        .then((tabelaBruta) => {
          const recalculado = recalcularDados(
            tabelaBruta,
            estado.dataInicial,
            estado.dataFinal
          );
          definirEstado({
            tabelaBruta,
            ...recalculado,
            erroConexao: null,
          });
        })
        .catch((erro) => {
          console.error('Erro ao buscar respostas do Google Forms:', erro);
          definirEstado({ erroConexao: erro instanceof Error ? erro.message : String(erro) });
        })
        .finally(() => {
          definirEstado({ carregando: false });
        });
    }

    function iniciar() {
      carregarDados(false);
    }

    function recarregarDados() {
      carregarDados(true);
    }

    /** @param {number} valor */
    function atualizarParticipantesFiltro(valor) {
      const filtroValido = estado.dados.filtrosAvaliacao.some((f) => f.id === estado.filtro)
        ? estado.filtro
        : 'geral';
      definirEstado({
        participantesPorFiltro: {
          ...estado.participantesPorFiltro,
          [String(filtroValido)]: valor,
        },
      });
    }

    function obterEstado() {
      const { dataInicial, dataFinal, participantesPorFiltro, carregando, erroConexao } = estado;
      const { resumo, origemParticipantes, criterios, escala, filtrosAvaliacao, comentarios } =
        estado.dados;
      const nomesParticipantes = estado.dados.nomesParticipantes ?? [];
      const todasOficinas = estado.dados.todasOficinas ?? [];
      const validacaoPeriodo = validarPeriodo(dataInicial, dataFinal);

      const selecionado =
        filtrosAvaliacao.find((f) => f.id === estado.filtro) ?? filtrosAvaliacao[0];
      const filtro = selecionado.id;

      /** @type {Array<{ id: string, nome: string }>} */
      let opcoesCriterio = [];
      let criterioAtivo = CRITERIO_TODOS;
      let nomeCriterioTitulo = '';

      if (criterios.length === 1) {
        opcoesCriterio = [{ id: criterios[0], nome: criterios[0] }];
        criterioAtivo = criterios[0];
        nomeCriterioTitulo = criterios[0];
      } else if (criterios.length > 1) {
        opcoesCriterio = [
          { id: CRITERIO_TODOS, nome: CRITERIO_TODOS },
          ...criterios.map((c) => ({ id: c, nome: c })),
        ];
        criterioAtivo = opcoesCriterio.some((op) => op.id === estado.criterio)
          ? estado.criterio
          : CRITERIO_TODOS;
        nomeCriterioTitulo = criterioAtivo;
      }

      const notasSelecionadas =
        selecionado.notasPorCriterio?.[criterioAtivo] ?? selecionado.notas;
      const tituloGrafico = nomeCriterioTitulo
        ? `${selecionado.nome} — ${nomeCriterioTitulo}`
        : selecionado.nome;

      const totalParticipantes =
        participantesPorFiltro[String(filtro)] ??
        (filtro === 'geral' ? resumo.participantes : selecionado.participantes);
      const quantidadeOficinas = filtro === 'geral' ? resumo.oficinas : 1;

      const { media, moda, mediana } = calcularEstatisticas(notasSelecionadas, escala.min);
      const nivel = obterNivel(media, escala.min, escala.max);

      const comentariosFiltrados =
        filtro === 'geral'
          ? comentarios
          : comentarios.filter((c) => c.oficina === filtro);

      const maiorOrigem = Math.max(...origemParticipantes.map((d) => d.valor), 0);
      const passoHorizontal = maiorOrigem <= 50 ? 5 : Math.ceil(maiorOrigem / 25) * 5;
      const maxHorizontal = Math.max(25, Math.ceil(maiorOrigem / passoHorizontal) * passoHorizontal);

      const maiorNota = Math.max(...notasSelecionadas, 0);
      const passoVertical = maiorNota <= 50 ? 5 : Math.ceil(maiorNota / 25) * 5;
      const maxVertical = Math.max(20, Math.ceil(maiorNota / passoVertical) * passoVertical);

      return {
        filtro,
        criterioAtivo,
        opcoesCriterio,
        mostrarSeletorCriterio: criterios.length > 1,
        tituloGrafico,
        escala,
        notasSelecionadas,
        dataInicial,
        dataFinal,
        erroPeriodo: validacaoPeriodo.erro,
        carregando,
        erroConexao,
        resumo,
        origemParticipantes,
        filtrosAvaliacao,
        selecionado,
        totalParticipantes,
        quantidadeOficinas,
        media,
        moda,
        mediana,
        nivel,
        comentariosFiltrados,
        nomesParticipantes,
        todasOficinas,
        maxHorizontal,
        passoHorizontal,
        maxVertical,
        passoVertical,
      };
    }

    return {
      obterEstado,
      iniciar,
      setFiltro,
      setCriterio,
      setDataInicial,
      setDataFinal,
      limparPeriodo,
      recarregarDados,
      atualizarParticipantesFiltro,
    };
  }

  // ===== components/Header.js =====

  const anoAtual = new Date().getFullYear();

  /**
   * Cabeçalho do painel: título, botão "Atualizar dados" e seletor de período das oficinas.
   *
   * @param {object} props
   * @param {string} props.titulo
   * @param {string} props.dataInicial
   * @param {string} props.dataFinal
   * @param {string} [props.erroPeriodo]
   * @param {(data: string) => void} props.onDataInicialChange
   * @param {(data: string) => void} props.onDataFinalChange
   * @param {() => void} [props.onLimparPeriodo]
   * @param {() => void} [props.onRecarregar]
   * @param {boolean} [props.carregando]
   */
  function Header({
    titulo,
    dataInicial,
    dataFinal,
    erroPeriodo = '',
    onDataInicialChange,
    onDataFinalChange,
    onLimparPeriodo,
    onRecarregar,
    carregando = false,
  }) {
    /** @param {string} iso */
    function quebrarData(iso) {
      const [ano = '', mes = '', dia = ''] = (iso || '').split('-');
      return { ano, mes, dia };
    }

    const partes = {
      inicial: quebrarData(dataInicial),
      final: quebrarData(dataFinal),
    };
    /** @type {{ inicial: Record<string, HTMLSelectElement>, final: Record<string, HTMLSelectElement> }} */
    const selects = { inicial: {}, final: {} };

    const header = document.createElement('header');
    header.className = 'header';

    const topo = document.createElement('div');
    topo.className = 'header-top';

    const h1 = document.createElement('h1');
    h1.textContent = titulo;
    topo.append(h1);

    let botao = null;
    if (onRecarregar) {
      botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'filtro-btn';
      botao.setAttribute('aria-label', 'Atualizar dados da planilha');
      botao.addEventListener('click', () => onRecarregar());
      topo.append(botao);
    }

    const periodoWrap = document.createElement('div');
    periodoWrap.className = 'data-oficina';
    periodoWrap.setAttribute('role', 'group');
    periodoWrap.setAttribute('aria-labelledby', 'titulo-periodo-oficinas');

    const periodoTopo = document.createElement('div');
    periodoTopo.className = 'data-oficina-topo';

    const spanData = document.createElement('span');
    spanData.id = 'titulo-periodo-oficinas';
    spanData.textContent = 'Período das oficinas';

    const botaoLimpar = document.createElement('button');
    botaoLimpar.type = 'button';
    botaoLimpar.className = 'filtro-btn data-limpar';
    botaoLimpar.textContent = 'Limpar período';

    periodoTopo.append(spanData, botaoLimpar);

    const erroEl = document.createElement('p');
    erroEl.className = 'data-erro';
    erroEl.setAttribute('role', 'status');
    erroEl.setAttribute('aria-live', 'polite');

    /**
     * Verifica combinações impossíveis mesmo quando o ano ainda não foi selecionado (ex.: 31/02).
     * @param {{ ano: string, mes: string, dia: string }} g
     */
    function ehGrupoInvalidoLocal(g) {
      if (!g.dia || !g.mes) return false;
      const anoRef = g.ano ? Number(g.ano) : 2024;
      return !ehDataCalendarioValida(anoRef, Number(g.mes), Number(g.dia));
    }

    function obterErroLocal() {
      const inicialInvalida = ehGrupoInvalidoLocal(partes.inicial);
      const finalInvalida = ehGrupoInvalidoLocal(partes.final);
      if (inicialInvalida && finalInvalida) return 'Data inicial e data final inválidas.';
      if (inicialInvalida) return 'Data inicial inválida.';
      if (finalInvalida) return 'Data final inválida.';

      const isoInicial =
        partes.inicial.ano && partes.inicial.mes && partes.inicial.dia
          ? `${partes.inicial.ano}-${partes.inicial.mes}-${partes.inicial.dia}`
          : '';
      const isoFinal =
        partes.final.ano && partes.final.mes && partes.final.dia
          ? `${partes.final.ano}-${partes.final.mes}-${partes.final.dia}`
          : '';
      return validarPeriodo(isoInicial, isoFinal).erro;
    }

    function atualizarControlesPeriodo(erroExterno = '') {
      const temSelecao =
        Object.values(partes.inicial).some(Boolean) || Object.values(partes.final).some(Boolean);
      botaoLimpar.disabled = !temSelecao;
      erroEl.textContent = erroExterno || obterErroLocal();
    }

    /**
     * Cria um select de dia, mês ou ano para um dos grupos do período.
     *
     * @param {'inicial' | 'final'} grupo
     * @param {'ano' | 'mes' | 'dia'} parte
     * @param {string} rotulo
     * @param {string} textoVazio
     * @param {Array<[string, string | number]>} opcoes
     */
    function criarSelect(grupo, parte, rotulo, textoVazio, opcoes) {
      const select = document.createElement('select');
      select.setAttribute('aria-label', rotulo);

      const opcaoVazia = document.createElement('option');
      opcaoVazia.value = '';
      opcaoVazia.textContent = textoVazio;
      select.append(opcaoVazia);

      for (const [valor, texto] of opcoes) {
        const opt = document.createElement('option');
        opt.value = valor;
        opt.textContent = String(texto);
        select.append(opt);
      }

      select.value = partes[grupo][parte];
      if (select.selectedIndex === -1) select.selectedIndex = 0;

      select.addEventListener('change', () => {
        const g = partes[grupo];
        g[parte] = select.value;
        const dataIso = g.ano && g.mes && g.dia ? `${g.ano}-${g.mes}-${g.dia}` : '';
        if (grupo === 'inicial') onDataInicialChange(dataIso);
        else onDataFinalChange(dataIso);
        atualizarControlesPeriodo();
      });

      selects[grupo][parte] = select;
      return select;
    }

    const dias = Array.from({ length: 31 }, (_, i) => [String(i + 1).padStart(2, '0'), i + 1]);
    const meses = Array.from({ length: 12 }, (_, i) => [String(i + 1).padStart(2, '0'), i + 1]);
    const anos = Array.from({ length: 11 }, (_, i) => {
      const valor = String(anoAtual - i);
      return [valor, valor];
    });

    /**
     * @param {'inicial' | 'final'} grupo
     * @param {string} textoRotulo
     * @param {string} sufixoAria
     */
    function criarLinhaData(grupo, textoRotulo, sufixoAria) {
      const linha = document.createElement('div');
      linha.className = 'data-linha';
      linha.setAttribute('role', 'group');
      linha.setAttribute('aria-label', textoRotulo);

      const rotulo = document.createElement('span');
      rotulo.className = 'data-rotulo';
      rotulo.textContent = textoRotulo;

      linha.append(
        rotulo,
        criarSelect(grupo, 'dia', `Dia da ${sufixoAria}`, 'Dia', dias),
        criarSelect(grupo, 'mes', `Mês da ${sufixoAria}`, 'Mês', meses),
        criarSelect(grupo, 'ano', `Ano da ${sufixoAria}`, 'Ano', anos)
      );
      return linha;
    }

    const periodoSelects = document.createElement('div');
    periodoSelects.className = 'data-periodo';
    periodoSelects.append(
      criarLinhaData('inicial', 'Data inicial', 'data inicial'),
      criarLinhaData('final', 'Data final', 'data final')
    );

    botaoLimpar.addEventListener('click', () => {
      for (const grupo of /** @type {const} */ (['inicial', 'final'])) {
        partes[grupo] = { ano: '', mes: '', dia: '' };
        for (const select of Object.values(selects[grupo])) {
          select.value = '';
        }
      }
      if (onLimparPeriodo) {
        onLimparPeriodo();
      } else {
        onDataInicialChange('');
        onDataFinalChange('');
      }
      atualizarControlesPeriodo();
    });

    periodoWrap.append(periodoTopo, periodoSelects, erroEl);
    header.append(topo, periodoWrap);

    header.atualizar = ({ carregando: estaCarregando, erroPeriodo: novoErroPeriodo = '' }) => {
      if (botao) {
        botao.disabled = estaCarregando;
        botao.textContent = estaCarregando ? 'Atualizando...' : 'Atualizar dados';
      }
      atualizarControlesPeriodo(novoErroPeriodo);
    };

    header.atualizar({ carregando, erroPeriodo });
    return header;
  }

  // ===== components/StatCard.js =====

  /**
   * Cartão de estatística com rótulo e valor (editável quando `editavel = true`).
   *
   * @param {object} props
   * @param {string} props.label
   * @param {string | number} props.valor
   * @param {'sm' | 'lg'} [props.size]
   * @param {boolean} [props.editavel]
   * @param {(valor: number) => void} [props.onValorChange]
   */
  function StatCard({
    label,
    valor,
    size = 'lg',
    editavel = false,
    onValorChange,
  }) {
    const card = document.createElement('div');
    card.className = `card stat-card stat-card--${size}`;

    const spanLabel = document.createElement('span');
    spanLabel.className = 'stat-label';
    spanLabel.textContent = label;
    card.append(spanLabel);

    if (editavel) {
      const input = document.createElement('input');
      input.className = 'stat-value stat-value-input';
      input.type = 'number';
      input.min = '0';
      input.step = '1';
      input.setAttribute('aria-label', `${label} — informe o total`);
      input.addEventListener('input', () => {
        onValorChange?.(Math.max(0, Number(input.value)));
      });
      card.append(input);

      card.atualizar = ({ valor: novoValor }) => {
        if ((novoValor === 0 && input.value === '') || input.value != novoValor) {
          input.value = String(novoValor);
        }
      };
    } else {
      const strongValor = document.createElement('strong');
      strongValor.className = 'stat-value';
      card.append(strongValor);

      card.atualizar = ({ valor: novoValor }) => {
        strongValor.textContent = String(novoValor);
      };
    }

    card.atualizar({ valor });
    return card;
  }

  // ===== components/HorizontalBarChart.js =====

  /**
   * Gráfico de barras horizontais ("Como conheceu o projeto?").
   *
   * @param {{ dados: OrigemParticipante[], max: number, passo: number }} props
   */
  function HorizontalBarChart(props) {
    const grafico = document.createElement('div');
    grafico.className = 'card hbar';
    grafico.setAttribute('role', 'list');
    grafico.setAttribute('aria-label', 'Origem dos participantes');

    grafico.atualizar = ({ dados, max, passo }) => {
      const ticks = Array.from({ length: max / passo + 1 }, (_, i) => i * passo);

      const linhas = dados.map((d) => {
        const row = document.createElement('div');
        row.className = 'hbar-row';
        row.setAttribute('role', 'listitem');
        row.setAttribute('aria-label', `${d.label}: ${d.valor} participantes`);

        const label = document.createElement('span');
        label.className = 'hbar-label';
        label.setAttribute('aria-hidden', 'true');
        label.textContent = d.label;

        const barContainer = document.createElement('div');
        barContainer.setAttribute('aria-hidden', 'true');

        const bar = document.createElement('div');
        bar.className = 'bar';
        bar.style.width = `${(d.valor / max) * 100}%`;
        bar.style.background = d.cor;

        const valorSpan = document.createElement('span');
        valorSpan.textContent = String(d.valor);
        bar.append(valorSpan);
        barContainer.append(bar);

        row.append(label, barContainer);
        return row;
      });

      const eixoRow = document.createElement('div');
      eixoRow.className = 'hbar-row';
      eixoRow.setAttribute('aria-hidden', 'true');

      const vazio = document.createElement('span');
      const ticksWrap = document.createElement('div');
      ticksWrap.className = 'hbar-ticks';

      for (const t of ticks) {
        const tickSpan = document.createElement('span');
        tickSpan.textContent = String(t);
        ticksWrap.append(tickSpan);
      }

      eixoRow.append(vazio, ticksWrap);
      grafico.replaceChildren(...linhas, eixoRow);
    };

    grafico.atualizar(props);
    return grafico;
  }

  // ===== components/VerticalBarChart.js =====

  /**
   * Gráfico de barras verticais com a distribuição dinâmica de notas na escala [min, max].
   *
   * @param {{ titulo: string, notas: number[], escala?: EscalaNotas, max: number, passo: number }} props
   */
  function VerticalBarChart(props) {
    const grafico = document.createElement('div');
    grafico.className = 'card vbar';
    grafico.setAttribute('role', 'region');

    grafico.atualizar = ({ titulo, notas, escala = { min: 1, max: 5 }, max, passo }) => {
      const ticks = Array.from({ length: max / passo + 1 }, (_, i) => i * passo);
      const minNota = escala.min;
      const maxNota = escala.max;
      const cores = gerarCoresEscala(notas.length);

      grafico.setAttribute('aria-label', `Distribuição de notas: ${titulo}`);

      const spanTitulo = document.createElement('span');
      spanTitulo.textContent = titulo;

      const cols = document.createElement('div');
      cols.className = 'vbar-cols';
      cols.setAttribute('role', 'list');
      cols.setAttribute('aria-label', `Notas de ${minNota} a ${maxNota} para ${titulo}`);

      const eixo = document.createElement('div');
      eixo.className = 'vbar-col vbar-axis';
      eixo.setAttribute('aria-hidden', 'true');

      const qtdSpan = document.createElement('span');
      qtdSpan.textContent = 'QTD';

      const ticksWrap = document.createElement('div');
      ticksWrap.className = 'vbar-ticks';
      for (const t of ticks) {
        const tickSpan = document.createElement('span');
        tickSpan.textContent = String(t);
        ticksWrap.append(tickSpan);
      }
      eixo.append(qtdSpan, ticksWrap);

      const colunas = notas.map((valor, i) => {
        const nota = minNota + i;
        const col = document.createElement('div');
        col.className = 'vbar-col';
        col.setAttribute('role', 'listitem');
        col.setAttribute('aria-label', `Nota ${nota}: ${valor} avaliações`);

        const notaLabel = document.createElement('span');
        notaLabel.setAttribute('aria-hidden', 'true');
        notaLabel.textContent = String(nota);

        const track = document.createElement('div');
        track.className = 'vbar-track';
        track.setAttribute('aria-hidden', 'true');

        const bar = document.createElement('div');
        bar.className = 'bar bar--vertical';
        bar.style.height = `${max > 0 ? Math.min(valor / max, 1) * 100 : 0}%`;
        bar.style.background = cores[i];

        const valorSpan = document.createElement('span');
        valorSpan.textContent = String(valor);
        bar.append(valorSpan);
        track.append(bar);

        col.append(notaLabel, track);
        return col;
      });

      cols.append(eixo, ...colunas);
      grafico.replaceChildren(spanTitulo, cols);
    };

    grafico.atualizar(props);
    return grafico;
  }

  // ===== components/WorkshopFilter.js =====

  /**
   * Grupo de botões de filtro (usado para oficinas e para critérios de avaliação).
   *
   * @template {string | number} TId
   * @param {object} props
   * @param {Array<{ id: TId, nome: string }>} props.opcoes
   * @param {TId} props.ativo
   * @param {(id: TId) => void} props.onChange
   * @param {string} [props.className]
   * @param {string} [props.ariaLabel]
   */
  function WorkshopFilter({
    opcoes,
    ativo,
    onChange,
    className = 'filtro',
    ariaLabel = 'Filtrar avaliação por oficina',
  }) {
    const filtro = document.createElement('div');
    filtro.className = className;
    filtro.setAttribute('role', 'group');
    filtro.setAttribute('aria-label', ariaLabel);

    /** @type {Map<string, HTMLButtonElement>} */
    const botoes = new Map();

    filtro.atualizar = ({ opcoes: novasOpcoes, ativo: novoAtivo }) => {
      const chaves = new Set(novasOpcoes.map((op) => String(op.id)));

      for (const [chave, botao] of botoes) {
        if (!chaves.has(chave)) {
          botao.remove();
          botoes.delete(chave);
        }
      }

      novasOpcoes.forEach((op, indice) => {
        const chave = String(op.id);
        let botao = botoes.get(chave);

        if (!botao) {
          botao = document.createElement('button');
          botao.type = 'button';
          botao.addEventListener('click', () => onChange(op.id));
          botoes.set(chave, botao);
        }

        const estaAtivo = novoAtivo === op.id;
        botao.className = `filtro-btn ${estaAtivo ? 'ativo' : ''}`;
        botao.setAttribute('aria-pressed', String(estaAtivo));
        if (botao.textContent !== op.nome) botao.textContent = op.nome;

        const naPosicao = filtro.children[indice];
        if (naPosicao !== botao) filtro.insertBefore(botao, naPosicao ?? null);
      });
    };

    filtro.atualizar({ opcoes, ativo });
    return filtro;
  }

  // ===== components/LevelCard.js =====

  /**
   * Cartão com o nível (0 a 10) da oficina × critério selecionados.
   *
   * @param {{ nivel: Nivel }} props
   */
  function LevelCard({ nivel }) {
    const card = document.createElement('div');
    card.className = 'nivel';
    card.setAttribute('aria-live', 'polite');

    const label = document.createElement('span');
    label.className = 'nivel-label';
    label.textContent = 'Nível';

    const valor = document.createElement('strong');
    valor.className = 'nivel-valor';

    const rotulo = document.createElement('span');
    rotulo.className = 'nivel-rotulo';

    card.append(label, valor, rotulo);

    card.atualizar = ({ nivel: novoNivel }) => {
      card.style.background = novoNivel.cor;
      valor.textContent = formatar(novoNivel.valor);
      rotulo.textContent = novoNivel.rotulo;
    };

    card.atualizar({ nivel });
    return card;
  }

  // ===== components/CommentsTable.js =====

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function criarSeta() {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', '8');
    svg.setAttribute('height', '14');
    svg.setAttribute('viewBox', '0 0 8 14');
    svg.setAttribute('aria-hidden', 'true');

    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', 'M1 1l6 6-6 6');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('fill', 'none');
    svg.append(path);

    return svg;
  }

  /**
   * Tabela de comentários das oficinas, com o botão "Ver todos os comentários".
   *
   * @param {{ comentarios: Comentario[], limite?: number }} props
   */
  function CommentsTable({ comentarios, limite = 4 }) {
    let verTodos = false;
    let atuais = comentarios;

    const raiz = document.createElement('div');
    raiz.className = 'comentarios';

    const titulo = document.createElement('h3');
    titulo.textContent = 'Comentários';

    const tabelaWrap = document.createElement('div');
    tabelaWrap.className = 'tabela-wrap';

    const tabela = document.createElement('table');
    tabela.className = 'tabela';

    const thead = document.createElement('thead');
    const trHead = document.createElement('tr');
    const thId = document.createElement('th');
    thId.className = 'num';
    thId.textContent = 'ID';
    const thOficina = document.createElement('th');
    thOficina.className = 'num';
    thOficina.textContent = 'Oficina';
    const thComentario = document.createElement('th');
    thComentario.textContent = 'Comentário';
    trHead.append(thId, thOficina, thComentario);
    thead.append(trHead);

    const corpo = document.createElement('tbody');
    tabela.append(thead, corpo);
    tabelaWrap.append(tabela);
    raiz.append(titulo, tabelaWrap);

    const textoBotao = document.createTextNode('');
    const seta = criarSeta();
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'ver-todos';
    botao.append(textoBotao, seta);
    botao.addEventListener('click', () => {
      verTodos = !verTodos;
      renderizar();
    });

    function renderizar() {
      const lista = verTodos ? atuais : atuais.slice(0, limite);

      if (lista.length === 0) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 3;
        td.textContent = 'Nenhum comentário para esta oficina.';
        tr.append(td);
        corpo.replaceChildren(tr);
      } else {
        corpo.replaceChildren(
          ...lista.map((c) => {
            const tr = document.createElement('tr');
            const tdId = document.createElement('td');
            tdId.className = 'num';
            tdId.textContent = c.id;
            const tdOficina = document.createElement('td');
            tdOficina.className = 'num';
            tdOficina.textContent = String(c.oficina);
            const tdTexto = document.createElement('td');
            tdTexto.textContent = c.texto;
            tr.append(tdId, tdOficina, tdTexto);
            return tr;
          })
        );
      }

      if (atuais.length > limite) {
        textoBotao.data = verTodos ? 'Ver menos' : 'Ver todos os comentários';
        seta.style.transform = verTodos ? 'rotate(-90deg)' : 'none';
        if (botao.parentNode !== raiz) raiz.append(botao);
      } else {
        botao.remove();
      }
    }

    raiz.atualizar = ({ comentarios: novos }) => {
      atuais = novos;
      renderizar();
    };

    renderizar();
    return raiz;
  }

  // ===== components/FormularioComentario.js =====

  let contadorFormularios = 0;

  /**
   * Formulário para adicionar/editar comentário: participante, oficina e comentário.
   *
   * @param {object} props
   * @param {(dados: DadosComentarioBolsista, id: string | null) => Promise<boolean>} props.onSalvar
   * @param {() => void} props.onCancelar
   */
  function FormularioComentario({ onSalvar, onCancelar }) {
    const sufixo = ++contadorFormularios;
    /** @type {string | null} */
    let idEmEdicao = null;
    let oficinasDisponiveis = /** @type {string[]} */ ([]);

    const form = document.createElement('form');
    form.className = 'part-card part-form';
    form.noValidate = true;
    form.hidden = true;

    const titulo = document.createElement('h2');
    titulo.className = 'part-card-titulo';
    titulo.tabIndex = -1;

    // Participante (com sugestões dos nomes que responderam o formulário)
    const listaNomes = document.createElement('datalist');
    listaNomes.id = `lista-nomes-participantes-${sufixo}`;

    const labelNome = document.createElement('label');
    labelNome.className = 'part-campo';
    const spanNome = document.createElement('span');
    spanNome.textContent = 'Nome do participante';
    const inputNome = document.createElement('input');
    inputNome.type = 'text';
    inputNome.required = true;
    inputNome.maxLength = LIMITES_COMENTARIO_BOLSISTA.participante;
    inputNome.autocomplete = 'off';
    inputNome.setAttribute('list', listaNomes.id);
    labelNome.append(spanNome, inputNome, listaNomes);

    // Oficina
    const labelOficina = document.createElement('label');
    labelOficina.className = 'part-campo';
    const spanOficina = document.createElement('span');
    spanOficina.textContent = 'Oficina';
    const selectOficina = document.createElement('select');
    selectOficina.required = true;
    labelOficina.append(spanOficina, selectOficina);

    // Comentário
    const labelComentario = document.createElement('label');
    labelComentario.className = 'part-campo part-campo--largo';
    const spanComentario = document.createElement('span');
    spanComentario.textContent = 'Comentário';
    const textarea = document.createElement('textarea');
    textarea.rows = 4;
    textarea.required = true;
    textarea.maxLength = LIMITES_COMENTARIO_BOLSISTA.comentario;
    const contador = document.createElement('small');
    contador.className = 'part-contador';
    contador.setAttribute('aria-hidden', 'true');
    labelComentario.append(spanComentario, textarea, contador);

    const erro = document.createElement('p');
    erro.className = 'part-erro-campo';
    erro.setAttribute('role', 'alert');

    const acoes = document.createElement('div');
    acoes.className = 'part-form-acoes';
    const botaoCancelar = document.createElement('button');
    botaoCancelar.type = 'button';
    botaoCancelar.className = 'part-btn';
    botaoCancelar.textContent = 'Cancelar';
    const botaoSalvar = document.createElement('button');
    botaoSalvar.type = 'submit';
    botaoSalvar.className = 'part-btn part-btn--primario';
    acoes.append(botaoCancelar, botaoSalvar);

    const campos = document.createElement('div');
    campos.className = 'part-form-campos';
    campos.append(labelNome, labelOficina, labelComentario);

    form.append(titulo, campos, erro, acoes);

    function atualizarContador() {
      contador.textContent = `${textarea.value.length}/${LIMITES_COMENTARIO_BOLSISTA.comentario}`;
    }
    textarea.addEventListener('input', atualizarContador);

    /** Preenche o select de oficinas, preservando uma oficina antiga que não exista mais. */
    function preencherOficinas(selecionada = selectOficina.value) {
      const opcoes = [...oficinasDisponiveis];
      if (selecionada && !opcoes.includes(selecionada)) opcoes.push(selecionada);

      const vazia = document.createElement('option');
      vazia.value = '';
      vazia.textContent = opcoes.length ? 'Selecione a oficina' : 'Nenhuma oficina carregada';
      selectOficina.replaceChildren(
        vazia,
        ...opcoes.map((nome) => {
          const opt = document.createElement('option');
          opt.value = nome;
          opt.textContent = nome;
          return opt;
        })
      );
      selectOficina.value = selecionada;
    }

    botaoCancelar.addEventListener('click', () => onCancelar());
    form.addEventListener('keydown', (evento) => {
      if (evento.key === 'Escape') onCancelar();
    });

    form.addEventListener('submit', async (evento) => {
      evento.preventDefault();
      const dados = {
        participante: inputNome.value.trim(),
        oficina: selectOficina.value.trim(),
        comentario: textarea.value.trim(),
      };
      if (!dados.participante) {
        erro.textContent = 'Informe o nome do participante.';
        inputNome.focus();
        return;
      }
      if (!dados.oficina) {
        erro.textContent = 'Selecione a oficina.';
        selectOficina.focus();
        return;
      }
      if (!dados.comentario) {
        erro.textContent = 'Escreva o comentário.';
        textarea.focus();
        return;
      }
      erro.textContent = '';
      await onSalvar(dados, idEmEdicao);
    });

    /** @param {ComentarioBolsista} [comentario] Se informado, abre em modo de edição. */
    form.abrir = (comentario) => {
      idEmEdicao = comentario?.id ?? null;
      titulo.textContent = comentario ? 'Editar comentário' : 'Novo comentário';
      botaoSalvar.dataset.rotulo = comentario ? 'Salvar alterações' : 'Salvar comentário';
      botaoSalvar.textContent = botaoSalvar.dataset.rotulo;
      inputNome.value = comentario?.participante ?? '';
      textarea.value = comentario?.comentario ?? '';
      preencherOficinas(comentario?.oficina ?? '');
      atualizarContador();
      erro.textContent = '';
      form.hidden = false;
      inputNome.focus();
    };

    form.fechar = () => {
      idEmEdicao = null;
      form.hidden = true;
      form.reset();
      erro.textContent = '';
    };

    form.estaAberto = () => !form.hidden;

    /** @param {{ oficinas: string[], nomes: string[], salvando: boolean }} props */
    form.atualizar = ({ oficinas, nomes, salvando }) => {
      if (oficinas.join('\n') !== oficinasDisponiveis.join('\n')) {
        oficinasDisponiveis = oficinas;
        preencherOficinas();
      }
      if (listaNomes.dataset.chave !== nomes.join('\n')) {
        listaNomes.dataset.chave = nomes.join('\n');
        listaNomes.replaceChildren(
          ...nomes.map((nome) => {
            const opt = document.createElement('option');
            opt.value = nome;
            return opt;
          })
        );
      }
      for (const el of [inputNome, selectOficina, textarea, botaoCancelar, botaoSalvar]) {
        el.disabled = salvando;
      }
      botaoSalvar.textContent = salvando ? 'Salvando...' : botaoSalvar.dataset.rotulo ?? 'Salvar';
    };

    return form;
  }

  // ===== components/ParticipantsTable.js =====

  /**
   * Tabela dos comentários dos bolsistas com ações de editar e excluir.
   *
   * @param {object} props
   * @param {ComentarioBolsista[]} props.comentarios
   * @param {(c: ComentarioBolsista) => void} props.onEditar
   * @param {(c: ComentarioBolsista) => void} props.onExcluir
   * @param {number} [props.limite]
   */
  function ParticipantsTable({ comentarios, onEditar, onExcluir, limite = 10 }) {
    let verTodos = false;
    let atuais = { comentarios, ocupado: false, carregando: false };

    const raiz = document.createElement('div');
    raiz.className = 'participantes';

    const tabelaWrap = document.createElement('div');
    tabelaWrap.className = 'part-tabela-wrap';
    const tabela = document.createElement('table');
    tabela.className = 'part-tabela';

    const thead = document.createElement('thead');
    const trHead = document.createElement('tr');
    const cabecalhos = [
      ['Participante', 'part-nome'],
      ['Oficina', 'part-oficina'],
      ['Comentário do bolsista', ''],
      ['Ações', 'part-acoes-col'],
    ];
    for (const [texto, classe] of cabecalhos) {
      const th = document.createElement('th');
      th.scope = 'col';
      if (classe) th.className = classe;
      th.textContent = texto;
      trHead.append(th);
    }
    thead.append(trHead);

    const corpo = document.createElement('tbody');
    tabela.append(thead, corpo);
    tabelaWrap.append(tabela);
    raiz.append(tabelaWrap);

    const textoBotao = document.createTextNode('');
    const seta = criarSeta();
    const botaoVerTodos = document.createElement('button');
    botaoVerTodos.type = 'button';
    botaoVerTodos.className = 'ver-todos ver-todos--lg';
    botaoVerTodos.append(textoBotao, seta);
    botaoVerTodos.addEventListener('click', () => {
      verTodos = !verTodos;
      renderizar();
    });

    function formatarData(iso) {
      const data = new Date(iso);
      return Number.isNaN(data.getTime())
        ? ''
        : data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    }

    /** @param {ComentarioBolsista} c */
    function criarLinha(c) {
      const linha = document.createElement('tr');

      const nome = document.createElement('th');
      nome.scope = 'row';
      nome.className = 'part-nome';
      nome.textContent = c.participante;

      const oficina = document.createElement('td');
      oficina.className = 'part-oficina';
      oficina.textContent = c.oficina;

      const tdComentario = document.createElement('td');
      const texto = document.createElement('p');
      texto.className = 'part-comentario-texto';
      texto.textContent = c.comentario;
      const data = document.createElement('small');
      data.className = 'part-data';
      const foiEditado = c.atualizadoEm && c.atualizadoEm !== c.criadoEm;
      data.textContent = foiEditado
        ? `Editado em ${formatarData(c.atualizadoEm)}`
        : `Adicionado em ${formatarData(c.criadoEm)}`;
      tdComentario.append(texto, data);

      const tdAcoes = document.createElement('td');
      tdAcoes.className = 'part-acoes-col';
      const acoes = document.createElement('div');
      acoes.className = 'part-acoes-linha';

      const botaoEditar = document.createElement('button');
      botaoEditar.type = 'button';
      botaoEditar.className = 'part-btn part-btn--pequeno';
      botaoEditar.textContent = 'Editar';
      botaoEditar.setAttribute('aria-label', `Editar comentário sobre ${c.participante}`);
      botaoEditar.disabled = atuais.ocupado;
      botaoEditar.addEventListener('click', () => onEditar(c));

      const botaoExcluir = document.createElement('button');
      botaoExcluir.type = 'button';
      botaoExcluir.className = 'part-btn part-btn--pequeno part-btn--perigo';
      botaoExcluir.textContent = 'Excluir';
      botaoExcluir.setAttribute('aria-label', `Excluir comentário sobre ${c.participante}`);
      botaoExcluir.disabled = atuais.ocupado;
      botaoExcluir.addEventListener('click', () => onExcluir(c));

      acoes.append(botaoEditar, botaoExcluir);
      tdAcoes.append(acoes);

      linha.append(nome, oficina, tdComentario, tdAcoes);
      return linha;
    }

    function renderizar() {
      const { comentarios: todos, carregando } = atuais;
      const lista = verTodos ? todos : todos.slice(0, limite);

      if (lista.length === 0) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 4;
        td.className = 'part-vazio';
        td.textContent = carregando
          ? 'Carregando comentários...'
          : 'Nenhum comentário ainda. Use "Adicionar comentário" para registrar o primeiro.';
        tr.append(td);
        corpo.replaceChildren(tr);
      } else {
        corpo.replaceChildren(...lista.map(criarLinha));
      }

      if (todos.length > limite) {
        botaoVerTodos.setAttribute('aria-expanded', String(verTodos));
        textoBotao.data = verTodos ? 'Ver menos' : `Ver todos os comentários (${todos.length})`;
        seta.style.transform = verTodos ? 'rotate(-90deg)' : 'none';
        if (botaoVerTodos.parentNode !== raiz) raiz.append(botaoVerTodos);
      } else {
        botaoVerTodos.remove();
      }
    }

    raiz.atualizar = (novos) => {
      atuais = { ...atuais, ...novos };
      renderizar();
    };

    renderizar();
    return raiz;
  }

  // ===== app.js (Lógica da página Dashboard) =====

  function iniciarPaginaDashboard(main) {
    /** @type {Set<(e: any) => void>} */
    const ouvintes = new Set();
    const dashboard = useDashboardData(renderizarDashboard);
    const estado = dashboard.obterEstado();

    const statsWrap = main.querySelector('.stats-wrap');
    const [secaoOrigem, secaoAvaliacao] = main.querySelectorAll(':scope > section.section');
    const avaliacaoWrap = secaoAvaliacao.querySelector('.avaliacao');

    const header = Header({
      titulo: 'UFC e a Comunidade',
      dataInicial: estado.dataInicial,
      dataFinal: estado.dataFinal,
      erroPeriodo: estado.erroPeriodo,
      onDataInicialChange: dashboard.setDataInicial,
      onDataFinalChange: dashboard.setDataFinal,
      onLimparPeriodo: dashboard.limparPeriodo,
      onRecarregar: dashboard.recarregarDados,
      carregando: estado.carregando,
    });
    main.prepend(header);

    const avisoCarregando = document.createElement('p');
    avisoCarregando.textContent = 'A atualizar dados das respostas...';

    const avisoErro = document.createElement('div');
    Object.assign(avisoErro.style, {
      padding: '16px 24px',
      background: 'rgba(255, 56, 60, 0.15)',
      border: '2px solid var(--red)',
      borderRadius: '12px',
      fontSize: '18px',
    });

    const cardParticipantes = StatCard({
      label: 'Quantidade de participantes totais',
      valor: estado.totalParticipantes,
      editavel: true,
      onValorChange: dashboard.atualizarParticipantesFiltro,
    });
    const cardOficinas = StatCard({ label: 'Quantidade de oficinas', valor: estado.quantidadeOficinas });
    const cardAssiduidade = StatCard({ label: 'Taxa de assiduidade', valor: estado.resumo.assiduidade });
    main.querySelector('.stats').append(cardParticipantes, cardOficinas, cardAssiduidade);

    const graficoOrigem = HorizontalBarChart({
      dados: estado.origemParticipantes,
      max: estado.maxHorizontal,
      passo: estado.passoHorizontal,
    });
    secaoOrigem.append(graficoOrigem);

    const filtroCriterios = WorkshopFilter({
      opcoes: estado.opcoesCriterio,
      ativo: estado.criterioAtivo,
      onChange: dashboard.setCriterio,
      className: 'filtro-criterios',
      ariaLabel: 'Filtrar avaliação por critério',
    });
    filtroCriterios.hidden = !estado.mostrarSeletorCriterio;
    secaoAvaliacao.insertBefore(filtroCriterios, avaliacaoWrap);

    const graficoNotas = VerticalBarChart({
      titulo: estado.tituloGrafico,
      notas: estado.notasSelecionadas,
      escala: estado.escala,
      max: estado.maxVertical,
      passo: estado.passoVertical,
    });
    const filtroOficinas = WorkshopFilter({
      opcoes: estado.filtrosAvaliacao,
      ativo: estado.filtro,
      onChange: dashboard.setFiltro,
    });
    avaliacaoWrap.append(graficoNotas, filtroOficinas);

    const cardMedia = StatCard({ size: 'sm', label: 'Média', valor: formatar(estado.media) });
    const cardModa = StatCard({ size: 'sm', label: 'Moda', valor: formatar(estado.moda) });
    const cardMediana = StatCard({ size: 'sm', label: 'Mediana', valor: formatar(estado.mediana) });
    secaoAvaliacao.querySelector('.estatisticas').append(cardMedia, cardModa, cardMediana);

    const cardNivel = LevelCard({ nivel: estado.nivel });
    const tabelaComentarios = CommentsTable({ comentarios: estado.comentariosFiltrados });
    secaoAvaliacao.append(cardNivel, tabelaComentarios);

    function alternarAviso(aviso, visivel, referencia) {
      if (visivel) {
        if (aviso.parentNode !== main) main.insertBefore(aviso, referencia);
      } else {
        aviso.remove();
      }
    }

    function renderizarDashboard() {
      const e = dashboard.obterEstado();

      header.atualizar({ carregando: e.carregando, erroPeriodo: e.erroPeriodo });

      if (e.erroConexao) avisoErro.textContent = `Não foi possível carregar a planilha: ${e.erroConexao}`;
      alternarAviso(avisoErro, Boolean(e.erroConexao), statsWrap);
      alternarAviso(avisoCarregando, e.carregando, avisoErro.parentNode === main ? avisoErro : statsWrap);

      cardParticipantes.atualizar({ valor: e.totalParticipantes });
      cardOficinas.atualizar({ valor: e.quantidadeOficinas });
      cardAssiduidade.atualizar({ valor: e.resumo.assiduidade });

      graficoOrigem.atualizar({
        dados: e.origemParticipantes,
        max: e.maxHorizontal,
        passo: e.passoHorizontal,
      });

      filtroCriterios.hidden = !e.mostrarSeletorCriterio;
      filtroCriterios.atualizar({ opcoes: e.opcoesCriterio, ativo: e.criterioAtivo });

      graficoNotas.atualizar({
        titulo: e.tituloGrafico,
        notas: e.notasSelecionadas,
        escala: e.escala,
        max: e.maxVertical,
        passo: e.passoVertical,
      });
      filtroOficinas.atualizar({ opcoes: e.filtrosAvaliacao, ativo: e.filtro });

      cardMedia.atualizar({ valor: formatar(e.media) });
      cardModa.atualizar({ valor: formatar(e.moda) });
      cardMediana.atualizar({ valor: formatar(e.mediana) });

      cardNivel.atualizar({ nivel: e.nivel });
      tabelaComentarios.atualizar({ comentarios: e.comentariosFiltrados });

      for (const ouvinte of ouvintes) ouvinte(e);
    }

    renderizarDashboard();
    dashboard.iniciar();

    // Permite que a página de participantes reaproveite oficinas e nomes da planilha.
    return {
      obterEstado: dashboard.obterEstado,
      aoAtualizar(fn) {
        ouvintes.add(fn);
      },
    };
  }

  // ===== participantes.js (Lógica da página Participantes) =====

  /**
   * @param {HTMLElement} mainParticipantes
   * @param {{ obterEstado: () => any, aoAtualizar: (fn: (e: any) => void) => void }} painel
   */
  function iniciarPaginaParticipantes(mainParticipantes, painel) {
    const comentarios = useComentariosBolsista(renderizarParticipantes);

    // Barra de ações
    const barra = document.createElement('div');
    barra.className = 'part-barra';

    const botaoAdicionar = document.createElement('button');
    botaoAdicionar.type = 'button';
    botaoAdicionar.className = 'part-btn part-btn--primario';
    botaoAdicionar.textContent = '+ Adicionar comentário';

    const botaoAtualizar = document.createElement('button');
    botaoAtualizar.type = 'button';
    botaoAtualizar.className = 'part-btn';

    barra.append(botaoAdicionar, botaoAtualizar);

    // Mensagens (sucesso/erro) anunciadas por leitores de tela
    const status = document.createElement('p');
    status.className = 'part-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    const formulario = FormularioComentario({
      onSalvar: async (dados, id) => {
        const ok = id ? await comentarios.editar(id, dados) : await comentarios.adicionar(dados);
        if (ok) {
          formulario.fechar();
          botaoAdicionar.focus();
        }
        return ok;
      },
      onCancelar: () => {
        formulario.fechar();
        botaoAdicionar.focus();
      },
    });

    const tabela = ParticipantsTable({
      comentarios: [],
      onEditar: (c) => {
        formulario.abrir(c);
        formulario.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      },
      onExcluir: async (c) => {
        const confirmou = window.confirm(
          `Excluir o comentário sobre "${c.participante}" (${c.oficina})?\nEssa ação remove a linha da planilha.`
        );
        if (!confirmou) return;
        await comentarios.excluir(c.id);
      },
    });

    mainParticipantes.append(status, barra, formulario, tabela);

    botaoAdicionar.addEventListener('click', () => formulario.abrir());
    botaoAtualizar.addEventListener('click', () => comentarios.carregar());

    /** Oficinas e nomes vêm das respostas completas do formulário (sem filtro de período). */
    function opcoesDoPainel() {
      const e = painel.obterEstado();
      return {
        oficinas: e.todasOficinas?.length
          ? e.todasOficinas
          : e.filtrosAvaliacao.filter((f) => f.id !== 'geral').map((f) => f.nome),
        nomes: e.nomesParticipantes ?? [],
      };
    }

    function renderizarParticipantes() {
      const e = comentarios.obterEstado();
      const ocupado = e.carregando || e.salvando;

      botaoAdicionar.disabled = ocupado;
      botaoAtualizar.disabled = ocupado;
      botaoAtualizar.textContent = e.carregando ? 'Atualizando...' : 'Atualizar lista';

      status.textContent = e.erro || e.mensagem;
      status.classList.toggle('part-status--erro', Boolean(e.erro));
      status.hidden = !status.textContent;

      formulario.atualizar({ ...opcoesDoPainel(), salvando: e.salvando });
      tabela.atualizar({ comentarios: e.comentarios, ocupado, carregando: e.carregando });
    }

    painel.aoAtualizar(() => {
      formulario.atualizar({ ...opcoesDoPainel(), salvando: comentarios.obterEstado().salvando });
    });

    renderizarParticipantes();
    comentarios.carregar();

    const titulo = mainParticipantes.querySelector('.pagina-header h1');

    return {
      focarTitulo() {
        // Leva o foco ao título ao abrir a view (ajuda leitores de tela).
        titulo?.focus();
      },
    };
  }

  // ===== Inicialização e Roteamento (#dashboard / #participantes) =====

  const viewDashboard = document.getElementById('view-dashboard');
  const viewParticipantes = document.getElementById('view-participantes');

  const painel = iniciarPaginaDashboard(viewDashboard);
  const paginaParticipantes = iniciarPaginaParticipantes(viewParticipantes, painel);

  function atualizarRota(rolarParaTopo = false) {
    const hash = window.location.hash.toLowerCase();
    const exibirParticipantes = hash === '#participantes';

    viewDashboard.hidden = exibirParticipantes;
    viewParticipantes.hidden = !exibirParticipantes;

    if (rolarParaTopo) {
      window.scrollTo(0, 0);
    }

    if (exibirParticipantes) {
      paginaParticipantes.focarTitulo();
    }
  }

  window.addEventListener('hashchange', () => atualizarRota(true));
  atualizarRota(false);
})();
