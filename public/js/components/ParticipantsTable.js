/** @typedef {import('../data/participantes.js').Participante} Participante */
/** @typedef {import('../useComentariosBolsista.js').ComentariosBolsista} ComentariosBolsista */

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
export default function ParticipantsTable({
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
