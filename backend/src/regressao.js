
// Regressão linear simples aplicada ao desempenho acadêmico.

export function calcularRegressao(registros) {
  const dados = registros.map((registro) => ({
    x: Number(registro.horas_estudadas),
    y: Number(registro.nota),
  }));

  const n = dados.length;

  // É necessário ter pelo menos dois registros.
  if (n < 2) {
    return {
      disponivel: false,
      quantidade: n,
      mensagem: "Registre pelo menos duas avaliações.",
    };
  }

  const mediaX =
    dados.reduce((soma, d) => soma + d.x, 0) / n;

  const mediaY =
    dados.reduce((soma, d) => soma + d.y, 0) / n;

  let numerador = 0;
  let denominador = 0;

  for (const d of dados) {
    numerador += (d.x - mediaX) * (d.y - mediaY);
    denominador += Math.pow(d.x - mediaX, 2);
  }

  // Não é possível ajustar a reta se todas as
  // quantidades de horas forem iguais.
  if (denominador === 0) {
    return {
      disponivel: false,
      quantidade: n,
      mensagem:
        "Registre avaliações com diferentes horas de estudo.",
    };
  }

  // Inclinação da reta.
  const b1 = numerador / denominador;

  // Intercepto da reta.
  const b0 = mediaY - b1 * mediaX;

  // Cálculo do coeficiente de determinação R².
  let somaTotal = 0;
  let somaResiduos = 0;

  for (const d of dados) {
    const estimativa = b0 + b1 * d.x;

    somaTotal += Math.pow(d.y - mediaY, 2);
    somaResiduos += Math.pow(d.y - estimativa, 2);
  }

  // R² não é definido quando todas as notas são iguais.
  const r2 =
    somaTotal === 0
      ? null
      : Math.max(0, Math.min(1, 1 - somaResiduos / somaTotal));

  const horasMinimas = Math.min(
    ...dados.map((d) => d.x)
  );

  const horasMaximas = Math.max(
    ...dados.map((d) => d.x)
  );

  return {
    disponivel: true,
    quantidade: n,
    preliminar: n < 5,
    b0,
    b1,
    r2,
    mediaX,
    mediaY,
    horasMinimas,
    horasMaximas,
  };
}

// Estima a nota com base nas horas informadas.
export function preverNota(modelo, horas) {
  if (!modelo.disponivel) {
    return modelo;
  }

  if (
    horas == null ||
    String(horas).trim() === "" ||
    !Number.isFinite(Number(horas)) ||
    Number(horas) < 0
  ) {
    return {
      disponivel: false,
      mensagem: "Informe uma quantidade válida de horas.",
    };
  }

  const x = Number(horas);

  const notaBruta = modelo.b0 + modelo.b1 * x;

  // Limita a previsão ao intervalo de 0 a 10.
  const notaEstimada = Math.max(
    0,
    Math.min(10, notaBruta)
  );

  const extrapolacao =
    x < modelo.horasMinimas ||
    x > modelo.horasMaximas;

  const avisos = [];

  if (modelo.preliminar) {
    avisos.push(
      "Estimativa preliminar. Recomenda-se registrar pelo menos cinco avaliações."
    );
  }

  if (extrapolacao) {
    avisos.push(
      "As horas informadas estão fora da faixa observada. A previsão pode ser menos confiável."
    );
  }

  if (modelo.r2 === null) {
    avisos.push(
      "Não foi possível calcular R² porque todas as notas registradas são iguais."
    );
  }

  if (notaBruta < 0 || notaBruta > 10) {
    avisos.push(
      "A estimativa foi limitada ao intervalo de 0 a 10."
    );
  }

  avisos.push(
    "Esta estimativa estatística não garante sua nota futura."
  );

  return {
    disponivel: true,
    horas: x,
    notaEstimada: Number(notaEstimada.toFixed(2)),
    r2: modelo.r2,
    quantidade: modelo.quantidade,
    preliminar: modelo.preliminar,
    extrapolacao,
    avisos,
  };
}
