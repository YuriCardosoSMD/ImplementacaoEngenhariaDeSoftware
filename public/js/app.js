import Header from './components/Header.js';
import StatCard from './components/StatCard.js';
import HorizontalBarChart from './components/HorizontalBarChart.js';
import VerticalBarChart from './components/VerticalBarChart.js';
import WorkshopFilter from './components/WorkshopFilter.js';
import LevelCard from './components/LevelCard.js';
import CommentsTable from './components/CommentsTable.js';
import { formatar } from './utils/estatisticas.js';
import { useDashboardData } from './useDashboardData.js';

const dashboard = useDashboardData(renderizar);
const estado = dashboard.obterEstado();

const main = document.querySelector('main.dashboard');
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

function renderizar() {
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

renderizar();
dashboard.iniciar();
