// Botão arredondado das janelas, do login e dos avisos: "principal" (cheio), "secundario" ou "texto".
import { Pressable, Text } from "react-native";
import { useEstilos } from "../estilos";

export default function BotaoPilula({ tipo = "principal", titulo, aoTocar, desativado, style }) {
  const { e } = useEstilos();
  const caixa = tipo === "principal" ? e.botaoPilulaPrincipal : tipo === "secundario" ? e.botaoPilulaSecundario : null;
  const texto = tipo === "principal" ? e.botaoPilulaTextoPrincipal : tipo === "texto" ? e.botaoPilulaTextoLink : null;
  return (
    <Pressable
      onPress={aoTocar}
      disabled={desativado}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!desativado }}
      style={({ pressed }) => [e.botaoPilula, caixa, pressed && e.pressionado, desativado && e.desativado, style]}
    >
      <Text style={[e.botaoPilulaTexto, texto]}>{titulo}</Text>
    </Pressable>
  );
}
