import { createContext, useContext, useEffect, useState } from "react";
import { api, guardarToken, lerToken } from "./api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [carregando, setCarregando] = useState(true);

  // Ao abrir o site, se existir token salvo, descobre quem é o usuário.
  useEffect(() => {
    if (!lerToken()) {
      setCarregando(false);
      return;
    }
    api("/api/auth/me")
      .then(setUsuario)
      .catch(() => guardarToken(null))
      .finally(() => setCarregando(false));
  }, []);

  function entrar({ token, usuario }) {
    guardarToken(token);
    setUsuario(usuario);
  }

  function sair() {
    guardarToken(null);
    setUsuario(null);
  }

  return (
    <AuthContext.Provider value={{ usuario, carregando, entrar, sair }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
