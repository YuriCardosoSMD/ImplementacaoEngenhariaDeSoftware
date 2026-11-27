/** @typedef {import('../data/dados.js').OrigemParticipante} OrigemParticipante */

/**
 * Gráfico de barras horizontais ("Como conheceu o projeto?").
 *
 * @param {{ dados: OrigemParticipante[], max: number, passo: number }} props
 */
export default function HorizontalBarChart(props) {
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
