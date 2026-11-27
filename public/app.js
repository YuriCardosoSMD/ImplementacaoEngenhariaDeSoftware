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
   * @typedef {object} Avaliacao
   * @property {number | 'geral'} id
   * @property {string} nome
   * @property {number[]} notas
   */

  /**
   * @typedef {object} Comentario
   * @property {string} id
   * @property {number} oficina
   * @property {string} texto
   */

  // Cores das notas 1 a 5
  const CORES_NOTAS = ['var(--red)', 'var(--orange)', 'var(--yellow)', 'var(--green)', 'var(--cyan)'];

  const dadosDashboardPadrao = (() => {
    /** @type {Resumo} */
    const resumo = {
      participantes: 15,
      oficinas: 4,
      assiduidade: '50%',
    };

    /** @type {OrigemParticipante[]} */
    const origemParticipantes = [
      { label: 'WhatsApp', valor: 10, cor: 'var(--green)' },
      { label: 'Instagram', valor: 3, cor: 'var(--indigo)' },
      { label: 'Indicação', valor: 2, cor: 'var(--mint)' },
      { label: 'Outros', valor: 1, cor: 'var(--pink)' },
    ];

    // notas = quantidade de pessoas que deram nota 1, 2, 3, 4 e 5
    /** @type {Avaliacao[]} */
    const oficinas = [
      { id: 1, nome: 'Oficina 1 - Tema ABC', notas: [2, 1, 0, 0, 3] },
      { id: 2, nome: 'Oficina 2 - Tema DEF', notas: [1, 1, 1, 0, 2] },
      { id: 3, nome: 'Oficina 3 - Tema GHI', notas: [1, 0, 1, 1, 2] },
      { id: 4, nome: 'Oficina 4 - Tema JKL', notas: [1, 1, 0, 0, 3] },
    ];

    // "Notas gerais" = soma de todas as oficinas
    const notasGerais = oficinas.reduce(
      (acc, o) => acc.map((v, i) => v + o.notas[i]),
      [0, 0, 0, 0, 0]
    );

    /** @type {Avaliacao[]} */
    const filtrosAvaliacao = [
      { id: 'geral', nome: 'Notas gerais', notas: notasGerais },
      ...oficinas,
    ];

    const lorem =
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';

    /** @type {Comentario[]} */
    const comentarios = [
      { id: '01', oficina: 1, texto: lorem },
      { id: '12', oficina: 2, texto: lorem },
      { id: '12', oficina: 3, texto: lorem },
      { id: '15', oficina: 4, texto: lorem },
      { id: '07', oficina: 1, texto: lorem },
      { id: '09', oficina: 2, texto: lorem },
    ];

    return {
      resumo,
      origemParticipantes,
      oficinas,
      filtrosAvaliacao,
      comentarios,
    };
  })();

  // ===== data/participantes.js =====

  /**
   * @typedef {object} Participante
   * @property {string} id
   * @property {string} nome
   * @property {number} oficina
   * @property {string} [comentario] Comentário inicial (opcional). Edições do bolsista ficam no localStorage.
   */

  const LOREM_PARTICIPANTE =
    'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.';

  /**
   * Dados de exemplo para a página de participantes.
   * Substitua pela lista real (ex.: vinda da planilha) quando disponível.
   * @type {Participante[]}
   */
  const PARTICIPANTES_EXEMPLO = [
    { id: 'p01', nome: 'Maria da Silva Moura', oficina: 1, comentario: LOREM_PARTICIPANTE },
    { id: 'p02', nome: 'Ana Clara Nogueira', oficina: 1, comentario: LOREM_PARTICIPANTE },
    { id: 'p03', nome: 'Mario de Jesus Mourão', oficina: 1 },
    { id: 'p04', nome: 'João Batista Barros de Freitas da Silva', oficina: 4 },
    { id: 'p05', nome: 'Francisca Lima Rocha', oficina: 2 },
    { id: 'p06', nome: 'Pedro Henrique Sales', oficina: 3, comentario: LOREM_PARTICIPANTE },
    { id: 'p07', nome: 'Luiza Fernandes Pinto', oficina: 3 },
  ];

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

  // Faixas do "Frame 323" do Figma (escala de 0 a 10)
  const NIVEIS = [
    { min: 9, rotulo: 'Muito bom', cor: 'rgba(0, 192, 232, 0.6)' },
    { min: 7, rotulo: 'Bom', cor: 'rgba(52, 199, 89, 0.6)' },
    { min: 5, rotulo: 'Mediano', cor: 'rgba(255, 204, 0, 0.6)' },
    { min: 3, rotulo: 'Ruim', cor: 'rgba(255, 141, 40, 0.6)' },
    { min: 0, rotulo: 'Muito ruim', cor: 'rgba(255, 56, 60, 0.6)' },
  ];

  /**
   * @param {number[]} notas Quantidade de notas 1, 2, 3, 4 e 5.
   * @returns {Estatisticas}
   */
  function calcularEstatisticas(notas) {
    const total = notas.reduce((a, b) => a + b, 0);
    if (total === 0) return { media: null, moda: null, mediana: null };

    const soma = notas.reduce((acc, qtd, i) => acc + qtd * (i + 1), 0);
    const media = soma / total;

    const maior = Math.max(...notas);
    const moda = notas.indexOf(maior) + 1;

    const notaNaPosicao = (pos) => {
      let acumulado = 0;
      for (let i = 0; i < notas.length; i++) {
        acumulado += notas[i];
        if (acumulado >= pos) return i + 1;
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
   * Converte a média (1 a 5) para a escala de 0 a 10.
   * @param {number | null} media
   * @returns {Nivel}
   */
  function obterNivel(media) {
    if (media == null) return { valor: null, rotulo: 'Sem dados', cor: 'var(--bg-grouped)' };
    const valor = media * 2;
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
          cache: 'no-store',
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
  async function buscarDadosDoForms(urls, ignorarCache = false) {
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

  // ===== useComentariosBolsista.js =====

  const COMENTARIOS_STORAGE_KEY = 'ufc-comunidade:comentarios-bolsista';

  /** @typedef {Record<string, string>} ComentariosBolsista */

  /** @returns {ComentariosBolsista} */
  function carregarComentariosBolsista() {
    try {
      const salvo = window.localStorage.getItem(COMENTARIOS_STORAGE_KEY);
      const dados = salvo ? JSON.parse(salvo) : {};
      return dados && typeof dados === 'object' ? dados : {};
    } catch (erro) {
      console.error('Não foi possível recuperar os comentários do bolsista:', erro);
      return {};
    }
  }

  /** @param {ComentariosBolsista} comentarios */
  function persistirComentariosBolsista(comentarios) {
    try {
      window.localStorage.setItem(COMENTARIOS_STORAGE_KEY, JSON.stringify(comentarios));
    } catch (erro) {
      console.error('Não foi possível salvar os comentários do bolsista:', erro);
    }
  }

  /**
   * Guarda os comentários do bolsista por participante (chave = id do participante)
   * no localStorage do navegador.
   *
   * @param {ComentariosBolsista} [iniciais]
   * @param {() => void} [aoMudar]
   */
  function useComentariosBolsista(iniciais = {}, aoMudar) {
    /** @type {ComentariosBolsista} */
    let comentarios = { ...iniciais, ...carregarComentariosBolsista() };
    persistirComentariosBolsista(comentarios);

    /**
     * @param {string} id
     * @param {string} texto
     */
    function salvarComentario(id, texto) {
      const limpo = texto.trim();
      if ((comentarios[id] ?? '') === limpo) return;
      // Mantém a chave mesmo vazia para que um comentário apagado
      // não volte a aparecer a partir dos dados iniciais.
      comentarios = { ...comentarios, [id]: limpo };
      persistirComentariosBolsista(comentarios);
      aoMudar?.();
    }

    return {
      obterComentarios: () => comentarios,
      salvarComentario,
    };
  }

  // ===== useDashboardData.js =====

  const DEFAULT_SHEET_CSV_URL =
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vQ5zMtphOi_Xelj5wMo-H-w7YggO3jslwU9iBNCRdDNjRJDXdXJ8VwrWAsOPmAb16yQYhpYk5o8dtLn/pub?output=csv';

  const SHEET_CSV_URL = window.APP_CONFIG?.sheetCsvUrl || DEFAULT_SHEET_CSV_URL;

  const DATA_OFICINA_STORAGE_KEY = 'ufc-comunidade:data-oficina';

  function lerDataOficina() {
    try {
      return window.localStorage.getItem(DATA_OFICINA_STORAGE_KEY) ?? '';
    } catch (erro) {
      console.error('Não foi possível recuperar a data da oficina salva:', erro);
      return '';
    }
  }

  function salvarDataOficina(dataOficina) {
    try {
      if (dataOficina) {
        window.localStorage.setItem(DATA_OFICINA_STORAGE_KEY, dataOficina);
      } else {
        window.localStorage.removeItem(DATA_OFICINA_STORAGE_KEY);
      }
    } catch (erro) {
      console.error('Não foi possível salvar a data da oficina:', erro);
    }
  }

  /**
   * Gerencia o estado do painel (dados da planilha, filtro ativo, data da oficina)
   * e notifica `aoMudar` sempre que houver atualização.
   *
   * @param {() => void} aoMudar
   */
  function useDashboardData(aoMudar) {
    const estado = {
      /** @type {Avaliacao['id']} */
      filtro: 'geral',
      dataOficina: lerDataOficina(),
      /** @type {Record<string, number>} */
      participantesPorFiltro: {},
      dados: {
        resumo: dadosDashboardPadrao.resumo,
        origemParticipantes: dadosDashboardPadrao.origemParticipantes,
        filtrosAvaliacao: dadosDashboardPadrao.filtrosAvaliacao,
        comentarios: dadosDashboardPadrao.comentarios,
      },
      carregando: true,
      /** @type {string | null} */
      erroConexao: null,
    };

    salvarDataOficina(estado.dataOficina);

    function definirEstado(parcial) {
      Object.assign(estado, parcial);
      aoMudar();
    }

    /** @param {Avaliacao['id']} filtro */
    function setFiltro(filtro) {
      definirEstado({ filtro });
    }

    /** @param {string} dataOficina */
    function setDataOficina(dataOficina) {
      salvarDataOficina(dataOficina);
      definirEstado({ dataOficina });
    }

    function carregarDados(ignorarCache = false) {
      definirEstado({ carregando: true });
      buscarDadosDoForms(SHEET_CSV_URL, ignorarCache)
        .then((dadosPlanilha) => {
          definirEstado({
            dados: dadosPlanilha,
            participantesPorFiltro: {
              ...estado.participantesPorFiltro,
              geral: dadosPlanilha.resumo.participantes,
            },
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
      definirEstado({
        participantesPorFiltro: {
          ...estado.participantesPorFiltro,
          [String(estado.filtro)]: valor,
        },
      });
    }

    function obterEstado() {
      const { filtro, dataOficina, participantesPorFiltro, carregando, erroConexao } = estado;
      const { resumo, origemParticipantes, filtrosAvaliacao, comentarios } = estado.dados;

      const selecionado =
        filtrosAvaliacao.find((f) => f.id === filtro) ?? filtrosAvaliacao[0];
      const totalCalculadoParaFiltro = selecionado.notas.reduce(
        (total, quantidade) => total + quantidade,
        0
      );
      const totalParticipantes =
        participantesPorFiltro[String(filtro)] ??
        (filtro === 'geral' ? resumo.participantes : totalCalculadoParaFiltro);
      const quantidadeOficinas = filtro === 'geral' ? resumo.oficinas : 1;

      const { media, moda, mediana } = calcularEstatisticas(selecionado.notas);
      const nivel = obterNivel(media);

      const comentariosFiltrados =
        filtro === 'geral'
          ? comentarios
          : comentarios.filter((c) => c.oficina === filtro);

      const maiorOrigem = Math.max(...origemParticipantes.map((d) => d.valor), 0);
      const maxHorizontal = Math.max(25, Math.ceil(maiorOrigem / 5) * 5);

      const maiorNota = Math.max(...selecionado.notas, 0);
      const maxVertical = Math.max(20, Math.ceil(maiorNota / 5) * 5);

      return {
        filtro,
        dataOficina,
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
        maxHorizontal,
        maxVertical,
      };
    }

    return {
      obterEstado,
      iniciar,
      setFiltro,
      setDataOficina,
      recarregarDados,
      atualizarParticipantesFiltro,
    };
  }

  // ===== components/Header.js =====

  const anoAtual = new Date().getFullYear();

  /**
   * Cabeçalho do painel: título, botão "Atualizar dados" e seletor da data da oficina.
   *
   * @param {object} props
   * @param {string} props.titulo
   * @param {string} props.dataOficina
   * @param {(data: string) => void} props.onDataOficinaChange
   * @param {() => void} [props.onRecarregar]
   * @param {boolean} [props.carregando]
   */
  function Header({
    titulo,
    dataOficina,
    onDataOficinaChange,
    onRecarregar,
    carregando = false,
  }) {
    const [ano = '', mes = '', dia = ''] = dataOficina.split('-');
    const partes = { ano, mes, dia };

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

    /**
     * @param {'ano' | 'mes' | 'dia'} parte
     * @param {string} rotulo
     * @param {string} textoVazio
     * @param {Array<[string, string | number]>} opcoes
     */
    function criarSelect(parte, rotulo, textoVazio, opcoes) {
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

      select.value = partes[parte];
      if (select.selectedIndex === -1) select.selectedIndex = 0;

      select.addEventListener('change', () => {
        partes[parte] = select.value;
        onDataOficinaChange(
          partes.ano && partes.mes && partes.dia
            ? `${partes.ano}-${partes.mes}-${partes.dia}`
            : ''
        );
      });

      return select;
    }

    const dias = Array.from({ length: 31 }, (_, i) => [String(i + 1).padStart(2, '0'), i + 1]);
    const meses = Array.from({ length: 12 }, (_, i) => [String(i + 1).padStart(2, '0'), i + 1]);
    const anos = Array.from({ length: 11 }, (_, i) => {
      const valor = String(anoAtual - i);
      return [valor, valor];
    });

    const labelData = document.createElement('label');
    labelData.className = 'data-oficina';

    const spanData = document.createElement('span');
    spanData.textContent = 'Data da oficina';

    const selectsWrap = document.createElement('div');
    selectsWrap.className = 'data-selects';
    selectsWrap.append(
      criarSelect('dia', 'Dia da oficina', 'Dia', dias),
      criarSelect('mes', 'Mês da oficina', 'Mês', meses),
      criarSelect('ano', 'Ano da oficina', 'Ano', anos)
    );

    labelData.append(spanData, selectsWrap);
    header.append(topo, labelData);

    header.atualizar = ({ carregando: estaCarregando }) => {
      if (!botao) return;
      botao.disabled = estaCarregando;
      botao.textContent = estaCarregando ? 'Atualizando...' : 'Atualizar dados';
    };

    header.atualizar({ carregando });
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
   * Gráfico de barras verticais com a distribuição das notas de 1 a 5.
   *
   * @param {{ titulo: string, notas: number[], max: number, passo: number }} props
   */
  function VerticalBarChart(props) {
    const grafico = document.createElement('div');
    grafico.className = 'card vbar';
    grafico.setAttribute('role', 'region');

    grafico.atualizar = ({ titulo, notas, max, passo }) => {
      const ticks = Array.from({ length: max / passo + 1 }, (_, i) => i * passo);

      grafico.setAttribute('aria-label', `Distribuição de notas: ${titulo}`);

      const spanTitulo = document.createElement('span');
      spanTitulo.textContent = titulo;

      const cols = document.createElement('div');
      cols.className = 'vbar-cols';
      cols.setAttribute('role', 'list');
      cols.setAttribute('aria-label', `Notas de 1 a 5 para ${titulo}`);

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
        const col = document.createElement('div');
        col.className = 'vbar-col';
        col.setAttribute('role', 'listitem');
        col.setAttribute('aria-label', `Nota ${i + 1}: ${valor} avaliações`);

        const notaLabel = document.createElement('span');
        notaLabel.setAttribute('aria-hidden', 'true');
        notaLabel.textContent = String(i + 1);

        const track = document.createElement('div');
        track.className = 'vbar-track';
        track.setAttribute('aria-hidden', 'true');

        const bar = document.createElement('div');
        bar.className = 'bar bar--vertical';
        bar.style.height = `${Math.min(valor / max, 1) * 100}%`;
        bar.style.background = CORES_NOTAS[i];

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
   * Botões para filtrar a avaliação por oficina.
   *
   * @param {object} props
   * @param {Avaliacao[]} props.opcoes
   * @param {Avaliacao['id']} props.ativo
   * @param {(id: Avaliacao['id']) => void} props.onChange
   */
  function WorkshopFilter({ opcoes, ativo, onChange }) {
    const filtro = document.createElement('div');
    filtro.className = 'filtro';
    filtro.setAttribute('role', 'group');
    filtro.setAttribute('aria-label', 'Filtrar avaliação por oficina');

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
   * Cartão com o nível (0 a 10) da oficina selecionada.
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

  // ===== components/ParticipantsTable.js =====

  /**
   * Campo de comentário de um participante.
   *
   * @param {object} props
   * @param {Participante} props.participante
   * @param {string} props.valor
   * @param {(id: string, texto: string) => void} props.onSalvar
   */
  function ComentarioCell({ participante, valor, onSalvar }) {
    let valorAtual = valor;

    const campo = document.createElement('textarea');
    campo.className = 'comentario-input';
    campo.rows = 3;
    campo.placeholder = 'Adicionar comentário...';
    campo.setAttribute('aria-label', `Comentário do bolsista sobre ${participante.nome}`);
    campo.value = valor;
    campo.addEventListener('blur', () => onSalvar(participante.id, campo.value));

    campo.atualizar = ({ valor: novoValor }) => {
      if (novoValor === valorAtual) return;
      valorAtual = novoValor;
      if (campo.value !== novoValor) campo.value = novoValor;
    };

    return campo;
  }

  /**
   * Tabela de participantes com o comentário do bolsista de cada um.
   *
   * @param {object} props
   * @param {Participante[]} props.participantes
   * @param {ComentariosBolsista} props.comentarios
   * @param {(id: string, texto: string) => void} props.onComentarioChange
   * @param {number} [props.limite]
   */
  function ParticipantsTable({
    participantes,
    comentarios,
    onComentarioChange,
    limite = 4,
  }) {
    let mostrarTodos = true;
    let verTodos = false;
    let atuais = { participantes, comentarios };

    /** @type {Map<string, { linha: HTMLElement, campo: ReturnType<typeof ComentarioCell> }>} */
    const linhas = new Map();

    const interruptor = document.createElement('button');
    interruptor.type = 'button';
    interruptor.setAttribute('role', 'switch');
    interruptor.setAttribute(
      'aria-label',
      'Mostrar todos os participantes (desligado: apenas sem comentário)'
    );
    const thumb = document.createElement('span');
    thumb.className = 'switch-thumb';
    thumb.setAttribute('aria-hidden', 'true');
    interruptor.append(thumb);
    interruptor.addEventListener('click', () => {
      mostrarTodos = !mostrarTodos;
      renderizar();
    });

    const raiz = document.createElement('div');
    raiz.className = 'participantes';

    const tabelaWrap = document.createElement('div');
    tabelaWrap.className = 'part-tabela-wrap';

    const tabela = document.createElement('table');
    tabela.className = 'part-tabela';

    const thead = document.createElement('thead');
    const trHead = document.createElement('tr');

    const thParticipante = document.createElement('th');
    thParticipante.scope = 'col';
    thParticipante.className = 'part-nome';
    thParticipante.textContent = 'Participante';

    const thOficina = document.createElement('th');
    thOficina.scope = 'col';
    thOficina.className = 'part-oficina';
    thOficina.textContent = 'Oficina';

    const thComentario = document.createElement('th');
    thComentario.scope = 'col';

    const thComentarioDiv = document.createElement('div');
    thComentarioDiv.className = 'part-th-comentario';

    const spanTituloComentario = document.createElement('span');
    spanTituloComentario.textContent = 'Comentário do bolsista';

    const labelSwitch = document.createElement('label');
    labelSwitch.className = 'switch';

    const spanSwitch = document.createElement('span');
    spanSwitch.className = 'switch-label';
    spanSwitch.textContent = 'Todos';

    labelSwitch.append(spanSwitch, interruptor);
    thComentarioDiv.append(spanTituloComentario, labelSwitch);
    thComentario.append(thComentarioDiv);
    trHead.append(thParticipante, thOficina, thComentario);
    thead.append(trHead);

    const corpo = document.createElement('tbody');
    tabela.append(thead, corpo);
    tabelaWrap.append(tabela);
    raiz.append(tabelaWrap);

    const textoBotao = document.createTextNode('');
    const seta = criarSeta();
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'ver-todos ver-todos--lg';
    botao.append(textoBotao, seta);
    botao.addEventListener('click', () => {
      verTodos = !verTodos;
      renderizar();
    });

    /**
     * @param {Participante} p
     * @param {string} valor
     */
    function criarLinha(p, valor) {
      const linha = document.createElement('tr');

      const nome = document.createElement('th');
      nome.scope = 'row';
      nome.className = 'part-nome';
      nome.textContent = p.nome;

      const oficina = document.createElement('td');
      oficina.className = 'part-oficina';
      oficina.textContent = String(p.oficina);

      const tdCampo = document.createElement('td');
      const campo = ComentarioCell({ participante: p, valor, onSalvar: onComentarioChange });
      tdCampo.append(campo);

      linha.append(nome, oficina, tdCampo);
      return { linha, campo };
    }

    function renderizar() {
      const { participantes: todos, comentarios: salvos } = atuais;

      interruptor.className = `switch-track ${mostrarTodos ? 'ligado' : ''}`;
      interruptor.setAttribute('aria-checked', String(mostrarTodos));

      const filtrados = mostrarTodos ? todos : todos.filter((p) => !salvos[p.id]);
      const lista = verTodos ? filtrados : filtrados.slice(0, limite);

      if (lista.length === 0) {
        linhas.clear();
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 3;
        td.className = 'part-vazio';
        td.textContent = mostrarTodos
          ? 'Nenhum participante encontrado.'
          : 'Todos os participantes já possuem comentário.';
        tr.append(td);
        corpo.replaceChildren(tr);
      } else {
        const ids = new Set(lista.map((p) => p.id));
        const mantidas = new Set();
        for (const [id, item] of linhas) {
          if (ids.has(id)) mantidas.add(item.linha);
          else linhas.delete(id);
        }
        for (const filho of [...corpo.children]) {
          if (!mantidas.has(filho)) filho.remove();
        }

        lista.forEach((p, indice) => {
          const valor = salvos[p.id] ?? '';
          let item = linhas.get(p.id);

          if (!item) {
            item = criarLinha(p, valor);
            linhas.set(p.id, item);
          } else {
            item.campo.atualizar({ valor });
          }

          const naPosicao = corpo.children[indice];
          if (naPosicao !== item.linha) corpo.insertBefore(item.linha, naPosicao ?? null);
        });
      }

      if (filtrados.length > limite) {
        botao.setAttribute('aria-expanded', String(verTodos));
        textoBotao.data = verTodos ? 'Ver menos' : 'Ver todos os participantes';
        seta.style.transform = verTodos ? 'rotate(-90deg)' : 'none';
        if (botao.parentNode !== raiz) raiz.append(botao);
      } else {
        botao.remove();
      }
    }

    raiz.atualizar = (novos) => {
      atuais = novos;
      renderizar();
    };

    renderizar();
    return raiz;
  }

  // ===== app.js (Lógica da página Dashboard) =====

  function iniciarPaginaDashboard(main) {
    const dashboard = useDashboardData(renderizarDashboard);
    const estado = dashboard.obterEstado();

    const statsWrap = main.querySelector('.stats-wrap');
    const [secaoOrigem, secaoAvaliacao] = main.querySelectorAll(':scope > section.section');

    const header = Header({
      titulo: 'UFC e a Comunidade',
      dataOficina: estado.dataOficina,
      onDataOficinaChange: dashboard.setDataOficina,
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
      passo: 5,
    });
    secaoOrigem.append(graficoOrigem);

    const graficoNotas = VerticalBarChart({
      titulo: estado.selecionado.nome,
      notas: estado.selecionado.notas,
      max: estado.maxVertical,
      passo: 5,
    });
    const filtroOficinas = WorkshopFilter({
      opcoes: estado.filtrosAvaliacao,
      ativo: estado.filtro,
      onChange: dashboard.setFiltro,
    });
    secaoAvaliacao.querySelector('.avaliacao').append(graficoNotas, filtroOficinas);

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

      header.atualizar({ carregando: e.carregando });

      if (e.erroConexao) avisoErro.textContent = `Não foi possível carregar a planilha: ${e.erroConexao}`;
      alternarAviso(avisoErro, Boolean(e.erroConexao), statsWrap);
      alternarAviso(avisoCarregando, e.carregando, avisoErro.parentNode === main ? avisoErro : statsWrap);

      cardParticipantes.atualizar({ valor: e.totalParticipantes });
      cardOficinas.atualizar({ valor: e.quantidadeOficinas });
      cardAssiduidade.atualizar({ valor: e.resumo.assiduidade });

      graficoOrigem.atualizar({ dados: e.origemParticipantes, max: e.maxHorizontal, passo: 5 });

      graficoNotas.atualizar({
        titulo: e.selecionado.nome,
        notas: e.selecionado.notas,
        max: e.maxVertical,
        passo: 5,
      });
      filtroOficinas.atualizar({ opcoes: e.filtrosAvaliacao, ativo: e.filtro });

      cardMedia.atualizar({ valor: formatar(e.media) });
      cardModa.atualizar({ valor: formatar(e.moda) });
      cardMediana.atualizar({ valor: formatar(e.mediana) });

      cardNivel.atualizar({ nivel: e.nivel });
      tabelaComentarios.atualizar({ comentarios: e.comentariosFiltrados });
    }

    renderizarDashboard();
    dashboard.iniciar();
  }

  // ===== participantes.js (Lógica da página Participantes) =====

  function iniciarPaginaParticipantes(mainParticipantes) {
    const participantes = PARTICIPANTES_EXEMPLO;

    const iniciais = Object.fromEntries(
      participantes.filter((p) => p.comentario).map((p) => [p.id, p.comentario ?? ''])
    );
    const comentariosBolsista = useComentariosBolsista(iniciais, renderizarParticipantes);

    const tabela = ParticipantsTable({
      participantes,
      comentarios: comentariosBolsista.obterComentarios(),
      onComentarioChange: comentariosBolsista.salvarComentario,
    });
    mainParticipantes.append(tabela);

    function renderizarParticipantes() {
      tabela.atualizar({ participantes, comentarios: comentariosBolsista.obterComentarios() });
    }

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

  iniciarPaginaDashboard(viewDashboard);
  const paginaParticipantes = iniciarPaginaParticipantes(viewParticipantes);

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
