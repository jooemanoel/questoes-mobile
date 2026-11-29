// Sessão da conta única (contas-api): o token e o nome para exibir.
//
// No Android cada app tem seu próprio armazenamento, então aqui a sessão é só deste app
// (no navegador ela é dividida entre os apps web). A conta é a mesma do Listas e do Fatura.
// Nada sensível fica no aparelho: nem senha, nem dados que deem acesso a outra conta.
import { gravarLocal, lerLocal, removerLocal } from "../servicos/armazenamento";
import { criarLoja, useLoja } from "./loja";

const CHAVE = "sessao";

/** Lê a validade gravada no próprio token (sem conferir a assinatura: isso é papel das APIs). */
function expirado(token) {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const carga = JSON.parse(atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4)));
    return typeof carga.exp === "number" && carga.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

function lerSessao() {
  const sessao = lerLocal(CHAVE);
  return sessao?.token && sessao?.usuario?.id && !expirado(sessao.token) ? sessao : null;
}

const loja = criarLoja({ sessao: lerSessao() });

export const obterToken = () => loja.obter().sessao?.token ?? null;
export const obterUsuario = () => loja.obter().sessao?.usuario ?? null;

/** Conta logada ({ id, nome }) ou null. */
export function useUsuario() {
  return useLoja(loja).sessao?.usuario ?? null;
}

export function iniciarSessao({ token, usuario }) {
  const sessao = { token, usuario };
  loja.definir({ sessao });
  gravarLocal(CHAVE, sessao);
}

export function encerrarSessao() {
  loja.definir({ sessao: null });
  removerLocal(CHAVE);
}
