// Componente de exibição: só recebe dados (props) e mostra. No resultado ("grande"), os números
// são maiores e aparece também o total em branco.
import { Text, View } from "react-native";
import { useEstilos } from "../estilos";

export default function PlacarSessao({ acertos, erros, emBranco, grande }) {
  const { cores } = useEstilos();
  const itens = [
    ["Acertos", acertos, cores.certo],
    ["Erros", erros, cores.errado],
    ...(grande ? [["Em branco", emBranco, cores.texto]] : []),
  ];
  return (
    <View style={{ flexDirection: "row", gap: grande ? 28 : 16 }}>
      {itens.map(([rotulo, valor, cor]) => (
        <View
          key={rotulo}
          accessible
          accessibilityLabel={`${rotulo}: ${valor}`}
          style={grande ? null : { flexDirection: "row", alignItems: "baseline", gap: 6 }}
        >
          <Text style={{ color: cores.textoSuave, fontSize: 14 }}>{rotulo}</Text>
          <Text style={{ color: cor, fontSize: grande ? 29 : 15, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{valor}</Text>
        </View>
      ))}
    </View>
  );
}
