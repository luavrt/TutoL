# TutoL 📚

O TutoL é um tutor para estudantes que precisam de explicações passo a passo e querem separar as dúvidas por assunto. A aplicação salva as conversas e permite acompanhar notas e horas de estudo por matéria.

- **Apresentação:** Luany Vitoria Nunes Ferreira.
- **Entrega:** 4 de dezembro de 2026.
- **GitHub, frontend na Vercel e API publicada:** inserir as URLs após o primeiro envio e a publicação.

## Fluxo principal

1. Entre com uma conta de demonstração e crie uma conversa com um assunto, como Matemática.
2. Envie uma dúvida. O tutor responde em tempo real e oferece o botão **Parar**.
3. Recarregue a página e reabra a conversa para conferir o histórico salvo.
4. Em **Meu desempenho**, cadastre, consulte, edite ou exclua uma avaliação fictícia. O painel mostra indicadores e permite filtrar por matéria.

O tutor pode errar. Confira informações importantes. A estimativa de nota depende dos registros disponíveis e deve ser interpretada como uma projeção.

## Arquitetura

- [Frontend](frontend/) — React, Vite e React Router.
- [Backend](backend/) — Node.js e Express. Valida entradas, verifica o acesso às conversas e usa SQL parametrizado.
- [Banco](sql/) — PostgreSQL no Neon, com cinco tabelas e quatro chaves estrangeiras. Use [schema.sql](sql/schema.sql) para instalar uma base nova e [seed.sql](sql/seed.sql) para gerar dados fictícios em uma base de testes.
- [IA](backend/src/ia.js) — Groq como provedora principal e Gemini como alternativa quando a primeira tentativa falha antes de entregar texto. O backend recebe o assunto e o histórico recente da conversa e devolve a resposta em streaming.

## Como rodar localmente

1. Use Node.js 22.12+ ou 24 e npm. Crie uma base PostgreSQL e execute [sql/schema.sql](sql/schema.sql). Se já houver uma base do TutoL, aplique apenas o DDL dos objetos que ainda faltam, como `geracoes_chat`.
2. Configure as variáveis públicas e privadas conforme a tabela abaixo e o [guia de instalação](docs/GUIA.md). Mantenha os valores privados no ambiente do backend.
3. Na pasta `backend`, rode `npm ci` e `npm run dev`. A API usa a porta 3000 por padrão. Consulte `http://localhost:3000/api/saude`.
4. Em outro terminal, na pasta `frontend`, rode `npm ci` e `npm run dev`. Abra o endereço exibido pelo Vite, normalmente `http://localhost:5173`. Para validar a compilação, execute `npm run build` no frontend.

| Ambiente | Variáveis |
| --- | --- |
| Frontend | `VITE_API_URL` é a origem da API, sem o sufixo `/api`. `VITE_GOOGLE_CLIENT_ID` é o identificador público do cliente OAuth usado no cadastro. |
| Backend | `DATABASE_URL`, `JWT_SECRET`, `GOOGLE_CLIENT_ID` e `FRONTEND_URL`. Configure `GROQ_API_KEY` e/ou `GEMINI_API_KEY` para o tutor. `GROQ_MODEL` e `GEMINI_MODEL` permitem ajustar os modelos. |

Em produção, use as origens HTTPS da Vercel nos projetos correspondentes e cadastre a origem pública do frontend no cliente OAuth do Google.

## Rotas principais

| Método | Rota | Operação |
| --- | --- | --- |
| GET | `/api/saude` | Verificar o estado da API e a conexão com o banco |
| POST | `/api/auth/registrar`, `/api/auth/login`, `/api/auth/google` | Cadastro e entrada |
| GET / POST | `/api/conversas` | Listar e criar conversas |
| PATCH / DELETE | `/api/conversas/:id` | Renomear e excluir conversa |
| GET / POST | `/api/conversas/:id/mensagens` | Consultar o histórico e pedir uma resposta |
| POST | `/api/conversas/:id/geracoes/:geracaoId/cancelar` | Interromper uma geração |
| GET / POST | `/api/desempenho` | Consultar e cadastrar avaliações |
| PATCH / DELETE | `/api/desempenho/:id` | Editar e excluir avaliação |
| GET | `/api/desempenho/analise` | Consultar os indicadores e a análise de uma matéria |

## Entrega acadêmica

- [Relatório técnico, diagramas e roteiro da defesa](docs/RELATORIO.md)
- [Evidências E1–E6 e descrição das capturas](docs/evidencias/README.md)
- [Consultas SQL, índice e EXPLAIN](sql/consultas.sql)
- [Checklist de publicação e submissão](docs/RELATORIO.md#publicação-e-submissão)
