// Componente raiz: liga o estado (hook useQuestionario) aos componentes de tela, no modelo dos
// apps Bíblia e Aulas: barra de cima (concurso, disciplina, questão e conta), a questão no meio
// e a barra de baixo (texto, tema, busca, anterior e próxima). As escolhas abrem janelas.
import { NavigationBar } from "expo-navigation-bar";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, BackHandler, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import Aviso from "./src/componentes/Aviso";
import AvisoAtualizacao from "./src/componentes/AvisoAtualizacao";
import BarraInferior from "./src/componentes/BarraInferior";
import BarraSuperior from "./src/componentes/BarraSuperior";
import BotaoPilula from "./src/componentes/BotaoPilula";
import BuscaQuestoes from "./src/componentes/BuscaQuestoes";
import CadernoImpressao from "./src/componentes/CadernoImpressao";
import CriticaQuestao from "./src/componentes/CriticaQuestao";
import EscolhaConcurso from "./src/componentes/EscolhaConcurso";
import EscolhaDisciplina from "./src/componentes/EscolhaDisciplina";
import Janela from "./src/componentes/Janela";
import ListaQuestoes from "./src/componentes/ListaQuestoes";
import ListaRolavel from "./src/componentes/ListaRolavel";
import PainelConta from "./src/componentes/PainelConta";
import PlacarSessao from "./src/componentes/PlacarSessao";
import QuestaoItem from "./src/componentes/QuestaoItem";
import TelaLogin from "./src/componentes/TelaLogin";
import { avisar } from "./src/estado/aviso";
import { encerrarSessao } from "./src/estado/sessao";
import { MAXIMO_NO_CADERNO, useQuestionario } from "./src/estado/useQuestionario";
import { useEstilos } from "./src/estilos";
import { limparDownloads, verificarAtualizacao } from "./src/servicos/atualizacao";
import { siglaConcurso } from "./src/servicos/titulos";

const TITULOS = { concurso: "Concurso", disciplina: "Disciplina", questao: "Questões da sessão", busca: "Buscar", conta: "Conta" };
// A partir daqui a grade de questões usa a janela na altura máxima.
const MUITAS_QUESTOES = 40;

export default function App() {
  return (
    <SafeAreaProvider>
      <Questionario />
    </SafeAreaProvider>
  );
}

function Questionario() {
  const q = useQuestionario();
  const { etapa, sessao, carregar, sincronizarAgora, voltarParaEscolha, fecharImpressao } = q;
  const { cores, e } = useEstilos();
  const margens = useSafeAreaInsets();

  // Tela de login, por cima de qualquer etapa (ao fechar, a etapa continua onde estava).
  // O login é opcional: sem conta, o histórico fica só neste aparelho.
  const [pediuLogin, setPediuLogin] = useState(false);
  const telaLogin = pediuLogin && !q.usuario; // ao entrar, a tela some sozinha

  // Janela aberta: "concurso", "disciplina", "questao", "busca", "conta" ou null.
  const [janela, setJanela] = useState(null);
  // "responder" na tela ou "imprimir" um caderno: vale na tela inicial e na janela.
  const [modoEscolha, setModoEscolha] = useState("responder");

  // Versão nova publicada no GitHub ({ versao, url }) ou null. Consulta ao abrir e ao voltar
  // para o app; "Depois" esconde o aviso daquela versão até reabrir o app.
  const [atualizacao, setAtualizacao] = useState(null);
  const [adiada, setAdiada] = useState(null);

  useEffect(() => {
    carregar();
  }, [carregar]);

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

  // Erro de sincronização (que não seja falta de internet): avisa no rodapé.
  useEffect(() => {
    if (q.sincronizacao.estado === "erro") avisar(`Não foi possível sincronizar: ${q.sincronizacao.mensagem}`, "erro");
  }, [q.sincronizacao.estado, q.sincronizacao.mensagem]);

  // Cor da janela nativa (aparece atrás do app em transições).
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(cores.fundo).catch(() => {});
  }, [cores.fundo]);

  // Botão "voltar" do Android: fecha o login, depois o caderno, depois a sessão (que fica guardada,
  // "em andamento"). Na tela inicial, fecha o app. As janelas se fecham sozinhas (Modal).
  useEffect(() => {
    let voltar = null;
    if (telaLogin) voltar = () => setPediuLogin(false);
    else if (etapa === "imprimindo") voltar = fecharImpressao;
    else if (etapa === "sessao" || etapa === "vazio") voltar = voltarParaEscolha;
    if (!voltar) return;
    const assinatura = BackHandler.addEventListener("hardwareBackPress", () => {
      voltar();
      return true;
    });
    return () => assinatura.remove();
  }, [etapa, telaLogin, fecharImpressao, voltarParaEscolha]);

  // Rolagem: volta ao topo a cada nova tela/questão e desce até a crítica ao responder.
  const rolagem = useRef(null);
  const posicao = useRef({ y: 0, altura: 0 });
  const recemRespondida = useRef(false);

  useEffect(() => {
    rolagem.current?.scrollTo({ y: 0, animated: false });
  }, [etapa, telaLogin, sessao?.idTopico, q.questaoAtual?.id, sessao?.encerrada]);

  function responder(opcao) {
    recemRespondida.current = true;
    q.responder(opcao);
  }

  /** Se a crítica da resposta recém-dada ficou abaixo da parte visível, rola até ela. */
  function mostrarCritica(evento) {
    if (!recemRespondida.current) return; // voltou a uma questão já respondida: fica no topo
    recemRespondida.current = false;
    const { y } = evento.nativeEvent.layout;
    const { y: rolado, altura } = posicao.current;
    if (y + 120 > rolado + altura) rolagem.current?.scrollTo({ y: Math.max(0, y - 16), animated: true });
  }

  // ---------- Janelas ----------

  const fecharJanela = () => setJanela(null);

  function abrirJanela(qual) {
    // Fora do caderno, a janela abre sempre em "responder": senão, quem imprimiu uma vez abriria
    // outro caderno ao trocar de disciplina.
    if (qual === "disciplina") setModoEscolha(etapa === "imprimindo" ? "imprimir" : "responder");
    setJanela(qual);
  }

  /** Fecha a janela e faz o que foi escolhido nela. */
  const aoEscolher = (acao) => (valor) => {
    fecharJanela();
    acao(valor);
  };

  function escolherConcurso(id) {
    // Escolher o que já está aberto não recarrega nada (a não ser que a carga tenha falhado).
    if (id !== q.concurso?.id || etapa === "erro") q.abrirConcurso(id);
  }

  function sair() {
    setPediuLogin(false); // senão, quem entrou por essa tela voltaria para ela
    // As respostas ainda não enviadas ficam guardadas na conta e saem no próximo login.
    encerrarSessao();
    avisar("Você saiu da conta.");
  }

  // ---------- Textos das barras ----------

  const temQuestoes = q.todasQuestoes.length > 0;
  let disciplinaBarra = "";
  if (etapa === "imprimindo") disciplinaBarra = "Imprimir caderno";
  else if (temQuestoes) disciplinaBarra = sessao ? q.rotuloBarra : "Escolher disciplina";
  let questaoBarra = "";
  if (etapa === "sessao") questaoBarra = sessao.encerrada ? "Fim" : `${q.indiceAtual + 1}/${q.questoes.length}`;
  let rotuloProxima = "Próxima questão";
  if (q.temProxima && q.ehUltimaQuestao) rotuloProxima = "Ver resultado";
  else if (q.temProxima && !q.respostaAtual) rotuloProxima = "Pular esta questão";

  const escolhaDisciplina = {
    grupos: q.opcoesDeEstudo,
    totalGeral: q.todasQuestoes.length,
    totalRespondidas: q.totalRespondidas,
    totalSimulado: q.totalSimulado,
    emAndamento: q.emAndamento,
    modo: modoEscolha,
    aoMudarModo: setModoEscolha,
  };

  return (
    <View style={e.app}>
      {/* As barras são coloridas nos dois temas: ícones do sistema claros. No login não há barra de baixo. */}
      <StatusBar style="light" />
      <NavigationBar style={telaLogin && !cores.escuro ? "dark" : "light"} />

      <BarraSuperior
        titulo={telaLogin ? "Entrar" : q.concurso ? null : "Questões"}
        concurso={siglaConcurso(q.concurso)}
        disciplina={disciplinaBarra}
        questao={questaoBarra}
        usuario={q.usuario}
        sincronizacao={q.sincronizacao}
        mostrarConta={!telaLogin}
        aoAbrir={abrirJanela}
      />

      <ScrollView
        ref={rolagem}
        style={{ flex: 1 }}
        contentContainerStyle={[e.pagina, { paddingBottom: telaLogin ? margens.bottom + 48 : 28 }]}
        keyboardShouldPersistTaps="handled"
        onLayout={(ev) => (posicao.current.altura = ev.nativeEvent.layout.height)}
        onScroll={(ev) => (posicao.current.y = ev.nativeEvent.contentOffset.y)}
        scrollEventThrottle={100}
      >
        {atualizacao && atualizacao.versao !== adiada && (
          <AvisoAtualizacao atualizacao={atualizacao} aoAdiar={() => setAdiada(atualizacao.versao)} />
        )}

        {telaLogin ? <TelaLogin aoVoltar={() => setPediuLogin(false)} /> : conteudo()}
      </ScrollView>

      {!telaLogin && (
        <BarraInferior
          temAnterior={q.temAnterior}
          temProxima={q.temProxima}
          rotuloProxima={rotuloProxima}
          podeBuscar={temQuestoes}
          aoAnterior={q.anterior}
          aoProxima={q.proxima}
          aoBuscar={() => abrirJanela("busca")}
        />
      )}

      <Janela
        titulo={TITULOS[janela] ?? ""}
        aberta={janela !== null}
        alta={janela === "busca" || (janela === "questao" && q.questoes.length > MUITAS_QUESTOES)}
        aoFechar={fecharJanela}
      >
        {janela === "concurso" && (
          <ListaRolavel>
            {(refAtual) => (
              <EscolhaConcurso concursos={q.concursos} idAtual={q.concurso?.id} aoEscolher={aoEscolher(escolherConcurso)} refAtual={refAtual} />
            )}
          </ListaRolavel>
        )}
        {janela === "disciplina" && (
          <ListaRolavel>
            {(refAtual) => (
              <EscolhaDisciplina
                {...escolhaDisciplina}
                atual={sessao ? sessao.idTopico : undefined}
                aoEscolher={aoEscolher(q.iniciar)}
                aoImprimir={aoEscolher(q.abrirImpressao)}
                refAtual={refAtual}
              />
            )}
          </ListaRolavel>
        )}
        {janela === "questao" && sessao && (
          <ListaQuestoes
            sessao={sessao}
            resumo={q.resumo}
            aoEscolher={aoEscolher(q.irParaQuestao)}
            aoVerResultado={aoEscolher(q.verResultado)}
            aoRecomecar={aoEscolher(q.recomecar)}
          />
        )}
        {janela === "busca" && (
          <BuscaQuestoes questoes={q.todasQuestoes} topicosPorId={q.topicosPorId} aoEscolher={aoEscolher(q.abrirQuestao)} />
        )}
        {janela === "conta" && (
          <PainelConta
            usuario={q.usuario}
            sincronizacao={q.sincronizacao}
            concurso={q.concurso}
            respondidas={q.totalRespondidas}
            total={q.todasQuestoes.length}
            aoEntrar={aoEscolher(() => setPediuLogin(true))}
            aoSair={aoEscolher(sair)}
            aoSincronizar={sincronizarAgora}
            aoApagarHistorico={q.apagarHistorico}
          />
        )}
      </Janela>

      <Aviso sobreBarra={!telaLogin} />
    </View>
  );

  /** O meio da tela, conforme a etapa do questionário. */
  function conteudo() {
    switch (etapa) {
      case "carregando":
        return (
          <View style={[e.aviso, e.carregando]}>
            <ActivityIndicator color={cores.destaque} />
            <Text style={e.texto}>Carregando questões…</Text>
          </View>
        );

      case "erro":
        return (
          <View style={[e.aviso, e.avisoErro]}>
            <Text style={e.texto}>Não foi possível carregar as questões.</Text>
            <Text style={e.detalhe}>{q.mensagemErro}</Text>
            <BotaoPilula titulo="Tentar de novo" aoTocar={carregar} style={{ alignSelf: "flex-start" }} />
          </View>
        );

      case "escolhendo-concurso":
        return (
          <>
            <Text style={e.subtitulo}>Qual concurso você quer estudar?</Text>
            <EscolhaConcurso concursos={q.concursos} aoEscolher={escolherConcurso} />
          </>
        );

      case "escolhendo":
        return (
          <>
            <Text style={e.detalhe}>{q.concurso.nome}</Text>
            <Text style={e.subtitulo}>O que você quer estudar?</Text>
            <EscolhaDisciplina {...escolhaDisciplina} aoEscolher={q.iniciar} aoImprimir={q.abrirImpressao} />
          </>
        );

      case "imprimindo":
        return (
          <CadernoImpressao
            concurso={q.concurso}
            caderno={q.caderno}
            topicos={q.topicos}
            rotulo={q.rotuloDe(q.caderno.idTopico)}
            maximo={MAXIMO_NO_CADERNO}
            aoSortear={q.sortearCaderno}
            aoVoltar={fecharImpressao}
          />
        );

      case "vazio":
        return (
          <View style={e.aviso}>
            <Text style={e.texto}>Nenhuma questão cadastrada para {q.rotuloFiltro}.</Text>
            <BotaoPilula titulo="Escolher outra disciplina" aoTocar={() => abrirJanela("disciplina")} />
          </View>
        );

      default:
        return sessao.encerrada ? resultado() : questao();
    }
  }

  function questao() {
    return (
      <>
        <View style={e.linhaSessao}>
          <Text style={e.detalhe}>
            {q.respondidasAntes > 0 ? `${q.respondidasAntes} de ${q.questoes.length} já respondidas antes` : ""}
          </Text>
          <PlacarSessao {...q.resumo} />
        </View>

        <QuestaoItem
          key={q.questaoAtual.id}
          questao={q.questaoAtual}
          topico={q.topicoAtual}
          historico={q.historicoQuestaoAtual}
          respostaDada={q.respostaAtual?.opcao ?? null}
          bloqueada={!!q.respostaAtual}
          aoResponder={responder}
        />

        {q.respostaAtual && (
          <CriticaQuestao
            acertou={q.respostaAtual.acertou}
            gabarito={q.questaoAtual.gabarito}
            multiplaEscolha={(q.questaoAtual.alternativas?.length ?? 0) > 0}
            comentario={q.questaoAtual.comentario}
            ehUltimaQuestao={q.ehUltimaQuestao}
            aoAvancar={q.proxima}
            onLayout={mostrarCritica}
          />
        )}
      </>
    );
  }

  function resultado() {
    const faltam = q.resumo.emBranco > 0;
    return (
      <View style={e.aviso}>
        <View>
          <Text style={[e.subtitulo, { marginBottom: 4 }]}>Resultado da sessão</Text>
          <Text style={e.detalhe}>{q.rotuloFiltro}</Text>
        </View>
        <PlacarSessao {...q.resumo} grande />
        {faltam && <Text style={e.detalhe}>As questões puladas aparecem primeiro na próxima sessão desta disciplina.</Text>}
        <View style={[e.acoes, { marginTop: 4 }]}>
          {faltam && <BotaoPilula titulo="Responder as que faltam" aoTocar={q.responderEmBranco} />}
          <BotaoPilula tipo={faltam ? "secundario" : "principal"} titulo="Começar outra sessão" aoTocar={q.recomecar} />
          <BotaoPilula tipo="secundario" titulo="Trocar disciplina" aoTocar={() => abrirJanela("disciplina")} />
        </View>
      </View>
    );
  }
}
