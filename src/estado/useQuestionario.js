// Hook: reúne o estado e as regras da sessão de estudo (equivale ao composable
// useQuestionario da versão Vue). Os componentes só exibem dados e avisam o que
// o usuário fez; quem decide o que acontece em seguida é este arquivo.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buscarConcursos, buscarConteudo, carregarQuestoes, enviarHistorico } from "../servicos/api";
import { gravarLocal, lerLocal } from "../servicos/armazenamento";
import {
  contarPendentes,
  lerHistorico,
  limparHistorico,
  migrarDadosAntigos,
  registrarResposta,
  sincronizarHistorico,
} from "../servicos/historico";
import { encerrarSessao, obterToken, obterUsuario, useUsuario } from "./sessao";
import { montarSimulado, pertenceAo, priorizarNaoRespondidas, totalDoSimulado } from "../servicos/selecao";

const CHAVE_CONCURSO = "concurso-atual";

// Espera depois de uma resposta antes de sincronizar: várias respostas seguidas vão num lote só.
const ESPERA_SINCRONIZACAO_MS = 5000;

/** Filtro especial: o simulado com a composição da prova (concurso.distribuicao). */
export const ID_SIMULADO = "simulado";

/** Limite do caderno impresso (100 questões de múltipla escolha dão umas 30 páginas). */
export const MAXIMO_NO_CADERNO = 100;

/**
 * A tela está sempre em UMA destas etapas:
 *   "carregando"           -> buscando dados na API
 *   "erro"                 -> a busca falhou
 *   "escolhendo-concurso"  -> escolha do concurso (só quando há mais de um)
 *   "escolhendo"           -> tela inicial do concurso: escolha da disciplina
 *   "vazio"                -> a disciplina escolhida não tem questões
 *   "respondendo"          -> questão na tela, aguardando a resposta
 *   "corrigida"            -> resposta dada, crítica visível
 *   "fim"                  -> todas as questões da sessão respondidas
 *   "imprimindo"           -> montagem do caderno para imprimir ou salvar em PDF
 */
export function useQuestionario() {
  // ---------- Estado ----------
  const [etapa, setEtapa] = useState("carregando");
  const [mensagemErro, setMensagemErro] = useState("");

  const [concursos, setConcursos] = useState([]); // catálogo da API
  const [concurso, setConcurso] = useState(null); // concurso em estudo
  const [idCarregado, setIdCarregado] = useState(null); // concurso cujos dados estão na memória

  const [todasQuestoes, setTodasQuestoes] = useState([]); // todas as questões do concurso
  const [questoes, setQuestoes] = useState([]); // só as da disciplina escolhida, em ordem de estudo
  const [filtroAtual, setFiltroAtual] = useState(null); // id do tópico escolhido (null = todas, ID_SIMULADO = simulado)

  const [indiceAtual, setIndiceAtual] = useState(0);
  const [respostaDada, setRespostaDada] = useState(null); // "C"/"E", uma letra da alternativa ou null

  const [acertos, setAcertos] = useState(0);
  const [erros, setErros] = useState(0);

  const [topicos, setTopicos] = useState([]); // lista plana do conteudo.json do concurso

  // Questões do concurso já respondidas: { id: { vezes, acertos, ultima } }.
  // Sem login, as deste aparelho; com login, as da conta (sincronizadas com o web).
  const [historico, setHistorico] = useState({});

  const usuario = useUsuario();
  // Sincronização do histórico com a conta:
  //   estado: "desligada" (sem login) | "sincronizando" | "em-dia" | "pendente" (sem conexão) | "erro"
  const [sincronizacao, setSincronizacao] = useState({ estado: "desligada", pendentes: 0, mensagem: "" });
  // Concurso cujo histórico está na tela (lido nos temporizadores e respostas da API, que
  // não enxergam o estado atual do React).
  const concursoAberto = useRef(null);
  const temporizadorSincronizacao = useRef(null);

  // Quantas questões da sessão já tinham sido respondidas quando ela começou.
  const [respondidasNaSessao, setRespondidasNaSessao] = useState(0);

  // Histórico da questão atual como estava ANTES de respondê-la agora
  // (null = nunca respondida). É guardado ao exibir a questão, para que a
  // resposta dada nesta sessão não altere o aviso.
  const [historicoQuestaoAtual, setHistoricoQuestaoAtual] = useState(null);

  // Cada abertura de concurso recebe um número; uma resposta da API que chegue
  // depois de o usuário trocar de concurso é ignorada.
  const carregamentoAtual = useRef(0);

  // Caderno para imprimir:
  // { idTopico, simulado, quantidade, disponiveis, questoes, faltas, geradoEm } ou null
  const [caderno, setCaderno] = useState(null);

  // ---------- Valores derivados ----------
  const topicosPorId = useMemo(() => new Map(topicos.map((t) => [t.id, t])), [topicos]);

  const questaoAtual = questoes[indiceAtual];
  const acertou = respostaDada !== null && respostaDada === questaoAtual?.gabarito;
  const ehUltimaQuestao = indiceAtual === questoes.length - 1;
  const podeTrocarConcurso = concursos.length > 1;
  // Questões do simulado da prova (0 = o concurso não tem a distribuição cadastrada).
  const totalSimulado = totalDoSimulado(concurso?.distribuicao);
  // Os dados na memória são do concurso atual (dá para voltar à escolha da disciplina).
  const concursoCarregado = idCarregado !== null && idCarregado === concurso?.id;

  /** Quantas das questões existentes já foram respondidas ao menos uma vez. */
  const totalRespondidas = useMemo(
    () => todasQuestoes.filter((q) => historico[q.id]).length,
    [todasQuestoes, historico]
  );

  /**
   * Opções da tela inicial: cada item do edital (nível 1) com suas
   * disciplinas (nível 2) e a quantidade de questões de cada um.
   * Itens sem nenhuma questão não aparecem.
   */
  const opcoesDeEstudo = useMemo(() => {
    const contar = (id) => todasQuestoes.filter((q) => pertenceAo(q, id)).length;
    const naProva = concurso?.distribuicao || {};
    return topicos
      .filter((t) => t.nivel === 1)
      .map((grupo) => ({
        id: grupo.id,
        titulo: grupo.titulo,
        total: contar(grupo.id),
        disciplinas: topicos
          .filter((t) => t.parentId === grupo.id)
          .map((d) => ({ id: d.id, titulo: d.titulo, total: contar(d.id), naProva: naProva[d.id] ?? null }))
          .filter((d) => d.total > 0),
      }))
      .filter((grupo) => grupo.total > 0);
  }, [topicos, todasQuestoes, concurso]);

  /** Nome do filtro em uso, exibido durante a sessão. */
  /** Nome de um filtro: "Todas as disciplinas", "Simulado da prova" ou "2.3 Título". */
  const rotuloDe = useCallback(
    (idTopico) => {
      if (!idTopico) return "Todas as disciplinas";
      if (idTopico === ID_SIMULADO) return `Simulado da prova (${totalSimulado} questões)`;
      const topico = topicosPorId.get(idTopico);
      return topico ? `${topico.id} ${topico.titulo}` : idTopico;
    },
    [topicosPorId, totalSimulado]
  );

  const rotuloFiltro = useMemo(() => rotuloDe(filtroAtual), [rotuloDe, filtroAtual]);

  /** Disciplina (nível 2) e tópico da questão atual, para dar contexto. */
  const topicoAtual = useMemo(() => {
    const id = questaoAtual?.topicoId;
    const topico = id && topicosPorId.get(id);
    if (!topico) return null;

    const idDisciplina = id.split(".").slice(0, 2).join(".");
    const disciplina = topicosPorId.get(idDisciplina);

    return {
      id: topico.id,
      titulo: topico.titulo,
      disciplina: disciplina && disciplina !== topico ? disciplina.titulo : "",
    };
  }, [questaoAtual, topicosPorId]);

  // ---------- Ações ----------

  /**
   * Envia as respostas pendentes e traz as dadas em outros aparelhos.
   * Sem login (ou sem concurso aberto) não faz nada. Sem conexão, as respostas
   * ficam na fila e saem na próxima tentativa.
   */
  const sincronizarAgora = useCallback(async () => {
    clearTimeout(temporizadorSincronizacao.current);
    const conta = obterUsuario();
    const idConcurso = concursoAberto.current;
    if (!conta || !idConcurso) {
      setSincronizacao({ estado: "desligada", pendentes: 0, mensagem: "" });
      return;
    }
    // Ignora o resultado se, no meio do caminho, trocou o concurso ou a conta.
    const continuaValido = () => concursoAberto.current === idConcurso && obterUsuario()?.id === conta.id;
    setSincronizacao((atual) => ({ ...atual, estado: "sincronizando" }));
    const tokenUsado = obterToken();
    let estado = "em-dia";
    let mensagem = "";
    try {
      const atualizado = await sincronizarHistorico(idConcurso, conta.id, (corpo) =>
        enviarHistorico(idConcurso, corpo, tokenUsado)
      );
      if (continuaValido()) setHistorico(atualizado);
    } catch (erro) {
      if (erro.status === 401) {
        if (obterToken() === tokenUsado) encerrarSessao(); // o efeito abaixo atualiza a tela
        return;
      }
      estado = erro.status === 0 ? "pendente" : "erro";
      mensagem = erro.message;
    }
    if (continuaValido()) setSincronizacao({ estado, pendentes: contarPendentes(idConcurso, conta.id), mensagem });
  }, []);

  function agendarSincronizacao() {
    if (!obterUsuario()) return;
    clearTimeout(temporizadorSincronizacao.current);
    temporizadorSincronizacao.current = setTimeout(sincronizarAgora, ESPERA_SINCRONIZACAO_MS);
  }

  // Entrou ou saiu da conta: troca o histórico exibido e sincroniza.
  const idUsuario = usuario?.id ?? null;
  const idUsuarioAnterior = useRef(idUsuario);
  useEffect(() => {
    if (idUsuarioAnterior.current === idUsuario) return;
    idUsuarioAnterior.current = idUsuario;
    if (concursoAberto.current) setHistorico(lerHistorico(concursoAberto.current, idUsuario));
    sincronizarAgora();
  }, [idUsuario, sincronizarAgora]);

  useEffect(() => () => clearTimeout(temporizadorSincronizacao.current), []);

  /** Carrega as questões e o conteúdo do concurso e vai para a escolha da disciplina. */
  const abrir = useCallback(async (escolhido) => {
    const meuCarregamento = ++carregamentoAtual.current;
    concursoAberto.current = null;
    setEtapa("carregando");
    setMensagemErro("");
    setConcurso(escolhido);
    gravarLocal(CHAVE_CONCURSO, escolhido.id);

    try {
      // As duas buscas são independentes, então rodam em paralelo.
      const [{ questoes: listaQuestoes }, conteudo] = await Promise.all([
        carregarQuestoes(escolhido), // usa a cópia do aparelho se a lista não mudou
        buscarConteudo(escolhido.id),
      ]);
      if (meuCarregamento !== carregamentoAtual.current) return;

      setTopicos(conteudo);
      setTodasQuestoes(listaQuestoes);
      concursoAberto.current = escolhido.id;
      setHistorico(lerHistorico(escolhido.id, obterUsuario()?.id));
      setFiltroAtual(null);
      setIdCarregado(escolhido.id);
      setEtapa("escolhendo");
      sincronizarAgora();
    } catch (erro) {
      if (meuCarregamento !== carregamentoAtual.current) return;
      setMensagemErro(erro.message);
      setEtapa("erro");
    }
  }, [sincronizarAgora]);

  /** Busca o catálogo e abre o último concurso estudado (ou pede para escolher). */
  const carregar = useCallback(async () => {
    setEtapa("carregando");
    setMensagemErro("");
    migrarDadosAntigos();

    let lista;
    try {
      lista = await buscarConcursos();
    } catch (erro) {
      setMensagemErro(erro.message);
      setEtapa("erro");
      return;
    }
    setConcursos(lista);

    const salvo = lerLocal(CHAVE_CONCURSO);
    const escolhido = lista.find((c) => c.id === salvo) ?? (lista.length === 1 ? lista[0] : null);
    if (escolhido) await abrir(escolhido);
    else setEtapa("escolhendo-concurso");
  }, [abrir]);

  /** Abre o concurso escolhido na lista. */
  function abrirConcurso(idConcurso) {
    const escolhido = concursos.find((c) => c.id === idConcurso);
    if (escolhido) abrir(escolhido);
  }

  /** Inicia uma sessão com as questões do tópico escolhido (null = todas, ID_SIMULADO = simulado). */
  function iniciar(idTopico) {
    const lista =
      idTopico === ID_SIMULADO
        ? montarSimulado(todasQuestoes, concurso.distribuicao, historico).questoes
        : priorizarNaoRespondidas(
            todasQuestoes.filter((q) => pertenceAo(q, idTopico)),
            historico
          );
    setFiltroAtual(idTopico);
    setQuestoes(lista);
    setRespondidasNaSessao(lista.filter((q) => historico[q.id]).length);
    setHistoricoQuestaoAtual(historicoDe(lista[0]));
    setIndiceAtual(0);
    setRespostaDada(null);
    setAcertos(0);
    setErros(0);
    setEtapa(lista.length > 0 ? "respondendo" : "vazio");
  }

  function responder(opcao) {
    if (etapa !== "respondendo") return; // evita responder duas vezes

    const certo = opcao === questaoAtual.gabarito;
    setRespostaDada(opcao);
    if (certo) setAcertos((n) => n + 1);
    else setErros((n) => n + 1);

    setHistorico(registrarResposta(concurso.id, historico, questaoAtual.id, certo, usuario?.id));
    agendarSincronizacao();
    setEtapa("corrigida");
  }

  function proxima() {
    if (etapa !== "corrigida") return;

    if (ehUltimaQuestao) {
      setEtapa("fim");
      return;
    }

    setIndiceAtual(indiceAtual + 1);
    setRespostaDada(null);
    setHistoricoQuestaoAtual(historicoDe(questoes[indiceAtual + 1]));
    setEtapa("respondendo");
  }

  /** Histórico salvo de uma questão (null = nunca respondida). */
  function historicoDe(questao) {
    return (questao && historico[questao.id]) || null;
  }

  /**
   * Abre a montagem do caderno com as questões do tópico (null = todas) ou com um
   * simulado (ID_SIMULADO). Responder no papel não entra no histórico.
   */
  function abrirImpressao(idTopico) {
    const simulado = idTopico === ID_SIMULADO;
    const disponiveis = simulado ? totalSimulado : todasQuestoes.filter((q) => pertenceAo(q, idTopico)).length;
    const base = { idTopico, simulado, disponiveis };
    setCaderno(sortear(base, Math.min(disponiveis, 20, MAXIMO_NO_CADERNO)));
    setEtapa("imprimindo");
  }

  /** Sorteia (de novo) as questões do caderno aberto; no simulado, a quantidade é a da prova. */
  function sortearCaderno(quantidade) {
    if (caderno) setCaderno(sortear(caderno, quantidade));
  }

  function sortear(base, quantidade) {
    let questoesSorteadas;
    let faltas = [];
    if (base.simulado) {
      ({ questoes: questoesSorteadas, faltas } = montarSimulado(todasQuestoes, concurso.distribuicao, historico));
    } else {
      const limite = Math.max(1, Math.min(quantidade, base.disponiveis, MAXIMO_NO_CADERNO));
      questoesSorteadas = priorizarNaoRespondidas(
        todasQuestoes.filter((q) => pertenceAo(q, base.idTopico)),
        historico
      ).slice(0, limite);
    }
    return { ...base, quantidade: questoesSorteadas.length, questoes: questoesSorteadas, faltas, geradoEm: new Date() };
  }

  /** Repete a mesma disciplina, em nova ordem. */
  function recomecar() {
    iniciar(filtroAtual);
  }

  /** Volta para a tela inicial de escolha da disciplina. */
  function trocarDisciplina() {
    setEtapa("escolhendo");
  }

  /** Volta para a escolha do concurso. */
  function trocarConcurso() {
    if (podeTrocarConcurso) setEtapa("escolhendo-concurso");
  }

  /** Esquece quais questões do concurso já foram respondidas (com login, em todos os aparelhos). */
  function apagarHistorico() {
    setHistorico(limparHistorico(concurso.id, usuario?.id));
    sincronizarAgora();
  }

  // Tudo o que os componentes podem usar:
  return {
    etapa,
    mensagemErro,
    concursos,
    concurso,
    podeTrocarConcurso,
    concursoCarregado,
    totalSimulado,
    caderno,
    topicos,
    topicosPorId,
    rotuloDe,
    todasQuestoes,
    questoes,
    indiceAtual,
    questaoAtual,
    respostaDada,
    acertou,
    ehUltimaQuestao,
    acertos,
    erros,
    totalRespondidas,
    respondidasNaSessao,
    historicoQuestaoAtual,
    topicoAtual,
    opcoesDeEstudo,
    rotuloFiltro,
    carregar,
    abrirConcurso,
    iniciar,
    responder,
    proxima,
    recomecar,
    trocarDisciplina,
    trocarConcurso,
    apagarHistorico,
    usuario,
    sincronizacao,
    sincronizarAgora,
    abrirImpressao,
    sortearCaderno,
  };
}

