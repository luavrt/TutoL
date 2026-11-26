// Geração e verificação do token de sessão (JWT).
import jwt from "jsonwebtoken";

export function assinarToken(usuario) {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET não configurado");
  return jwt.sign(
    { sub: String(usuario.id), username: usuario.username },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

// Middleware: bloqueia rotas privadas quando não há login válido.
export function exigirLogin(req, res, next) {
  const cabecalho = req.headers.authorization || "";
  const token = cabecalho.startsWith("Bearer ") ? cabecalho.slice(7) : null;

  if (!token) {
    return res.status(401).json({ erro: "Faça login para continuar." });
  }

  try {
    const dados = jwt.verify(token, process.env.JWT_SECRET);
    req.usuario = { id: Number(dados.sub), username: dados.username };
    next();
  } catch {
    res.status(401).json({ erro: "Sessão expirada. Entre novamente." });
  }
}
