import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import dayjs from "dayjs";

const mockRequisicoes = { urls: [], falhaArrecadacao: false };

const mockArrecadacao = {
  periodo: { dataInicio: "2026-12-02", dataFim: "2026-12-02" },
  total: {
    quantidade: 120,
    valor: 850.5,
    estacionamento: { quantidade: 110, valor: 720.5 },
    notificacoes: { quantidade: 10, valor: 130 },
  },
  categorias: [
    {
      chave: "debito_automatico",
      nome: "Débito automático",
      grupo: "app",
      quantidade: 40,
      valor: 500,
      percentual: 58.8,
      estacionamento: { quantidade: 39, valor: 487 },
      notificacoes: { quantidade: 1, valor: 13 },
    },
    { chave: "pagamento_app", nome: "Pagamento pelo app", grupo: "app", quantidade: 0, valor: 0, percentual: 0 },
    { chave: "dinheiro", nome: "Dinheiro", grupo: "sem_app", quantidade: 80, valor: 350.5, percentual: 41.2 },
  ],
  grupos: [
    { chave: "app", nome: "Aplicativo", quantidade: 40, valor: 500, percentual: 58.8 },
    { chave: "sem_app", nome: "Sem aplicativo", quantidade: 80, valor: 350.5, percentual: 41.2 },
  ],
};

jest.mock("../../services/createAPI", () => ({
  __esModule: true,
  default: () => ({
    get: async (url) => {
      mockRequisicoes.urls.push(url);
      if (url.startsWith("/financeiro/admin/saldo-total")) {
        return { data: { data: { saldoTotal: 12345.67, quantidadeUsuarios: 321 } } };
      }
      if (mockRequisicoes.falhaArrecadacao) {
        const erro = new Error("falha");
        erro.response = { status: 400, data: { msg: { msg: "Período inválido." } } };
        throw erro;
      }
      return { data: { data: mockArrecadacao } };
    },
  }),
}));

jest.mock("@mantine/dates", () => ({
  DatePickerInput: () => <div data-testid="calendario" />,
}));

jest.mock("../../components/Carregamento", () => () => <div data-testid="carregando" />);

import ArrecadacaoFormaPagamento from "../../components/Dashboard/ArrecadacaoFormaPagamento";
import {
  agruparCategoriasPorGrupo,
  calcularPeriodoRapido,
  codificarConsulta,
  descreverPeriodoSelecionado,
  montarConsultaPeriodo,
  percentualDoTotal,
} from "../../util/arrecadacao";
import { formatarReais } from "../../util/formatarReais";

const reaisNaTela = (valor) => formatarReais(valor).replace(/\s/g, " ");

const montar = async () => {
  render(<ArrecadacaoFormaPagamento />);
  await act(async () => {});
};

describe("M02 · arrecadação por forma de pagamento", () => {
  beforeEach(() => {
    localStorage.clear();
    mockRequisicoes.urls = [];
    mockRequisicoes.falhaArrecadacao = false;
  });

  test("M02-arrecadacao: mostra o saldo total dos usuários e a quantidade com saldo", async () => {
    await montar();
    expect(screen.getByText("Saldo dos usuários")).toBeTruthy();
    expect(screen.getByText(reaisNaTela(12345.67))).toBeTruthy();
    expect(screen.getByText("321 com saldo agora")).toBeTruthy();
  });

  test("M02-arrecadacao: consulta arrecadação e saldo ao montar", async () => {
    await montar();
    expect(mockRequisicoes.urls.some((url) => url.startsWith("/financeiro/admin/arrecadacao?query="))).toBe(true);
    expect(mockRequisicoes.urls).toContain("/financeiro/admin/saldo-total");
  });

  test("M02-arrecadacao: a tabela traz formas, subtotais por grupo e total com percentuais", async () => {
    await montar();
    fireEvent.click(screen.getByText("Tabela"));
    const linhaDebito = screen.getByText("Débito automático").closest("tr");
    expect(linhaDebito.textContent).toContain("58,80%");
    expect(screen.getByText("Subtotal Aplicativo")).toBeTruthy();
    expect(screen.getByText("Subtotal Sem aplicativo")).toBeTruthy();
    expect(screen.getAllByText("Total")).toHaveLength(2);
    expect(screen.getByText("100,00%")).toBeTruthy();
  });

  test("M02-arrecadacao: a tabela separa estacionamento e notificações de cada forma", async () => {
    await montar();
    fireEvent.click(screen.getByText("Tabela"));
    const cabecalho = screen.getAllByRole("columnheader").map((coluna) => coluna.textContent);
    expect(cabecalho).toEqual(["Forma", "Qtd.", "Estacionamento", "Notificações", "Total", "%"]);
    const linha = screen.getByText("Débito automático").closest("tr");
    expect(linha.textContent).toContain(formatarReais(487));
    expect(linha.textContent).toContain(formatarReais(13));
    expect(linha.textContent).toContain(formatarReais(500));
  });

  test("M02-arrecadacao: o resumo mostra total, estacionamento e notificações com o percentual", async () => {
    await montar();
    expect(screen.getByText(reaisNaTela(850.5))).toBeTruthy();
    expect(screen.getByText("120 pagamentos")).toBeTruthy();
    expect(screen.getByText(reaisNaTela(720.5))).toBeTruthy();
    expect(screen.getByText("84,71% do total")).toBeTruthy();
    expect(screen.getByText(reaisNaTela(130))).toBeTruthy();
    expect(screen.getByText("15,29% do total")).toBeTruthy();
  });

  test("M02-arrecadacao: os blocos Aplicativo e Sem aplicativo listam só as formas com valor", async () => {
    await montar();
    expect(screen.getByText("Aplicativo")).toBeTruthy();
    expect(screen.getByText("Sem aplicativo")).toBeTruthy();
    expect(screen.getByText("Débito automático")).toBeTruthy();
    expect(screen.getByText("Dinheiro")).toBeTruthy();
    expect(screen.queryByText("Pagamento pelo app")).toBeNull();
  });

  test("M02-arrecadacao: mostra a mensagem da API quando a consulta falha", async () => {
    mockRequisicoes.falhaArrecadacao = true;
    await montar();
    expect(screen.getByText("Período inválido.")).toBeTruthy();
  });

  test("M02-arrecadacao: o botão Período revela o seletor de intervalo", async () => {
    await montar();
    expect(screen.queryByTestId("calendario")).toBeNull();
    fireEvent.click(screen.getByText("Período"));
    expect(screen.getByTestId("calendario")).toBeTruthy();
  });

  test("M02-arrecadacao: agruparCategoriasPorGrupo separa as formas por grupo e tira as zeradas", () => {
    const grupos = agruparCategoriasPorGrupo(mockArrecadacao);
    expect(grupos.map((grupo) => [grupo.chave, grupo.categorias.map((categoria) => categoria.chave)])).toEqual([
      ["app", ["debito_automatico"]],
      ["sem_app", ["dinheiro"]],
    ]);
  });

  test("M02-arrecadacao: percentualDoTotal devolve 0 quando o total é zero", () => {
    expect(percentualDoTotal(130, 850.5)).toBeCloseTo(15.285, 2);
    expect(percentualDoTotal(10, 0)).toBe(0);
  });

  test("M02-arrecadacao: montarConsultaPeriodo envia fim exclusivo e codifica em base64", () => {
    const consulta = montarConsultaPeriodo(dayjs("2026-12-01"), dayjs("2026-12-04"));
    expect(JSON.parse(consulta)).toEqual({
      where: [{ field: "periodo", operator: "BETWEEN", value: ["2026-12-01", "2026-12-05"] }],
    });
    expect(JSON.parse(atob(codificarConsulta(consulta)))).toEqual(JSON.parse(consulta));
  });

  test("M02-arrecadacao: períodos rápidos e rótulo do período", () => {
    const hoje = dayjs("2026-12-04");
    const formato = (data) => data.format("YYYY-MM-DD");
    const ontem = calcularPeriodoRapido("ontem", hoje);
    const semana = calcularPeriodoRapido("7dias", hoje);
    const mes = calcularPeriodoRapido("mes", hoje);
    expect([formato(ontem.inicio), formato(ontem.fim)]).toEqual(["2026-12-03", "2026-12-03"]);
    expect([formato(semana.inicio), formato(semana.fim)]).toEqual(["2026-11-28", "2026-12-04"]);
    expect([formato(mes.inicio), formato(mes.fim)]).toEqual(["2026-12-01", "2026-12-04"]);
    expect(descreverPeriodoSelecionado(hoje, hoje)).toBe("04/12/2026");
    expect(descreverPeriodoSelecionado(mes.inicio, mes.fim)).toBe("01/12/2026 a 04/12/2026");
  });
});
