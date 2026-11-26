
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./AuthContext.jsx";
import Login from "./pages/Login.jsx";
import Registrar from "./pages/Registrar.jsx";
import Chat from "./pages/Chat.jsx";

// Rota privada: sem login, manda para /entrar.
function Privada({ children }) {
  const { usuario, carregando } = useAuth();

  if (carregando) {
    return <p className="centro">Carregando…</p>;
  }

  return usuario
    ? children
    : <Navigate to="/entrar" replace />;
}

// Rota pública: quem já está logado vai direto para o chat.
function Publica({ children }) {
  const { usuario, carregando } = useAuth();

  if (carregando) {
    return <p className="centro">Carregando…</p>;
  }

  return usuario
    ? <Navigate to="/" replace />
    : children;
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <Privada>
            <Chat />
          </Privada>
        }
      />

      <Route
        path="/desempenho"
        element={
          <Privada>
            <Chat />
          </Privada>
        }
      />

      <Route
        path="/entrar"
        element={
          <Publica>
            <Login />
          </Publica>
        }
      />

      <Route
        path="/cadastrar"
        element={
          <Publica>
            <Registrar />
          </Publica>
        }
      />

      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />
    </Routes>
  );
}
