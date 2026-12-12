// Mensagem curta no rodapé (snackbar). Tocar fecha antes do tempo.
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fecharAviso, useAviso } from "../estado/aviso";
import { ALTURA_RODAPE, useEstilos } from "../estilos";
import { useAlturaTeclado } from "./teclado";

/** sobreBarra: a barra de baixo está na tela, e o aviso fica acima dela. */
export default function Aviso({ sobreBarra }) {
  const aviso = useAviso();
  const { e } = useEstilos();
  const insets = useSafeAreaInsets();
  const teclado = useAlturaTeclado();
  if (!aviso) return null;

  const erro = aviso.tipo === "erro";
  return (
    <View pointerEvents="box-none" style={[e.avisoRodape, { bottom: 16 + Math.max(insets.bottom + (sobreBarra ? ALTURA_RODAPE : 0), teclado) }]}>
      <Pressable
        onPress={fecharAviso}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={[e.avisoCaixa, erro && e.avisoCaixaErro]}
      >
        <Text style={[e.avisoTexto, erro && e.avisoTextoErro]}>{aviso.texto}</Text>
      </Pressable>
    </View>
  );
}
