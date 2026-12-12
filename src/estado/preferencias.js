// Preferências visuais deste aparelho (não vão para a conta): tema e tamanho do texto das questões.
// O tema segue o do sistema até a pessoa tocar no botão; aí a escolha fica salva.
import { useColorScheme } from "react-native";
import { gravarLocal, lerLocal } from "../servicos/armazenamento";
import { criarLoja, useLoja } from "./loja";

export const FONTE_MIN = 13;
export const FONTE_MAX = 33;
const FONTE_PADRAO = 17;
const PASSO = 2;

function iniciais() {
  const tema = lerLocal("tema");
  const fonte = Number(lerLocal("tamanhoFonte"));
  return {
    tema: tema === "claro" || tema === "escuro" ? tema : null,
    tamanhoFonte: fonte >= FONTE_MIN && fonte <= FONTE_MAX ? fonte : FONTE_PADRAO,
  };
}

const loja = criarLoja(iniciais());

/** { tema: "claro" | "escuro", tamanhoFonte } */
export function usePreferencias() {
  const { tema, tamanhoFonte } = useLoja(loja);
  const doSistema = useColorScheme() === "dark" ? "escuro" : "claro";
  return { tema: tema ?? doSistema, tamanhoFonte };
}

export function escolherTema(tema) {
  loja.definir({ tema });
  gravarLocal("tema", tema);
}

function mudarFonte(passo) {
  const tamanhoFonte = Math.min(FONTE_MAX, Math.max(FONTE_MIN, loja.obter().tamanhoFonte + passo));
  loja.definir({ tamanhoFonte });
  gravarLocal("tamanhoFonte", tamanhoFonte);
}
export const aumentarFonte = () => mudarFonte(PASSO);
export const diminuirFonte = () => mudarFonte(-PASSO);
