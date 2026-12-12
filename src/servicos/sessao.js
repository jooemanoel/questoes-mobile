// Igual ao do questoes-web (src/services/sessao.js), onde ficam os testes: mude os dois juntos.
// Sessão de estudo: a lista de questões, a posição e as respostas dadas.
// Funções puras, testadas em test/sessao.test.js: recebem a sessão e devolvem outra.
//
// {
//   idTopico,                 filtro que deu origem à sessão (null = todas)
//   questoes,                 na ordem em que aparecem
//   indice,                   questão na tela
//   vistas,                   { idQuestao: true } das que já apareceram (vista sem resposta = pulada)
//   respostas,                { idQuestao: { opcao, acertou } }
//   antes,                    { idQuestao: histórico de antes da sessão }, para o aviso "já respondeu"
//   encerrada                 o resultado está na tela
// }
import { priorizarNaoRespondidas } from "./selecao.js";

export function criarSessao(idTopico, questoes, historico = {}) {
  const antes = {};
  for (const q of questoes) if (historico[q.id]) antes[q.id] = historico[q.id];
  const vistas = questoes.length ? { [questoes[0].id]: true } : {};
  return { idTopico, questoes, indice: 0, vistas, respostas: {}, antes, encerrada: false };
}

/** Guarda a resposta da questão na tela. Se ela já foi respondida nesta sessão, nada muda. */
export function responderNaSessao(sessao, opcao) {
  const questao = sessao.questoes[sessao.indice];
  if (!questao || sessao.respostas[questao.id]) return sessao;
  const resposta = { opcao, acertou: opcao === questao.gabarito };
  return { ...sessao, respostas: { ...sessao.respostas, [questao.id]: resposta } };
}

/** Vai para uma questão (índice fora da lista: a primeira ou a última). Reabre a sessão encerrada. */
export function irPara(sessao, indice) {
  const i = Math.max(0, Math.min(indice, sessao.questoes.length - 1));
  const vistas = { ...sessao.vistas, [sessao.questoes[i].id]: true };
  return { ...sessao, indice: i, vistas, encerrada: false };
}

/** Próxima questão, respondida ou não a atual; depois da última, o resultado. */
export function avancar(sessao) {
  if (sessao.indice >= sessao.questoes.length - 1) return encerrar(sessao);
  return irPara(sessao, sessao.indice + 1);
}

/** Questão anterior; a partir do resultado, volta à questão em que a sessão estava. */
export function voltar(sessao) {
  return irPara(sessao, sessao.encerrada ? sessao.indice : sessao.indice - 1);
}

export function encerrar(sessao) {
  return { ...sessao, encerrada: true };
}

/** { acertos, erros, emBranco } */
export function resumoDaSessao(sessao) {
  const respostas = Object.values(sessao.respostas);
  const acertos = respostas.filter((r) => r.acertou).length;
  return { acertos, erros: respostas.length - acertos, emBranco: sessao.questoes.length - respostas.length };
}

/** Índice da primeira questão sem resposta (-1 = todas respondidas). */
export function primeiraEmBranco(sessao) {
  return sessao.questoes.findIndex((q) => !sessao.respostas[q.id]);
}

/** Ids das questões vistas e deixadas sem resposta. */
export function puladas(sessao) {
  return new Set(Object.keys(sessao.vistas).filter((id) => !sessao.respostas[id]));
}

/** Ordem de uma sessão nova: as puladas na anterior, as nunca respondidas e as menos vistas. */
export function ordenarParaEstudo(lista, historico, idsPulados = new Set()) {
  const ordenada = priorizarNaoRespondidas(lista, historico);
  return [...ordenada.filter((q) => idsPulados.has(q.id)), ...ordenada.filter((q) => !idsPulados.has(q.id))];
}
