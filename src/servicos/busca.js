// Igual ao do questoes-web (src/services/busca.js), onde ficam os testes: mude os dois juntos.
// Busca nas questões do concurso aberto. Funções puras, testadas em test/busca.test.js.
//
// Procura no enunciado, no texto de apoio, no código, nas alternativas e no título do tópico.
// O comentário e o gabarito ficam de fora, para o resultado não entregar a resposta.
//
// Ignora maiúsculas, acentos e pontuação, e compara a partir do começo das palavras: "ato" acha
// "atos", mas não "contrato". Primeiro procura a expressão inteira; se ela não aparece em nenhuma
// questão, procura as que tenham todas as palavras, em qualquer ordem. "8112" acha "8.112".

const TAMANHO_MINIMO = 2;
const TAMANHO_TRECHO = 200; // caracteres mostrados de um texto longo
const ANTES = 60; // caracteres mantidos antes da primeira ocorrência

const MARCAS = /\p{M}/gu; // acentos separados pela decomposição NFD
const LETRA_OU_NUMERO = /[\p{L}\p{N}]/u;
const NAO_PALAVRA = /[^\p{L}\p{N}]+/gu;

/** "Não há, porém..." → "nao ha porem" */
export function normalizar(texto) {
  return String(texto ?? "").normalize("NFD").replace(MARCAS, "").toLowerCase().replace(NAO_PALAVRA, " ").trim();
}

/** O mesmo texto de normalizar(), com a posição de cada caractere no original (para marcar o trecho). */
function normalizarComMapa(texto) {
  let norm = "";
  const inicio = [];
  const fim = [];
  for (let i = 0; i < texto.length; ) {
    const largura = texto.codePointAt(i) > 0xffff ? 2 : 1;
    const base = texto.slice(i, i + largura).normalize("NFD").replace(MARCAS, "").toLowerCase();
    if (base && LETRA_OU_NUMERO.test(base)) {
      for (const ch of base) {
        norm += ch;
        inicio.push(i);
        fim.push(i + largura);
      }
    } else if (base && norm && !norm.endsWith(" ")) {
      norm += " ";
      inicio.push(i);
      fim.push(i + largura);
    }
    i += largura;
  }
  return { norm: norm.trimEnd(), inicio, fim };
}

// Texto normalizado só tem letras, números e espaços: não há o que escapar na expressão regular.
const noComecoDaPalavra = (padrao) => new RegExp(`(^| )(${padrao})`, "gu");

/** "8112" → "8 ?112(?![0-9])": acha "8.112" (que normalizado vira "8 112") e não acha "81123". */
function padraoDoNumero(digitos) {
  return `${digitos.replace(/(?<=\d)(?=(?:\d{3})+$)/g, " ?")}(?![0-9])`;
}

/** "Lei nº 8.112" → um padrão por palavra ou número. */
function padroes(consulta) {
  const semMilhar = String(consulta).replace(/(?<=\d)\.(?=\d{3}(?!\d))/g, "");
  return normalizar(semMilhar)
    .split(" ")
    .filter(Boolean)
    .map((p) => (/^\d+$/.test(p) ? padraoDoNumero(p) : p));
}

/** Há o que buscar? Um número vale mesmo com um algarismo só. */
export function consultaValida(consulta) {
  const norm = normalizar(consulta);
  return norm.length >= TAMANHO_MINIMO || /^\d$/.test(norm);
}

/** Prepara as questões para a busca: [{ questao, texto, norm, normTopico }]. */
export function indexar(questoes, tituloDoTopico = () => "") {
  return questoes.map((questao) => {
    const texto = [questao.textoBase, questao.enunciado, questao.codigo, (questao.alternativas ?? []).join(" · ")]
      .filter(Boolean)
      .join("\n");
    return { questao, texto, norm: normalizar(texto), normTopico: normalizar(tituloDoTopico(questao.topicoId)) };
  });
}

/**
 * → { termos, separadas, itens: [{ questao, texto }] }, na ordem do edital.
 * termos: expressões regulares, para trecho().
 * separadas: a expressão inteira não foi achada, e o resultado é o das palavras soltas.
 */
export function buscar(indice, consulta) {
  if (!consultaValida(consulta)) return { termos: [], separadas: false, itens: [] };
  const palavras = padroes(consulta);
  const procurar = (termos) => ({
    termos,
    itens: indice.filter((i) => termos.every((t) => i.norm.search(t) !== -1 || i.normTopico.search(t) !== -1)),
  });
  const inteira = procurar([noComecoDaPalavra(palavras.join(" "))]);
  if (inteira.itens.length || palavras.length < 2) return { ...inteira, separadas: false };
  return { ...procurar([...new Set(palavras)].map(noComecoDaPalavra)), separadas: true };
}

/** Divide o texto em partes [texto, marcado], com as ocorrências dos termos (de buscar) marcadas. */
export function marcar(texto, termos) {
  const { norm, inicio, fim } = normalizarComMapa(texto);
  const faixas = [];
  for (const t of termos) {
    for (const m of norm.matchAll(t)) {
      const p = m.index + m[1].length;
      if (m[2]) faixas.push([inicio[p], fim[p + m[2].length - 1]]);
    }
  }
  faixas.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const partes = [];
  let cursor = 0;
  for (const [de, ate] of faixas) {
    if (de < cursor) continue; // dentro de outra marcação
    if (de > cursor) partes.push([texto.slice(cursor, de), false]);
    partes.push([texto.slice(de, ate), true]);
    cursor = ate;
  }
  if (cursor < texto.length) partes.push([texto.slice(cursor), false]);
  return partes;
}

/** Trecho em volta da primeira ocorrência, cortado em espaços, com os termos marcados. */
export function trecho(texto, termos) {
  const partes = marcar(texto, termos);
  if (texto.length <= TAMANHO_TRECHO) return partes;
  const primeira = partes[0]?.[1] ? 0 : (partes[0]?.[0].length ?? 0);
  let de = partes.length > 1 ? Math.max(0, primeira - ANTES) : 0;
  if (de > 0) {
    const espaco = texto.indexOf(" ", de);
    if (espaco !== -1 && espaco < primeira) de = espaco + 1;
  }
  let ate = Math.min(texto.length, de + TAMANHO_TRECHO);
  if (ate < texto.length) {
    const espaco = texto.lastIndexOf(" ", ate);
    if (espaco > primeira) ate = espaco;
  }
  const saida = marcar(texto.slice(de, ate), termos);
  if (de > 0) saida.unshift(["… ", false]);
  if (ate < texto.length) saida.push([" …", false]);
  return saida;
}
