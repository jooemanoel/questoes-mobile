// Componente raiz: liga o estado (hook useQuestionario) aos componentes de tela.
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, BackHandler, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import AvisoAtualizacao from "./src/componentes/AvisoAtualizacao";
import Botao from "./src/componentes/Botao";
import CadernoImpressao from "./src/componentes/CadernoImpressao";
import CriticaQuestao from "./src/componentes/CriticaQuestao";
import EscolhaConcurso from "./src/componentes/EscolhaConcurso";
import EscolhaDisciplina from "./src/componentes/EscolhaDisciplina";
import PlacarSessao from "./src/componentes/PlacarSessao";
import QuestaoItem from "./src/componentes/QuestaoItem";
import Aviso from "./src/componentes/Aviso";
import BarraSuperior from "./src/componentes/BarraSuperior";
import TelaLogin from "./src/componentes/TelaLogin";
import { avisar } from "./src/estado/aviso";
import { encerrarSessao } from "./src/estado/sessao";
import { limparDownloads, verificarAtualizacao } from "./src/servicos/atualizacao";
import { MAXIMO_NO_CADERNO, useQuestionario } from "./src/estado/useQuestionario";
import { useEstilos } from "./src/estilos";

export default function App() {
  return (
    <SafeAreaProvider>
      <Questionario />
    </SafeAreaProvider>
  );
}

function Questionario() {
  const q = useQuestionario();
  const { etapa, carregar, trocarDisciplina, sincronizarAgora } = q;
  // Tela de login, por cima de qualquer etapa (ao fechar, a etapa continua onde estava).
  // O login é opcional: sem conta, o histórico fica só neste aparelho.
  const [pediuLogin, setPediuLogin] = useState(false);
  const logado = !!q.usuario;
  // Ao entrar, a tela de login some sozinha.
  const contaAberta = pediuLogin && !logado;

  function sair() {
    setPediuLogin(false);
    // As respostas ainda não enviadas ficam guardadas na conta e saem no próximo login.
    encerrarSessao();
  }

  // Erro de sincronização (que não seja falta de internet): avisa no rodapé.
  useEffect(() => {
    if (q.sincronizacao.estado === "erro") avisar(`Não foi possível sincronizar: ${q.sincronizacao.mensagem}`, "erro");
  }, [q.sincronizacao.estado, q.sincronizacao.mensagem]);
  const { cores, e } = useEstilos();
  const margens = useSafeAreaInsets();
  // Tela inicial do concurso: "responder" na tela ou "imprimir" um caderno.
  // Fica aqui para não voltar a "responder" a cada caderno impresso.
  const [modoEscolha, setModoEscolha] = useState("responder");
  // Versão nova publicada no GitHub ({ versao, url }) ou null. Consulta ao abrir e ao voltar
  // para o app; "Depois" esconde o aviso daquela versão até reabrir o app.
  const [atualizacao, setAtualizacao] = useState(null);
  const [adiada, setAdiada] = useState(null);

  useEffect(() => {
    const verificar = () =>
      verificarAtualizacao().then((nova) => {
        setAtualizacao(nova);
        // Em dia: o APK baixado para a atualização (se houver) já foi instalado.
        if (!nova && Platform.OS === "android") limparDownloads();
      });
    verificar();
    const assinatura = AppState.addEventListener("change", (estado) => {
      if (estado === "active") verificar();
    });
    return () => assinatura.remove();
  }, []);

  // Ao voltar para o app, tenta enviar o que ficou na fila e trazer o que foi feito no web.
  useEffect(() => {
    const assinatura = AppState.addEventListener("change", (estado) => {
      if (estado === "active") sincronizarAgora();
    });
    return () => assinatura.remove();
  }, [sincronizarAgora]);

  // Botão "voltar" do Android fecha a tela da conta.
  useEffect(() => {
    if (!contaAberta) return;
    const assinatura = BackHandler.addEventListener("hardwareBackPress", () => {
      setPediuLogin(false);
      return true;
    });
    return () => assinatura.remove();
  }, [contaAberta]);

  // Rolagem: volta ao topo a cada nova tela/questão e desce até a crítica ao responder.
  const rolagem = useRef(null);
  const posicao = useRef({ y: 0, altura: 0 });

  useEffect(() => {
    carregar();
  }, [carregar]);

  // Cor da janela nativa (aparece atrás do app em transições).
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(cores.fundo).catch(() => {});
  }, [cores.fundo]);

  useEffect(() => {
    if (etapa !== "corrigida") rolagem.current?.scrollTo({ y: 0, animated: false });
  }, [etapa, q.indiceAtual, contaAberta]);

  // Botão "voltar" do Android: durante a sessão, volta à escolha da disciplina
  // (como "Trocar disciplina"). Na lista de concursos aberta por "Trocar concurso",
  // volta ao concurso que já estava carregado. Na tela inicial, fecha o app normalmente.
  useEffect(() => {
    const emTelaInterna =
      ["respondendo", "corrigida", "fim", "vazio", "imprimindo"].includes(etapa) ||
      (etapa === "escolhendo-concurso" && q.concursoCarregado);
    if (!emTelaInterna || contaAberta) return;
    const assinatura = BackHandler.addEventListener("hardwareBackPress", () => {
      trocarDisciplina();
      return true;
    });
    return () => assinatura.remove();
  }, [etapa, trocarDisciplina, q.concursoCarregado, contaAberta]);

  /** Se a crítica ficou abaixo da parte visível, rola até ela. */
  function mostrarCritica(evento) {
    const { y } = evento.nativeEvent.layout;
    const { y: rolado, altura } = posicao.current;
    if (y + 120 > rolado + altura) rolagem.current?.scrollTo({ y: Math.max(0, y - 16), animated: true });
  }

  // O placar só faz sentido durante uma sessão (e no resultado final).
  const emSessao = ["respondendo", "corrigida", "fim"].includes(etapa);


  return (
    <View style={e.app}>
      {/* A barra é colorida nos dois temas: ícones claros na barra de status. */}
      <StatusBar style="light" />
      <BarraSuperior
        logado={logado}
        sincronizacao={q.sincronizacao}
        entrando={contaAberta}
        aoEntrar={() => setPediuLogin(true)}
        aoSair={sair}
      />

      <ScrollView
        ref={rolagem}
        contentContainerStyle={[e.pagina, { paddingTop: 16, paddingBottom: margens.bottom + 48 }]}
        onLayout={(ev) => (posicao.current.altura = ev.nativeEvent.layout.height)}
        onScroll={(ev) => (posicao.current.y = ev.nativeEvent.contentOffset.y)}
        scrollEventThrottle={100}
      >
        {!contaAberta && ((q.concurso && etapa !== "escolhendo-concurso") || emSessao) && (
          <View style={e.cabecalho}>
            <Text style={[e.nomeConcurso, { flexShrink: 1 }]}>{q.concurso?.nome}</Text>
            {emSessao && <PlacarSessao acertos={q.acertos} erros={q.erros} />}
          </View>
        )}

        {atualizacao && atualizacao.versao !== adiada && (
          <AvisoAtualizacao atualizacao={atualizacao} aoAdiar={() => setAdiada(atualizacao.versao)} />
        )}

        {contaAberta && <TelaLogin aoVoltar={() => setPediuLogin(false)} />}

        {/* Cada bloco abaixo corresponde a uma etapa do questionário */}
        {!contaAberta && (
          <>

            {etapa === "carregando" && (
              <View style={[e.aviso, e.carregando]}>
                <ActivityIndicator color={cores.destaque} />
                <Text style={e.texto}>Carregando questões…</Text>
              </View>
            )}

            {etapa === "erro" && (
              <View style={[e.aviso, e.avisoErro]}>
                <Text style={e.texto}>Não foi possível carregar as questões.</Text>
                <Text style={e.detalhe}>{q.mensagemErro}</Text>
                <View style={e.acoes}>
                  <Botao titulo="Tentar de novo" aoTocar={carregar} />
                  {q.podeTrocarConcurso && <Botao tipo="secundario" titulo="Trocar concurso" aoTocar={q.trocarConcurso} />}
                </View>
              </View>
            )}

            {etapa === "escolhendo-concurso" && (
              <EscolhaConcurso concursos={q.concursos} idAtual={q.concurso?.id ?? null} aoEscolher={q.abrirConcurso} />
            )}

            {etapa === "escolhendo" && (
              <EscolhaDisciplina
                podeTrocarConcurso={q.podeTrocarConcurso}
                grupos={q.opcoesDeEstudo}
                totalGeral={q.todasQuestoes.length}
                totalRespondidas={q.totalRespondidas}
                totalSimulado={q.totalSimulado}
                modo={modoEscolha}
                aoMudarModo={setModoEscolha}
                aoEscolher={q.iniciar}
                aoImprimir={q.abrirImpressao}
                aoApagarHistorico={q.apagarHistorico}
                aoTrocarConcurso={q.trocarConcurso}
              />
            )}

            {etapa === "imprimindo" && q.caderno && (
              <CadernoImpressao
                concurso={q.concurso}
                caderno={q.caderno}
                topicos={q.topicos}
                rotulo={q.rotuloDe(q.caderno.idTopico)}
                maximo={MAXIMO_NO_CADERNO}
                aoSortear={q.sortearCaderno}
                aoVoltar={trocarDisciplina}
              />
            )}

            {etapa === "vazio" && (
              <View style={e.aviso}>
                <Text style={e.texto}>Nenhuma questão cadastrada para {q.rotuloFiltro}.</Text>
                <Botao titulo="Escolher outra disciplina" aoTocar={trocarDisciplina} />
              </View>
            )}

            {(etapa === "respondendo" || etapa === "corrigida") && (
              <>
                <View style={e.barraSessao}>
                  <Text style={e.progresso}>
                    Questão {q.indiceAtual + 1} de {q.questoes.length} · {q.rotuloFiltro}
                  </Text>
                  <Botao tipo="link" titulo="Trocar disciplina" aoTocar={trocarDisciplina} />
                </View>

                {q.respondidasNaSessao > 0 && (
                  <Text style={[e.detalhe, e.historico]}>
                    Você já respondeu {q.respondidasNaSessao} de {q.questoes.length} questões.{" "}
                    {q.respondidasNaSessao < q.questoes.length
                      ? "As ainda não respondidas aparecem primeiro."
                      : "As respondidas menos vezes aparecem primeiro."}
                  </Text>
                )}

                <QuestaoItem
                  questao={q.questaoAtual}
                  topico={q.topicoAtual}
                  historico={q.historicoQuestaoAtual}
                  respostaDada={q.respostaDada}
                  bloqueada={etapa === "corrigida"}
                  aoResponder={q.responder}
                />

                {etapa === "corrigida" && (
                  <CriticaQuestao
                    acertou={q.acertou}
                    gabarito={q.questaoAtual.gabarito}
                    multiplaEscolha={(q.questaoAtual.alternativas?.length ?? 0) > 0}
                    comentario={q.questaoAtual.comentario}
                    ehUltimaQuestao={q.ehUltimaQuestao}
                    aoAvancar={q.proxima}
                    onLayout={mostrarCritica}
                  />
                )}
          </>
        )}

        {etapa === "fim" && (
          <View style={e.aviso}>
            <Text style={e.subtitulo}>Sessão concluída</Text>
            <Text style={e.detalhe}>{q.rotuloFiltro}</Text>
            <Text style={e.texto}>
              Você respondeu {q.questoes.length} questões: {q.acertos} acertos e {q.erros} erros.
            </Text>
            <View style={[e.acoes, { marginTop: 4 }]}>
              <Botao titulo="Recomeçar" aoTocar={q.recomecar} />
              <Botao tipo="secundario" titulo="Trocar disciplina" aoTocar={trocarDisciplina} />
            </View>
          </View>
        )}
          </>
        )}
      </ScrollView>
      <Aviso />
    </View>
  );
}
