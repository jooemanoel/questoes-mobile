// Barra inferior, no modelo dos apps Bíblia e Aulas: tamanho do texto, tema, busca e questão
// anterior/próxima. "Próxima" vale também sem responder: a questão fica em branco.
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FONTE_MAX, FONTE_MIN, aumentarFonte, diminuirFonte, escolherTema, usePreferencias } from "../estado/preferencias";
import { ALTURA_RODAPE, useEstilos } from "../estilos";
import BotaoIcone from "./BotaoIcone";

export default function BarraInferior({ temAnterior, temProxima, rotuloProxima, podeBuscar, aoAnterior, aoProxima, aoBuscar }) {
  const { cores } = useEstilos();
  const { tema, tamanhoFonte } = usePreferencias();
  const margens = useSafeAreaInsets();
  const botao = { cor: cores.sobreBarra, fundo: cores.botaoBarra, fundoAtivo: cores.botaoBarraAtivo };
  const escuro = tema === "escuro";
  return (
    <View
      style={{
        elevation: 6,
        backgroundColor: cores.barra,
        height: ALTURA_RODAPE + margens.bottom,
        paddingBottom: margens.bottom,
        paddingLeft: Math.max(12, margens.left),
        paddingRight: Math.max(12, margens.right),
      }}
    >
      <View style={estilos.conteudo}>
        <View style={estilos.grupo}>
          <BotaoIcone {...botao} icone="fonteMenor" rotulo="Diminuir texto" desativado={tamanhoFonte <= FONTE_MIN} aoTocar={diminuirFonte} />
          <BotaoIcone {...botao} icone="fonteMaior" rotulo="Aumentar texto" desativado={tamanhoFonte >= FONTE_MAX} aoTocar={aumentarFonte} />
        </View>
        <View style={estilos.grupo}>
          <BotaoIcone
            {...botao}
            icone={escuro ? "temaClaro" : "temaEscuro"}
            rotulo={escuro ? "Usar tema claro" : "Usar tema escuro"}
            aoTocar={() => escolherTema(escuro ? "claro" : "escuro")}
          />
          <BotaoIcone {...botao} icone="buscar" rotulo="Buscar questões" desativado={!podeBuscar} aoTocar={aoBuscar} />
        </View>
        <View style={estilos.grupo}>
          <BotaoIcone {...botao} icone="anterior" rotulo="Questão anterior" desativado={!temAnterior} aoTocar={aoAnterior} />
          <BotaoIcone {...botao} icone="seguinte" rotulo={rotuloProxima} desativado={!temProxima} aoTocar={aoProxima} />
        </View>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  conteudo: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "100%", maxWidth: 760, alignSelf: "center" },
  grupo: { flexDirection: "row", gap: 8 },
});
