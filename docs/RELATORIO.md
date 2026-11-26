# TutoL — Relatório técnico

**Projeto Integrador de Desenvolvimento Web para IA e Banco de Dados**  
**Apresentação:** Luany Vitoria Nunes Ferreira  
**Prazo do edital:** 4 de dezembro de 2026

O edital prevê grupos de três integrantes. A apresentação está planejada para uma pessoa e depende de confirmação dos docentes sobre o formato individual e o critério de colaboração no GitHub.

## Problema, público e escopo

Estudantes precisam recuperar explicações anteriores e acompanhar o estudo por matéria. O TutoL oferece conversas organizadas por assunto com histórico persistente e um painel para registrar avaliações. O fluxo central vai da autenticação à criação de uma conversa, à resposta em streaming e à consulta posterior do histórico. **Meu desempenho** permite conferir um segundo fluxo completo de cadastro, consulta, edição e exclusão.

## Fluxo e arquitetura

O esquema de telas abaixo foi reconstruído a partir da aplicação atual.

```mermaid
flowchart LR
    A["Entrar ou cadastrar"] --> B["Tutor IA · lista de conversas, histórico e campo de mensagem"]
    B --> C["Nova conversa por assunto"]
    C --> D["Enviar dúvida · acompanhar resposta ou parar geração"]
    D --> B
    B <--> E["Meu desempenho · filtro, formulário, indicadores e registros"]
```

1. O React chama a API Express por HTTP. As rotas privadas autentificam a sessão e restringem a consulta aos registros do usuário.
2. A API valida os campos e executa consultas parametrizadas no PostgreSQL do Neon.
3. No chat, o backend combina o assunto da conversa com o histórico recente e consulta a Groq. Se ocorrer falha antes da transmissão de texto, o Gemini pode ser acionado. Os fragmentos chegam ao navegador por SSE.
4. Ao concluir, a API grava as mensagens e atualiza a conversa. Se o cancelamento for registrado primeiro, a resposta é descartada. O status é compartilhado no Postgres para que o cancelamento funcione entre instâncias da API.

Mais detalhes em [rotas do backend](../backend/src/routes/) e [integração de IA](../backend/src/ia.js).

## Modelo relacional

```mermaid
erDiagram
    USUARIOS ||--o{ CONVERSAS : possui
    CONVERSAS ||--o{ MENSAGENS : contém
    CONVERSAS ||--o{ GERACOES_CHAT : acompanha
    USUARIOS ||--o{ DESEMPENHO : registra

    USUARIOS {
        bigint id PK
        varchar username
    }
    CONVERSAS {
        bigint id PK
        bigint usuario_id FK
        varchar titulo
        varchar assunto
    }
    MENSAGENS {
        bigint id PK
        bigint conversa_id FK
        varchar papel
        text conteudo
        varchar provedor
    }
    GERACOES_CHAT {
        bigint conversa_id PK, FK
        uuid id PK
        text estado
    }
    DESEMPENHO {
        bigint id PK
        bigint usuario_id FK
        varchar materia
        numeric horas_estudadas
        numeric nota
        date data_avaliacao
    }
```

A chave composta de `geracoes_chat` identifica a geração dentro da conversa. Restrições `CHECK` preservam os papéis das mensagens e os estados da geração, além dos limites aplicáveis aos registros de desempenho. O [schema completo](../sql/schema.sql) contém as restrições e os índices, e o [seed](../sql/seed.sql) fornece dados fictícios para demonstração.

## Consultas e análise do índice

- **Consulta 1, JOIN e agregação.** Conta as mensagens por conversa. O `LEFT JOIN` inclui conversas sem mensagens e a contagem usa o identificador da mensagem para que elas apareçam com zero.
- **Consulta 2, filtro e agregação.** Considera apenas mensagens do assistente e conta as respostas de cada provedor.
- **Índice composto.** `idx_mensagens_conversa` usa `(conversa_id, id)` porque o histórico filtra pela conversa e ordena as mensagens pelo identificador. Na captura anterior, o Postgres fez `Seq Scan` e `Sort`. Na posterior, fez `Index Scan` com o índice composto, sem um nó separado de ordenação. O resultado descreve a consulta e a amostra testadas.

Para reproduzir a comparação, use uma base de testes com dados fictícios. O schema de instalação já cria o índice, então a primeira medição deve ser feita em uma cópia de teste onde ele ainda não exista. Em seguida, crie o índice e repita a mesma consulta para o mesmo identificador. Confira as [consultas SQL](../sql/consultas.sql) e as [capturas E3 e E4](evidencias/README.md).

## Uso da IA e limites

O tutor auxilia em dúvidas de estudo e retoma o assunto e o contexto recente da conversa. Uma entrada de demonstração apropriada é “Como resolvo 2x + 3 = 11? Explique uma etapa por vez”. Registre a resposta obtida na interface como E5. O benefício a mostrar é o estudante conseguir acompanhar e revisar cada etapa. A interface orienta a conferir resultados importantes. O botão **Parar** interrompe o fluxo do TutoL, e o provedor remoto ainda pode continuar processando a requisição já iniciada.

O painel pode estimar uma nota com regressão linear quando há dados suficientes. A projeção depende do histórico disponível e não estabelece uma relação de causa entre horas de estudo e nota.

## Validações e evidências

O build Vite foi executado em memória com o carregamento de arquivos de ambiente desabilitado. Dez arquivos JavaScript do backend passaram pela checagem de sintaxe. A lógica do cancelamento também foi exercitada anteriormente com integrações simuladas para cancelamento antecipado, durante o streaming, na gravação e após a conclusão.

O [índice de evidências E1–E6](evidencias/README.md) descreve as capturas presentes e identifica o que deve ser produzido no GitHub e no endereço publicado.

## Roteiro da defesa individual

| Tempo | Demonstração |
| --- | --- |
| 0:00–1:00 | Apresentar Luany Vitoria Nunes Ferreira, o público estudantil e o objetivo do TutoL. |
| 1:00–3:30 | Abrir a aplicação publicada, cadastrar ou editar uma avaliação fictícia, recarregar e conferir o registro. Mostrar o caminho React → API → Postgres → tela. |
| 3:30–5:00 | Enviar uma dúvida ao tutor, explicar o contexto enviado, conferir a resposta e mostrar o botão Parar em um segundo envio. |
| 5:00–6:30 | Mostrar o diagrama, três entidades do fluxo principal, as duas FKs correspondentes, a consulta com JOIN e as capturas do EXPLAIN. |
| 6:30–8:00 | Mostrar GitHub, a organização do repositório, a publicação e as evidências E1–E6. |
| 8:00–9:00 | Reservar tempo para perguntas sobre persistência, validação, IA e limites. |

## Publicação e submissão

- [ ] Confirmar com os docentes a apresentação individual e como será avaliado o requisito de colaboração.
- [ ] Inicializar o Git, criar um único repositório com `frontend/`, `backend/`, `sql/` e `docs/` e disponibilizar o acesso aos docentes. Produzir E1 com o histórico real de commits.
- [ ] Conferir os exemplos de configuração sem valores privados e verificar, antes do primeiro commit, que somente os arquivos planejados serão versionados.
- [ ] Preparar o banco de produção. Se já estiver instalado, confira os objetos existentes e aplique apenas o DDL que faltar, incluindo `geracoes_chat` para o cancelamento.
- [ ] Importar o mesmo repositório na Vercel como dois projetos, com diretórios raiz `backend` e `frontend`. Configurar as variáveis de cada projeto, as origens públicas e o OAuth. Verificar `/api/saude` no backend publicado.
- [ ] Registrar no README as URLs efetivas de GitHub, frontend e API. Testar em aba anônima, com dados fictícios, o CRUD, a recarga, a pergunta ao tutor, o botão Parar e a navegação por teclado em desktop e celular.
- [ ] Completar E2 e E6 com a validação no endereço público. Capturar E5 na interface com entrada e saída reais. Conferir as legendas, inserir no relatório os arquivos coletados e ensaiar a defesa.
