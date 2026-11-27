import ParticipantsTable from './components/ParticipantsTable.js';
import { PARTICIPANTES_EXEMPLO } from './data/participantes.js';
import { useComentariosBolsista } from './useComentariosBolsista.js';

const participantes = PARTICIPANTES_EXEMPLO;

const iniciais = Object.fromEntries(
  participantes.filter((p) => p.comentario).map((p) => [p.id, p.comentario ?? ''])
);
const comentariosBolsista = useComentariosBolsista(iniciais, renderizar);

const tabela = ParticipantsTable({
  participantes,
  comentarios: comentariosBolsista.obterComentarios(),
  onComentarioChange: comentariosBolsista.salvarComentario,
});
document.querySelector('main.pagina-participantes').append(tabela);

function renderizar() {
  tabela.atualizar({ participantes, comentarios: comentariosBolsista.obterComentarios() });
}

// Leva o foco ao título ao abrir a página (ajuda leitores de tela).
document.querySelector('.pagina-header h1').focus();
