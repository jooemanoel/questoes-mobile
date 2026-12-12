// Busca nas questões do concurso aberto. Não mostra o gabarito nem procura no comentário.
// O termo fica guardado enquanto o app está aberto: ao voltar à busca depois de abrir um
// resultado, a lista continua lá.
import { memo, useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useEstilos } from "../estilos";
import { buscar, consultaValida, indexar, trecho } from "../servicos/busca";
import { disciplinaDe } from "../servicos/selecao";
import { tituloCurto, tituloLegivel } from "../servicos/titulos";
import Campo from "./Campo";

const ESPERA_MS = 250;
let ultimoTermo = "";
// Índice do último concurso pesquisado: montar o da CGU (1.166 questões) leva um instante.
let guardado = { questoes: null, indice: null };

const tituloDe = (topicosPorId, id) => topicosPorId.get(id)?.titulo ?? "";

function ondeFica(topicosPorId, topicoId) {
  const disciplina = tituloLegivel(tituloCurto(tituloDe(topicosPorId, disciplinaDe(topicoId))));
  const topico = tituloDe(topicosPorId, topicoId);
  return disciplina && topico && tituloLegivel(topico) !== disciplina ? `${disciplina} › ${topico}` : disciplina || topico;
}

// O trecho é cortado e marcado só quando a linha aparece na tela.
const Resultado = memo(function Resultado({ item, termos, onde, aoEscolher }) {
  const { cores } = useEstilos();
  const partes = useMemo(() => trecho(item.texto, termos), [item, termos]);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => aoEscolher(item.questao)}
      style={({ pressed }) => [estilos.linha, { borderColor: cores.borda }, pressed && { backgroundColor: cores.superficie2 }]}
    >
      <Text numberOfLines={2} style={{ color: cores.destaque, fontSize: 13, lineHeight: 18, fontWeight: "600" }}>
        {onde}
      </Text>
      <Text style={{ color: cores.texto, fontSize: 16, lineHeight: 24 }}>
        {partes.map(([t, marcado], i) =>
          marcado ? (
            <Text key={i} style={{ backgroundColor: cores.marca, color: cores.sobreMarca }}>
              {t}
            </Text>
          ) : (
            t
          )
        )}
      </Text>
    </Pressable>
  );
});

export default function BuscaQuestoes({ questoes, topicosPorId, aoEscolher }) {
  const { e } = useEstilos();
  const [termo, setTermo] = useState(ultimoTermo);
  const [consulta, setConsulta] = useState(ultimoTermo);
  const [indice, setIndice] = useState(guardado.questoes === questoes ? guardado.indice : null);

  // Monta o índice depois de a janela aparecer, para a abertura não travar.
  useEffect(() => {
    if (indice) return;
    const t = setTimeout(() => {
      guardado = { questoes, indice: indexar(questoes, (id) => tituloDe(topicosPorId, id)) };
      setIndice(guardado.indice);
    }, 50);
    return () => clearTimeout(t);
  }, [indice, questoes, topicosPorId]);

  useEffect(() => {
    ultimoTermo = termo;
    const t = setTimeout(() => setConsulta(termo), ESPERA_MS);
    return () => clearTimeout(t);
  }, [termo]);

  const valida = consultaValida(consulta);
  const resultado = useMemo(() => buscar(indice ?? [], consulta), [indice, consulta]);
  const total = resultado.itens.length;

  let estado;
  if (!valida) estado = "Digite uma palavra, uma expressão ou uma lei, como “art. 37” ou “8.112”. Acentos e maiúsculas são ignorados.";
  else if (!indice) estado = "Preparando a busca…";
  else if (!total) estado = "Nada encontrado nas questões deste concurso.";
  else {
    estado = `${String(total).replace(/\B(?=(\d{3})+$)/g, ".")} ${total === 1 ? "questão" : "questões"}`;
    if (resultado.separadas) estado += ". A expressão inteira não aparece: estas têm todas as palavras";
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 12, paddingTop: 12, paddingBottom: 8 }}>
        <Campo
          value={termo}
          onChangeText={setTermo}
          onSubmitEditing={() => setConsulta(termo)}
          autoFocus
          selectTextOnFocus
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          placeholder="Buscar nas questões…"
          accessibilityLabel="Texto a buscar"
          style={{ borderRadius: 24 }}
        />
      </View>
      <Text accessibilityLiveRegion="polite" style={[e.detalhe, { marginHorizontal: 20, marginBottom: 8 }]}>
        {estado}
      </Text>
      <FlatList
        data={resultado.itens}
        keyExtractor={(item) => item.questao.id}
        renderItem={({ item }) => (
          <Resultado item={item} termos={resultado.termos} onde={ondeFica(topicosPorId, item.questao.topicoId)} aoEscolher={aoEscolher} />
        )}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 16 }}
        initialNumToRender={8}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  linha: { paddingVertical: 10, paddingHorizontal: 8, borderTopWidth: StyleSheet.hairlineWidth },
});
