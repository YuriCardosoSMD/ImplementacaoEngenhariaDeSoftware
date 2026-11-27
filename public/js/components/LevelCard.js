import { formatar } from '../utils/estatisticas.js';

/** @typedef {import('../utils/estatisticas.js').Nivel} Nivel */

/**
 * Cartão com o nível (0 a 10) da oficina selecionada.
 *
 * @param {{ nivel: Nivel }} props
 */
export default function LevelCard({ nivel }) {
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
