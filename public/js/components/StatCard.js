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
export default function StatCard({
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
