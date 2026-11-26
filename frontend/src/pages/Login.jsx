import { useState } from "react";
import { Link } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import { api } from "../api.js";
import { useAuth } from "../AuthContext.jsx";

export default function Login() {
  const { entrar } = useAuth();
  const [username, setUsername] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    try {
      entrar(await api("/api/auth/login", { method: "POST", corpo: { username, senha } }));
    } catch (err) {
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  async function entrarComGoogle({ credential }) {
    setErro("");
    try {
      entrar(await api("/api/auth/google", { method: "POST", corpo: { credential } }));
    } catch (err) {
      setErro(err.message);
    }
  }

  return (
    <main className="auth">
      <form className="cartao" onSubmit={enviar}>
        <h1>TutoL 📚</h1>
        <p className="sub">Entre para continuar seus estudos.</p>

        <label htmlFor="username">Usuário</label>
        <input id="username" value={username} onChange={(e) => setUsername(e.target.value)}
          autoComplete="username" required />

        <label htmlFor="senha">Senha</label>
        <input id="senha" type="password" value={senha} onChange={(e) => setSenha(e.target.value)}
          autoComplete="current-password" required />

        {erro && <p className="erro" role="alert">{erro}</p>}

        <button className="botao" disabled={enviando}>
          {enviando ? "Entrando…" : "Entrar"}
        </button>

        <div className="ou">ou</div>
        <div className="google">
          <GoogleLogin onSuccess={entrarComGoogle}
            onError={() => setErro("Não foi possível entrar com o Google.")} />
        </div>

        <p className="rodape">Não tem conta? <Link to="/cadastrar">Cadastre-se</Link></p>
      </form>
    </main>
  );
}
