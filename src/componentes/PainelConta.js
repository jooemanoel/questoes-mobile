// Janela da conta: entrar ou sair, situação da sincronização, histórico do concurso e versão.
import { Alert, ScrollView, Text, View } from "react-native";
import { useEstilos } from "../estilos";
import { VERSAO_INSTALADA } from "../servicos/atualizacao";
import BotaoPilula from "./BotaoPilula";

function situacaoDa({ estado, mensagem }) {
  if (estado === "sincronizando") return "Sincronizando o progresso…";
  if (estado === "pendente") return "Sem conexão: as respostas ficam neste aparelho e são enviadas depois.";
  if (estado === "erro") return `Não foi possível sincronizar: ${mensagem}`;
  if (estado === "desligada") return "O progresso é sincronizado ao abrir um concurso.";
  return "Progresso sincronizado com a conta.";
}

export default function PainelConta({ usuario, sincronizacao, concurso, respondidas, total, aoEntrar, aoSair, aoSincronizar, aoApagarHistorico }) {
  const { e, cores } = useEstilos();

  function confirmarApagar() {
    const onde = usuario ? "em todos os aparelhos desta conta" : "neste aparelho";
    Alert.alert("Limpar histórico", `Esquecer todas as questões já respondidas de "${concurso.nome}" ${onde}?`, [
      { text: "Cancelar", style: "cancel" },
      { text: "Limpar", style: "destructive", onPress: aoApagarHistorico },
    ]);
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 14 }}>
      <Text style={[e.texto, { fontSize: 18, fontWeight: "600" }]}>{usuario ? usuario.nome : "Sem conta"}</Text>
      <Text style={[e.detalhe, { marginTop: 2 }]} accessibilityLiveRegion="polite">
        {usuario ? situacaoDa(sincronizacao) : "O progresso fica só neste aparelho. Entre para continuar de onde parou em outro."}
      </Text>
      <View style={e.acoes}>
        {usuario ? (
          <>
            <BotaoPilula
              tipo="secundario"
              titulo="Sincronizar agora"
              aoTocar={aoSincronizar}
              desativado={!concurso || sincronizacao.estado === "sincronizando"}
            />
            <BotaoPilula tipo="secundario" titulo="Sair" aoTocar={aoSair} />
          </>
        ) : (
          <BotaoPilula titulo="Entrar" aoTocar={aoEntrar} />
        )}
      </View>

      {concurso && total > 0 ? (
        <View style={{ marginTop: 8 }}>
          <Text style={[e.tituloGrupo, { marginHorizontal: 0 }]}>{concurso.nome}</Text>
          <Text style={e.detalhe}>
            {respondidas} de {total} questões já respondidas ao menos uma vez.
          </Text>
          {respondidas > 0 && (
            <BotaoPilula tipo="texto" titulo="Limpar histórico" aoTocar={confirmarApagar} style={{ alignSelf: "flex-start", paddingHorizontal: 0 }} />
          )}
        </View>
      ) : null}

      <View style={{ marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderColor: cores.borda }}>
        <Text style={e.detalhe}>Versão {VERSAO_INSTALADA}</Text>
      </View>
    </ScrollView>
  );
}
