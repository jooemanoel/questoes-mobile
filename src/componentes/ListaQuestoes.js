// Questões da sessão, numa grade de números (como a dos capítulos no app da Bíblia), com a
// situação de cada uma: acerto, erro, pulada ou ainda não vista.
import { memo, useCallback, useMemo } from "react";
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useEstilos } from "../estilos";
import { puladas } from "../servicos/sessao";
import BotaoPilula from "./BotaoPilula";
import { LARGURA_MAXIMA } from "./Janela";

const ESPACO = 6;
const MARGEM = 16;
const ALTURA = 46;
const MARCAS = { acerto: "✓", erro: "✗", pulada: "–" };

const Celula = memo(function Celula({ indice, situacao, atual, largura, aoEscolher }) {
  const { cores } = useEstilos();
  const cor = { acerto: cores.certo, erro: cores.errado }[situacao] ?? cores.texto;
  const fundo = { acerto: cores.certoFundo, erro: cores.erradoFundo }[situacao] ?? cores.superficie2;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Questão ${indice + 1}${situacao ? `, ${situacao}` : ""}`}
      accessibilityState={{ selected: atual }}
      onPress={() => aoEscolher(indice)}
      style={({ pressed }) => [
        estilos.celula,
        { width: largura, backgroundColor: pressed ? cores.borda : fundo },
        situacao === "pulada" && { borderColor: cores.textoSuave, borderStyle: "dashed", borderWidth: 1 },
        atual && { borderColor: cores.destaque, borderWidth: 2 },
      ]}
    >
      <Text style={[estilos.numero, { color: cor }, atual && { fontWeight: "700" }]}>
        {indice + 1}
        {situacao ? <Text style={estilos.marca}> {MARCAS[situacao]}</Text> : null}
      </Text>
    </Pressable>
  );
});

export default function ListaQuestoes({ sessao, resumo, aoEscolher, aoVerResultado, aoRecomecar }) {
  const { e, cores } = useEstilos();
  const { width } = useWindowDimensions();
  const util = Math.min(width, LARGURA_MAXIMA) - MARGEM * 2;
  const colunas = Math.max(4, Math.floor((util + ESPACO) / (58 + ESPACO)));
  const largura = Math.floor((util - ESPACO * (colunas - 1)) / colunas);

  const itens = useMemo(() => {
    const semResposta = puladas(sessao);
    return sessao.questoes.map((q, indice) => {
      const resposta = sessao.respostas[q.id];
      const atual = !sessao.encerrada && indice === sessao.indice;
      let situacao = "";
      if (resposta) situacao = resposta.acertou ? "acerto" : "erro";
      else if (semResposta.has(q.id) && !atual) situacao = "pulada";
      return { id: q.id, indice, situacao, atual };
    });
  }, [sessao]);

  const desenhar = useCallback(({ item }) => <Celula {...item} largura={largura} aoEscolher={aoEscolher} />, [largura, aoEscolher]);

  return (
    <>
      <View style={estilos.legenda}>
        <Text style={[e.detalhe, { color: cores.certo }]}>
          ✓ {resumo.acertos} {resumo.acertos === 1 ? "acerto" : "acertos"}
        </Text>
        <Text style={[e.detalhe, { color: cores.errado }]}>
          ✗ {resumo.erros} {resumo.erros === 1 ? "erro" : "erros"}
        </Text>
        <Text style={e.detalhe}>{resumo.emBranco} em branco (– pulada)</Text>
      </View>
      {/* Só as linhas à vista são montadas: "Todas as disciplinas" passa de mil questões. */}
      <FlatList
        data={itens}
        numColumns={colunas}
        key={colunas}
        keyExtractor={(item) => item.id}
        renderItem={desenhar}
        getItemLayout={(_, linha) => ({ length: ALTURA + ESPACO, offset: (ALTURA + ESPACO) * linha, index: linha })}
        initialScrollIndex={itens.length > colunas * 8 ? Math.max(0, Math.floor(sessao.indice / colunas) - 3) : 0}
        columnWrapperStyle={{ gap: ESPACO }}
        contentContainerStyle={{ paddingHorizontal: MARGEM, paddingBottom: 8 }}
        style={{ flexShrink: 1 }}
      />
      <View style={[estilos.acoes, { borderColor: cores.borda }]}>
        {!sessao.encerrada && <BotaoPilula tipo="secundario" titulo="Ver resultado" aoTocar={aoVerResultado} style={estilos.botao} />}
        <BotaoPilula tipo="texto" titulo="Começar outra sessão" aoTocar={aoRecomecar} style={estilos.botao} />
      </View>
    </>
  );
}

const estilos = StyleSheet.create({
  legenda: { flexDirection: "row", flexWrap: "wrap", columnGap: 14, paddingHorizontal: 20, paddingVertical: 10 },
  celula: { height: ALTURA, marginBottom: ESPACO, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  numero: { fontSize: 15, fontVariant: ["tabular-nums"] },
  marca: { fontSize: 12, fontWeight: "700" },
  acoes: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
  botao: { paddingHorizontal: 16 },
});
