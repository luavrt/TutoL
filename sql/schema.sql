-- TutoL — esquema do banco (PostgreSQL / Neon)
-- Rode este arquivo inteiro no SQL Editor do Neon.

CREATE TABLE usuarios (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username         VARCHAR(30)  NOT NULL UNIQUE,
  email            VARCHAR(255) NOT NULL UNIQUE,
  senha_hash       TEXT         NOT NULL,
  email_verificado BOOLEAN      NOT NULL DEFAULT FALSE,
  google_sub       VARCHAR(64)  UNIQUE,
  criado_em        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE conversas (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id    BIGINT       NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, -- FK 1
  titulo        VARCHAR(80)  NOT NULL DEFAULT 'Nova conversa',
  assunto       VARCHAR(80),
  criado_em     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS geracoes_chat (
  conversa_id BIGINT NOT NULL REFERENCES conversas(id) ON DELETE CASCADE,
  id UUID NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('ativa', 'cancelada', 'concluida')),
  PRIMARY KEY (conversa_id, id)
);

CREATE TABLE mensagens (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conversa_id BIGINT      NOT NULL REFERENCES conversas(id) ON DELETE CASCADE, -- FK 2
  papel       VARCHAR(10) NOT NULL CHECK (papel IN ('user', 'assistant')),
  conteudo    TEXT        NOT NULL,
  provedor    VARCHAR(20),               -- 'groq' ou 'gemini' (quem respondeu)
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- Registros de desempenho acadêmico
CREATE TABLE IF NOT EXISTS desempenho (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  usuario_id BIGINT NOT NULL
    REFERENCES usuarios(id) ON DELETE CASCADE,

  materia VARCHAR(80) NOT NULL
    CHECK (LENGTH(TRIM(materia)) > 0),

  horas_estudadas NUMERIC(7,2) NOT NULL
    CHECK (horas_estudadas >= 0),

  nota NUMERIC(4,2) NOT NULL
    CHECK (nota BETWEEN 0 AND 10),

  data_avaliacao DATE NOT NULL,

  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índice para consultas de desempenho por usuário e matéria
CREATE INDEX IF NOT EXISTS idx_desempenho_usuario_materia
ON desempenho (usuario_id, materia);

-- Índice composto para recuperação ordenada
-- das mensagens de uma conversa.
CREATE INDEX IF NOT EXISTS idx_mensagens_conversa
ON mensagens (conversa_id, id);