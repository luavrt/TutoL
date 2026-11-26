import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { api, apiStream, cancelarGeracao } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { useNavigate, useLocation } from "react-router-dom";
import Desempenho from "./Desempenho.jsx";


function BlocoCodigo({ children }) {
  const [copiado, setCopiado] = useState(false);

  const codigo = String(children?.props?.children ?? "");

  async function copiarCodigo() {
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <div className="bloco-codigo">
      <button
        type="button"
        className="copiar-codigo"
        onClick={copiarCodigo}
        aria-label="Copiar código"
      >
        {copiado ? "✓ Copiado" : "Copiar código"}
      </button>

      <pre>{children}</pre>
    </div>
  );
}

function formatarMarkdown(conteudo) {
  if (!conteudo) return "";

  // Preserva blocos de código e código inline.
  return conteudo
    .split(/(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]*`)/g)
    .map((trecho, indice) => {
      if (indice % 2 !== 0) return trecho;

      return trecho
        .replace(/\\\[([\s\S]*?)\\\]/g, (_, formula) => {
          return "\n\n$$\n" + formula.trim() + "\n$$\n\n";
        })
        .replace(/\\\(([\s\S]*?)\\\)/g, (_, formula) => {
          return "$" + formula.trim() + "$";
        });
    })
    .join("");
}

function MensagemIA({
  conteudo,
  gerando = false,
}) {
  const [feedback, setFeedback] = useState(null);
  const [copiado, setCopiado] = useState(false);

  async function copiarResposta() {
    try {
      await navigator.clipboard.writeText(conteudo);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <div className="mensagem-ia">
      <div className="conteudo-markdown">
        <ReactMarkdown
          remarkPlugins={[remarkGfm, remarkMath]}
          rehypePlugins={[rehypeKatex]}
          components={{
            pre: BlocoCodigo,
            table: ({ children }) => (
  <div className="tabela-scroll">
    <table>{children}</table>
  </div>
),
            a: ({ href, children, ...props }) => (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                {...props}
              >
                {children}
              </a>
            ),
          }}
        >
          {formatarMarkdown(conteudo)}
        </ReactMarkdown>
      </div>

      {!gerando && (
      <div className="acoes-resposta">
        <button
          type="button"
          onClick={copiarResposta}
          title="Copiar resposta"
          aria-label="Copiar resposta"
        >
          {copiado ? "✓ Copiado" : "📋 Copiar"}
        </button>

        <span className="separador-acoes">|</span>

        <button
          type="button"
          className={feedback === "positivo" ? "selecionado" : ""}
          onClick={() =>
            setFeedback(feedback === "positivo" ? null : "positivo")
          }
          title="Gostei da resposta"
          aria-label="Gostei da resposta"
          aria-pressed={feedback === "positivo"}
        >
          👍
        </button>

        <button
          type="button"
          className={feedback === "negativo" ? "selecionado" : ""}
          onClick={() =>
            setFeedback(feedback === "negativo" ? null : "negativo")
          }
          title="Não gostei da resposta"
          aria-label="Não gostei da resposta"
          aria-pressed={feedback === "negativo"}
        >
          👎
        </button>
      </div>
      )}
    </div>
  );
}


export default function Chat() {
  const { usuario, sair } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  const naPaginaDesempenho =
    location.pathname === "/desempenho";

  const [conversas, setConversas] = useState([]);
  const [tema, setTema] = useState(() => {
  return localStorage.getItem("tutol_tema") || "light";
});
  const [atualId, setAtualId] = useState(null);
  const [mensagens, setMensagens] = useState([]);
  const [carregandoLista, setCarregandoLista] = useState(true);
  const [carregandoMsgs, setCarregandoMsgs] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [texto, setTexto] = useState("");
  const [novoAssunto, setNovoAssunto] = useState("");
  const [criando, setCriando] = useState(false);
  const [menuAberto, setMenuAberto] = useState(false);
  const fimRef = useRef(null);
  const controllerRef = useRef(null);
const textareaRef = useRef(null);

const [respostaParcial, setRespostaParcial] =
  useState("");

  // Carrega a lista de conversas ao entrar.
  useEffect(() => {
    api("/api/conversas")
      .then((lista) => {
        setConversas(lista);
        if (lista.length) abrir(lista[0].id);
      })
      .catch((e) => setErro(e.message))
      .finally(() => setCarregandoLista(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
  fimRef.current?.scrollIntoView({
    behavior: enviando ? "instant" : "smooth",
  });
}, [mensagens, enviando, respostaParcial]);

  useEffect(() => {
  const campo = textareaRef.current;

  if (!campo) return;

  campo.style.height = "auto";

  campo.style.height =
    Math.min(campo.scrollHeight, 180) + "px";
}, [texto]);

useEffect(() => {
  return () => {
    controllerRef.current?.controller.abort();
  };
}, []);

  async function abrir(id) {
    setAtualId(id);
    setMenuAberto(false);
    setErro("");
    setCarregandoMsgs(true);
    try {
      setMensagens(await api(`/api/conversas/${id}/mensagens`));
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregandoMsgs(false);
    }
  }

  useEffect(() => {
  document.documentElement.dataset.theme = tema;
  localStorage.setItem("tutol_tema", tema);
}, [tema]);

function alternarTema() {
  setTema((atual) => atual === "light" ? "dark" : "light");
}

  async function criarConversa(e) {
    e.preventDefault();
    setErro("");
    try {
      const nova = await api("/api/conversas", { method: "POST", corpo: { assunto: novoAssunto } });
      setConversas((c) => [nova, ...c]);
      setNovoAssunto("");
      setCriando(false);
      setAtualId(nova.id);
      setMensagens([]);
      setMenuAberto(false);
      navigate("/");
    } catch (err) {
      setErro(err.message);
    }
  }

  async function renomear(conversa) {
    const titulo = window.prompt("Novo título da conversa:", conversa.titulo);
    if (!titulo?.trim()) return;
    try {
      const atualizada = await api(`/api/conversas/${conversa.id}`, {
        method: "PATCH",
        corpo: { titulo },
      });
      setConversas((lista) => lista.map((c) => (c.id === conversa.id ? { ...c, ...atualizada } : c)));
    } catch (err) {
      setErro(err.message);
    }
  }

  async function excluir(conversa) {
    if (!window.confirm(`Excluir "${conversa.titulo}" e todas as mensagens?`)) return;
    try {
      await api(`/api/conversas/${conversa.id}`, { method: "DELETE" });
      const restantes = conversas.filter((c) => c.id !== conversa.id);
      setConversas(restantes);
      if (atualId === conversa.id) {
        if (restantes.length) abrir(restantes[0].id);
        else { setAtualId(null); setMensagens([]); }
      }
    } catch (err) {
      setErro(err.message);
    }
  }

  
async function enviar(e) {
  e.preventDefault();

  const conteudo = texto.trim();

  if (
    !conteudo ||
    enviando ||
    controllerRef.current ||
    carregandoMsgs
  ) {
    return;
  }

  let id = atualId;

  const controller = new AbortController();
  const geracao = {
    controller,
    id: crypto.randomUUID(),
    conversaId: null,
    cancelando: false,
  };
  controllerRef.current = geracao;

  setErro("");
  setEnviando(true);
  setRespostaParcial("");

  const temporario = `tmp-${Date.now()}`;

  try {
    // Cria uma conversa automaticamente, se necessário.
    if (!id) {
      const nova = await api("/api/conversas", {
        method: "POST",
        corpo: {},
        signal: controller.signal,
      });
      controller.signal.throwIfAborted();

      setConversas((lista) => [nova, ...lista]);
      setAtualId(nova.id);
      id = nova.id;
    }

    controller.signal.throwIfAborted();

    setTexto("");

    setMensagens((lista) => [
      ...lista,
      {
        id: temporario,
        papel: "user",
        conteudo,
      },
    ]);

    geracao.conversaId = id;
    const r = await apiStream(
      `/api/conversas/${id}/mensagens`,
      {
        corpo: { conteudo, geracaoId: geracao.id },

        signal: controller.signal,

        onChunk(fragmento) {
  if (controller.signal.aborted) return;

  setRespostaParcial(
    (atual) => atual + fragmento
  );
},
      }
    );

    controller.signal.throwIfAborted();

    // Substitui mensagens temporárias pelos registros
    // definitivos retornados pelo banco de dados.
    setMensagens((lista) => [
      ...lista.filter(
        (m) => m.id !== temporario
      ),
      r.usuario,
      r.assistente,
    ]);

    setConversas((lista) => {
      const conversa = lista.find(
        (c) => c.id === id
      );

      const atualizada = {
        ...conversa,
        titulo: r.titulo,
        total_mensagens:
          (conversa?.total_mensagens || 0) + 2,
      };

      return [
        atualizada,
        ...lista.filter((c) => c.id !== id),
      ];
    });
  } catch (erro) {
    setMensagens((lista) =>
      lista.filter((m) => m.id !== temporario)
    );

    setTexto(conteudo);

    if (controller.signal.aborted || erro.name === "AbortError") {
      setErro("Geração interrompida.");
    } else {
      setErro(erro.message);
    }
  } finally {
    setEnviando(false);
    setRespostaParcial("");
    controllerRef.current = null;
  }
}

async function pararGeracao() {
  const geracao = controllerRef.current;
  if (!geracao || geracao.cancelando) return;

  if (geracao.conversaId === null) {
    geracao.controller.abort();
    return;
  }

  geracao.cancelando = true;
  try {
    await cancelarGeracao(geracao.conversaId, geracao.id);
    geracao.controller.abort();
  } catch (erro) {
    if (controllerRef.current !== geracao) return;

    setErro(
      erro.status === 409
        ? "A resposta já foi concluída."
        : "Não foi possível confirmar o cancelamento. Tente novamente."
    );
  } finally {
    geracao.cancelando = false;
  }
}

  const atual = conversas.find((c) => c.id === atualId);

  return (
    <div className="app">
      <aside className={`lateral ${menuAberto ? "aberta" : ""}`} aria-label="Suas conversas">
        <div className="lateral-topo">
          <strong>TutoL 📚</strong>
          <button className="icone" onClick={() => setMenuAberto(false)} aria-label="Fechar menu">✕</button>
        </div>

        {criando ? (
          <form onSubmit={criarConversa} className="nova">
            <label htmlFor="assunto">Assunto (opcional)</label>
            <input id="assunto" value={novoAssunto} onChange={(e) => setNovoAssunto(e.target.value)}
              placeholder="Ex.: Cálculo 1, Inglês, Física" maxLength={80} autoFocus />
            <div className="linha">
              <button className="botao">Criar</button>
              <button type="button" className="botao sec" onClick={() => setCriando(false)}>Cancelar</button>
            </div>
          </form>
        ) : (
          <button
  className="botao"
  onClick={() => setCriando(true)}
  disabled={enviando}
>
  + Nova conversa
</button>
        )}


<nav
  className="navegacao-principal"
  aria-label="Menu principal"
>
  <span className="menu-etiqueta">
    MENU PRINCIPAL
  </span>

  <button
    type="button"
    className={`menu-navegacao ${
      !naPaginaDesempenho ? "ativo" : ""
    }`}
    disabled={enviando}
    aria-current={
      !naPaginaDesempenho ? "page" : undefined
    }
    onClick={() => {
      navigate("/");
      setMenuAberto(false);
    }}
  >
    <span className="menu-icone">💬</span>
    <span>Tutor IA</span>
  </button>

  <button
    type="button"
    className={`menu-navegacao ${
      naPaginaDesempenho ? "ativo" : ""
    }`}
    disabled={enviando}
    aria-current={
      naPaginaDesempenho ? "page" : undefined
    }
    onClick={() => {
      navigate("/desempenho");
      setMenuAberto(false);
    }}
  >
    <span className="menu-icone">📊</span>
    <span>Meu desempenho</span>
  </button>
</nav>

<div className="menu-etiqueta">
  CONVERSAS RECENTES
</div>


        <nav className="lista">
          {carregandoLista && <p className="vazio">Carregando conversas…</p>}
          {!carregandoLista && !conversas.length && (
            <p className="vazio">Nenhuma conversa ainda. Crie a primeira!</p>
          )}
          
{conversas.map((c) => (
  <div
    key={c.id}
    className={`item ${c.id === atualId ? "ativo" : ""}`}
  >
    <button
      className="item-titulo"
      onClick={() => {
  navigate("/");
  abrir(c.id);
}}
      title={c.titulo}
      disabled={enviando}
    >
      {c.titulo}
      <small>{c.total_mensagens} msgs</small>
    </button>

    <button
      className="icone"
      onClick={() => renomear(c)}
      aria-label={`Renomear ${c.titulo}`}
      disabled={enviando}
    >
      ✎
    </button>

    <button
      className="icone"
      onClick={() => excluir(c)}
      aria-label={`Excluir ${c.titulo}`}
      disabled={enviando}
    >
      🗑
    </button>
  </div>
))}

        </nav>

        <div className="conta">
          <span>@{usuario.username}</span>
          <button className="botao sec" onClick={sair}>Sair</button>
        </div>
      </aside>

      <main className="principal">
       <header className="topo">
  <button
    className="icone menu"
    onClick={() => setMenuAberto(true)}
    aria-label="Abrir conversas"
  >
    ☰
  </button>

  <h1>
  {naPaginaDesempenho
    ? "Meu desempenho"
    : atual?.titulo || "TutoL"}
</h1>

  <div className="topo-acoes">
    <button
      className="botao-tema"
      onClick={alternarTema}
      aria-label={tema === "light" ? "Ativar modo noturno" : "Ativar modo claro"}
      title={tema === "light" ? "Ativar modo noturno" : "Ativar modo claro"}
    >
      {tema === "light" ? "🌙 Modo noturno" : "☀️ Modo claro"}
    </button>
  </div>
</header>

{naPaginaDesempenho ? (
  <Desempenho />
) : (
  <>
        <section className="mensagens" aria-live="polite">
          {carregandoMsgs && <p className="vazio">Carregando mensagens…</p>}
          {!carregandoMsgs && !mensagens.length && (
            <p className="vazio">
              Olá, {usuario.username}! Pergunte qualquer coisa sobre seus estudos.
            </p>
          )}
          {mensagens.map((m) => (
            <div
              key={m.id}
              className={`bolha ${m.papel === "user" ? "user" : "ia"}`}
            >
              {m.papel === "user" ? (
                m.conteudo
              ) : (
                <MensagemIA conteudo={m.conteudo} />
              )}
            </div>
          ))}
          
{enviando && (
  <div className="bolha ia gerando">
    {respostaParcial ? (
      <>
        <MensagemIA
          conteudo={respostaParcial}
          gerando={true}
        />

        <span
          className="cursor-stream"
          aria-hidden="true"
        />
      </>
    ) : (
      <div
        className="pensando"
        role="status"
      >
        <div className="pontos-pensando">
          <span />
          <span />
          <span />
        </div>

        <span>TutoL está pensando...</span>
      </div>
    )}
  </div>
)}

          <div ref={fimRef} />
        </section>

        {erro && <p className="erro faixa" role="alert">{erro}</p>}

        
<form
  className="entrada"
  onSubmit={enviar}
>
  <div className="compositor">
    <label
      htmlFor="mensagem"
      className="so-leitor"
    >
      Sua mensagem
    </label>

    <textarea
      ref={textareaRef}
      id="mensagem"
      value={texto}
      onChange={(e) => setTexto(e.target.value)}
      placeholder="O que vamos aprender hoje?"
      rows={1}
      maxLength={4000}
      disabled={enviando}
      onKeyDown={(e) => {
        if (
          e.key === "Enter" &&
          !e.shiftKey &&
          !e.nativeEvent.isComposing
        ) {
          e.preventDefault();
          e.currentTarget.form?.requestSubmit();
        }
      }}
    />

    <div className="compositor-rodape">
      <span className="dica-teclado">
        Shift + Enter para quebrar linha
      </span>

      {enviando ? (
        <button
          type="button"
          className="botao botao-parar"
          onClick={pararGeracao}
          aria-label="Parar geração"
        >
          ■ Parar
        </button>
      ) : (
        <button
          type="submit"
          className="botao botao-enviar"
          disabled={
  !texto.trim() ||
  carregandoMsgs ||
  Boolean(controllerRef.current)
}
        >
          Enviar ↑
        </button>
      )}
    </div>
  </div>
</form>

            <p className="aviso">
      A IA pode errar. Confira informações importantes.
    </p>
  </>
)}
      </main>
    </div>
  );
}