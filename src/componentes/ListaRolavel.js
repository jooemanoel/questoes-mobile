// Corpo rolável das janelas de escolha. Ao abrir, já mostra o item atual no meio da janela:
// a lista marca a linha dele com o refAtual recebido em children.
import { useRef } from "react";
import { ScrollView, View } from "react-native";

export default function ListaRolavel({ children }) {
  const rolagem = useRef(null);
  const conteudo = useRef(null);
  const atual = useRef(null);
  const altura = useRef(0);
  const posicionado = useRef(false);

  function centralizar() {
    if (posicionado.current || !altura.current || !atual.current || !conteudo.current) return;
    posicionado.current = true;
    atual.current.measureLayout(
      conteudo.current,
      (x, y, largura, alturaDoItem) =>
        rolagem.current?.scrollTo({ y: Math.max(0, y + alturaDoItem / 2 - altura.current / 2), animated: false }),
      () => {}
    );
  }

  return (
    <ScrollView
      ref={rolagem}
      onLayout={(ev) => {
        altura.current = ev.nativeEvent.layout.height;
        centralizar();
      }}
      onContentSizeChange={centralizar}
    >
      <View ref={conteudo} collapsable={false} style={{ paddingHorizontal: 12, paddingTop: 12, paddingBottom: 16 }}>
        {children(atual)}
      </View>
    </ScrollView>
  );
}
