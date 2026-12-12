// Igual ao do questoes-web (src/services/titulos.js): mude os dois juntos.
// Nomes curtos e legíveis para as barras e as listas.

/** "CGU 2026 · AFFC Tecnologia" → "CGU 2026". */
export const siglaConcurso = (concurso) => (concurso?.nome ?? "").split(" · ")[0];

/** "CONHECIMENTOS ESPECÍFICOS - CARGO 4: ..." → "CONHECIMENTOS ESPECÍFICOS". */
export const tituloCurto = (titulo) => titulo.split(" - ")[0];

const MINUSCULAS = new Set(
  "de da do das dos e a o as os à às ao aos em na no nas nos com por sem um uma ano".split(" ")
);

/** "LÍNGUA PORTUGUESA" → "Língua Portuguesa" (títulos de edital costumam vir em maiúsculas). */
export function tituloLegivel(titulo) {
  if (titulo !== titulo.toLocaleUpperCase("pt-BR")) return titulo;
  return titulo
    .toLocaleLowerCase("pt-BR")
    .split(" ")
    .map((p, i) => {
      if (i > 0 && MINUSCULAS.has(p)) return p;
      // Palavras de até 3 letras fora da lista acima costumam ser siglas: "SUS", "TI".
      if (p.replace(/[^\p{L}]/gu, "").length <= 3) return p.toLocaleUpperCase("pt-BR");
      return p.charAt(0).toLocaleUpperCase("pt-BR") + p.slice(1);
    })
    .join(" ");
}
