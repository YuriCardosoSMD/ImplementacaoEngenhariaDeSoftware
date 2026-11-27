import { CORES_NOTAS } from '../data/dados.js';

/**
 * Gráfico de barras verticais com a distribuição das notas de 1 a 5.
 *
 * @param {{ titulo: string, notas: number[], max: number, passo: number }} props
 */
export default function VerticalBarChart(props) {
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
