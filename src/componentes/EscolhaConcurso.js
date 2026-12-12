// Lista os concursos da API para escolher qual estudar: na tela inicial e na janela "Concurso".
// Só exibe as opções e avisa (aoEscolher) o id do concurso.
import { View } from "react-native";
import Opcao from "./Opcao";

const FORMATOS = { "certo-errado": "Certo ou Errado", "multipla-escolha": "Múltipla escolha" };

/** "2027-01-17" vira "17/01/2027" (sem passar por fuso horário). */
function dataPorExtenso(iso) {
  const [ano, mes, dia] = String(iso).split("-");
  return dia && mes && ano ? `${dia}/${mes}/${ano}` : iso;
}

function detalhes(c) {
  return [c.banca, FORMATOS[c.formato] ?? c.formato, c.dataProva && `prova em ${dataPorExtenso(c.dataProva)}`]
    .filter(Boolean)
    .join(" · ");
}

export default function EscolhaConcurso({ concursos, idAtual, aoEscolher, refAtual }) {
  return (
    <View style={{ gap: 6 }}>
      {concursos.map((c) => (
        <Opcao key={c.id} titulo={c.nome} forte detalhes={[detalhes(c)]} atual={c.id === idAtual} aoTocar={() => aoEscolher(c.id)} refAtual={refAtual} />
      ))}
    </View>
  );
}
