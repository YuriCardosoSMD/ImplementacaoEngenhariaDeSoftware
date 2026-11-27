import {
  resumo as resumoInicial,
  origemParticipantes as origemInicial,
  filtrosAvaliacao as filtrosIniciais,
  comentarios as comentariosIniciais,
} from './data/dados.js';
import { calcularEstatisticas, obterNivel } from './utils/estatisticas.js';
import { buscarDadosDoForms } from './services/googleFormsService.js';

/** @typedef {import('./data/dados.js').Avaliacao} Avaliacao */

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
export function useDashboardData(aoMudar) {
  const estado = {
    /** @type {Avaliacao['id']} */
    filtro: 'geral',
    dataOficina: lerDataOficina(),
    /** @type {Record<string, number>} */
    participantesPorFiltro: {},
    dados: {
      resumo: resumoInicial,
      origemParticipantes: origemInicial,
      filtrosAvaliacao: filtrosIniciais,
      comentarios: comentariosIniciais,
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
