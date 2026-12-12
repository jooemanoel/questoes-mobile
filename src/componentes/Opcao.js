// Linha das listas de escolha (concursos e disciplinas), na tela inicial e nas janelas.
// refAtual: recebe a linha marcada, para a janela rolar até ela.
import { Pressable, Text, View } from "react-native";
import { useEstilos } from "../estilos";

export default function Opcao({ titulo, detalhes = [], contagem, atual, forte, aoTocar, refAtual }) {
  const { e } = useEstilos();
  const suave = [e.opcaoDetalhe, atual && e.opcaoTextoAtual, { fontWeight: "400" }];
  return (
    <Pressable
      ref={atual ? refAtual : undefined}
      onPress={aoTocar}
      accessibilityRole="button"
      accessibilityState={{ selected: !!atual }}
      style={({ pressed }) => [e.opcaoEstudo, pressed && e.opcaoEstudoPressionada, atual && e.opcaoEstudoAtual]}
    >
      <View style={{ flex: 1 }}>
        <Text style={[e.opcaoEstudoTexto, forte && { fontWeight: "600" }, atual && e.opcaoTextoAtual]}>{titulo}</Text>
        {detalhes.filter(Boolean).map((d) => (
          <Text key={d} style={suave}>
            {d}
          </Text>
        ))}
      </View>
      {contagem != null && <Text style={[...suave, e.contagem]}>{contagem}</Text>}
    </Pressable>
  );
}
