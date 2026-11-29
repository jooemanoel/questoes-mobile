// Entrar ou criar conta, no mesmo padrão do listas e do fatura (é a mesma conta).
// A senha vai para a contas-api por HTTPS e só ela confere o hash; o aparelho recebe o token.
import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { avisar, avisarErro } from "../estado/aviso";
import { iniciarSessao } from "../estado/sessao";
import { useEstilos } from "../estilos";
import { cadastrar, entrar } from "../servicos/api";
import BotaoIcone from "./BotaoIcone";
import Campo from "./Campo";
import Icone from "./Icone";

function BotaoPilula({ tipo = "principal", titulo, aoTocar, desativado }) {
  const { e } = useEstilos();
  const caixa = tipo === "principal" ? e.botaoPilulaPrincipal : tipo === "secundario" ? e.botaoPilulaSecundario : null;
  const texto = tipo === "principal" ? e.botaoPilulaTextoPrincipal : tipo === "texto" ? e.botaoPilulaTextoLink : null;
  return (
    <Pressable
      onPress={aoTocar}
      disabled={desativado}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!desativado }}
      style={({ pressed }) => [e.botaoPilula, caixa, pressed && e.pressionado, desativado && e.desativado]}
    >
      <Text style={[e.botaoPilulaTexto, texto]}>{titulo}</Text>
    </Pressable>
  );
}

export default function TelaLogin({ aoVoltar }) {
  const { cores, e } = useEstilos();
  const [cadastro, setCadastro] = useState(false);
  const [nome, setNome] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const campoSenha = useRef(null);
  const campoConfirmacao = useRef(null);

  const podeEnviar = nome.trim() && senha && (!cadastro || confirmacao) && !enviando;

  function alternarModo() {
    setCadastro((c) => !c);
    setConfirmacao("");
  }

  async function enviar() {
    if (!podeEnviar) return;
    if (cadastro && senha !== confirmacao) {
      avisar("As senhas não conferem.", "erro");
      return;
    }
    setEnviando(true);
    try {
      const resposta = cadastro ? await cadastrar(nome, senha) : await entrar(nome, senha);
      if (cadastro) avisar("Conta criada. Bem-vindo(a)!");
      iniciarSessao(resposta); // o App fecha esta tela ao ver a conta
      return;
    } catch (erro) {
      avisarErro(erro);
    }
    setEnviando(false);
  }

  return (
    <>
      <View style={e.cartaoLogin}>
        <Text style={e.tituloCartao} accessibilityRole="header">
          {cadastro ? "Criar conta" : "Entrar"}
        </Text>

        <View style={e.formulario}>
          <View>
            <Text style={e.rotulo}>Usuário</Text>
            <Campo
              value={nome}
              onChangeText={setNome}
              accessibilityLabel="Usuário"
              autoCapitalize="characters"
              autoCorrect={false}
              autoComplete="username"
              textContentType="username"
              maxLength={40}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => campoSenha.current?.focus()}
            />
          </View>

          <View>
            <Text style={e.rotulo}>Senha</Text>
            <View style={e.campoComBotao}>
              <Campo
                ref={campoSenha}
                value={senha}
                onChangeText={setSenha}
                accessibilityLabel="Senha"
                secureTextEntry={!mostrarSenha}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete={cadastro ? "new-password" : "current-password"}
                textContentType={cadastro ? "newPassword" : "password"}
                maxLength={64}
                returnKeyType={cadastro ? "next" : "done"}
                submitBehavior={cadastro ? "submit" : "blurAndSubmit"}
                onSubmitEditing={() => (cadastro ? campoConfirmacao.current?.focus() : enviar())}
                style={e.campoSenha}
              />
              <View style={e.botaoDentroDoCampo}>
                <BotaoIcone
                  icone={mostrarSenha ? "ocultar" : "mostrar"}
                  rotulo={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                  aoTocar={() => setMostrarSenha((m) => !m)}
                  cor={cores.textoSuave}
                  fundo="transparent"
                  fundoAtivo={cores.borda}
                />
              </View>
            </View>
          </View>

          {cadastro && (
            <>
              <View>
                <Text style={e.rotulo}>Confirmar senha</Text>
                <Campo
                  ref={campoConfirmacao}
                  value={confirmacao}
                  onChangeText={setConfirmacao}
                  accessibilityLabel="Confirmar senha"
                  secureTextEntry={!mostrarSenha}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  maxLength={64}
                  returnKeyType="done"
                  onSubmitEditing={enviar}
                />
              </View>
              <Text style={e.dica}>Nome com pelo menos 3 letras e senha com pelo menos 6 caracteres.</Text>
            </>
          )}

          <BotaoPilula titulo={cadastro ? "Criar conta" : "Entrar"} aoTocar={enviar} desativado={!podeEnviar} />
          <BotaoPilula tipo="secundario" titulo={cadastro ? "Já tenho conta" : "Criar uma conta"} aoTocar={alternarModo} />
          <BotaoPilula tipo="texto" titulo="Continuar sem conta" aoTocar={aoVoltar} />
        </View>
      </View>

      <View style={[e.cartaoLogin, e.informativo]}>
        <Icone nome="logo" cor={cores.destaque} tamanho={40} />
        <Text style={[e.textoSuave, { flex: 1 }]}>
          Entre para <Text style={e.negrito}>guardar seu progresso</Text> e continuar de onde parou no computador ou em
          outro aparelho. É a mesma conta do Listas e do Fatura.
        </Text>
      </View>
    </>
  );
}
