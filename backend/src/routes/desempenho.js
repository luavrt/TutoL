import { Router } from "express";
import { sql } from "../db.js";
import { exigirLogin } from "../auth.js";
import {
  calcularRegressao,
  preverNota,
} from "../regressao.js";

const router = Router();

// Todas as rotas exigem autenticação.
router.use(exigirLogin);

// Validação dos dados recebidos.
function validarRegistro(body) {
  const materia = String(body?.materia ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("pt-BR");

  const horas = Number(body?.horas_estudadas);
  const nota = Number(body?.nota);

  const data = String(
    body?.data_avaliacao ?? ""
  ).trim();

  if (!materia || materia.length > 80) {
    throw new Error("Informe uma matéria válida.");
  }

  if (
    body?.horas_estudadas == null ||
    String(body.horas_estudadas).trim() === "" ||
    !Number.isFinite(horas) ||
    horas < 0 ||
    horas > 99999.99
  ) {
    throw new Error(
      "Informe uma quantidade válida de horas."
    );
  }

  if (
    body?.nota == null ||
    String(body.nota).trim() === "" ||
    !Number.isFinite(nota) ||
    nota < 0 ||
    nota > 10
  ) {
    throw new Error(
      "A nota deve estar entre 0 e 10."
    );
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
    throw new Error("Informe uma data válida.");
  }

  const dataConvertida = new Date(
    `${data}T00:00:00Z`
  );

  if (
    Number.isNaN(dataConvertida.getTime()) ||
    dataConvertida.toISOString().slice(0, 10) !== data ||
    data.startsWith("0000")
  ) {
    throw new Error("Informe uma data válida.");
  }

  return {
    materia,
    horas: Math.round(horas * 100) / 100,
    nota: Math.round(nota * 100) / 100,
    data,
  };
}

// Verifica se o identificador é válido.
function validarId(id) {
  return /^\d+$/.test(id) &&
    BigInt(id) > 0n &&
    BigInt(id) <= 9223372036854775807n;
}

// LISTAR REGISTROS
// GET /api/desempenho
router.get("/", async (req, res) => {
  try {
    const registros = await sql`
      SELECT
        id,
        materia,
        horas_estudadas,
        nota,
        data_avaliacao::text AS data_avaliacao,
        criado_em,
        atualizado_em
      FROM desempenho
      WHERE usuario_id = ${req.usuario.id}
      ORDER BY data_avaliacao DESC, id DESC
    `;

    res.json(registros);
  } catch (erro) {
    console.error("Erro ao listar desempenho:", erro);

    res.status(500).json({
      erro: "Não foi possível carregar os registros.",
    });
  }
});

// CADASTRAR REGISTRO
// POST /api/desempenho
router.post("/", async (req, res) => {
  let dados;

  try {
    dados = validarRegistro(req.body);
  } catch (erro) {
    return res.status(400).json({
      erro: erro.message,
    });
  }

  try {
    const [registro] = await sql`
      INSERT INTO desempenho (
        usuario_id,
        materia,
        horas_estudadas,
        nota,
        data_avaliacao
      )
      VALUES (
        ${req.usuario.id},
        ${dados.materia},
        ${dados.horas},
        ${dados.nota},
        ${dados.data}
      )
      RETURNING
        id,
        materia,
        horas_estudadas,
        nota,
        data_avaliacao::text AS data_avaliacao,
        criado_em,
        atualizado_em
    `;

    res.status(201).json(registro);
  } catch (erro) {
    console.error("Erro ao cadastrar desempenho:", erro);

    res.status(500).json({
      erro: "Não foi possível cadastrar o registro.",
    });
  }
});

// EDITAR REGISTRO
// PATCH /api/desempenho/:id
router.patch("/:id", async (req, res) => {
  const id = req.params.id;

  if (!validarId(id)) {
    return res.status(400).json({
      erro: "Identificador inválido.",
    });
  }

  let dados;

  try {
    dados = validarRegistro(req.body);
  } catch (erro) {
    return res.status(400).json({
      erro: erro.message,
    });
  }

  try {
    const [registro] = await sql`
      UPDATE desempenho
      SET
        materia = ${dados.materia},
        horas_estudadas = ${dados.horas},
        nota = ${dados.nota},
        data_avaliacao = ${dados.data},
        atualizado_em = NOW()
      WHERE id = ${id}
        AND usuario_id = ${req.usuario.id}
      RETURNING
        id,
        materia,
        horas_estudadas,
        nota,
        data_avaliacao::text AS data_avaliacao,
        criado_em,
        atualizado_em
    `;

    if (!registro) {
      return res.status(404).json({
        erro: "Registro não encontrado.",
      });
    }

    res.json(registro);
  } catch (erro) {
    console.error("Erro ao editar desempenho:", erro);

    res.status(500).json({
      erro: "Não foi possível editar o registro.",
    });
  }
});

// EXCLUIR REGISTRO
// DELETE /api/desempenho/:id
router.delete("/:id", async (req, res) => {
  const id = req.params.id;

  if (!validarId(id)) {
    return res.status(400).json({
      erro: "Identificador inválido.",
    });
  }

  try {
    const [registro] = await sql`
      DELETE FROM desempenho
      WHERE id = ${id}
        AND usuario_id = ${req.usuario.id}
      RETURNING id
    `;

    if (!registro) {
      return res.status(404).json({
        erro: "Registro não encontrado.",
      });
    }

    res.json({ ok: true });
  } catch (erro) {
    console.error("Erro ao excluir desempenho:", erro);

    res.status(500).json({
      erro: "Não foi possível excluir o registro.",
    });
  }
});


// ANÁLISE DE DESEMPENHO POR MATÉRIA
// GET /api/desempenho/analise?materia=matemática&horas=5

router.get("/analise", async (req, res) => {
  const materia = String(req.query.materia ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("pt-BR");

  const horas = req.query.horas;

  if (!materia || materia.length > 80) {
    return res.status(400).json({
      erro: "Informe uma matéria válida.",
    });
  }

  try {
    const registros = await sql`
      SELECT
        horas_estudadas,
        nota,
        data_avaliacao::text AS data_avaliacao
      FROM desempenho
      WHERE usuario_id = ${req.usuario.id}
        AND materia = ${materia}
      ORDER BY data_avaliacao, id
    `;

    const modelo = calcularRegressao(registros);

    let previsao = null;

    if (horas !== undefined) {
      previsao = preverNota(modelo, horas);
    }

    res.json({
      materia,
      registros,
      modelo,
      previsao,
    });
  } catch (erro) {
    console.error("Erro na análise:", erro);

    res.status(500).json({
      erro: "Não foi possível analisar o desempenho.",
    });
  }
});


export default router;
