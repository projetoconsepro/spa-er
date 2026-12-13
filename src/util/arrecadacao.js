import dayjs from "dayjs";

export const PERIODOS_RAPIDOS = [
  { chave: "hoje", rotulo: "Hoje" },
  { chave: "ontem", rotulo: "Ontem" },
  { chave: "7dias", rotulo: "7 dias" },
  { chave: "mes", rotulo: "Mês atual" },
];

export const CORES_CATEGORIAS = {
  debito_automatico: "#1B5FAA",
  pagamento_app: "#4594E5",
  dinheiro: "#2E9E6B",
  pix_qrcode: "#8E5BD9",
  avulso: "#F2A93B",
  parquimetro: "#FA5F5F",
  outros: "#8A94A6",
};

const FORMATO_API = "YYYY-MM-DD";
const FORMATO_EXIBICAO = "DD/MM/YYYY";

export const calcularPeriodoRapido = (chave, hoje = dayjs()) => {
  const dia = hoje.startOf("day");
  switch (chave) {
    case "ontem":
      return { inicio: dia.subtract(1, "day"), fim: dia.subtract(1, "day") };
    case "7dias":
      return { inicio: dia.subtract(6, "day"), fim: dia };
    case "mes":
      return { inicio: dia.startOf("month"), fim: dia };
    default:
      return { inicio: dia, fim: dia };
  }
};

export const montarConsultaPeriodo = (inicio, fim) =>
  JSON.stringify({
    where: [
      {
        field: "periodo",
        operator: "BETWEEN",
        value: [
          dayjs(inicio).format(FORMATO_API),
          dayjs(fim).add(1, "day").format(FORMATO_API),
        ],
      },
    ],
  });

export const codificarConsulta = (consulta) => btoa(consulta);

export const descreverPeriodoSelecionado = (inicio, fim) => {
  const textoInicio = dayjs(inicio).format(FORMATO_EXIBICAO);
  const textoFim = dayjs(fim).format(FORMATO_EXIBICAO);
  return textoInicio === textoFim ? textoInicio : `${textoInicio} a ${textoFim}`;
};

export const formatarPercentual = (valor) =>
  `${Number(valor || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;

export const formatarQuantidade = (valor) => Number(valor || 0).toLocaleString("pt-BR");

const montarLinha = (chave, tipo, rotulo, item, percentual) => ({
  chave,
  tipo,
  rotulo,
  quantidade: item.quantidade,
  estacionamento: item.estacionamento?.valor ?? 0,
  notificacoes: item.notificacoes?.valor ?? 0,
  valor: item.valor,
  percentual,
});

export const COLUNAS_TABELA_ARRECADACAO = ["Forma", "Qtd.", "Estacionamento", "Notificações", "Total", "%"];

export const montarLinhasTabelaArrecadacao = (dados) => [
  ...dados.categorias.map((categoria) =>
    montarLinha(categoria.chave, "categoria", categoria.nome, categoria, categoria.percentual)
  ),
  ...dados.grupos.map((grupo) =>
    montarLinha(`grupo-${grupo.chave}`, "grupo", `Subtotal ${grupo.nome}`, grupo, grupo.percentual)
  ),
  montarLinha("total", "total", "Total", dados.total, 100),
];

export const formatarCelulasLinhaArrecadacao = (linha, formatarValor) => [
  linha.rotulo,
  formatarQuantidade(linha.quantidade),
  formatarValor(linha.estacionamento),
  formatarValor(linha.notificacoes),
  formatarValor(linha.valor),
  formatarPercentual(linha.percentual),
];

export const categoriasComValor = (categorias = []) =>
  categorias.filter((categoria) => Number(categoria.valor) > 0);

export const CORES_GRUPOS = {
  app: "#1B5FAA",
  sem_app: "#2E9E6B",
};

export const corDaCategoria = (chave) => CORES_CATEGORIAS[chave] || CORES_CATEGORIAS.outros;

export const percentualDoTotal = (valor, total) =>
  Number(total) > 0 ? (Number(valor || 0) / Number(total)) * 100 : 0;

export const agruparCategoriasPorGrupo = (dados) =>
  dados.grupos.map((grupo) => ({
    ...grupo,
    categorias: categoriasComValor(
      dados.categorias.filter((categoria) => categoria.grupo === grupo.chave)
    ),
  }));
