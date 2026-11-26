import { useState } from "react";
import { Link } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import { api } from "../api.js";
import { useAuth } from "../AuthContext.jsx";

// Lê o e-mail do token do Google só para MOSTRAR na tela.
// Quem de fato confia nele é o backend, que valida o token com o Google.
function emailDoToken(credential) {
  try {
    const parte = credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(parte)).email || "";
  } catch {
    return "";
  }
}

export default function Registrar() {
  const { entrar } = useAuth();
  const [credential, setCredential] = useState(null);
  const [username, setUsername] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    try {
      entrar(
        await api("/api/auth/registrar", {
          method: "POST",
          corpo: { username, senha, credential },
        })
      );
    } catch (err) {
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="auth">
      <form className="cartao" onSubmit={enviar}>
        <h1>Criar conta</h1>

        <p className="sub">1. Confirme seu e-mail com o Google</p>
        {credential ? (
          <p className="ok">✔ E-mail confirmado: <strong>{emailDoToken(credential)}</strong></p>
        ) : (
          <div className="google">
            <GoogleLogin onSuccess={(r) => { setCredential(r.credential); setErro(""); }}
              onError={() => setErro("Não foi possível confirmar com o Google.")} />
          </div>
        )}

        <p className="sub">2. Escolha usuário e senha</p>
        <label htmlFor="username">Usuário</label>
        <input id="username" value={username} onChange={(e) => setUsername(e.target.value)}
          autoComplete="username" minLength={3} maxLength={30} required />

        <label htmlFor="senha">Senha (mínimo 8 caracteres)</label>
        <input id="senha" type="password" value={senha} onChange={(e) => setSenha(e.target.value)}
          autoComplete="new-password" minLength={8} maxLength={72} required />

        {erro && <p className="erro" role="alert">{erro}</p>}

        <button className="botao" disabled={enviando || !credential}>
          {enviando ? "Criando…" : "Criar conta"}
        </button>

        <p className="rodape">Já tem conta? <Link to="/entrar">Entrar</Link></p>
      </form>
    </main>
  );
}
