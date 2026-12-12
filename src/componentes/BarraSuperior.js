// Barra superior, no modelo dos apps Bíblia e Aulas: concurso, disciplina e questão (cada um abre a
// sua janela) e, à direita, a conta. Sem concurso aberto ou no login, mostra só um título.
// O estado da sincronização é um ponto colorido no ícone da conta; os detalhes ficam na janela.
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ALTURA_BARRA, useEstilos } from "../estilos";
import BotaoIcone from "./BotaoIcone";
import Icone from "./Icone";

function Seletor({ rotulo, texto, aoTocar, flexivel }) {
  const { cores } = useEstilos();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${rotulo}. Atual: ${texto.replace("/", " de ")}`}
      onPress={aoTocar}
      style={({ pressed }) => [estilos.seletor, flexivel && estilos.flexivel, pressed && { backgroundColor: cores.botaoBarraAtivo }]}
    >
      <Text numberOfLines={1} style={[estilos.texto, { color: cores.sobreBarra }]}>
        {texto}
      </Text>
      <Icone nome="expandir" cor={cores.sobreBarra} tamanho={20} opacidade={0.8} />
    </Pressable>
  );
}

const ESTADOS = { pendente: "sem conexão", erro: "erro ao sincronizar", sincronizando: "sincronizando" };

function BotaoConta({ usuario, sincronizacao, aoTocar }) {
  const { cores } = useEstilos();
  if (!usuario) {
    return <BotaoIcone icone="conta" rotulo="Conta" aoTocar={aoTocar} cor={cores.sobreBarra} fundo="transparent" fundoAtivo={cores.botaoBarraAtivo} />;
  }
  const estado = ESTADOS[sincronizacao.estado];
  const corPonto = { pendente: "#ffc24b", erro: "#ff6b5e", sincronizando: cores.sobreBarra }[sincronizacao.estado];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Conta de ${usuario.nome}${estado ? ` (${estado})` : ""}`}
      onPress={aoTocar}
      hitSlop={4}
      style={({ pressed }) => [estilos.conta, pressed && { backgroundColor: cores.botaoBarraAtivo }]}
    >
      <View style={[estilos.inicial, { backgroundColor: cores.sobreBarra }]}>
        <Text style={{ color: cores.barra, fontSize: 15, fontWeight: "700" }}>{usuario.nome.charAt(0).toUpperCase()}</Text>
      </View>
      {estado ? <View style={[estilos.ponto, { borderColor: cores.barra, backgroundColor: corPonto }]} /> : null}
    </Pressable>
  );
}

export default function BarraSuperior({ titulo, concurso, disciplina, questao, usuario, sincronizacao, mostrarConta, aoAbrir }) {
  const { cores } = useEstilos();
  const margens = useSafeAreaInsets();
  return (
    <View
      style={[
        estilos.barra,
        {
          backgroundColor: cores.barra,
          paddingTop: margens.top,
          height: ALTURA_BARRA + margens.top,
          paddingLeft: Math.max(6, margens.left),
          paddingRight: Math.max(6, margens.right),
        },
      ]}
    >
      <View style={estilos.conteudo}>
        {titulo ? (
          <Text style={[estilos.titulo, { color: cores.sobreBarra }]} numberOfLines={1} accessibilityRole="header">
            {titulo}
          </Text>
        ) : (
          <>
            <Seletor rotulo="Escolher concurso" texto={concurso} aoTocar={() => aoAbrir("concurso")} />
            {disciplina ? (
              <Seletor flexivel rotulo="Escolher disciplina" texto={disciplina} aoTocar={() => aoAbrir("disciplina")} />
            ) : (
              <View style={{ flex: 1 }} />
            )}
            {questao ? <Seletor rotulo="Escolher questão" texto={questao} aoTocar={() => aoAbrir("questao")} /> : null}
          </>
        )}
        {mostrarConta ? <BotaoConta usuario={usuario} sincronizacao={sincronizacao} aoTocar={() => aoAbrir("conta")} /> : null}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: { elevation: 4, zIndex: 10 },
  conteudo: { flex: 1, flexDirection: "row", alignItems: "center", gap: 2, width: "100%", maxWidth: 760, alignSelf: "center" },
  titulo: { flex: 1, minWidth: 0, marginLeft: 10, fontSize: 19, fontWeight: "600", letterSpacing: 0.3 },
  seletor: { flexDirection: "row", alignItems: "center", gap: 2, minWidth: 0, maxWidth: "34%", height: 40, paddingLeft: 10, paddingRight: 6, borderRadius: 20, overflow: "hidden" },
  flexivel: { flex: 1, maxWidth: undefined, justifyContent: "center" },
  texto: { flexShrink: 1, fontSize: 16, fontWeight: "600", fontVariant: ["tabular-nums"] },
  conta: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  inicial: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  ponto: { position: "absolute", top: 5, right: 5, width: 12, height: 12, borderWidth: 2, borderRadius: 6 },
});
