const STORAGE_KEY = 'ufc-comunidade:comentarios-bolsista';

/** @typedef {Record<string, string>} ComentariosBolsista */

/** @returns {ComentariosBolsista} */
function carregar() {
  try {
    const salvo = window.localStorage.getItem(STORAGE_KEY);
    const dados = salvo ? JSON.parse(salvo) : {};
    return dados && typeof dados === 'object' ? dados : {};
  } catch (erro) {
    console.error('Não foi possível recuperar os comentários do bolsista:', erro);
    return {};
  }
}

/** @param {ComentariosBolsista} comentarios */
function persistir(comentarios) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(comentarios));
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
export function useComentariosBolsista(iniciais = {}, aoMudar) {
  /** @type {ComentariosBolsista} */
  let comentarios = { ...iniciais, ...carregar() };
  persistir(comentarios);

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
    persistir(comentarios);
    aoMudar?.();
  }

  return {
    obterComentarios: () => comentarios,
    salvarComentario,
  };
}
