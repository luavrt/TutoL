import "dotenv/config";
import express from "express";
import cors from "cors";
import { sql } from "./db.js";
import authRoutes from "./routes/auth.js";
import conversasRoutes from "./routes/conversas.js";
import desempenhoRoutes from "./routes/desempenho.js";

const app = express();

// Origens do frontend autorizadas a chamar esta API (separadas por vírgula).
const origens = (process.env.FRONTEND_URL || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(cors({ origin: origens }));
app.use(express.json({ limit: "50kb" }));

app.get("/", (req, res) => res.json({ app: "TutoL API", ok: true }));

// Teste rápido de produção: abre /api/saude no navegador.
app.get("/api/saude", async (req, res) => {
  try {
    await sql`SELECT 1`;
    res.json({ ok: true, banco: true });
  } catch {
    res.status(503).json({ ok: false, banco: false });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/conversas", conversasRoutes);
app.use("/api/desempenho", desempenhoRoutes);

app.use((req, res) => res.status(404).json({ erro: "Rota não encontrada." }));

// Qualquer erro inesperado (ex.: banco fora do ar) cai aqui.
app.use((erro, req, res, next) => {
  console.error(erro);
  res.status(500).json({ erro: "Erro interno do servidor. Tente novamente." });
});

export default app;
