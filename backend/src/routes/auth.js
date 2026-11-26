// Cadastro, login e verificação de e-mail com Google.
import { Router } from "express";
import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import { sql } from "../db.js";
import { assinarToken, exigirLogin } from "../auth.js";

const router = Router();
const REGEX_USUARIO = /^[a-zA-Z0-9_]{3,30}$/;

// Valida o "credential" (ID token) gerado pelo botão do Google no navegador.
// O e-mail vem do token verificado pelo Google, nunca digitado pelo cliente.
async function verificarGoogle(credential) {
  if (!process.env.GOOGLE_CLIENT_ID) {
    throw new Error("GOOGLE_CLIENT_ID não configurado");
  }
  const cliente = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
  const ticket = await cliente.verifyIdToken({
    idToken: credential,
    audience: process.env.GOOGLE_CLIENT_ID,
  });
  const dados = ticket.getPayload();
  if (!dados?.email || !dados.email_verified) return null;
  return { email: dados.email.toLowerCase(), sub: dados.sub };
}

// POST /api/auth/registrar  { username, senha, credential }
router.post("/registrar", async (req, res) => {
  const username = String(req.body?.username ?? "").trim();
  const senha = String(req.body?.senha ?? "");
  const credential = req.body?.credential;

  if (!REGEX_USUARIO.test(username)) {
    return res.status(400).json({
      erro: "Usuário: 3 a 30 caracteres, só letras, números e _.",
    });
  }
  if (senha.length < 8 || senha.length > 72) {
    return res.status(400).json({ erro: "A senha deve ter de 8 a 72 caracteres." });
  }
  if (!credential) {
    return res.status(400).json({ erro: "Confirme seu e-mail com o Google primeiro." });
  }

  let google = null;
  try {
    google = await verificarGoogle(credential);
  } catch (erro) {
    console.warn("Falha ao validar Google:", erro.message);
  }
  if (!google) {
    return res.status(401).json({
      erro: "Não foi possível confirmar seu e-mail com o Google. Tente de novo.",
    });
  }

  try {
    const existentes = await sql`
      SELECT username FROM usuarios
      WHERE username = ${username} OR email = ${google.email}`;
    if (existentes.length) {
      const nomeRepetido = existentes.some((u) => u.username === username);
      return res.status(409).json({
        erro: nomeRepetido
          ? "Esse nome de usuário já está em uso."
          : "Esse e-mail já possui uma conta.",
      });
    }

    const hash = await bcrypt.hash(senha, 10);
    const [usuario] = await sql`
      INSERT INTO usuarios (username, email, senha_hash, email_verificado, google_sub)
      VALUES (${username}, ${google.email}, ${hash}, TRUE, ${google.sub})
      RETURNING id, username, email`;

    res.status(201).json({ token: assinarToken(usuario), usuario });
  } catch (erro) {
    if (erro.code === "23505") {
      return res.status(409).json({ erro: "Usuário ou e-mail já cadastrado." });
    }
    throw erro;
  }
});

// POST /api/auth/login  { username, senha }
router.post("/login", async (req, res) => {
  const username = String(req.body?.username ?? "").trim();
  const senha = String(req.body?.senha ?? "");

  if (!username || !senha) {
    return res.status(400).json({ erro: "Informe usuário e senha." });
  }

  const [usuario] = await sql`
    SELECT id, username, email, senha_hash FROM usuarios WHERE username = ${username}`;

  const confere = usuario && (await bcrypt.compare(senha, usuario.senha_hash));
  if (!confere) {
    return res.status(401).json({ erro: "Usuário ou senha incorretos." });
  }

  const { senha_hash, ...publico } = usuario;
  res.json({ token: assinarToken(publico), usuario: publico });
});

// POST /api/auth/google  { credential }  -> entra com Google (conta já cadastrada)
router.post("/google", async (req, res) => {
  let google = null;
  try {
    google = await verificarGoogle(req.body?.credential);
  } catch (erro) {
    console.warn("Falha ao validar Google:", erro.message);
  }
  if (!google) {
    return res.status(401).json({ erro: "Não foi possível validar o login do Google." });
  }

  const [usuario] = await sql`
    SELECT id, username, email FROM usuarios
    WHERE google_sub = ${google.sub} OR email = ${google.email}
    LIMIT 1`;

  if (!usuario) {
    return res.status(404).json({
      erro: "Nenhuma conta com esse e-mail. Cadastre-se primeiro.",
    });
  }

  res.json({ token: assinarToken(usuario), usuario });
});

// GET /api/auth/me  -> quem está logado
router.get("/me", exigirLogin, async (req, res) => {
  const [usuario] = await sql`
    SELECT id, username, email FROM usuarios WHERE id = ${req.usuario.id}`;
  if (!usuario) return res.status(401).json({ erro: "Conta não encontrada." });
  res.json(usuario);
});

export default router;
