# Evidências do TutoL

O edital pede uma captura legível e uma explicação técnica do que ela demonstra. Use dados fictícios e mantenha visível a URL de produção quando ela fizer parte da comprovação.

| Evidência | Captura | O que comprova |
| --- | --- | --- |
| **E1 — GitHub** | Pendente | Capturar o repositório com as pastas, o README e o histórico real dos commits após o envio. |
| **E2 — Cadastro** | [E2-cadastro.png](E2-cadastro.png) | O painel confirma o cadastro da avaliação. Para o mesmo teste, consultar o registro em `desempenho` e capturar seu reaparecimento após recarregar a aplicação. |
| **E2 — Edição** | [E2-edicao.png](E2-edicao.png) | O painel confirma a atualização. A média exibida para Física muda de 8,00 na captura do cadastro para 7,50 na captura da edição. |
| **E2 — Exclusão** | [E2-exclusao.png](E2-exclusao.png) | O aplicativo confirma a exclusão de um registro na tela de desempenho. |
| **E2 — Consulta ao banco e listagem** | [E2-neon.png](E2-neon.png) · [E2-persistencia.png](E2-persistencia.png) | Capturas complementares do Neon e dos indicadores carregados pela tela. Na versão final, documentar juntos o registro criado, a consulta correspondente e o resultado após recarregar. |
| **E3 — JOIN** | [E3-join.png](E3-join.png) | O Neon retorna três conversas do usuário fictício `demo`, cada uma com 1.000 mensagens na base do experimento. A consulta relaciona usuários, conversas e mensagens e agrega a contagem por conversa. [Diagrama e FKs](../RELATORIO.md#modelo-relacional). |
| **E4 — Antes do índice** | [E4-explain-antes.png](E4-explain-antes.png) | Para a conversa 8, o plano mostra `Seq Scan` em `mensagens` seguido de `Sort` por identificador. |
| **E4 — Depois do índice** | [E4-explain-depois.png](E4-explain-depois.png) | Para a mesma consulta, o plano passa a `Index Scan` com `idx_mensagens_conversa`. O índice usa o filtro por conversa e a ordenação por identificador. |
| **E4 — Base de teste** | [E4-seed.png](E4-seed.png) | Captura complementar do experimento de SQL com registros fictícios. |
| **E5 — IA real** | Pendente | Capturar no tutor uma dúvida de estudo e a resposta efetivamente recebida. Explicar como a resposta ajuda o estudante e indicar que ela deve ser revisada. |
| **E6 — Celular** | [Login](E6-mobile-login.png) · [Menu](E6-mobile-sidebar.png) · [Desempenho](E6-mobile-desempenho.png) | As capturas mostram o layout estreito. A tela de desempenho reorganiza o formulário e o gráfico em uma coluna. |
| **E6 — Produção e qualidade** | Pendente | Capturar a Vercel com a URL visível, um estado de carregamento ou erro e o resultado da verificação. O build local em memória já passou. |

A versão final de E2 deve permitir seguir o mesmo dado desde o formulário até a consulta ao banco e à tela recarregada. Para E6, inclua a URL pública no README e faça o teste em aba anônima.
