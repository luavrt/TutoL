// Conversas e mensagens. Todas as rotas exigem login e só enxergam dados do próprio usuário.
import { randomUUID } from "node:crypto";
import { Router } from "express";
import { sql } from "../db.js";
import { exigirLogin } from "../auth.js";
import { responderComIA } from "../ia.js";

const router = Router();
router.use(exigirLogin);

// Busca a conversa garantindo que ela pertence ao usuário logado.
async function buscarConversa(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ erro: "Identificador inválido." });
    return null;
  }
  const [conversa] = await sql`
    SELECT id, titulo, assunto FROM conversas
    WHERE id = ${id} AND usuario_id = ${req.usuario.id}`;
  if (!conversa) {
    res.status(404).json({ erro: "Conversa não encontrada." });
    return null;
  }
  return conversa;
}

// GET /api/conversas  (JOIN + agregação: conta as mensagens de cada conversa)
router.get("/", async (req, res) => {
  const dados = await sql`
    SELECT c.id, c.titulo, c.assunto, c.atualizado_em,
           COUNT(m.id)::int AS total_mensagens
    FROM conversas c
    LEFT JOIN mensagens m ON m.conversa_id = c.id
    WHERE c.usuario_id = ${req.usuario.id}
    GROUP BY c.id
    ORDER BY c.atualizado_em DESC
    LIMIT 100`;
  res.json(dados);
});
// POST /api/conversas/:id/mensagens

// POST /api/conversas — cria uma nova conversa.
router.post("/", async (req, res) => {
  const assunto = String(req.body?.assunto ?? "")
    .trim()
    .slice(0, 80);

  const titulo = assunto || "Nova conversa";

  try {
    const [nova] = await sql`
      INSERT INTO conversas (
        usuario_id,
        titulo,
        assunto
      )
      VALUES (
        ${req.usuario.id},
        ${titulo},
        ${assunto || null}
      )
      RETURNING
        id,
        titulo,
        assunto,
        criado_em,
        atualizado_em
    `;

    res.status(201).json({
      ...nova,
      total_mensagens: 0,
    });
  } catch (erro) {
    console.error("Erro ao criar conversa:", erro);

    res.status(500).json({
      erro: "Não foi possível criar a conversa.",
    });
  }
});


const uuidGeracao =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

router.post("/:id/geracoes/:geracaoId/cancelar", async (req, res) => {
  const { geracaoId } = req.params;

  if (!uuidGeracao.test(geracaoId)) {
    return res.status(400).json({ erro: "Identificador de geração inválido." });
  }

  const conversa = await buscarConversa(req, res);
  if (!conversa) return;

  const [cancelada] = await sql`
    INSERT INTO geracoes_chat (conversa_id, id, estado)
    VALUES (${conversa.id}, ${geracaoId}, 'cancelada')
    ON CONFLICT (conversa_id, id)
    DO UPDATE SET estado = 'cancelada'
    WHERE geracoes_chat.estado <> 'concluida'
    RETURNING id
  `;

  if (!cancelada) {
    return res.status(409).json({ erro: "A resposta já foi concluída." });
  }

  return res.status(204).end();
});

// POST /api/conversas/:id/mensagens
router.post("/:id/mensagens", async (req, res) => {
  const conteudo = String(
    req.body?.conteudo ?? ""
  ).trim();

  if (!conteudo) {
    return res.status(400).json({
      erro: "Digite uma mensagem.",
    });
  }

  if (conteudo.length > 4000) {
    return res.status(400).json({
      erro: "Mensagem muito longa.",
    });
  }

  const geracaoId = req.body?.geracaoId ?? randomUUID();
  if (typeof geracaoId !== "string" || !uuidGeracao.test(geracaoId)) {
    return res.status(400).json({ erro: "Identificador de geração inválido." });
  }

  const controller = new AbortController();

  function abortarSeDesconectado() {
    if (!res.writableFinished) controller.abort();
  }

  res.once("close", abortarSeDesconectado);
  req.on("error", (erro) => {
    if (erro.code === "ECONNRESET" || erro.message === "aborted") {
      abortarSeDesconectado();
    }
  });

  if (res.destroyed) return;

  const conversa = await buscarConversa(req, res);
  if (!conversa || controller.signal.aborted || res.destroyed) return;

  const anteriores = await sql`
    SELECT papel, conteudo FROM (
      SELECT id, papel, conteudo
      FROM mensagens
      WHERE conversa_id = ${conversa.id}
      ORDER BY id DESC
      LIMIT 20
    ) recentes
    ORDER BY id
  `;

  const historico = [
    ...anteriores,
    { papel: "user", conteudo },
  ];

  if (controller.signal.aborted || res.destroyed) return;

  // Configuração do SSE.
  res.status(200);

  res.setHeader(
    "Content-Type",
    "text/event-stream; charset=utf-8"
  );

  res.setHeader(
    "Cache-Control",
    "no-cache, no-transform"
  );

  res.setHeader("X-Accel-Buffering", "no");

  res.flushHeaders();

  function emitir(tipo, dados = {}) {
    if (
      res.destroyed ||
      res.writableEnded ||
      controller.signal.aborted
    ) {
      return;
    }

    res.write(
      `data: ${JSON.stringify({ tipo, ...dados })}\n\n`
    );
  }

  // Mantém a conexão ativa.
  const heartbeat = setInterval(() => {
    if (!res.destroyed && !res.writableEnded) {
      res.write(": heartbeat\n\n");
    }
  }, 15000);

  let timerCancelamento;

  async function estadoDaGeracao() {
    const [geracao] = await sql`
      SELECT estado FROM geracoes_chat
      WHERE conversa_id = ${conversa.id} AND id = ${geracaoId}
    `;
    return geracao?.estado;
  }

  async function verificarCancelamento() {
    if (controller.signal.aborted || res.writableEnded) return;

    try {
      const estado = await estadoDaGeracao();
      if (controller.signal.aborted || res.writableEnded) return;

      if (estado === "cancelada") {
        emitir("cancelada");
        controller.abort();
      } else if (estado === "ativa") {
        timerCancelamento = setTimeout(verificarCancelamento, 1000);
      }
    } catch {
      emitir("erro", { mensagem: "Falha ao verificar o cancelamento." });
      controller.abort();
    }
  }

  try {
    const [registrada] = await sql`
      INSERT INTO geracoes_chat (conversa_id, id, estado)
      VALUES (${conversa.id}, ${geracaoId}, 'ativa')
      ON CONFLICT (conversa_id, id) DO NOTHING
      RETURNING id
    `;

    controller.signal.throwIfAborted();

    if (!registrada) {
      if ((await estadoDaGeracao()) === "cancelada") {
        emitir("cancelada");
      } else {
        emitir("erro", { mensagem: "Este envio já foi registrado." });
      }
      return;
    }

    timerCancelamento = setTimeout(verificarCancelamento, 1000);
    emitir("inicio");

    const resposta = await responderComIA(
      historico,
      conversa.assunto,
      {
        signal: controller.signal,

        onChunk(fragmento) {
          emitir("fragmento", {
            texto: fragmento,
          });
        },
      }
    );

    // Não salva uma geração cancelada.
    controller.signal.throwIfAborted();

    const [resultado] = await sql`
      WITH finalizada AS (
        UPDATE geracoes_chat SET estado = 'concluida'
        WHERE conversa_id = ${conversa.id}
          AND id = ${geracaoId}
          AND estado = 'ativa'
        RETURNING conversa_id
      ), mensagens_salvas AS (
        INSERT INTO mensagens (conversa_id, papel, conteudo, provedor)
        SELECT f.conversa_id, v.papel, v.conteudo, v.provedor
        FROM finalizada f
        CROSS JOIN (VALUES
          (1, 'user', ${conteudo}::text, NULL::text),
          (2, 'assistant', ${resposta.texto}::text, ${resposta.provedor}::text)
        ) AS v(ordem, papel, conteudo, provedor)
        ORDER BY v.ordem
        RETURNING id::text AS id, papel, conteudo, provedor, criado_em
      ), conversa_atualizada AS (
        UPDATE conversas c
        SET titulo = CASE
              WHEN c.titulo = 'Nova conversa' THEN ${conteudo.slice(0, 50)}
              ELSE c.titulo
            END,
            atualizado_em = NOW()
        FROM finalizada f
        WHERE c.id = f.conversa_id
        RETURNING c.titulo
      )
      SELECT row_to_json(u) AS usuario,
             row_to_json(a) AS assistente,
             c.titulo
      FROM conversa_atualizada c
      CROSS JOIN mensagens_salvas u
      CROSS JOIN mensagens_salvas a
      WHERE u.papel = 'user' AND a.papel = 'assistant'
    `;

    if (!resultado) {
      emitir("cancelada");
      controller.abort();
      return;
    }

    emitir("fim", resultado);
  } catch (erro) {
    if (!controller.signal.aborted) {
      console.error("Erro no streaming:", erro.message);

      emitir("erro", {
        mensagem:
          "Não foi possível concluir a resposta. Tente novamente.",
      });
    }
  } finally {
    clearTimeout(timerCancelamento);
    clearInterval(heartbeat);

    if (!res.destroyed && !res.writableEnded) {
      res.end();
    }
  }
});


// PATCH /api/conversas/:id  { titulo }
router.patch("/:id", async (req, res) => {
  const conversa = await buscarConversa(req, res);
  if (!conversa) return;

  const titulo = String(req.body?.titulo ?? "").trim().slice(0, 80);
  if (!titulo) return res.status(400).json({ erro: "Informe um título." });

  const [atualizada] = await sql`
    UPDATE conversas SET titulo = ${titulo}
    WHERE id = ${conversa.id} AND usuario_id = ${req.usuario.id}
    RETURNING id, titulo`;
  res.json(atualizada);
});

// DELETE /api/conversas/:id  (apaga também as mensagens, por causa do ON DELETE CASCADE)
router.delete("/:id", async (req, res) => {
  const conversa = await buscarConversa(req, res);
  if (!conversa) return;
  await sql`DELETE FROM conversas WHERE id = ${conversa.id} AND usuario_id = ${req.usuario.id}`;
  res.json({ ok: true });
});

// GET /api/conversas/:id/mensagens
router.get("/:id/mensagens", async (req, res) => {
  const conversa = await buscarConversa(req, res);
  if (!conversa) return;
  const mensagens = await sql`
    SELECT id, papel, conteudo, provedor, criado_em
    FROM mensagens WHERE conversa_id = ${conversa.id}
    ORDER BY id`;
  res.json(mensagens);
});

export default router;
