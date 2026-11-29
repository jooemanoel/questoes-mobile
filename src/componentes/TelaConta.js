// Conta única: entrar, criar conta ou sair. A mesma conta vale para o Listas e o Fatura.
// A senha vai para a contas-api por HTTPS e só ela confere o hash; o app recebe o token.
import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, Text, View } from "react-native";
import { cadastrar, entrar } from "../servicos/api";
import { encerrarSessao, iniciarSessao, useUsuario } from "../estado/sessao";
import { useEstilos } from "../estilos";
import Botao from "./Botao";
import Campo from "./Campo";

function textoDaSituacao({ estado, pendentes, mensagem }) {
  if (estado === "sincronizando") return "Sincronizando…";
  if (estado === "em-dia") return "Progresso sincronizado.";
  if (estado === "pendente") return `Sem conexão: ${pendentes} ${pendentes === 1 ? "questão aguarda" : "questões aguardam"} envio.`;
  if (estado === "erro") return `Não foi possível sincronizar: ${mensagem}`;
  return "";
}

export default function TelaConta({ sincronizacao, aoVoltar, aoSincronizar }) {
  const { cores, e } = useEstilos();
  const usuario = useUsuario();
  const [cadastro, setCadastro] = useState(false);
  const [nome, setNome] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const podeEnviar = nome.trim() && senha && (!cadastro || confirmacao) && !enviando;

  async function enviar() {
    if (!podeEnviar) return;
    setErro("");
    if (cadastro && senha !== confirmacao) {
      setErro("As senhas não conferem.");
      return;
    }
    setEnviando(true);
    try {
      iniciarSessao(cadastro ? await cadastrar(nome, senha) : await entrar(nome, senha));
      setSenha("");
      setConfirmacao("");
      aoVoltar();
    } catch (falha) {
      setErro(falha.message);
    } finally {
      setEnviando(false);
    }
  }

  function sair() {
    Alert.alert("Sair da conta?", "O que você respondeu continua guardado na conta.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Sair", style: "destructive", onPress: encerrarSessao },
    ]);
  }

  if (usuario) {
    const situacao = textoDaSituacao(sincronizacao);
    return (
      <View style={e.aviso}>
        <Text style={e.subtitulo}>Conta</Text>
        <Text style={e.texto}>
          Conectado como <Text style={{ fontWeight: "700" }}>{usuario.nome}</Text>.
        </Text>
        <Text style={e.detalhe}>
          As questões respondidas ficam na conta e aparecem no computador e em qualquer aparelho em que você entrar.
        </Text>
        {!!situacao && <Text style={sincronizacao.estado === "erro" ? e.textoErro : e.detalhe}>{situacao}</Text>}
        <View style={e.acoes}>
          <Botao titulo="Voltar" aoTocar={aoVoltar} />
          {sincronizacao.estado !== "sincronizando" && (
            <Botao tipo="secundario" titulo="Sincronizar agora" aoTocar={aoSincronizar} />
          )}
          <Botao tipo="link" titulo="Sair" aoTocar={sair} style={{ alignSelf: "center" }} />
        </View>
      </View>
    );
  }

  return (
    <View style={e.aviso}>
      <Text style={e.subtitulo}>{cadastro ? "Criar conta" : "Entrar"}</Text>
      <Text style={e.detalhe}>
        Entre para guardar seu progresso e continuar no computador ou em outro aparelho. É a mesma conta do Listas e
        do Fatura.
      </Text>

      <View>
        <Text style={e.rotuloCampo}>Usuário</Text>
        <Campo
          value={nome}
          onChangeText={setNome}
          autoCapitalize="characters"
          autoComplete="username"
          autoCorrect={false}
          maxLength={40}
          returnKeyType="next"
        />
      </View>

      <View>
        <Text style={e.rotuloCampo}>Senha</Text>
        <Campo
          value={senha}
          onChangeText={setSenha}
          secureTextEntry={!mostrarSenha}
          autoCapitalize="none"
          autoComplete={cadastro ? "new-password" : "current-password"}
          autoCorrect={false}
          maxLength={64}
          onSubmitEditing={cadastro ? undefined : enviar}
        />
      </View>

      {cadastro && (
        <View>
          <Text style={e.rotuloCampo}>Confirmar senha</Text>
          <Campo
            value={confirmacao}
            onChangeText={setConfirmacao}
            secureTextEntry={!mostrarSenha}
            autoCapitalize="none"
            autoComplete="new-password"
            autoCorrect={false}
            maxLength={64}
            onSubmitEditing={enviar}
          />
        </View>
      )}

      <Pressable onPress={() => setMostrarSenha((m) => !m)} accessibilityRole="checkbox" accessibilityState={{ checked: mostrarSenha }} hitSlop={8}>
        <Text style={e.detalhe}>{mostrarSenha ? "☑" : "☐"} Mostrar senha</Text>
      </Pressable>

      {cadastro && <Text style={e.detalhe}>Nome com pelo menos 3 letras e senha com pelo menos 6 caracteres.</Text>}
      {!!erro && <Text style={e.textoErro}>{erro}</Text>}

      <View style={e.acoes}>
        {enviando ? (
          <ActivityIndicator color={cores.destaque} />
        ) : (
          <Botao titulo={cadastro ? "Criar conta" : "Entrar"} aoTocar={enviar} style={!podeEnviar && { opacity: 0.5 }} />
        )}
        <Botao
          tipo="secundario"
          titulo={cadastro ? "Já tenho conta" : "Criar uma conta"}
          aoTocar={() => {
            setCadastro((c) => !c);
            setConfirmacao("");
            setErro("");
          }}
        />
        <Botao tipo="link" titulo="Agora não" aoTocar={aoVoltar} style={{ alignSelf: "center" }} />
      </View>
    </View>
  );
}
