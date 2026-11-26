
import { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LineChart,
  Line,
} from "recharts";

import { api } from "../api.js";

function dataHoje() {
  const agora = new Date();

  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");

  return `${ano}-${mes}-${dia}`;
}

function formularioInicial() {
  return {
    materia: "",
    horas_estudadas: "",
    nota: "",
    data_avaliacao: dataHoje(),
  };
}

function formatarNumero(valor, casas = 1) {
  return Number(valor).toLocaleString("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

function formatarData(data) {
  return String(data).slice(0, 10).split("-").reverse().join("/");
}

function formatarMateria(materia) {
  if (!materia) return "";

  return materia.charAt(0).toUpperCase() + materia.slice(1);
}

export default function Desempenho() {
  const [registros, setRegistros] = useState([]);
  const [formulario, setFormulario] = useState(formularioInicial);

  const [editandoId, setEditandoId] = useState(null);
  const [materiaSelecionada, setMateriaSelecionada] = useState("");

  const [horasPrevisao, setHorasPrevisao] = useState("5");
  const [analise, setAnalise] = useState(null);
  const [previsao, setPrevisao] = useState(null);

  const [carregando, setCarregando] = useState(true);
  const [analisando, setAnalisando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [prevendo, setPrevendo] = useState(false);

  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  async function carregarRegistros() {
    const dados = await api("/api/desempenho");

    setRegistros(dados);

    setMateriaSelecionada((atual) => {
      if (dados.some((r) => r.materia === atual)) {
        return atual;
      }

      return dados[0]?.materia || "";
    });
  }

  useEffect(() => {
    carregarRegistros()
      .catch((erro) => setErro(erro.message))
      .finally(() => setCarregando(false));
  }, []);

  const materias = useMemo(() => {
    return [...new Set(registros.map((r) => r.materia))]
      .sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [registros]);

  const registrosFiltrados = useMemo(() => {
    return registros.filter(
      (r) => r.materia === materiaSelecionada
    );
  }, [registros, materiaSelecionada]);

  const totalHoras = registrosFiltrados.reduce(
    (soma, r) => soma + Number(r.horas_estudadas),
    0
  );

  const mediaNotas = registrosFiltrados.length
    ? registrosFiltrados.reduce(
        (soma, r) => soma + Number(r.nota),
        0
      ) / registrosFiltrados.length
    : 0;

  const pontos = registrosFiltrados.map((r) => ({
    horas: Number(r.horas_estudadas),
    nota: Number(r.nota),
  }));

  const evolucao = [...registrosFiltrados]
    .sort((a, b) =>
      a.data_avaliacao.localeCompare(b.data_avaliacao)
    )
    .map((r) => ({
      data: formatarData(r.data_avaliacao),
      nota: Number(r.nota),
    }));

  // Atualiza a regressão quando os registros
  // ou a matéria selecionada mudarem.
  useEffect(() => {
    const controller = new AbortController();

    setAnalise(null);
    setPrevisao(null);

    if (!materiaSelecionada) {
      setAnalisando(false);
      return;
    }

    setAnalisando(true);

    const parametros = new URLSearchParams({
      materia: materiaSelecionada,
    });

    api(`/api/desempenho/analise?${parametros}`, {
      signal: controller.signal,
    })
      .then((dados) => {
        if (!controller.signal.aborted) {
          setAnalise(dados);
        }
      })
      .catch((erro) => {
        if (!controller.signal.aborted) {
          setErro(erro.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setAnalisando(false);
        }
      });

    return () => controller.abort();
  }, [materiaSelecionada, registros]);

  function atualizarCampo(e) {
    const { name, value } = e.target;

    setFormulario((atual) => ({
      ...atual,
      [name]: value,
    }));
  }

  async function salvarRegistro(e) {
    e.preventDefault();

    if (salvando) return;

    setErro("");
    setSucesso("");
    setSalvando(true);

    try {
      const registro = await api(
        editandoId
          ? `/api/desempenho/${editandoId}`
          : "/api/desempenho",
        {
          method: editandoId ? "PATCH" : "POST",
          corpo: formulario,
        }
      );

      setSucesso(
        editandoId
          ? "Registro atualizado com sucesso!"
          : "Registro cadastrado com sucesso!"
      );

      setEditandoId(null);
      setFormulario(formularioInicial());

      await carregarRegistros();
      setMateriaSelecionada(registro.materia);
    } catch (erro) {
      setErro(erro.message);
    } finally {
      setSalvando(false);
    }
  }

  function editarRegistro(registro) {
    setEditandoId(registro.id);

    setFormulario({
      materia: formatarMateria(registro.materia),
      horas_estudadas: String(registro.horas_estudadas),
      nota: String(registro.nota),
      data_avaliacao: registro.data_avaliacao,
    });

    setErro("");
    setSucesso("");

    document
      .getElementById("formulario-desempenho")
      ?.scrollIntoView({ behavior: "smooth" });
  }

  function cancelarEdicao() {
    setEditandoId(null);
    setFormulario(formularioInicial());
  }

  async function excluirRegistro(registro) {
    if (!window.confirm("Deseja excluir este registro?")) {
      return;
    }

    setErro("");
    setSucesso("");
    setSalvando(true);

    try {
      await api(`/api/desempenho/${registro.id}`, {
        method: "DELETE",
      });

      if (editandoId === registro.id) {
        cancelarEdicao();
      }

      await carregarRegistros();

      setSucesso("Registro excluído com sucesso.");
    } catch (erro) {
      setErro(erro.message);
    } finally {
      setSalvando(false);
    }
  }

  async function calcularPrevisao(e) {
    e.preventDefault();

    if (!materiaSelecionada || prevendo) return;

    setErro("");
    setPrevisao(null);
    setPrevendo(true);

    try {
      const parametros = new URLSearchParams({
        materia: materiaSelecionada,
        horas: horasPrevisao,
      });

      const dados = await api(
        `/api/desempenho/analise?${parametros}`
      );

      setPrevisao(dados.previsao);
    } catch (erro) {
      setErro(erro.message);
    } finally {
      setPrevendo(false);
    }
  }

  const modelo = analise?.modelo;

  const reta = modelo?.disponivel
    ? [modelo.horasMinimas, modelo.horasMaximas].map(
        (horas) => ({
          horas,
          nota: modelo.b0 + modelo.b1 * horas,
        })
      )
    : [];

  return (
    <section className="desempenho">
      <div className="desempenho-cabecalho">
        <span className="desempenho-etiqueta">
          🌱 Sua jornada de aprendizado
        </span>

        <h1>Meu desempenho</h1>

        <p>
          Acompanhe seus estudos, registre suas notas
          e descubra sua evolução ao longo do tempo.
        </p>
      </div>

      {erro && (
        <div className="desempenho-erro" role="alert">
          {erro}
        </div>
      )}

      {sucesso && (
        <div className="desempenho-sucesso" role="status">
          {sucesso}
        </div>
      )}

      {carregando && <p>Carregando seus registros...</p>}

      <div className="desempenho-filtro">
        <label htmlFor="filtro-materia">
          Selecione uma matéria
        </label>

        <select
          id="filtro-materia"
          value={materiaSelecionada}
          disabled={prevendo || salvando}
          onChange={(e) => {
            setMateriaSelecionada(e.target.value);
            setPrevisao(null);
          }}
        >
          {!materias.length && (
            <option value="">Nenhuma matéria cadastrada</option>
          )}

          {materias.map((materia) => (
            <option key={materia} value={materia}>
              {formatarMateria(materia)}
            </option>
          ))}
        </select>
      </div>

      {/* Indicadores */}

      <div className="desempenho-indicadores">
        <article className="desempenho-card indicador">
          <span className="indicador-icone">⏱</span>
          <span>Horas estudadas</span>
          <strong>{formatarNumero(totalHoras)}h</strong>
        </article>

        <article className="desempenho-card indicador">
          <span className="indicador-icone">🎯</span>
          <span>Média das notas</span>
          <strong>
            {registrosFiltrados.length
              ? formatarNumero(mediaNotas, 2)
              : "—"}
          </strong>
        </article>

        <article className="desempenho-card indicador">
          <span className="indicador-icone">📝</span>
          <span>Avaliações registradas</span>
          <strong>{registrosFiltrados.length}</strong>
        </article>
      </div>

      {/* Cadastro e edição */}

      <article
        id="formulario-desempenho"
        className="desempenho-card"
      >
        <h2>
          {editandoId
            ? "Editar registro"
            : "Registrar desempenho"}
        </h2>

        <p className="desempenho-descricao">
          Registre as horas dedicadas aos estudos
          para cada avaliação realizada.
        </p>

        <form
          className="desempenho-formulario"
          onSubmit={salvarRegistro}
        >
          <div>
            <label htmlFor="materia">Matéria</label>

            <input
              id="materia"
              name="materia"
              list="materias-cadastradas"
              placeholder="Ex.: Matemática"
              value={formulario.materia}
              onChange={atualizarCampo}
              maxLength={80}
              required
            />

            <datalist id="materias-cadastradas">
              {materias.map((materia) => (
                <option
                  key={materia}
                  value={formatarMateria(materia)}
                />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="horas_estudadas">
              Horas estudadas
            </label>

            <input
              id="horas_estudadas"
              name="horas_estudadas"
              type="number"
              min="0"
              max="99999.99"
              step="0.01"
              placeholder="Ex.: 4"
              value={formulario.horas_estudadas}
              onChange={atualizarCampo}
              required
            />
          </div>

          <div>
            <label htmlFor="nota">
              Nota da avaliação (0 a 10)
            </label>

            <input
              id="nota"
              name="nota"
              type="number"
              min="0"
              max="10"
              step="0.01"
              placeholder="Ex.: 7,5"
              value={formulario.nota}
              onChange={atualizarCampo}
              required
            />
          </div>

          <div>
            <label htmlFor="data_avaliacao">
              Data da avaliação
            </label>

            <input
              id="data_avaliacao"
              name="data_avaliacao"
              type="date"
              value={formulario.data_avaliacao}
              onChange={atualizarCampo}
              required
            />
          </div>

          <div className="desempenho-form-acoes">
            <button
              type="submit"
              className="botao"
              disabled={salvando || prevendo}
            >
              {salvando
                ? "Salvando..."
                : editandoId
                  ? "Salvar alterações"
                  : "+ Adicionar registro"}
            </button>

            {editandoId && (
              <button
                type="button"
                className="botao sec"
                onClick={cancelarEdicao}
                disabled={salvando}
              >
                Cancelar
              </button>
            )}
          </div>
        </form>
      </article>

      {/* Gráficos */}

      <div className="desempenho-graficos">
        <article className="desempenho-card">
          <h2>Evolução das notas</h2>

          <p className="desempenho-descricao">
            Seu desempenho ao longo do tempo.
          </p>

          {evolucao.length ? (
            <div className="desempenho-grafico">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={evolucao}>
                  <CartesianGrid
                    stroke="var(--borda)"
                    strokeDasharray="3 3"
                  />

                  <XAxis
                    dataKey="data"
                    stroke="var(--texto-secundario)"
                    fontSize={11}
                  />

                  <YAxis
                    domain={[0, 10]}
                    stroke="var(--texto-secundario)"
                  />

                  <Tooltip
                    contentStyle={{
                      background: "var(--card)",
                      color: "var(--texto)",
                      border: "1px solid var(--borda)",
                      borderRadius: 10,
                    }}
                  />

                  <Line
                    type="linear"
                    dataKey="nota"
                    name="Nota"
                    stroke="var(--verde-grafico)"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="desempenho-vazio">
              Adicione avaliações para visualizar sua evolução.
            </p>
          )}
        </article>

        <article className="desempenho-card">
          <h2>Horas de estudo × Nota</h2>

          <p className="desempenho-descricao">
            Relação entre dedicação e desempenho.
          </p>

          {pontos.length ? (
            <div className="desempenho-grafico">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart
                  margin={{
                    top: 15,
                    right: 20,
                    bottom: 15,
                    left: 0,
                  }}
                >
                  <CartesianGrid
                    stroke="var(--borda)"
                    strokeDasharray="3 3"
                  />

                  <XAxis
                    type="number"
                    dataKey="horas"
                    name="Horas"
                    unit="h"
                    stroke="var(--texto-secundario)"
                  />

                  <YAxis
                    type="number"
                    dataKey="nota"
                    name="Nota"
                    domain={[0, 10]}
                    allowDataOverflow
                    stroke="var(--texto-secundario)"
                  />

                  <Tooltip
                    cursor={{ strokeDasharray: "3 3" }}
                    contentStyle={{
                      background: "var(--card)",
                      color: "var(--texto)",
                      border: "1px solid var(--borda)",
                      borderRadius: 10,
                    }}
                  />

                  <Legend />

                  <Scatter
                    name="Avaliações"
                    data={pontos}
                    fill="var(--verde-grafico)"
                  />

                  {reta.length > 0 && (
                    <Scatter
                      name="Regressão linear"
                      data={reta}
                      fill="var(--verde-grafico)"
                      line={{
                        stroke: "var(--verde-grafico)",
                        strokeWidth: 2,
                        strokeDasharray: "6 4",
                      }}
                      shape={() => null}
                    />
                  )}
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="desempenho-vazio">
              Ainda não existem dados suficientes.
            </p>
          )}
        </article>
      </div>

      {/* Regressão e previsão */}

      <article className="desempenho-card previsao-card">
        <span className="desempenho-etiqueta">
          Análise estatística
        </span>

        <h2>Simulador de nota</h2>

        <p className="desempenho-descricao">
          Estime seu desempenho com base nos registros
          anteriores da matéria selecionada.
        </p>

        {analisando && <p>Analisando registros...</p>}

        {!analisando && !modelo?.disponivel && (
          <div className="desempenho-alerta">
            {modelo?.mensagem ||
              "Cadastre pelo menos duas avaliações da mesma matéria."}
          </div>
        )}

        {modelo?.disponivel && (
          <>
            <div className="modelo-info">
              <div>
                <span>Registros utilizados</span>
                <strong>{modelo.quantidade}</strong>
              </div>

              <div>
                <span>Coeficiente R²</span>
                <strong>
                  {modelo.r2 === null
                    ? "Indefinido"
                    : formatarNumero(modelo.r2, 3)}
                </strong>
              </div>

              <div>
                <span>Horas observadas</span>
                <strong>
                  {formatarNumero(modelo.horasMinimas)}h
                  {" – "}
                  {formatarNumero(modelo.horasMaximas)}h
                </strong>
              </div>
            </div>

            <p className="equacao-regressao">
              ŷ = {formatarNumero(modelo.b0, 2)}
              {modelo.b1 >= 0 ? " + " : " − "}
              {formatarNumero(Math.abs(modelo.b1), 2)}x
            </p>

            {modelo.preliminar && (
              <div className="desempenho-alerta">
                Estimativa preliminar. Registre pelo menos
                cinco avaliações para ampliar a base de análise.
              </div>
            )}

            <form
              className="formulario-previsao"
              onSubmit={calcularPrevisao}
            >
              <div>
                <label htmlFor="horas-previsao">
                  Quantas horas você pretende estudar?
                </label>

                <input
                  id="horas-previsao"
                  type="number"
                  min="0"
                  max="99999.99"
                  step="0.01"
                  value={horasPrevisao}
                  disabled={prevendo}
                  onChange={(e) => {
                    setHorasPrevisao(e.target.value);
                    setPrevisao(null);
                  }}
                  required
                />
              </div>

              <button
                className="botao"
                type="submit"
                disabled={prevendo || salvando}
              >
                {prevendo ? "Calculando..." : "Estimar nota"}
              </button>
            </form>

            {previsao?.disponivel && (
              <div
                className="resultado-previsao"
                aria-live="polite"
              >
                <span>Nota estimada</span>

                <strong>
                  {formatarNumero(previsao.notaEstimada, 2)}
                  <small> / 10</small>
                </strong>

                {previsao.avisos.map((aviso) => (
                  <p key={aviso}>{aviso}</p>
                ))}
              </div>
            )}

            {previsao && !previsao.disponivel && (
              <p className="desempenho-alerta">
                {previsao.mensagem}
              </p>
            )}

            <p className="desempenho-nota">
  R² representa o ajuste da reta aos dados
  registrados, não a probabilidade de acertar
  uma nota futura. A relação encontrada não
  comprova causalidade.
</p>

<p className="simulador-aviso">
  <strong>⚠ Aviso:</strong> a nota prevista é apenas
  uma estimativa baseada no histórico informado
  e pode não corresponder ao resultado real da avaliação.
</p>
          </>
        )}
      </article>

      {/* Histórico */}

      <article className="desempenho-card">
        <h2>Histórico de avaliações</h2>

        <p className="desempenho-descricao">
          {materiaSelecionada
            ? formatarMateria(materiaSelecionada)
            : "Seus registros acadêmicos"}
        </p>

        {!registrosFiltrados.length ? (
          <div className="desempenho-vazio">
            Nenhuma avaliação registrada nesta matéria.
          </div>
        ) : (
          <div className="historico-scroll">
            <table className="historico-desempenho">
              <thead>
                <tr>
                  <th>Matéria</th>
                  <th>Horas</th>
                  <th>Nota</th>
                  <th>Data</th>
                  <th>Ações</th>
                </tr>
              </thead>

              <tbody>
                {registrosFiltrados.map((registro) => (
                  <tr key={registro.id}>
                    <td>
                      {formatarMateria(registro.materia)}
                    </td>

                    <td>
                      {formatarNumero(registro.horas_estudadas)}h
                    </td>

                    <td>
                      <span className="nota-registro">
                        {formatarNumero(registro.nota, 2)}
                      </span>
                    </td>

                    <td>
                      {formatarData(registro.data_avaliacao)}
                    </td>

                    <td>
                      <div className="historico-acoes">
                        <button
                          type="button"
                          className="icone"
                          disabled={salvando || prevendo}
                          onClick={() => editarRegistro(registro)}
                          aria-label="Editar registro"
                          title="Editar registro"
                        >
                          ✎
                        </button>

                        <button
                          type="button"
                          className="icone excluir-registro"
                          disabled={salvando || prevendo}
                          onClick={() => excluirRegistro(registro)}
                          aria-label="Excluir registro"
                          title="Excluir registro"
                        >
                          🗑
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>

      <footer className="desempenho-rodape">
        Aprenda no seu ritmo. Cada pequeno progresso importa. 🌱
      </footer>
    </section>
  );
}
