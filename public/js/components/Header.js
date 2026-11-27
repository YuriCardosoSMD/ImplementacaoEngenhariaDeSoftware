const anoAtual = new Date().getFullYear();

/**
 * Cabeçalho do painel: título, botão "Atualizar dados" e seletor da data da oficina.
 *
 * @param {object} props
 * @param {string} props.titulo
 * @param {string} props.dataOficina
 * @param {(data: string) => void} props.onDataOficinaChange
 * @param {() => void} [props.onRecarregar]
 * @param {boolean} [props.carregando]
 */
export default function Header({
  titulo,
  dataOficina,
  onDataOficinaChange,
  onRecarregar,
  carregando = false,
}) {
  const [ano = '', mes = '', dia = ''] = dataOficina.split('-');
  const partes = { ano, mes, dia };

  const header = document.createElement('header');
  header.className = 'header';

  const topo = document.createElement('div');
  topo.className = 'header-top';

  const h1 = document.createElement('h1');
  h1.textContent = titulo;
  topo.append(h1);

  let botao = null;
  if (onRecarregar) {
    botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'filtro-btn';
    botao.setAttribute('aria-label', 'Atualizar dados da planilha');
    botao.addEventListener('click', () => onRecarregar());
    topo.append(botao);
  }

  /**
   * @param {'ano' | 'mes' | 'dia'} parte
   * @param {string} rotulo
   * @param {string} textoVazio
   * @param {Array<[string, string | number]>} opcoes
   */
  function criarSelect(parte, rotulo, textoVazio, opcoes) {
    const select = document.createElement('select');
    select.setAttribute('aria-label', rotulo);

    const opcaoVazia = document.createElement('option');
    opcaoVazia.value = '';
    opcaoVazia.textContent = textoVazio;
    select.append(opcaoVazia);

    for (const [valor, texto] of opcoes) {
      const opt = document.createElement('option');
      opt.value = valor;
      opt.textContent = String(texto);
      select.append(opt);
    }

    select.value = partes[parte];
    if (select.selectedIndex === -1) select.selectedIndex = 0;

    select.addEventListener('change', () => {
      partes[parte] = select.value;
      onDataOficinaChange(
        partes.ano && partes.mes && partes.dia
          ? `${partes.ano}-${partes.mes}-${partes.dia}`
          : ''
      );
    });

    return select;
  }

  const dias = Array.from({ length: 31 }, (_, i) => [String(i + 1).padStart(2, '0'), i + 1]);
  const meses = Array.from({ length: 12 }, (_, i) => [String(i + 1).padStart(2, '0'), i + 1]);
  const anos = Array.from({ length: 11 }, (_, i) => {
    const valor = String(anoAtual - i);
    return [valor, valor];
  });

  const labelData = document.createElement('label');
  labelData.className = 'data-oficina';

  const spanData = document.createElement('span');
  spanData.textContent = 'Data da oficina';

  const selectsWrap = document.createElement('div');
  selectsWrap.className = 'data-selects';
  selectsWrap.append(
    criarSelect('dia', 'Dia da oficina', 'Dia', dias),
    criarSelect('mes', 'Mês da oficina', 'Mês', meses),
    criarSelect('ano', 'Ano da oficina', 'Ano', anos)
  );

  labelData.append(spanData, selectsWrap);
  header.append(topo, labelData);

  header.atualizar = ({ carregando: estaCarregando }) => {
    if (!botao) return;
    botao.disabled = estaCarregando;
    botao.textContent = estaCarregando ? 'Atualizando...' : 'Atualizar dados';
  };

  header.atualizar({ carregando });
  return header;
}
