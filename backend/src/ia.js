
import { GoogleGenAI } from "@google/genai";

const BASE = `Você é o TutoL, um tutor de IA que ajuda estudantes a aprender.

COMPORTAMENTO:
- Responda em português do Brasil.
- Utilize passos curtos e exemplos simples.
- Em exercícios, guie o raciocínio do estudante.
- Confira se a pessoa entendeu.
- Se não tiver certeza, diga isso.
- Nunca invente fontes.

FORMATAÇÃO:
- Utilize Markdown padrão.
- Use títulos, subtítulos e parágrafos organizados.
- Use negrito para conceitos importantes.
- Utilize listas numeradas para explicar procedimentos.
- Utilize tabelas Markdown para comparações.
- Nunca utilize HTML para formatar respostas.
- Nunca utilize tags <br> dentro de tabelas.
- Evite códigos extensos dentro de tabelas.
- Utilize blocos de código com a linguagem identificada.
- Para matemática inline, utilize $formula$.
- Para matemática em destaque, utilize $$formula$$.
- Escreva fórmulas utilizando LaTeX válido.
- Não coloque fórmulas matemáticas dentro de blocos de código.
- Não mostre raciocínio interno ou tags think.
- Priorize clareza, organização e legibilidade.`;

function instrucao(assunto) {
  return assunto
    ? `${BASE}\nAssunto desta conversa: ${assunto}. Mantenha o foco nele.`
    : BASE;
}

// Impede que tags think e seu conteúdo sejam enviados,
// inclusive quando aparecem divididos entre fragmentos.
function criarFiltroPensamento(enviar) {
  let buffer = "";
  let pensando = false;

  return {
    adicionar(fragmento) {
      buffer += fragmento;

      while (buffer.length) {
        const tag = pensando ? "</think>" : "<think>";
        const indice = buffer.toLowerCase().indexOf(tag);

        if (indice !== -1) {
          if (!pensando && indice > 0) {
            enviar(buffer.slice(0, indice));
          }

          buffer = buffer.slice(indice + tag.length);
          pensando = !pensando;
          continue;
        }

        // Preserva possíveis tags incompletas.
        let preservar = 0;

        for (
          let i = 1;
          i < tag.length && i <= buffer.length;
          i++
        ) {
          if (
            buffer.toLowerCase().endsWith(tag.slice(0, i))
          ) {
            preservar = i;
          }
        }

        const limite = buffer.length - preservar;

        if (!pensando && limite > 0) {
          enviar(buffer.slice(0, limite));
        }

        buffer = buffer.slice(limite);
        break;
      }
    },

    finalizar() {
      if (!pensando && buffer && !buffer.startsWith("<")) {
        enviar(buffer);
      }

      buffer = "";
    },
  };
}

// Streaming da Groq.
async function viaGroq(historico, assunto, onChunk, signal) {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY ausente");
  }

  const sinal = AbortSignal.any([
    signal,
    AbortSignal.timeout(90000),
  ]);

  const resposta = await fetch(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model:
          process.env.GROQ_MODEL || "openai/gpt-oss-120b",

        messages: [
          {
            role: "system",
            content: instrucao(assunto),
          },
          ...historico.map((m) => ({
            role: m.papel,
            content: m.conteudo,
          })),
        ],

        temperature: 0.6,
        stream: true,
      }),

      signal: sinal,
    }
  );

  if (!resposta.ok) {
    throw new Error(`Groq respondeu ${resposta.status}`);
  }

  if (!resposta.body) {
    throw new Error("Groq não devolveu um stream");
  }

  const reader = resposta.body.getReader();
  const decoder = new TextDecoder();

  let buffer = "";
  let terminou = false;

  try {
    while (!terminou) {
      sinal.throwIfAborted();

      const { done, value } = await reader.read();
      sinal.throwIfAborted();

      if (done) {
        buffer += decoder.decode();
        break;
      }

      buffer += decoder.decode(value, { stream: true });

      const linhas = buffer.split("\n");
      buffer = linhas.pop() || "";

      for (const linha of linhas) {
        if (!linha.startsWith("data:")) continue;

        const dados = linha.slice(5).trim();

        if (!dados) continue;

        if (dados === "[DONE]") {
          terminou = true;
          break;
        }

        const evento = JSON.parse(dados);

        if (evento.error) {
          throw new Error("Erro durante streaming da Groq");
        }

        const fragmento =
          evento.choices?.[0]?.delta?.content;

        if (fragmento) {
          onChunk(fragmento);
        }
      }
    }

    if (!terminou) {
      throw new Error("Streaming da Groq interrompido");
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

// Streaming do Gemini.
async function viaGemini(
  historico,
  assunto,
  onChunk,
  signal
) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY ausente");
  }

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
  });

  const contents = historico.map((m) => ({
    role: m.papel === "assistant" ? "model" : "user",
    parts: [{ text: m.conteudo }],
  }));

  const modelos = [
    process.env.GEMINI_MODEL || "gemini-3.8-flash",
    "gemini-3.5-flash-lite",
  ];

  let ultimoErro;

  for (const model of modelos) {
    signal.throwIfAborted();

    let iniciou = false;

    try {
      const stream = await ai.models.generateContentStream({
        model,
        contents,
        config: {
          systemInstruction: instrucao(assunto),
          abortSignal: signal,
        },
      });

      for await (const fragmento of stream) {
        signal.throwIfAborted();

        if (fragmento.text) {
          iniciou = true;
          onChunk(fragmento.text);
        }
      }

      signal.throwIfAborted();

      if (!iniciou) {
        throw new Error("Gemini devolveu resposta vazia");
      }

      return;
    } catch (erro) {
      if (signal.aborted || iniciou) throw erro;
      ultimoErro = erro;
    }
  }

  throw ultimoErro || new Error("Gemini indisponível");
}

// Função principal com streaming e fallback.
export async function responderComIA(
  historico,
  assunto,
  {
    onChunk = () => {},
    signal = new AbortController().signal,
  } = {}
) {
  const provedores = [
    { nome: "groq", executar: viaGroq },
    { nome: "gemini", executar: viaGemini },
  ];

  for (const provedor of provedores) {
    signal.throwIfAborted();

    let texto = "";

    const filtro = criarFiltroPensamento((fragmento) => {
  signal.throwIfAborted();

  if (!fragmento) return;

  texto += fragmento;
  onChunk(fragmento);
});

    try {
      await provedor.executar(
        historico,
        assunto,
        (fragmento) => filtro.adicionar(fragmento),
        signal
      );

      signal.throwIfAborted();

filtro.finalizar();

signal.throwIfAborted();

if (!texto.trim()) {
        throw new Error("Resposta vazia");
      }

      return {
        texto: texto.trim(),
        provedor: provedor.nome,
      };
    } catch (erro) {
      // Não mistura respostas de provedores diferentes.
      if (signal.aborted || texto.length > 0) {
        throw erro;
      }

      console.warn(
        `${provedor.nome} falhou:`,
        erro.message
      );
    }
  }

  throw new Error("Nenhum provedor de IA respondeu");
}
