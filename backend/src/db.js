// Conexão com o Neon (PostgreSQL). Roda SOMENTE no servidor.
import { neon } from "@neondatabase/serverless";

let cliente;

// Uso: await sql`SELECT * FROM usuarios WHERE id = ${id}`
// Os valores ${...} viram parâmetros ($1, $2...), o que evita SQL injection.
export function sql(strings, ...valores) {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL não configurada");
  }
  cliente ??= neon(process.env.DATABASE_URL);
  return cliente(strings, ...valores);
}
