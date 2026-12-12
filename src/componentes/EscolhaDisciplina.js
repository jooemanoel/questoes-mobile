// Itens do edital e suas disciplinas, para escolher o que estudar. Fica na tela inicial do
// concurso e na janela "Disciplina". Conforme o modo, avisa aoEscolher (responder na tela) ou
// aoImprimir (montar o caderno) com o id do tópico (null = todas, "simulado" = simulado da prova).
import { Pressable, Text, View } from "react-native";
import { useEstilos } from "../estilos";
import { tituloCurto, tituloLegivel } from "../servicos/titulos";
import Opcao from "./Opcao";

const MODOS = [
  ["responder", "Responder na tela"],
  ["imprimir", "Imprimir caderno"],
];

export default function EscolhaDisciplina({
  grupos, // [{ id, titulo, total, respondidas, disciplinas: [{ id, titulo, total, respondidas, naProva }] }]
  totalGeral,
  totalRespondidas,
  totalSimulado = 0, // questões do simulado da prova (0 = sem distribuição cadastrada)
  atual, // filtro da sessão na tela (undefined = nenhuma sessão; null = todas as disciplinas)
  emAndamento = {}, // sessões pela metade: { idTopico: "questão 12 de 57" } ("" = todas)
  modo = "responder", // "responder" ou "imprimir"
  aoMudarModo,
  aoEscolher,
  aoImprimir,
  refAtual,
}) {
  const { e } = useEstilos();
  const imprimindo = modo === "imprimir";

  if (totalGeral === 0) return <Text style={e.detalhe}>Este concurso ainda não tem questões cadastradas.</Text>;

  /** Propriedades comuns das linhas. Responde na tela ou abre o caderno, conforme o modo escolhido. */
  const linha = (id) => ({
    atual: !imprimindo && atual === id,
    aoTocar: () => (imprimindo ? aoImprimir : aoEscolher)(id),
    refAtual,
  });
  const andamento = (id) => !imprimindo && emAndamento[id ?? ""] && `em andamento: ${emAndamento[id ?? ""]}`;
  const contagem = (respondidas, total) => (imprimindo ? total : `${respondidas}/${total}`);

  /** "5 de Língua Portuguesa, 5 de Raciocínio Lógico, ..." */
  const partesDoSimulado = grupos
    .flatMap((g) => g.disciplinas)
    .filter((d) => d.naProva)
    .map((d) => `${d.naProva} de ${tituloLegivel(d.titulo)}`)
    .join(", ");

  return (
    <View>
      <View style={e.modo} accessibilityRole="radiogroup">
        {MODOS.map(([valor, rotulo], i) => (
          <Pressable
            key={valor}
            onPress={() => aoMudarModo(valor)}
            accessibilityRole="radio"
            accessibilityState={{ checked: modo === valor }}
            style={[e.modoOpcao, i > 0 && e.modoOpcaoSeguinte, modo === valor && e.modoOpcaoAtiva]}
          >
            <Text style={[e.modoTexto, modo === valor && e.modoTextoAtivo]}>{rotulo}</Text>
          </Pressable>
        ))}
      </View>
      {imprimindo ? (
        <Text style={[e.detalhe, e.nota]}>
          Escolha o que vai no caderno. O gabarito e os comentários ficam no final, depois de todas as questões.
        </Text>
      ) : totalRespondidas > 0 ? (
        <Text style={[e.detalhe, e.nota]}>
          Os números mostram quantas questões você já respondeu. As ainda não respondidas aparecem primeiro.
        </Text>
      ) : null}

      <View style={{ gap: 6 }}>
        {totalSimulado > 0 && (
          <Opcao titulo="Simulado da prova" forte detalhes={[partesDoSimulado, andamento("simulado")]} contagem={totalSimulado} {...linha("simulado")} />
        )}
        <Opcao titulo="Todas as disciplinas" forte detalhes={[andamento(null)]} contagem={contagem(totalRespondidas, totalGeral)} {...linha(null)} />
      </View>

      {grupos.map((grupo) => (
        <View key={grupo.id}>
          <Text style={e.tituloGrupo} accessibilityRole="header">
            {grupo.id} {tituloLegivel(tituloCurto(grupo.titulo))}
          </Text>
          <View style={{ gap: 6 }}>
            {/* Com uma disciplina só, "todo o item" seria a mesma lista. */}
            {grupo.disciplinas.length !== 1 && (
              <Opcao titulo={`Todo o item ${grupo.id}`} detalhes={[andamento(grupo.id)]} contagem={contagem(grupo.respondidas, grupo.total)} {...linha(grupo.id)} />
            )}
            {grupo.disciplinas.map((d) => (
              <Opcao
                key={d.id}
                titulo={tituloLegivel(d.titulo)}
                detalhes={[d.naProva && `${d.naProva} ${d.naProva === 1 ? "questão" : "questões"} na prova`, andamento(d.id)]}
                contagem={contagem(d.respondidas, d.total)}
                {...linha(d.id)}
              />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}
