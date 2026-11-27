/** @typedef {import('../data/dados.js').Comentario} Comentario */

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
export default function CommentsTable({ comentarios, limite = 4 }) {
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
