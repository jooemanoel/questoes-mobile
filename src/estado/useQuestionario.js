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
import { disciplinaDe, montarSimulado, pertenceAo, priorizarNaoRespondidas, totalDoSimulado } from "../servicos/selecao";
import {
  avancar,
  criarSessao,
  encerrar,
  irPara,
  ordenarParaEstudo,
  primeiraEmBranco,
  puladas,
  responderNaSessao,
  resumoDaSessao,
  voltar,
} from "../servicos/sessao";
import { tituloCurto, tituloLegivel } from "../servicos/titulos";

const CHAVE_CONCURSO = "concurso-atual";

// Espera depois de uma resposta antes de sincronizar: várias respostas seguidas vão num lote só.
const ESPERA_SINCRONIZACAO_MS = 5000;

/** Filtro especial: o simulado com a composição da prova (concurso.distribuicao). */
export const ID_SIMULADO = "simulado";

/** Limite do caderno impresso (100 questões de múltipla escolha dão umas 30 páginas). */
export const MAXIMO_NO_CADERNO = 100;

const SEM_QUESTOES = [];

const chaveDaSessao = (idConcurso, idTopico) => `${idConcurso}|${idTopico ?? ""}`;

/**
 * A tela está sempre em UMA destas etapas:
 *   "carregando"           -> buscando dados na API
 *   "erro"                 -> a busca falhou
 *   "escolhendo-concurso"  -> escolha do concurso (só quando há mais de um)
 *   "escolhendo"           -> tela inicial do concurso: escolha da disciplina
 *   "vazio"                -> a disciplina escolhida não tem questões
 *   "sessao"               -> uma questão na tela (respondida ou não) ou o resultado (sessao.encerrada)
 *   "imprimindo"           -> montagem do caderno para imprimir ou salvar em PDF
 */
export function useQuestionario() {
  // ---------- Estado ----------
  const [etapa, setEtapa] = useState("carregando");
  const [mensagemErro, setMensagemErro] = useState("");

  const [concursos, setConcursos] = useState([]); // catálogo da API
  const [concurso, setConcurso] = useState(null); // concurso em estudo

  const [todasQuestoes, setTodasQuestoes] = useState([]); // todas as questões do concurso

  // Sessão na tela (ver servicos/sessao.js) e as que ficaram pela metade. Trocar de disciplina ou
  // de concurso não perde as respostas: ao voltar, a sessão continua de onde parou. Ficam só em
  // memória; o que é permanente é o histórico.
  const [sessao, setSessao] = useState(null);
  const [sessoes, setSessoes] = useState(() => new Map()); // "idConcurso|idTopico" → sessão
  // A sessão mais recente, para dois toques seguidos (antes de a tela atualizar) não contarem duas vezes.
  const sessaoAtual = useRef(null);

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

  // Cada abertura de concurso recebe um número; uma resposta da API que chegue
  // depois de o usuário trocar de concurso é ignorada.
  const carregamentoAtual = useRef(0);

  // Caderno para imprimir:
  // { idTopico, simulado, quantidade, disponiveis, questoes, faltas, geradoEm } ou null
  const [caderno, setCaderno] = useState(null);

  // ---------- Valores derivados ----------
  const topicosPorId = useMemo(() => new Map(topicos.map((t) => [t.id, t])), [topicos]);

  const questoes = sessao?.questoes ?? SEM_QUESTOES;
  const indiceAtual = sessao?.indice ?? 0;
  const questaoAtual = questoes[indiceAtual];
  // Resposta desta sessão à questão atual ({ opcao, acertou }) ou null.
  const respostaAtual = sessao?.respostas[questaoAtual?.id] ?? null;
  const resumo = useMemo(() => (sessao ? resumoDaSessao(sessao) : { acertos: 0, erros: 0, emBranco: 0 }), [sessao]);
  // Quantas questões da sessão já tinham sido respondidas quando ela começou.
  const respondidasAntes = Object.keys(sessao?.antes ?? {}).length;
  // Histórico da questão atual ANTES desta sessão, para a resposta dada agora não mudar o aviso.
  const historicoQuestaoAtual = sessao?.antes[questaoAtual?.id] ?? null;
  const ehUltimaQuestao = indiceAtual === questoes.length - 1;
  const temAnterior = etapa === "sessao" && (sessao.encerrada || indiceAtual > 0);
  const temProxima = etapa === "sessao" && !sessao.encerrada;
  // Questões do simulado da prova (0 = o concurso não tem a distribuição cadastrada).
  const totalSimulado = totalDoSimulado(concurso?.distribuicao);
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
    const contarRespondidas = (id) => todasQuestoes.filter((q) => historico[q.id] && pertenceAo(q, id)).length;
    const naProva = concurso?.distribuicao || {};
    return topicos
      .filter((t) => t.nivel === 1)
      .map((grupo) => ({
        id: grupo.id,
        titulo: grupo.titulo,
        total: contar(grupo.id),
        respondidas: contarRespondidas(grupo.id),
        disciplinas: topicos
          .filter((t) => t.parentId === grupo.id)
          .map((d) => ({
            id: d.id,
            titulo: d.titulo,
            total: contar(d.id),
            respondidas: contarRespondidas(d.id),
            naProva: naProva[d.id] ?? null,
          }))
          .filter((d) => d.total > 0),
      }))
      .filter((grupo) => grupo.total > 0);
  }, [topicos, todasQuestoes, concurso, historico]);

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

  /** Nome do filtro em uso, no resultado da sessão. */
  const rotuloFiltro = rotuloDe(sessao?.idTopico ?? null);

  /** O mesmo, curto, para a barra superior. */
  const rotuloBarra = useMemo(() => {
    const id = sessao?.idTopico;
    if (!id) return "Todas as disciplinas";
    if (id === ID_SIMULADO) return "Simulado da prova";
    return tituloLegivel(tituloCurto(topicosPorId.get(id)?.titulo ?? id));
  }, [sessao?.idTopico, topicosPorId]);

  /** Sessões do concurso deixadas pela metade: { idTopico: "questão 12 de 57" } ("" = todas). */
  const emAndamento = useMemo(() => {
    const saida = {};
    for (const [chave, s] of sessoes) {
      if (s.encerrada || chave !== chaveDaSessao(concurso?.id, s.idTopico)) continue;
      if (s.indice > 0 || Object.keys(s.respostas).length > 0) {
        saida[s.idTopico ?? ""] = `questão ${s.indice + 1} de ${s.questoes.length}`;
      }
    }
    return saida;
  }, [sessoes, concurso?.id]);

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
      disciplina: disciplina && disciplina !== topico ? tituloLegivel(disciplina.titulo) : "",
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
    sessaoAtual.current = null;
    setSessao(null);
    setCaderno(null);
    setTodasQuestoes([]);
    setTopicos([]);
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

  /** Estuda o tópico (null = todas, ID_SIMULADO = simulado): continua a sessão aberta ou começa outra. */
  function iniciar(idTopico) {
    const aberta = sessoes.get(chaveDaSessao(concurso.id, idTopico));
    if (aberta && !aberta.encerrada) mostrarSessao(aberta);
    else novaSessao(idTopico);
  }

  /** Começa uma sessão do zero. idPrimeira: questão que deve abrir a sessão (vinda da busca). */
  function novaSessao(idTopico, idPrimeira = null) {
    let lista;
    if (idTopico === ID_SIMULADO) {
      lista = montarSimulado(todasQuestoes, concurso.distribuicao, historico).questoes;
    } else {
      const ultima = sessoes.get(chaveDaSessao(concurso.id, idTopico));
      lista = ordenarParaEstudo(
        todasQuestoes.filter((q) => pertenceAo(q, idTopico)),
        historico,
        ultima ? puladas(ultima) : undefined
      );
    }
    if (idPrimeira) lista.sort((a, b) => (b.id === idPrimeira) - (a.id === idPrimeira));
    mostrarSessao(criarSessao(idTopico, lista, historico));
  }

  /** Põe a sessão na tela e a guarda entre as abertas. */
  function mostrarSessao(nova) {
    sessaoAtual.current = nova;
    setSessao(nova);
    setSessoes((todas) => new Map(todas).set(chaveDaSessao(concurso.id, nova.idTopico), nova));
    setEtapa(nova.questoes.length > 0 ? "sessao" : "vazio");
  }

  function responder(opcao) {
    const atual = sessaoAtual.current;
    if (etapa !== "sessao" || !atual || atual.encerrada) return;
    const nova = responderNaSessao(atual, opcao);
    if (nova === atual) return; // já respondida nesta sessão: não conta de novo

    mostrarSessao(nova);
    const { id } = nova.questoes[nova.indice];
    setHistorico(registrarResposta(concurso.id, historico, id, nova.respostas[id].acertou, usuario?.id));
    agendarSincronizacao();
  }

  /** Próxima questão, mesmo sem responder a atual; depois da última, o resultado. */
  function proxima() {
    if (temProxima) mostrarSessao(avancar(sessaoAtual.current));
  }

  function anterior() {
    if (temAnterior) mostrarSessao(voltar(sessaoAtual.current));
  }

  function irParaQuestao(indice) {
    if (sessao) mostrarSessao(irPara(sessaoAtual.current, indice));
  }

  function verResultado() {
    if (sessao) mostrarSessao(encerrar(sessaoAtual.current));
  }

  /** Volta à primeira questão sem resposta da sessão. */
  function responderEmBranco() {
    const indice = primeiraEmBranco(sessao);
    if (indice !== -1) irParaQuestao(indice);
  }

  /** Abre uma questão achada na busca: na sessão atual, se ela faz parte, ou na da disciplina dela. */
  function abrirQuestao(questao) {
    const idDisciplina = disciplinaDe(questao.topicoId);
    for (const s of [sessao, sessoes.get(chaveDaSessao(concurso.id, idDisciplina))]) {
      const indice = s && !s.encerrada ? s.questoes.findIndex((q) => q.id === questao.id) : -1;
      if (indice !== -1) return mostrarSessao(irPara(s, indice));
    }
    novaSessao(idDisciplina, questao.id);
  }

  /** Repete a mesma disciplina, em nova ordem (as puladas primeiro). */
  function recomecar() {
    novaSessao(sessao.idTopico);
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

  /** Fecha o caderno: volta para a sessão que estava na tela ou para a escolha da disciplina. */
  const fecharImpressao = useCallback(() => setEtapa(sessaoAtual.current ? "sessao" : "escolhendo"), []);

  /** Sai da sessão para a escolha da disciplina (botão "voltar" do Android). A sessão fica guardada. */
  const voltarParaEscolha = useCallback(() => {
    sessaoAtual.current = null;
    setSessao(null);
    setEtapa("escolhendo");
  }, []);

  /** Esquece quais questões do concurso já foram respondidas (com login, em todos os aparelhos). */
  function apagarHistorico() {
    setHistorico(limparHistorico(concurso.id, usuario?.id));
    // As sessões abertas continuam, mas sem o aviso de "já respondeu esta questão".
    const prefixo = chaveDaSessao(concurso.id, "");
    setSessoes((todas) => new Map([...todas].map(([c, s]) => [c, c.startsWith(prefixo) ? { ...s, antes: {} } : s])));
    if (sessaoAtual.current) {
      sessaoAtual.current = { ...sessaoAtual.current, antes: {} };
      setSessao(sessaoAtual.current);
    }
    sincronizarAgora();
  }

  // Tudo o que os componentes podem usar:
  return {
    etapa,
    mensagemErro,
    concursos,
    concurso,
    totalSimulado,
    caderno,
    topicos,
    topicosPorId,
    rotuloDe,
    todasQuestoes,
    sessao,
    questoes,
    indiceAtual,
    questaoAtual,
    respostaAtual,
    resumo,
    ehUltimaQuestao,
    temAnterior,
    temProxima,
    totalRespondidas,
    respondidasAntes,
    historicoQuestaoAtual,
    topicoAtual,
    opcoesDeEstudo,
    emAndamento,
    rotuloFiltro,
    rotuloBarra,
    carregar,
    abrirConcurso,
    iniciar,
    responder,
    proxima,
    anterior,
    irParaQuestao,
    verResultado,
    responderEmBranco,
    abrirQuestao,
    recomecar,
    voltarParaEscolha,
    apagarHistorico,
    usuario,
    sincronizacao,
    sincronizarAgora,
    abrirImpressao,
    sortearCaderno,
    fecharImpressao,
  };
}

