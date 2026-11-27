# TutoL — Relatório técnico do Projeto Integrador

**Disciplinas** — Desenvolvimento Web para IA e Banco de Dados  
**Responsável** — Luany Vitoria Nunes Ferreira  
**Prazo de entrega** — 4 de dezembro de 2026

## 1. Problema e objetivo

Estudantes que recorrem a ferramentas digitais para tirar dúvidas precisam conseguir retomar explicações anteriores e acompanhar a evolução dos estudos por matéria. O TutoL reúne essas duas tarefas em uma aplicação web. O estudante pode abrir conversas por assunto, consultar o histórico e registrar horas de estudo e notas de avaliações fictícias.

O fluxo principal começa com a entrada na aplicação. Em seguida, o estudante cria uma conversa, envia uma dúvida, acompanha a resposta do tutor e pode consultar o histórico em outro momento. A área **Meu desempenho** oferece um segundo fluxo completo, com cadastro, consulta, edição e exclusão de avaliações. Paginação das mensagens, recuperação de senha e testes automatizados ficaram fora do escopo desta versão.

## 2. Arquitetura e implementação

O frontend usa **React, Vite e React Router**. A interface oferece login, cadastro, tutor e painel de desempenho. Os formulários validam campos obrigatórios e limites, enquanto as telas apresentam estados de carregamento, vazio, sucesso e erro. O CSS adapta o menu e os formulários a telas estreitas.

O backend usa **Node.js e Express**. O React envia requisições HTTP à API, que valida entradas e consulta o PostgreSQL no Neon com SQL parametrizado. As áreas privadas exigem um token de sessão JWT. As consultas e operações de alteração são vinculadas ao usuário autenticado. No cadastro de conta, o servidor verifica o token do Google e armazena a senha em formato de hash com bcrypt.

| Fluxo | Rotas principais | Resultado |
|---|---|---|
| Autenticação | `/api/auth/registrar`, `/api/auth/login` e `/api/auth/me` | Cadastro, entrada e recuperação da sessão. |
| Conversas | `GET` e `POST /api/conversas`, `PATCH` e `DELETE /api/conversas/:id` | Lista, cria, renomeia ou exclui conversas. |
| Tutor | `GET` e `POST /api/conversas/:id/mensagens` | Consulta o histórico e transmite a resposta do tutor em tempo real. |
| Desempenho | `GET` e `POST /api/desempenho`, `PATCH` e `DELETE /api/desempenho/:id` | Consulta, cadastra, edita ou exclui avaliações. |
| Saúde da API | `GET /api/saude` | Verifica se a API consegue consultar o banco. |

## 3. Modelo relacional e persistência

O esquema em `sql/schema.sql` define cinco entidades e quatro chaves estrangeiras.

| Entidade | Chave primária e relacionamento | Função |
|---|---|---|
| `usuarios` | `id` | Identifica contas e mantém a unicidade de nome de usuário e e-mail. |
| `conversas` | `id`. A FK `usuario_id` referencia `usuarios`. | Organiza as dúvidas de cada usuário por assunto. |
| `mensagens` | `id`. A FK `conversa_id` referencia `conversas`. | Guarda perguntas, respostas e o provedor utilizado. |
| `geracoes_chat` | `(conversa_id, id)`. A FK `conversa_id` referencia `conversas`. | Registra o estado de cada geração para coordenar a conclusão e o cancelamento. |
| `desempenho` | `id`. A FK `usuario_id` referencia `usuarios`. | Guarda matéria, horas de estudo, nota e data da avaliação. |

Uma pessoa pode ter várias conversas e avaliações. Cada conversa pode ter várias mensagens e gerações. O banco restringe as notas ao intervalo de 0 a 10, exige horas não negativas e controla os valores permitidos para os papéis das mensagens e os estados das gerações. A exclusão de uma conversa remove as mensagens e gerações vinculadas. Na interface, a ação exige confirmação.

Os registros de desempenho são consultados pela API ao abrir o painel. Depois de cadastrar, editar ou excluir uma avaliação, o frontend atualiza a listagem. As capturas E2 mostram uma avaliação de Física com 3 horas e nota 8,00 na interface e na consulta ao Neon, onde aparece com o ID 9. As imagens também mostram confirmações de edição e exclusão. A sequência contínua de cadastro, consulta ao banco, recarga e reabertura ainda precisa ser registrada para a entrega.

## 4. Consultas SQL e análise do índice

A primeira consulta de `sql/consultas.sql` usa `LEFT JOIN` entre `conversas` e `mensagens` para contar as mensagens por conversa. A contagem usa `COUNT(m.id)`, de modo que conversas sem mensagens possam aparecer com zero. A captura E3 mostra uma variante dessa consulta, que também junta a tabela `usuarios` e retorna três conversas da conta fictícia `demo`, cada uma com mil mensagens na base de teste.

A segunda consulta seleciona mensagens com `papel = 'assistant'`, agrupa por `provedor` e ordena o total de respostas. Ela permite consultar quantas respostas ficaram registradas para cada provedor. A consulta está documentada no SQL. O pacote traz a captura do JOIN, enquanto o resultado da segunda consulta ficou sem captura.

O índice `idx_mensagens_conversa` combina `(conversa_id, id)` para atender à busca do histórico por conversa e à ordenação pelo identificador. As capturas E4 mostram o `EXPLAIN ANALYZE` da mesma consulta para a conversa de ID 8. Antes do índice, o PostgreSQL fez uma leitura sequencial (`Seq Scan`) seguida de ordenação (`Sort`). Depois, usou o índice (`Index Scan`) e dispensou a etapa separada de ordenação. A conclusão se limita à consulta e à amostra testadas.

Para reproduzir o experimento, use uma base descartável com os dados fictícios de `sql/seed.sql`. Como o script de criação já inclui o índice, a primeira medição deve ocorrer em uma cópia de teste em que ele ainda não exista. A conversa escolhida precisa conter mensagens, e seu ID deve ser mantido nas duas medições.

## 5. Inteligência artificial

O tutor ajuda o estudante a avançar em uma dúvida específica. Por exemplo, para a pergunta *Como resolvo 2x + 3 = 11? Explique uma etapa por vez*, o comportamento esperado é orientar o estudante a isolar a incógnita e conferir o resultado. Essa pergunta é um exemplo para a demonstração. A evidência E5 deverá mostrar a resposta efetivamente recebida na interface.

O backend verifica se a conversa pertence ao usuário e envia ao provedor o assunto, até 20 mensagens anteriores e a pergunta atual. A Groq é a integração principal. O Gemini pode ser acionado se a primeira tentativa falhar antes de entregar texto. A resposta chega em fragmentos por eventos enviados pelo servidor. Ao concluir a geração, a API grava a dúvida e a resposta. Se o cancelamento for registrado primeiro, a geração é descartada pela aplicação.

A interface avisa que a IA pode errar e recomenda conferir informações importantes. O botão **Parar** interrompe o fluxo no TutoL. Uma requisição já iniciada no provedor ainda pode continuar sendo processada. A estimativa de nota no painel é calculada separadamente por regressão linear e depende da quantidade e da qualidade dos registros disponíveis.

## 6. Reprodução e publicação

Para executar localmente, prepare uma base PostgreSQL com `sql/schema.sql` e, para demonstração, carregue `sql/seed.sql` em uma base de testes. O projeto indica Node.js 22.12 ou superior, ou Node.js 24. Configure as variáveis conforme `backend/.env.example` e `frontend/.env.example`, instale as dependências com `npm ci` nas duas pastas e execute `npm run dev` em cada uma. A verificação inicial da API fica em `/api/saude`.

A publicação foi prevista em dois projetos na Vercel, um para o frontend e outro para a API, a partir do mesmo repositório. O frontend deve receber a URL HTTPS da API em `VITE_API_URL`. O backend deve autorizar a origem publicada em `FRONTEND_URL`, e o cadastro com Google depende da configuração da origem no cliente OAuth. As credenciais do banco, da sessão e dos provedores de IA pertencem ao ambiente privado do backend. A cópia de entrega precisa ser conferida, pois a versão analisada do ZIP contém um `backend/.env` preenchido.

As URLs efetivas do GitHub, do frontend publicado e da API ainda precisam ser registradas no README. O material identifica uma responsável e prevê defesa individual. A adequação desse formato à regra de trio e ao critério de colaboração depende de confirmação dos docentes.

## 7. Evidências e limites dos testes

| Evidência | Situação na versão analisada |
|---|---|
| **E1 · GitHub e histórico** | Pendente. O ZIP inclui histórico Git local com um autor. Faltam o endereço do repositório acessível aos docentes e a captura do histórico publicado. |
| **E2 · CRUD e persistência** | Parcial. Há capturas de cadastro, edição, exclusão, consulta no Neon e painel com dados. Falta registrar a recarga e reabertura com o mesmo dado identificável. |
| **E3 · Integridade e JOIN** | Evidenciada pelo esquema, pelo diagrama relacional e pela consulta executada no Neon. |
| **E4 · Índice e plano** | Evidenciada pelo SQL, pela justificativa e pelas capturas dos planos antes e depois. |
| **E5 · IA real** | Pendente. Falta capturar a pergunta e a resposta recebida do provedor, com explicação do benefício para o estudante. |
| **E6 · Produção e qualidade** | Parcial. Há capturas de login, menu e desempenho em largura móvel. Faltam URL pública e registro de carregamento ou erro em produção. |

A documentação do pacote registra uma execução anterior do build Vite em memória e testes de cancelamento com integrações simuladas. A revisão desta versão confirmou a sintaxe de dez arquivos JavaScript do backend e dois do frontend. A checagem não cobriu JSX, não repetiu o build e não executou a aplicação, as consultas SQL ou os serviços externos. Também ficaram sem validação direta a navegação por teclado e o fluxo completo do tutor em celular.

## 8. Roteiro da defesa

| Tempo | Demonstração |
|---|---|
| 0:00–1:00 | Apresentar o público, o problema e o objetivo do TutoL. |
| 1:00–3:30 | Cadastrar uma avaliação fictícia, consultar o mesmo registro no banco e recarregar a página para confirmar que ele permanece disponível. |
| 3:30–5:00 | Enviar uma dúvida ao tutor, mostrar a resposta e explicar quais dados foram usados. |
| 5:00–6:30 | Apresentar o modelo relacional, executar ou mostrar o JOIN e comparar os planos do EXPLAIN. |
| 6:30–8:00 | Mostrar o GitHub, o endereço publicado e as evidências com a configuração privada preservada. |
| 8:00–9:00 | Responder perguntas sobre persistência, validação, segurança e limites da IA. |

## 9. Conclusão

O TutoL reúne um tutor por assunto com histórico persistente e um painel de avaliações. O código e as evidências sustentam a modelagem relacional, o CRUD e a análise do índice. Para concluir a comprovação acadêmica, falta demonstrar o fluxo central no endereço público, registrar a resposta real do tutor e a persistência após recarga, disponibilizar o GitHub aos docentes e confirmar o formato da defesa.
