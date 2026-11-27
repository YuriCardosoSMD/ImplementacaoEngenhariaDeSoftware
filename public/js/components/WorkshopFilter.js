/** @typedef {import('../data/dados.js').Avaliacao} Avaliacao */

/**
 * Botões para filtrar a avaliação por oficina.
 *
 * @param {object} props
 * @param {Avaliacao[]} props.opcoes
 * @param {Avaliacao['id']} props.ativo
 * @param {(id: Avaliacao['id']) => void} props.onChange
 */
export default function WorkshopFilter({ opcoes, ativo, onChange }) {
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
