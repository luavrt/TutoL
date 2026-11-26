// Único lugar que fala com o backend. O token fica guardado no navegador.
const BASE = (
  import.meta.env.VITE_API_URL ||
  "http://localhost:3000"
).replace(/\/$/, "");

const CHAVE_TOKEN = "tutol_token";

export function lerToken() {
  try {
    return localStorage.getItem(CHAVE_TOKEN);
  } catch {
    return null;
  }
}

export function guardarToken(token) {
  try {
    if (token) localStorage.setItem(CHAVE_TOKEN, token);
    else localStorage.removeItem(CHAVE_TOKEN);
  } catch {
    /* navegador bloqueou o armazenamento: segue sem salvar */
  }
}


export async function api(
  caminho,
  { method = "GET", corpo, signal } = {}
) {
  const headers = {};

  if (corpo) {
    headers["Content-Type"] = "application/json";
  }

  const token = lerToken();

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let resposta;

  try {
    resposta = await fetch(`${BASE}${caminho}`, {
      method,
      headers,
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal,
    });
  } catch (erro) {
    if (signal?.aborted) throw erro;

    console.error("Erro de conexão:", erro);

    throw new Error(
      "Não foi possível conectar ao servidor."
    );
  }

  const dados = await resposta.json().catch(() => null);

  if (!resposta.ok) {
    const erro = new Error(
      dados?.erro || "Algo deu errado. Tente novamente."
    );

    erro.status = resposta.status;

    throw erro;
  }

  return dados;
}


export function cancelarGeracao(conversaId, geracaoId) {
  return api(`/api/conversas/${conversaId}/geracoes/${geracaoId}/cancelar`, {
    method: "POST",
  });
}

export async function apiStream(
  caminho,
  { corpo, onChunk, signal } = {}
) {
  const headers = {
    "Content-Type": "application/json",
    Accept: "text/event-stream",
  };

  const token = lerToken();

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let resposta;

  try {
    resposta = await fetch(`${BASE}${caminho}`, {
      method: "POST",
      headers,
      body: JSON.stringify(corpo),
      signal,
    });
  } catch (erro) {
    if (signal?.aborted) throw erro;

    throw new Error(
      "Não foi possível conectar ao servidor."
    );
  }

  if (!resposta.ok) {
    const dados = await resposta
      .json()
      .catch(() => null);

    const erro = new Error(
      dados?.erro || "Erro ao iniciar a resposta."
    );

    erro.status = resposta.status;

    throw erro;
  }

  const tipoConteudo =
    resposta.headers.get("content-type") || "";

  if (
    !resposta.body ||
    !tipoConteudo.includes("text/event-stream")
  ) {
    throw new Error(
      "O servidor não devolveu uma resposta em streaming."
    );
  }

  const reader = resposta.body.getReader();
  const decoder = new TextDecoder();

  let buffer = "";
  let resultado = null;

  function processarEvento(bloco) {
    const dados = bloco
      .split(/\r?\n/)
      .filter((linha) => linha.startsWith("data:"))
      .map((linha) => linha.slice(5).trimStart())
      .join("\n");

    // Ignora comentários e heartbeats do servidor.
    if (!dados) return;

    let evento;

    try {
      evento = JSON.parse(dados);
    } catch {
      throw new Error(
        "O servidor enviou uma resposta inválida."
      );
    }

    signal?.throwIfAborted();

    switch (evento.tipo) {
      case "inicio":
        break;

      case "fragmento":
        if (typeof evento.texto === "string") {
          onChunk?.(evento.texto);
        }
        break;

      case "fim":
        if (!evento.usuario || !evento.assistente) {
          throw new Error(
            "A resposta final do servidor está incompleta."
          );
        }

        resultado = evento;
        break;

      case "cancelada":
        throw new DOMException("Geração interrompida.", "AbortError");

      case "erro":
        throw new Error(
          evento.mensagem ||
            "Não foi possível concluir a resposta."
        );

      default:
        break;
    }
  }

  function processarBuffer() {
    let separador;

    while (
      (separador = /\r?\n\r?\n/.exec(buffer)) !== null
    ) {
      const bloco = buffer.slice(
        0,
        separador.index
      );

      buffer = buffer.slice(
        separador.index + separador[0].length
      );

      processarEvento(bloco);

      if (resultado) return;
    }
  }

  try {
    while (!resultado) {
      signal?.throwIfAborted();

      const { done, value } = await reader.read();

      signal?.throwIfAborted();

      if (done) {
        buffer += decoder.decode();

        processarBuffer();

        if (!resultado && buffer.trim()) {
          processarEvento(buffer);
        }

        break;
      }

      buffer += decoder.decode(value, {
        stream: true,
      });

      processarBuffer();
    }

    signal?.throwIfAborted();

    if (!resultado) {
      throw new Error(
        "A conexão foi interrompida antes da conclusão."
      );
    }

    return resultado;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

