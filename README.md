# 📊 Dashboard "UFC e a Comunidade"

Um sistema digital centralizado para controle de frequência, avaliação e acompanhamento das oficinas do projeto de extensão universitária **UFC e a Comunidade**, promovido pelo curso de Sistemas e Mídias Digitais (SMD) da Universidade Federal do Ceará.

## 🎯 O Desafio e a Solução

**O Problema:** A gestão de frequência das oficinas dependia de registros descentralizados e manuais em papel. A falta de formalização dificultava a obtenção de dados precisos, resultando na perda de rastreabilidade de justificativas para a evasão escolar. Historicamente, turmas de 30 inscritos finalizavam com cerca de 10 participantes.

**A Solução:** Para apoiar coordenadores (administradores) e alunos bolsistas (operadores), foi desenvolvido um painel visual (Dashboard) integrado diretamente ao ecossistema do Google.

O sistema permite o cruzamento de informações em tempo real e fornece acesso ao feedback dos cursistas, possibilitando **ações proativas de retenção**, como contatos direcionados via WhatsApp para alunos faltosos.

## ✨ Funcionalidades Principais

- **Integração com Google Sheets:** Consumo direto de dados publicados via CSV do Google Sheets, alimentado pelo Google Forms.

- **Parsing Nativo:** Leitura e categorização de dados em formato CSV construída puramente com JavaScript, sem dependência de bibliotecas externas.

- **Sistema de Cache Inteligente:** Utilização de `sessionStorage` com TTL (Time-To-Live) de 5 minutos e mecanismo de *cache-busting* para otimizar requisições e evitar limites de taxa da API do Google.

- **Métricas em Tempo Real:** Cálculo instantâneo de assiduidade, média, moda e mediana das avaliações das oficinas.

- **Interface Acessível e Responsiva:** Gráficos nativos e responsivos construídos com HTML/CSS, com suporte a atributos ARIA para leitores de tela, adaptando-se a celulares, tablets e desktops.

## 🛠️ Tecnologias Utilizadas

- **HTML5 & CSS3** - Aplicação de página única (*Single-Page Application*) consolidada em `public/index.html` e `public/style.css`, utilizando variáveis CSS e escopo por seção.
- **JavaScript (ES6+)** - Código front-end consolidado em `public/app.js` (sem bibliotecas externas nem *bundlers*) para manipulação do DOM, navegação por hash (`#dashboard` e `#participantes`), consumo do CSV, estatísticas, CRUD dos comentários dos bolsistas via `/api/comentarios` e armazenamento local (`localStorage` e `sessionStorage`).
- **[Node.js](https://nodejs.org/) + [Express](https://expressjs.com/)** - Servidor HTTP leve (`server.js`) para entrega dos arquivos estáticos, redirecionamento de rotas legadas e exposição segura da configuração de ambiente (`/config.js`).

## 📁 Estrutura do Projeto

```text
├── public/
│   ├── index.html        # Único HTML (views #dashboard e #participantes + favicon embutido)
│   ├── style.css         # Único CSS (variables → dashboard → participantes)
│   └── app.js            # Único JS (data → utils → services → hooks → components → views/rotas)
├── Codigo.gs             # Apps Script que grava os comentários dos bolsistas na planilha
├── server.js             # Servidor Express, /config.js, API /api/comentarios e redirecionamento legado
├── .env                  # Variáveis de ambiente (NUNCA versionar)
├── .env.example          # Modelo do .env
├── package.json          # Metadados e script de inicialização
├── package-lock.json     # Lockfile de dependências
└── README.md             # Documentação do projeto
```

## 🚀 Como executar o projeto localmente

### 1. Pré-requisitos

Certifique-se de ter o [Node.js](https://nodejs.org/) (versão **20.6** ou superior) instalado na sua máquina.

### 2. Clonando o repositório

```bash
git clone https://github.com/seu-usuario/ufc-comunidade.git
cd ufc-comunidade
```

> Substitua `seu-usuario` pelo usuário ou organização responsável pelo repositório no GitHub.

### 3. Configurando as Variáveis de Ambiente

Crie um arquivo `.env` na raiz do projeto e adicione a URL pública do CSV gerado pelo Google Sheets (além das variáveis opcionais `OFICINAS_CSV_URL` e `PORT`, cujo padrão é `3000`):

```env
SHEET_CSV_URL=sua_url_do_google_sheets_aqui
# Opcional: CSV publicado de uma aba contendo a coluna "Oficina" para exibir oficinas ainda sem respostas
OFICINAS_CSV_URL=

# Comentários dos bolsistas (veja a seção "Comentários dos bolsistas")
APPS_SCRIPT_URL=https://script.google.com/macros/s/SEU_ID/exec
APPS_SCRIPT_TOKEN=um_token_longo_e_aleatorio
# Em hospedagens atrás de proxy (Render, Railway, Fly etc.)
TRUST_PROXY=1
```

Use o arquivo `.env.example` como modelo.

> **Nota:** O projeto possui uma URL padrão de fallback para `SHEET_CSV_URL` caso a variável não seja preenchida, útil para testes rápidos. Se `OFICINAS_CSV_URL` não for informada (ou falhar ao carregar), o painel funciona normalmente usando apenas as oficinas presentes nas respostas.

## 📝 Comentários dos bolsistas (página `#participantes`)

Na página **"Adicionar comentários por participantes"**, os bolsistas podem **adicionar, editar e excluir** comentários informando o participante, a oficina e o texto. Os comentários são salvos na **mesma planilha** das respostas, em uma **aba separada** chamada `Comentarios_Bolsistas` (colunas: ID, Criado em, Atualizado em, Participante, Oficina, Comentário). A aba de respostas do formulário **não é alterada**, então as métricas do painel continuam corretas.

```text
Navegador ──▶ server.js /api/comentarios ──(token secreto)──▶ Apps Script ──▶ aba Comentarios_Bolsistas
```

- As **oficinas** do seletor e as **sugestões de nomes** vêm das próprias respostas do formulário.
- A página é de **acesso livre** (sem senha): qualquer pessoa com o link pode adicionar, editar e excluir comentários.
- O navegador **nunca** recebe o token do Apps Script.
- O servidor valida os campos, limita a 60 requisições por minuto por IP e o Apps Script grava os textos como texto puro (sem virar fórmula).

### Configuração (uma única vez)

1. Abra a planilha de respostas → **Extensões → Apps Script**.
2. Apague o conteúdo do editor, cole o arquivo `Codigo.gs` e salve.
3. Gere um token aleatório: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
4. No Apps Script: **Configurações do projeto (⚙️) → Propriedades do script → Adicionar propriedade**: nome `API_TOKEN`, valor = o token gerado.
5. No editor, selecione a função `configurarAba` e clique em **Executar** para autorizar o acesso e criar a aba.
6. **Implantar → Nova implantação → App da Web**, com *Executar como: **Eu*** e *Quem pode acessar: **Qualquer pessoa***.
7. Copie a URL terminada em `/exec` para `APPS_SCRIPT_URL` no `.env` e o mesmo token para `APPS_SCRIPT_TOKEN`.
8. Reinicie o servidor (`npm start`).

> **Alterou o `Codigo.gs`?** Use **Implantar → Gerenciar implantações → Editar (✏️) → Versão: Nova versão** para manter a mesma URL.

### Segurança em produção

- Configure as variáveis do `.env` no **painel da hospedagem** (não suba o `.env` para o GitHub).
- Sirva o site apenas por **HTTPS**.
- Se o token vazar, troque `API_TOKEN` no Apps Script e `APPS_SCRIPT_TOKEN` no servidor.
- A planilha contém nomes de participantes: mantenha o compartilhamento restrito à equipe (LGPD).

## 📅 Filtro por período

No topo do painel, o bloco **Período das oficinas** permite filtrar as métricas, gráficos e comentários por intervalo de datas usando os seletores de **Data inicial** e **Data final**:

- **Ativação por data completa:** cada data só entra no filtro quando **Dia, Mês e Ano** estão preenchidos. Preencher apenas a **Data inicial** filtra *a partir de*; preencher apenas a **Data final** filtra *até*; deixar ambas vazias exibe todos os registros (comportamento padrão).
- **Coluna e formatos aceitos:** o filtro prioriza a coluna específica `Data da oficina` (quando existir) e, caso contrário, usa o `Carimbo de data/hora` do Google Forms. São aceitos os formatos `dd/mm/aaaa`, `dd/mm/aaaa hh:mm:ss` e `aaaa-mm-dd`, comparando apenas a data de forma inclusiva (`inicial <= data <= final`). Registros sem data válida ficam de fora enquanto houver filtro ativo.
- **Oficinas e validação:** com o filtro ativo, os botões de oficina exibem apenas as oficinas com respostas no período (voltando para *Notas gerais* se a oficina selecionada não tiver registros). Datas inexistentes (como `31/02`) ou períodos invertidos (`Data inicial > Data final`) exibem um aviso acessível (`aria-live="polite"`) sem aplicar o filtro.
- **Cache e persistência:** as datas válidas são salvas no `localStorage` (`ufc-comunidade:data-inicial` e `ufc-comunidade:data-final`, com migração automática da chave legada `ufc-comunidade:data-oficina`). A mudança de período recalcula os dados em memória a partir da tabela bruta em cache, sem refazer requisições à planilha; o botão **"Limpar período"** zera as duas datas e **"Atualizar dados"** força uma nova busca.
- **Escopo:** os nomes sugeridos (`nomesParticipantes`) e os comentários dos bolsistas na página `#participantes` (`/api/comentarios`) não são filtrados pelo período.

## 👩‍🏫 Como adicionar oficinas e critérios

O painel detecta oficinas, critérios de avaliação e escala de notas **automaticamente** a partir da planilha, sem precisar alterar o código:

1. **Adicionar uma nova oficina:** no Google Forms, adicione uma nova opção na pergunta *"Qual oficina você está avaliando?"* (por exemplo, `Oficina 4 - Fotografia` ou qualquer título livre). Ela aparecerá automaticamente nos filtros e na contagem de oficinas assim que receber a primeira resposta — ou imediatamente com contagens zeradas se estiver cadastrada na aba opcional `OFICINAS_CSV_URL`.
2. **Adicionar um novo critério de avaliação:** no Google Forms, crie uma nova pergunta do tipo **Escala linear** mantendo **a mesma escala numérica** das demais perguntas de avaliação (por exemplo, de 1 a 5). Perguntas em grade no formato `Pergunta [Critério]` também são reconhecidas automaticamente usando apenas o texto entre colchetes. As respostas anteriores à criação da pergunta (células em branco) são ignoradas sem afetar a média.
3. **Atualizar os dados no painel:** após alterações ou novas respostas, o Google Sheets pode levar **alguns minutos** para republicar o CSV público. Passado esse intervalo, clique no botão **"Atualizar dados"** no topo do painel para carregar tudo imediatamente.

### 4. Instalando as dependências

```bash
npm install
```

### 5. Rodando a aplicação

```bash
npm start
```

O servidor será iniciado. Acesse o endereço indicado no terminal (por padrão):

[http://localhost:3000](http://localhost:3000)

## 📋 Scripts Disponíveis

| Comando | Descrição |
|---|---|
| `npm start` | Inicia o servidor Express (`node --env-file=.env server.js`). |

---

Feito com 💡 por **Yuri Cardoso**
