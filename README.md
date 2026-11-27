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
- **JavaScript (ES6+)** - Código front-end consolidado em `public/app.js` (sem bibliotecas externas nem *bundlers*) para manipulação do DOM, navegação por hash (`#dashboard` e `#participantes`), consumo do CSV, estatísticas e armazenamento local (`localStorage` e `sessionStorage`).
- **[Node.js](https://nodejs.org/) + [Express](https://expressjs.com/)** - Servidor HTTP leve (`server.js`) para entrega dos arquivos estáticos, redirecionamento de rotas legadas e exposição segura da configuração de ambiente (`/config.js`).

## 📁 Estrutura do Projeto

```text
├── public/
│   ├── index.html        # Único HTML (views #dashboard e #participantes + sprite SVG inline)
│   ├── style.css         # Único CSS (variables → dashboard → participantes)
│   ├── app.js            # Único JS (data → utils → services → hooks → components → views/rotas)
│   └── favicon.svg       # Ícone da aplicação
├── server.js             # Servidor Express, rota /config.js e redirecionamento legado
├── .env                  # Variáveis de ambiente (não versionado em produção)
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
```

> **Nota:** O projeto possui uma URL padrão de fallback para `SHEET_CSV_URL` caso a variável não seja preenchida, útil para testes rápidos. Se `OFICINAS_CSV_URL` não for informada (ou falhar ao carregar), o painel funciona normalmente usando apenas as oficinas presentes nas respostas.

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
