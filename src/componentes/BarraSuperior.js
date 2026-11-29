// Barra superior, no mesmo padrão do listas e do fatura: título, chip "Offline",
// indicador de sincronização e o botão da conta (entrar ou sair).
// Diferente deles, o login aqui é opcional: sem conta, o botão abre a tela de login.
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useEstilos } from "../estilos";
import BotaoIcone from "./BotaoIcone";

const ALTURA_BARRA = 56;

export default function BarraSuperior({ logado, sincronizacao, entrando, aoEntrar, aoSair }) {
  const { cores, e } = useEstilos();
  const insets = useSafeAreaInsets();
  const botao = { cor: cores.sobreBarra, fundo: "transparent", fundoAtivo: cores.botaoBarraAtivo };

  return (
    <View
      style={[
        estilos.barra,
        {
          backgroundColor: cores.barra,
          paddingTop: insets.top,
          height: ALTURA_BARRA + insets.top,
          paddingLeft: Math.max(16, insets.left),
          paddingRight: Math.max(8, insets.right),
        },
      ]}
    >
      <View style={estilos.conteudo}>
        <Text numberOfLines={1} accessibilityRole="header" style={[estilos.titulo, { color: cores.sobreBarra }]}>
          Questões
        </Text>
        {logado && sincronizacao.estado === "pendente" && (
          <Text style={e.chipOffline} accessibilityLabel="Offline: as respostas ficam neste aparelho e são enviadas depois">
            Offline
          </Text>
        )}

        {/* Indicador de sincronização: o espaço fica reservado para o título não "pular". */}
        <View style={estilos.carregando}>
          {sincronizacao.estado === "sincronizando" && (
            <ActivityIndicator size="small" color={cores.sobreBarra} accessibilityLabel="Sincronizando" />
          )}
        </View>

        {logado ? (
          <BotaoIcone icone="sair" rotulo="Sair" aoTocar={aoSair} {...botao} />
        ) : (
          !entrando && <BotaoIcone icone="entrar" rotulo="Entrar" aoTocar={aoEntrar} {...botao} />
        )}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: { elevation: 4, zIndex: 10 },
  conteudo: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    width: "100%",
    maxWidth: 760,
    alignSelf: "center",
  },
  titulo: { flex: 1, minWidth: 0, fontSize: 19, fontWeight: "600", letterSpacing: 0.3 },
  carregando: { width: 34, alignItems: "center" },
});
