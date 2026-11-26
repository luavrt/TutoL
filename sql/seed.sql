-- Dados FICTÍCIOS para demonstração. Senha do usuário demo: demo12345
INSERT INTO usuarios (username, email, senha_hash, email_verificado)
VALUES ('demo', 'demo@exemplo.com',
        '$2b$10$1zw9xB48/5Dw/bMhXX9PHeQmT7inF0XSF.H8forOUEb1zpfKkiEu2', TRUE);

INSERT INTO conversas (usuario_id, titulo, assunto)
SELECT u.id, t.titulo, t.assunto
FROM usuarios u,
     (VALUES ('Cálculo 1', 'Cálculo 1'),
             ('Inglês', 'Inglês'),
             ('Banco de Dados', 'Banco de Dados')) AS t(titulo, assunto)
WHERE u.username = 'demo';

-- 3.000 mensagens fictícias, só para o EXPLAIN ter volume para analisar.
INSERT INTO mensagens (conversa_id, papel, conteudo, provedor)
SELECT c.id,
       CASE WHEN g % 2 = 1 THEN 'user' ELSE 'assistant' END,
       'Mensagem de teste número ' || g,
       CASE WHEN g % 2 = 0 THEN 'groq' END
FROM conversas c, generate_series(1, 1000) AS g
WHERE c.usuario_id = (SELECT id FROM usuarios WHERE username = 'demo');


-- Avaliações fictícias para demonstração
-- da área Meu desempenho.

INSERT INTO desempenho (
    usuario_id,
    materia,
    horas_estudadas,
    nota,
    data_avaliacao
)
SELECT
    u.id,
    d.materia,
    d.horas,
    d.nota,
    d.data_avaliacao
FROM usuarios u
CROSS JOIN (
    VALUES
        ('matemática', 2, 5.0, DATE '2026-11-01'),
        ('matemática', 3, 6.0, DATE '2026-11-05'),
        ('matemática', 4, 7.5, DATE '2026-11-10'),
        ('matemática', 5, 8.0, DATE '2026-11-15'),
        ('matemática', 6, 9.5, DATE '2026-11-20'),

        ('história', 1, 5.0, DATE '2026-11-01'),
        ('história', 2, 6.5, DATE '2026-11-05'),
        ('história', 3, 7.0, DATE '2026-11-10'),
        ('história', 4, 8.0, DATE '2026-11-15'),
        ('história', 5, 9.0, DATE '2026-11-20')
) AS d(materia, horas, nota, data_avaliacao)
WHERE u.username = 'demo'
AND NOT EXISTS (
    SELECT 1
    FROM desempenho existente
    WHERE existente.usuario_id = u.id
      AND existente.materia = d.materia
      AND existente.data_avaliacao = d.data_avaliacao
);
