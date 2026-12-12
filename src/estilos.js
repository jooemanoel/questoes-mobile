// Cores e estilos do app: equivalem ao estilo.css da versão web.
// O tema e o tamanho do texto são escolhidos na barra de baixo (ver estado/preferencias.js).
import { Platform, StyleSheet } from "react-native";
import { usePreferencias } from "./estado/preferencias";

export const CORES = {
  claro: {
    escuro: false,
    fundo: "#f6f7f9",
    superficie: "#ffffff",
    texto: "#1d2129",
    textoSuave: "#5b6270",
    borda: "#d9dde3",
    destaque: "#2f5bd3",
    sobreDestaque: "#ffffff",
    certo: "#1f7a3f",
    certoFundo: "#e6f4ea",
    errado: "#b3261e",
    erradoFundo: "#fbe9e7",
    // Barras, janelas e login: padrão dos apps Bíblia e Aulas.
    superficie2: "#e9edf6",
    barra: "#2f5bd3",
    sobreBarra: "#ffffff",
    botaoBarra: "rgba(255,255,255,0.14)",
    botaoBarraAtivo: "rgba(255,255,255,0.26)",
    realce: "#dbe4ff", // item atual das janelas
    sobreRealce: "#0b1a45",
    marca: "#ffe27a", // termo encontrado na busca
    sobreMarca: "#1d1b00",
  },
  escuro: {
    escuro: true,
    fundo: "#14161a",
    superficie: "#1d2026",
    texto: "#e6e8eb",
    textoSuave: "#a0a6b1",
    borda: "#343842",
    destaque: "#7c9bff",
    sobreDestaque: "#0b1a45",
    certo: "#6fcf8f",
    certoFundo: "#16301f",
    errado: "#ff8a80",
    erradoFundo: "#3a1a18",
    superficie2: "#262a33",
    barra: "#1d2129",
    sobreBarra: "#d8e2ff",
    botaoBarra: "rgba(255,255,255,0.07)",
    botaoBarraAtivo: "rgba(255,255,255,0.16)",
    realce: "#2b3c78",
    sobreRealce: "#dfe6ff",
    marca: "#8a6d00",
    sobreMarca: "#fff8de",
  },
};

export const ALTURA_BARRA = 56;
export const ALTURA_RODAPE = 64;

const FONTE_CODIGO = Platform.select({ ios: "Menlo", default: "monospace" });

// Estilos já criados, por tema e tamanho do texto.
const criados = new Map();

/** Devolve { cores, e } com os estilos do tema e do tamanho de texto atuais. */
export function useEstilos() {
  const { tema, tamanhoFonte } = usePreferencias();
  const chave = `${tema}-${tamanhoFonte}`;
  if (!criados.has(chave)) criados.set(chave, { cores: CORES[tema], e: criarEstilos(CORES[tema], tamanhoFonte) });
  return criados.get(chave);
}

/** tam: tamanho do texto da questão, das alternativas e do comentário; o resto da tela não muda. */
function criarEstilos(c, tam) {
  const linha = Math.round(tam * 1.55);
  const cartao = {
    backgroundColor: c.superficie,
    borderWidth: 1,
    borderColor: c.borda,
    borderRadius: 10,
    padding: 20,
  };
  const botao = {
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  };

  return StyleSheet.create({
    // ---------- Estrutura ----------
    app: { flex: 1, backgroundColor: c.fundo },
    pagina: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 48, width: "100%", maxWidth: 760, alignSelf: "center" },
    texto: { color: c.texto, fontSize: 16, lineHeight: 25 },

    // ---------- Questão ----------
    cartao,
    topico: { color: c.textoSuave, fontSize: 13.5, lineHeight: 20, marginBottom: 12 },
    jaRespondida: {
      color: c.textoSuave,
      fontSize: 13,
      lineHeight: 19,
      borderLeftWidth: 3,
      borderLeftColor: c.borda,
      paddingLeft: 8,
      marginBottom: 12,
    },
    naoRevisada: {
      color: c.textoSuave,
      fontSize: 13,
      lineHeight: 19,
      borderLeftWidth: 3,
      borderLeftColor: c.destaque,
      paddingLeft: 8,
      marginBottom: 12,
    },
    textoBase: {
      color: c.textoSuave,
      fontSize: tam,
      lineHeight: linha,
      borderLeftWidth: 3,
      borderLeftColor: c.borda,
      paddingVertical: 4,
      paddingLeft: 14,
      marginBottom: 16,
    },
    codigoCaixa: {
      backgroundColor: c.fundo,
      borderWidth: 1,
      borderColor: c.borda,
      borderRadius: 8,
      marginBottom: 16,
    },
    codigo: { color: c.texto, fontFamily: FONTE_CODIGO, fontSize: tam * 0.82, lineHeight: Math.round(tam * 1.2), padding: 12 },
    enunciado: { color: c.texto, fontSize: tam, lineHeight: linha, marginBottom: 20 },
    opcoes: { flexDirection: "row", gap: 12 },

    // Múltipla escolha: uma alternativa por linha, com a letra numa bolinha
    alternativas: { gap: 8 },
    alternativa: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
      borderWidth: 2,
      borderColor: c.borda,
      borderRadius: 8,
      backgroundColor: c.superficie,
      paddingVertical: 10,
      paddingHorizontal: 14,
    },
    alternativaPressionada: { borderColor: c.destaque },
    alternativaLetra: {
      minWidth: Math.round(tam * 1.65),
      height: Math.round(tam * 1.65),
      borderRadius: tam,
      borderWidth: 1,
      borderColor: c.borda,
      color: c.texto,
      fontSize: tam * 0.85,
      fontWeight: "700",
      textAlign: "center",
      lineHeight: Math.round(tam * 1.65) - 2,
      overflow: "hidden",
    },
    letraCerta: { borderColor: c.certo, color: c.certo },
    letraErrada: { borderColor: c.errado, color: c.errado },
    alternativaTexto: { color: c.texto, fontSize: tam, lineHeight: linha, flex: 1, paddingTop: 1 },

    // ---------- Botões ----------
    opcao: { ...botao, flex: 1, borderWidth: 2, borderColor: c.borda, backgroundColor: c.superficie, minHeight: 52 },
    opcaoCertoEscolhida: { borderColor: c.certo, backgroundColor: c.certoFundo },
    opcaoErradoEscolhida: { borderColor: c.errado, backgroundColor: c.erradoFundo },
    opcaoApagada: { opacity: 0.5 },
    opcaoTexto: { color: c.texto, fontSize: tam, fontWeight: "600" },

    botaoPrincipal: { ...botao, backgroundColor: c.destaque },
    botaoPrincipalTexto: { color: c.sobreDestaque, fontSize: 16, fontWeight: "600" },
    botaoSecundario: { ...botao, borderWidth: 1, borderColor: c.destaque },
    botaoSecundarioTexto: { color: c.destaque, fontSize: 16, fontWeight: "600" },
    botaoLink: { color: c.destaque, fontSize: 14.5, textDecorationLine: "underline" },
    pressionado: { opacity: 0.7 },

    // ---------- Crítica ----------
    critica: { ...cartao, marginTop: 16 },
    criticaCerto: { borderColor: c.certo, backgroundColor: c.certoFundo },
    criticaErrado: { borderColor: c.errado, backgroundColor: c.erradoFundo },
    criticaTitulo: { fontSize: 18.5, fontWeight: "700", marginBottom: 4 },
    comentario: { color: c.texto, fontSize: tam, lineHeight: linha, marginVertical: 14 },
    semComentario: { color: c.textoSuave, fontStyle: "italic" },

    // ---------- Escolha da disciplina ----------
    subtitulo: { color: c.texto, fontSize: 18.5, fontWeight: "700", marginBottom: 12 },
    tituloEscolha: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      alignItems: "baseline",
      columnGap: 12,
      rowGap: 4,
      marginBottom: 12,
    },

    // Chave "Responder na tela | Imprimir caderno"
    modo: {
      flexDirection: "row",
      alignSelf: "flex-start",
      borderWidth: 1,
      borderColor: c.borda,
      borderRadius: 8,
      overflow: "hidden",
      marginBottom: 8,
    },
    modoOpcao: { paddingVertical: 9, paddingHorizontal: 14, backgroundColor: c.superficie },
    modoOpcaoSeguinte: { borderLeftWidth: 1, borderLeftColor: c.borda },
    modoOpcaoAtiva: { backgroundColor: c.destaque },
    modoTexto: { color: c.texto, fontSize: 14.5 },
    modoTextoAtivo: { color: c.sobreDestaque, fontWeight: "600" },

    // ---------- Caderno para imprimir ----------
    quantidades: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
    quantidade: {
      borderWidth: 1,
      borderColor: c.borda,
      borderRadius: 999,
      paddingVertical: 6,
      paddingHorizontal: 14,
      backgroundColor: c.superficie,
    },
    quantidadeAtiva: { borderColor: c.destaque, backgroundColor: c.destaque },
    quantidadeTexto: { color: c.texto, fontSize: 14 },
    quantidadeTextoAtivo: { color: c.sobreDestaque, fontWeight: "600" },
    resumoLinha: { flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 4 },
    negrito: { fontWeight: "700" },
    nota: { marginHorizontal: 8, marginBottom: 8 },
    tituloGrupo: {
      color: c.destaque,
      fontSize: 13,
      fontWeight: "600",
      letterSpacing: 0.8,
      textTransform: "uppercase",
      marginTop: 18,
      marginBottom: 8,
      marginHorizontal: 8,
    },
    opcaoEstudo: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      minHeight: 48,
      borderRadius: 12,
      backgroundColor: c.superficie2,
      paddingVertical: 10,
      paddingHorizontal: 14,
    },
    opcaoEstudoPressionada: { backgroundColor: c.borda },
    opcaoEstudoAtual: { backgroundColor: c.realce },
    opcaoEstudoTexto: { color: c.texto, fontSize: 16, lineHeight: 22 },
    opcaoDetalhe: { color: c.textoSuave, fontSize: 13.5, lineHeight: 19, marginTop: 2 },
    opcaoTextoAtual: { color: c.sobreRealce, fontWeight: "600" },
    contagem: { marginTop: 0, fontVariant: ["tabular-nums"] },

    // ---------- Sessão e ações ----------
    linhaSessao: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      alignItems: "center",
      columnGap: 16,
      rowGap: 4,
      marginBottom: 12,
    },
    acoes: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 16 },

    // ---------- Avisos ----------
    aviso: { ...cartao, gap: 12 },
    avisoErro: { borderColor: c.errado },
    avisoAtualizacao: { borderColor: c.destaque, marginBottom: 16 },
    detalhe: { color: c.textoSuave, fontSize: 14, lineHeight: 21 },
    carregando: { flexDirection: "row", alignItems: "center", gap: 12 },

    // ---------- Tela de login (padrão do listas e do fatura) ----------
    cartaoLogin: {
      marginBottom: 16,
      padding: 20,
      borderWidth: 1,
      borderColor: c.borda,
      borderRadius: 16,
      backgroundColor: c.superficie,
    },
    tituloCartao: { color: c.texto, fontSize: 20, fontWeight: "600", marginBottom: 16 },
    formulario: { gap: 14 },
    rotulo: { color: c.textoSuave, fontSize: 14, fontWeight: "600", marginBottom: 6 },
    campo: {
      height: 48,
      paddingHorizontal: 16,
      borderWidth: 2,
      borderColor: c.borda,
      borderRadius: 12,
      backgroundColor: c.superficie2,
      color: c.texto,
      fontSize: 17,
    },
    campoFocado: { borderColor: c.destaque },
    campoComBotao: { justifyContent: "center" },
    campoSenha: { paddingRight: 52 },
    botaoDentroDoCampo: { position: "absolute", right: 2 },
    dica: { color: c.textoSuave, fontSize: 13, marginTop: -4 },
    informativo: { flexDirection: "row", gap: 16, alignItems: "flex-start" },
    textoSuave: { color: c.textoSuave, fontSize: 16, lineHeight: 22 },
    botaoPilula: { height: 48, paddingHorizontal: 24, borderRadius: 24, alignItems: "center", justifyContent: "center" },
    botaoPilulaPrincipal: { backgroundColor: c.destaque },
    botaoPilulaSecundario: { backgroundColor: c.superficie2 },
    botaoPilulaTexto: { color: c.texto, fontSize: 16, fontWeight: "600" },
    botaoPilulaTextoPrincipal: { color: c.sobreDestaque },
    botaoPilulaTextoLink: { color: c.destaque },
    desativado: { opacity: 0.38 },

    // ---------- Aviso (rodapé, padrão do listas e do fatura) ----------
    avisoRodape: { position: "absolute", left: 16, right: 16, alignItems: "center" },
    avisoCaixa: {
      maxWidth: 560,
      paddingVertical: 14,
      paddingHorizontal: 20,
      borderRadius: 12,
      backgroundColor: "#2b2f36",
      elevation: 6,
    },
    avisoCaixaErro: { backgroundColor: "#93000a" },
    avisoTexto: { color: "#eef0f4", fontSize: 15, lineHeight: 21 },
    avisoTextoErro: { color: "#ffdad6" },
  });
}
