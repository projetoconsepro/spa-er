import React, { useCallback, useEffect, useRef, useState } from "react";
import { DatePickerInput } from "@mantine/dates";
import "dayjs/locale/pt-br";
import createAPI from "../../services/createAPI";
import ValidarRequisicao from "../../util/ValidarRequisicao";
import { formatarReais } from "../../util/formatarReais";
import { INTERVALO_ATUALIZACAO_DASHBOARD_MS } from "../../util/intervaloDashboard";
import {
  COLUNAS_TABELA_ARRECADACAO,
  CORES_GRUPOS,
  PERIODOS_RAPIDOS,
  agruparCategoriasPorGrupo,
  calcularPeriodoRapido,
  categoriasComValor,
  codificarConsulta,
  corDaCategoria,
  descreverPeriodoSelecionado,
  formatarCelulasLinhaArrecadacao,
  formatarPercentual,
  formatarQuantidade,
  montarConsultaPeriodo,
  montarLinhasTabelaArrecadacao,
  percentualDoTotal,
} from "../../util/arrecadacao";
import CarroLoading from "../Carregamento";
import AtualizacaoInfo from "./AtualizacaoInfo";

const CHAVE_PERSONALIZADO = "personalizado";
const MENSAGEM_ERRO = "Não foi possível carregar a arrecadação.";
const COR_TEXTO = "#1F2937";
const COR_BORDA = "#E9EDF2";
const ESTILO_BLOCO = { background: "#F8FAFC", border: `1px solid ${COR_BORDA}`, borderRadius: 12 };
const ESTILO_ROTULO = { fontSize: "0.7rem", letterSpacing: "0.04em" };

const ESTILO_LINHA = {
  categoria: undefined,
  grupo: { backgroundColor: "#F5F7FA", fontWeight: 600 },
  total: { fontWeight: 700, borderTop: "2px solid #D1D5DB" },
};

const BotaoAlternancia = ({ ativo, children, ...props }) => (
  <button
    type="button"
    className={`btn btnAlternancia w-auto py-1 ${ativo ? "btn-primary" : "btn-outline-primary"}`}
    aria-pressed={ativo}
    {...props}
  >
    {children}
  </button>
);

const Marcador = ({ cor, tamanho = 8 }) => (
  <span
    className="rounded-circle flex-shrink-0 d-inline-block"
    style={{ width: tamanho, height: tamanho, background: cor }}
  />
);

const Indicador = ({ rotulo, valor, detalhe, cor = COR_TEXTO }) => (
  <div className="h-100 px-2 px-sm-3 py-2" style={ESTILO_BLOCO}>
    <div className="text-muted mt-0 text-uppercase" style={ESTILO_ROTULO}>
      {rotulo}
    </div>
    <div className="text-nowrap" style={{ fontSize: "clamp(1rem, 3.6vw, 1.2rem)", fontWeight: 600, color: cor }}>
      {valor}
    </div>
    <div className="text-muted mt-0 small">{detalhe}</div>
  </div>
);

const ResumoArrecadacao = ({ dados, saldo }) => {
  const total = dados?.total;
  const parcela = (origem) => {
    if (!total) return { valor: "-", detalhe: "" };
    return {
      valor: formatarReais(total[origem]?.valor),
      detalhe: `${formatarPercentual(percentualDoTotal(total[origem]?.valor, total.valor))} do total`,
    };
  };
  return (
    <div className="row g-2 mb-4">
      <div className="col-6 col-xl-3">
        <Indicador
          rotulo="Total do período"
          valor={total ? formatarReais(total.valor) : "-"}
          detalhe={total ? `${formatarQuantidade(total.quantidade)} pagamentos` : ""}
          cor={CORES_GRUPOS.app}
        />
      </div>
      <div className="col-6 col-xl-3">
        <Indicador rotulo="Estacionamento" {...parcela("estacionamento")} />
      </div>
      <div className="col-6 col-xl-3">
        <Indicador rotulo="Notificações" {...parcela("notificacoes")} />
      </div>
      <div className="col-6 col-xl-3">
        <Indicador
          rotulo="Saldo dos usuários"
          valor={saldo ? formatarReais(saldo.saldoTotal) : "-"}
          detalhe={saldo ? `${formatarQuantidade(saldo.quantidadeUsuarios)} com saldo agora` : ""}
        />
      </div>
    </div>
  );
};

const ItemCategoria = ({ categoria }) => (
  <li className="py-2">
    <div className="d-flex justify-content-between align-items-center gap-2">
      <span className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
        <Marcador cor={corDaCategoria(categoria.chave)} />
        <span style={{ lineHeight: 1.25 }}>{categoria.nome}</span>
      </span>
      <span className="text-nowrap text-end">
        <span style={{ fontWeight: 600, color: COR_TEXTO }}>{formatarReais(categoria.valor)}</span>
        <span className="text-muted mt-0 ms-2 d-inline-block text-end" style={{ minWidth: 48 }}>
          {formatarPercentual(categoria.percentual)}
        </span>
      </span>
    </div>
    <div className="progress mt-1 mb-0" style={{ height: 5 }}>
      <div
        className="progress-bar"
        role="progressbar"
        aria-label={categoria.nome}
        aria-valuenow={categoria.percentual}
        aria-valuemin={0}
        aria-valuemax={100}
        style={{ width: `${categoria.percentual}%`, background: corDaCategoria(categoria.chave) }}
      />
    </div>
  </li>
);

const BlocoGrupo = ({ grupo }) => (
  <div className="h-100 p-2 p-sm-3" style={ESTILO_BLOCO}>
    <div
      className="d-flex justify-content-between align-items-baseline gap-2 pb-2 mb-1"
      style={{ borderBottom: `1px solid ${COR_BORDA}` }}
    >
      <span className="d-flex align-items-center gap-2 text-uppercase" style={{ ...ESTILO_ROTULO, fontWeight: 600, color: COR_TEXTO }}>
        <Marcador cor={CORES_GRUPOS[grupo.chave]} tamanho={10} />
        {grupo.nome}
      </span>
      <span className="text-nowrap">
        <span style={{ fontWeight: 600, color: CORES_GRUPOS[grupo.chave] }}>
          {formatarPercentual(grupo.percentual)}
        </span>
        <span className="text-muted mt-0 ms-2 small">{formatarReais(grupo.valor)}</span>
      </span>
    </div>
    {grupo.categorias.length > 0 ? (
      <ul className="list-unstyled small mb-0">
        {grupo.categorias.map((categoria) => (
          <ItemCategoria key={categoria.chave} categoria={categoria} />
        ))}
      </ul>
    ) : (
      <div className="text-muted mt-0 small py-3 text-center">Nenhum pagamento no período.</div>
    )}
  </div>
);

const GruposArrecadacao = ({ dados }) => (
  <div className="row g-3">
    {agruparCategoriasPorGrupo(dados).map((grupo) => (
      <div key={grupo.chave} className="col-12 col-xl-6">
        <BlocoGrupo grupo={grupo} />
      </div>
    ))}
  </div>
);

const TabelaArrecadacao = ({ dados }) => (
  <div className="table-responsive">
    <table className="table table-sm align-middle small mb-0">
      <thead>
        <tr>
          {COLUNAS_TABELA_ARRECADACAO.map((coluna, indice) => (
            <th key={coluna} className={indice === 0 ? undefined : "text-end"}>
              {coluna}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {montarLinhasTabelaArrecadacao(dados).map((linha) => (
          <tr key={linha.chave}>
            {formatarCelulasLinhaArrecadacao(linha, formatarReais).map((celula, indice) => (
              <td
                key={`${linha.chave}-${COLUNAS_TABELA_ARRECADACAO[indice]}`}
                className={indice === 0 ? undefined : "text-end text-nowrap"}
                style={ESTILO_LINHA[linha.tipo]}
              >
                {celula}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const ArrecadacaoFormaPagamento = ({ aoAtualizar }) => {
  const [selecao, setSelecao] = useState(() => ({
    chave: "hoje",
    ...calcularPeriodoRapido("hoje"),
  }));
  const [intervalo, setIntervalo] = useState([null, null]);
  const [mostrarCalendario, setMostrarCalendario] = useState(false);
  const [visao, setVisao] = useState("grafico");
  const [dados, setDados] = useState(null);
  const [periodoDados, setPeriodoDados] = useState("");
  const [saldo, setSaldo] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [ultimaAtualizacao, setUltimaAtualizacao] = useState(null);
  const requisicaoAtualRef = useRef(0);

  const buscar = useCallback(async (periodo) => {
    const idRequisicao = requisicaoAtualRef.current + 1;
    requisicaoAtualRef.current = idRequisicao;
    setCarregando(true);
    setErro(null);
    const consulta = codificarConsulta(montarConsultaPeriodo(periodo.inicio, periodo.fim));
    try {
      const resposta = await createAPI().get(`/financeiro/admin/arrecadacao?query=${consulta}`);
      if (idRequisicao !== requisicaoAtualRef.current) return;
      setDados(resposta?.data?.data ?? null);
      setPeriodoDados(descreverPeriodoSelecionado(periodo.inicio, periodo.fim));
      setUltimaAtualizacao(new Date());
    } catch (error) {
      if (idRequisicao !== requisicaoAtualRef.current) return;
      ValidarRequisicao(error);
      setDados(null);
      setErro(error?.response?.data?.msg?.msg || MENSAGEM_ERRO);
    } finally {
      if (idRequisicao === requisicaoAtualRef.current) setCarregando(false);
    }
  }, []);

  useEffect(() => {
    const buscarSaldo = async () => {
      try {
        const resposta = await createAPI().get("/financeiro/admin/saldo-total");
        setSaldo(resposta?.data?.data ?? null);
      } catch (error) {
        ValidarRequisicao(error);
      }
    };
    buscarSaldo();
    const temporizador = setInterval(buscarSaldo, INTERVALO_ATUALIZACAO_DASHBOARD_MS);
    return () => clearInterval(temporizador);
  }, []);

  useEffect(() => {
    const atualizar = () => {
      const periodo = selecao.chave === "hoje" ? calcularPeriodoRapido("hoje") : selecao;
      buscar(periodo);
    };
    atualizar();
    if (selecao.chave !== "hoje") return undefined;
    const temporizador = setInterval(atualizar, INTERVALO_ATUALIZACAO_DASHBOARD_MS);
    return () => clearInterval(temporizador);
  }, [selecao, buscar]);

  useEffect(() => {
    if (!aoAtualizar) return;
    aoAtualizar(dados ? { periodo: periodoDados, dados, saldo } : null);
  }, [aoAtualizar, dados, periodoDados, saldo]);

  const escolherPeriodoRapido = (chave) => {
    setMostrarCalendario(false);
    setIntervalo([null, null]);
    setSelecao({ chave, ...calcularPeriodoRapido(chave) });
  };

  const escolherIntervalo = (valor) => {
    setIntervalo(valor);
    if (valor[0] && valor[1]) {
      setSelecao({ chave: CHAVE_PERSONALIZADO, inicio: valor[0], fim: valor[1] });
    }
  };

  const temPagamentos = dados ? categoriasComValor(dados.categorias).length > 0 : false;

  const renderDetalhe = () => {
    if (erro) return <div className="alert alert-danger small mb-0">{erro}</div>;
    if (!dados) return carregando ? <CarroLoading /> : null;
    if (!temPagamentos) {
      return <div className="text-center text-muted mt-0 small py-5">Nenhuma arrecadação no período.</div>;
    }
    if (visao === "tabela") return <TabelaArrecadacao dados={dados} />;
    return <GruposArrecadacao dados={dados} />;
  };

  return (
    <div className="card bg-white border-0 shadow w-100">
      <div className="px-4 pt-3 pt-md-4 pb-5 position-relative text-start">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
          <div>
            <h5 className="mb-1" style={{ fontWeight: "normal" }}>
              Arrecadação por forma de pagamento
            </h5>
            <small className="text-muted mt-0">{descreverPeriodoSelecionado(selecao.inicio, selecao.fim)}</small>
          </div>
          <div className="col-12 col-md-auto d-flex flex-column align-items-stretch align-items-md-end gap-2">
            <div className="btn-group btn-group-sm grupoPeriodoArrecadacao" role="group" aria-label="Período">
              {PERIODOS_RAPIDOS.map((periodo) => (
                <BotaoAlternancia
                  key={periodo.chave}
                  ativo={selecao.chave === periodo.chave}
                  disabled={carregando}
                  onClick={() => escolherPeriodoRapido(periodo.chave)}
                >
                  {periodo.rotulo}
                </BotaoAlternancia>
              ))}
              <BotaoAlternancia
                ativo={selecao.chave === CHAVE_PERSONALIZADO || mostrarCalendario}
                disabled={carregando}
                onClick={() => setMostrarCalendario((aberto) => !aberto)}
              >
                Período
              </BotaoAlternancia>
            </div>
            {mostrarCalendario ? (
              <DatePickerInput
                type="range"
                locale="pt-br"
                size="xs"
                allowSingleDateInRange
                placeholder="Selecione o período"
                maxDate={new Date()}
                value={intervalo}
                onChange={escolherIntervalo}
                disabled={carregando}
                w={240}
              />
            ) : undefined}
          </div>
        </div>
        <ResumoArrecadacao dados={erro ? null : dados} saldo={saldo} />
        <div className="d-flex justify-content-between align-items-center gap-2 mb-3">
          <span className="text-muted mt-0 text-uppercase" style={{ ...ESTILO_ROTULO, fontWeight: 600 }}>
            Por forma de pagamento
          </span>
          <div className="btn-group btn-group-sm" role="group" aria-label="Visualização">
            <BotaoAlternancia ativo={visao === "grafico"} onClick={() => setVisao("grafico")}>
              Gráfico
            </BotaoAlternancia>
            <BotaoAlternancia ativo={visao === "tabela"} onClick={() => setVisao("tabela")}>
              Tabela
            </BotaoAlternancia>
          </div>
        </div>
        {renderDetalhe()}
        <AtualizacaoInfo data={ultimaAtualizacao} />
      </div>
    </div>
  );
};

export default ArrecadacaoFormaPagamento;
