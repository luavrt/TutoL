# Guia passo a passo — TutoL (React + Express + Neon + IA)

Prazo do edital: **04/12/2026**. Hoje é 25/11, então são ~9 dias. Siga a ordem: primeiro funcionar, depois embelezar.

## 0. Decisão: começar do zero (recomendado)
O projeto atual tem tudo num `server.js` com memória em RAM e HTML puro. Para virar React com front/back separados, é mais rápido **começar uma estrutura nova** e reaproveitar só as ideias (nome, cores `#0030FF`, `#011159`, `#0073FF`, missão do agente). O edital chama isso de **Caminho B** (React/Vite + Node/Express), e exige que o backend também esteja online por HTTPS.

Estrutura final do repositório (um repo só para o trio):
```
TutoL/
├── README.md
├── .gitignore
├── backend/    (API Express)
├── frontend/   (React + Vite)
├── sql/        (schema.sql, seed.sql, consultas.sql)
└── docs/       (GUIA.md, diagrama-banco.png, evidencias/)
```

## 1. Preparar o VS Code
1. Instale **Node.js LTS** (nodejs.org), **Git** e **VS Code**.
2. Extensões úteis: *ESLint*, *Prettier*, *GitHub Pull Requests*.
3. Confira no terminal do VS Code (`Ctrl+'`): `node -v`, `npm -v`, `git --version`.

## 2. Criar as contas e pegar as chaves
Guarde tudo num bloco de notas **fora do repositório**.

**Neon (banco)**
1. Crie conta em neon.tech → *New Project*.
2. Copie a *connection string* (começa com `postgresql://`, termina com `sslmode=require`) → será o `DATABASE_URL`.
3. Abra o **SQL Editor**, cole e rode `sql/schema.sql`; depois `sql/seed.sql` (dados fictícios).

**Groq (IA principal)**
1. console.groq.com → *API Keys* → criar chave → `GROQ_API_KEY`.
2. Modelo usado: `qwen/qwen3-32b` (variável `GROQ_MODEL`). Se der erro 404/400 de modelo, confira o nome atual na lista de modelos do console e troque só a variável.

**Gemini (IA reserva)**
1. aistudio.google.com → *Get API key* → `GEMINI_API_KEY`.
2. `GEMINI_MODEL`: use o mesmo modelo que já funcionava no seu `server.js` antigo (estava `gemini-3.8-flash`).

**Google (confirmação de e-mail / login com Google)**
1. console.cloud.google.com → crie um projeto.
2. *APIs e serviços → Tela de consentimento OAuth*: tipo **Externo**, preencha nome do app e e-mail.
   - Se ficar em modo *Teste*, só os e-mails adicionados em *Usuários de teste* conseguem entrar. Adicione os seus, dos colegas e dos professores, ou clique em *Publicar app*.
3. *Credenciais → Criar credenciais → ID do cliente OAuth → Aplicativo da Web*.
4. Em **Origens JavaScript autorizadas** coloque `http://localhost:5173` (e depois a URL do Vercel do front).
5. Copie o **ID do cliente** → vai em `GOOGLE_CLIENT_ID` (back) e `VITE_GOOGLE_CLIENT_ID` (front). Não precisa de "client secret".

**JWT_SECRET**: invente uma frase longa e aleatória (ou rode `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).

## 3. Rodar no seu computador
Abra a pasta do projeto no VS Code (*File → Open Folder*) e abra **dois terminais**.

**Terminal 1 — backend**
```bash
cd backend
npm install
cp .env.example .env      # no Windows: copy .env.example .env
```
Edite `backend/.env` com as chaves da etapa 2, depois:
```bash
npm run dev
```
Teste no navegador: `http://localhost:3000/api/saude` deve mostrar `{"ok":true,"banco":true}`.

**Terminal 2 — frontend**
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```
Em `frontend/.env` coloque `VITE_GOOGLE_CLIENT_ID`. Abra `http://localhost:5173`.

**Teste do fluxo:** cadastrar (Google + usuário + senha) → criar conversa → perguntar algo → **F5** (a conversa continua) → criar 2ª conversa com outro assunto → sair e entrar de novo.

Atalho para testar sem Google: o usuário `demo` / senha `demo12345` (criado pelo `seed.sql`) entra pelo login normal.

## 4. GitHub (commits de todos do trio)
No repositório `luavrt/TutoL`:
1. Clone numa pasta limpa, apague os arquivos antigos (`server.js`, `public/`, `vercel.json`, `package*.json`) e copie para dentro as pastas `backend/`, `frontend/`, `sql/`, `docs/` e o `README.md`/`.gitignore` deste pacote.
2. Confira: `git status` **não** pode listar nenhum `.env`.
3. ```bash
   git add .
   git commit -m "refactor: separa frontend (React) e backend (Express)"
   git push
   ```
4. Convide os colegas (*Settings → Collaborators*). Cada um faz commits próprios, em dias diferentes (o edital pede commits individuais).

## 5. Deploy no Vercel (2 projetos a partir do mesmo repo)
O edital exige link público funcionando e testes feitos na produção.

**5.1 Backend**
1. vercel.com → *Add New → Project* → importe o repo → **Root Directory: `backend`**.
2. *Environment Variables* (Production): `DATABASE_URL`, `JWT_SECRET`, `GOOGLE_CLIENT_ID`, `GROQ_API_KEY`, `GROQ_MODEL`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `FRONTEND_URL` (ainda sem valor final: ponha `http://localhost:5173` por enquanto).
3. Deploy. Abra `https://SEU-BACK.vercel.app/api/saude`.

**5.2 Frontend**
1. Novo projeto → mesmo repo → **Root Directory: `frontend`** (framework Vite é detectado).
2. Variáveis: `VITE_API_URL` = URL do back (sem barra no final) e `VITE_GOOGLE_CLIENT_ID`.
3. Deploy e copie a URL do front.

**5.3 Fechar o ciclo (CORS e Google)**
1. No projeto do **back**, edite `FRONTEND_URL` para a URL do front → **faça um novo deploy** (variável nova só vale após redeploy).
2. No Google Cloud, acrescente a URL do front em *Origens JavaScript autorizadas*.
3. Teste em aba anônima: cadastro, conversa, IA, F5, celular.

## 6. Como isso atende o edital
| Requisito | Onde está |
|---|---|
| React, 3+ fluxos de tela | `frontend/src/pages` (Entrar, Cadastrar, Chat com lista de conversas) |
| Formulário que valida e envia à API | Login, Cadastro, envio de mensagem |
| Listagem persistida que atualiza | Lista de conversas e histórico de mensagens |
| Loading / vazio / erro | `Chat.jsx` (carregando, "Nenhuma conversa ainda", faixa de erro) |
| Responsivo e acessível | `styles.css` (menu em celular), `label`, foco visível, `aria-live` |
| 3 tabelas + 2 FKs + CHECK/UNIQUE/NOT NULL | `sql/schema.sql` |
| Persistência real (sem localStorage de dados) | Neon; só o *token* fica no navegador |
| CRUD | Conversas: criar, listar, renomear (UPDATE), excluir |
| 2 consultas SQL (JOIN e agregação) | `sql/consultas.sql` (+ rota `GET /api/conversas`) |
| Índice + EXPLAIN antes/depois | `sql/consultas.sql` |
| API, validação no servidor, SQL parametrizado | `backend/src/routes/*` (`sql\`...${valor}\``) |
| Erros tratados (400, 401, 404, 409, 502, 503) | rotas + `app.js` |
| Operações protegidas | `exigirLogin` + filtro `usuario_id` em toda consulta |
| IA real, chave só no servidor | `backend/src/ia.js` (Groq → Gemini) |
| IA com loading, erro amigável e aviso | `Chat.jsx` ("Pensando…", mensagem de erro, "A IA pode errar") |
| `.env.example` sem segredos | `backend/.env.example`, `frontend/.env.example` |
| README, diagrama, evidências | `README.md`, `docs/` |

Segurança já embutida: senha com bcrypt, e-mail validado pelo Google no servidor, respostas da IA renderizadas como Markdown (sem HTML injetado), cada usuário só acessa as próprias conversas.

## 7. Evidências (prints com legenda + explicação)
- **E1** GitHub: pastas, README e commits de integrantes diferentes.
- **E2** Cadastrar/enviar pergunta → F5 → dado ainda lá; no Neon, `SELECT * FROM mensagens ORDER BY id DESC LIMIT 5;`.
- **E3** Diagrama do banco (desenhe no dbdiagram.io ou draw.io e salve em `docs/diagrama-banco.png`) + resultado da consulta com JOIN.
- **E4** `EXPLAIN ANALYZE` antes e depois do índice (de `sql/consultas.sql`) e sua interpretação honesta.
- **E5** Tela da IA com pergunta e resposta (sem mostrar chaves); explique o caminho React → API → Groq/Gemini.
- **E6** URL do Vercel aberta, versão celular e uma mensagem de erro/loading.

## 8. Cronograma até 04/12
| Dia | Meta |
|---|---|
| 25–26/11 | Contas + chaves, rodar tudo local, `schema.sql` no Neon |
| 27/11 | Repo no GitHub com a nova estrutura (todos do trio fazem ao menos 1 commit) |
| 28–29/11 | **Deploy no Vercel (front e back)** e teste em produção — não deixe para o fim |
| 30/11 | Ajustes de UX, README, lista do que não foi feito |
| 01/12 | `consultas.sql` + EXPLAIN + diagrama + prints |
| 02/12 | Ensaio da defesa (8–10 min, todos falam) |
| 03/12 | Conferência final com o checklist do edital |
| **04/12** | **Entrega** |

## 9. Problemas comuns
| Sintoma | O que fazer |
|---|---|
| `/api/saude` mostra `banco:false` | `DATABASE_URL` errada/ausente (no Vercel: Production + novo deploy) ou tabelas não criadas |
| Erro de CORS no navegador | `FRONTEND_URL` do back não bate com a URL do front (sem `/` no final); redeploy |
| Botão do Google some ou dá erro `origin_mismatch` | falta a URL em *Origens JavaScript autorizadas* ou `VITE_GOOGLE_CLIENT_ID` vazio |
| Google diz "app não verificado/acesso bloqueado" | app em modo Teste: adicione o e-mail como usuário de teste ou publique o app |
| IA responde 502 "indisponível" | veja os logs do back: chave inválida (401), cota (429) ou nome de modelo errado |
| Qwen devolve texto com `<think>` | já tratado (`reasoning_format: hidden` + limpeza no `ia.js`) |
| Alterei variável no Vercel e nada mudou | é preciso um **novo deploy** |
| Subi uma chave no GitHub sem querer | **revogue/gere outra na hora**; apagar o arquivo do último commit não basta |

## 10. Melhorias se sobrar tempo (extras)
Paginação das mensagens, limite de requisições por usuário, recuperação de senha, resumo automático do título da conversa pela IA, testes automatizados.
