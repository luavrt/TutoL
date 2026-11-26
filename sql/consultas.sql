-- Consulta 1 (JOIN + agregação): conversas do usuário com total de mensagens.
-- É a mesma consulta usada pela rota GET /api/conversas.
SELECT c.id, c.titulo, c.atualizado_em, COUNT(m.id) AS total_mensagens
FROM conversas c
LEFT JOIN mensagens m ON m.conversa_id = c.id
WHERE c.usuario_id = (SELECT id FROM usuarios WHERE username = 'demo')
GROUP BY c.id
ORDER BY c.atualizado_em DESC;

-- Consulta 2 (filtro + agregação): quantas respostas cada provedor de IA deu.
SELECT provedor, COUNT(*) AS total
FROM mensagens
WHERE papel = 'assistant'
GROUP BY provedor
ORDER BY total DESC;

-- ÍNDICE: o chat busca as mensagens de UMA conversa o tempo todo.
-- 1) ANTES (anote/capture o plano: provavelmente "Seq Scan on mensagens")
EXPLAIN ANALYZE
SELECT id, papel, conteudo FROM mensagens WHERE conversa_id = 8 ORDER BY id; --o ID 8 corresponde à conversa fictícia utilizada no experimento e poderá variar em outras instalações.

-- 2) Cria o índice
CREATE INDEX IF NOT EXISTS idx_mensagens_conversa
ON mensagens (conversa_id, id);

-- 3) DEPOIS (compare: pode virar "Index Scan"/"Bitmap Index Scan")
EXPLAIN ANALYZE
SELECT id, papel, conteudo FROM mensagens WHERE conversa_id = 8 ORDER BY id;

-- Se o plano não mudar ou o ganho for pequeno, explique isso com honestidade:
-- em tabela pequena o PostgreSQL pode preferir leitura sequencial.


-- Consulta 3: indicadores de desempenho por matéria.
SELECT
    materia,
    COUNT(*) AS total_avaliacoes,
    SUM(horas_estudadas) AS total_horas,
    ROUND(AVG(nota), 2) AS media_notas,
    MAX(nota) AS maior_nota,
    MIN(nota) AS menor_nota
FROM desempenho
WHERE usuario_id = (
    SELECT id FROM usuarios WHERE username = 'demo'
)
GROUP BY materia
ORDER BY materia;


-- Consulta 4: JOIN entre usuários e desempenho.
SELECT
    u.username,
    d.materia,
    d.horas_estudadas,
    d.nota,
    d.data_avaliacao
FROM usuarios u
INNER JOIN desempenho d
    ON d.usuario_id = u.id
WHERE u.username = 'demo'
ORDER BY d.materia, d.data_avaliacao DESC;
