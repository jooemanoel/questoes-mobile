# Instruções do projeto — Questões (Mobile)

## Visão geral

- Aplicativo Android (React Native `0.88.1` + Expo SDK 58 `~58.0.26`) para responder questões de concursos (`certo-errado` e `multipla-escolha`), com simulado da prova e geração de caderno imprimível/PDF via `expo-print`.
- Equivalente mobile de `questoes-web`, consumindo `questoes-api` (padrão `https://questoes-api.vercel.app`) e conta única (`contas-api`).
- Não usa Expo Router: tela única em `App.js` com barras superior/inferior (mesmo padrão visual de `biblia-simples-mobile` e `aulas-mobile`) e janelas modais.

## Comandos

| Comando | Quando usar |
| --- | --- |
| `npm start` | Servidor Expo Go. |
| `npm run android` | Compila e instala via USB. |
| `npm run lint` | ESLint (`App.js`, `src`, `scripts`). Obrigatório antes de concluir. |
| `npm run icones` | Regera ícones e splash em `assets/`. |
| `npm run apk` | Build de APK via EAS. |
| `npm run apk:local` | `expo prebuild --clean` + `gradlew.bat assembleRelease`. |

- Para apontar para a API local, configure `EXPO_PUBLIC_API_URL` em `.env.local` (no emulador Android, `localhost` é `10.0.2.2`).
- Instale pacotes Expo/RN sempre com `npx expo install <pacote>`.

## Mapa da arquitetura

- `App.js` — tela única: barras, etapas, janelas modais e tratamento do botão voltar do Android.
- `src/estado/` — `useQuestionario.js` (regras da sessão), `preferencias.js` (tema/fonte), `sessao.js`, `loja.js`, `aviso.js`.
- `src/servicos/` — `api.js` (acesso à API com timeout de 15 s + cache local offline), `armazenamento.js` (`expo-sqlite/kv-store`), `historico.js`, `selecao.js` (sorteio/simulado), `sessao.js` (pular/voltar/placar), `busca.js`, `titulos.js`, `caderno.js` (HTML para `expo-print`), `atualizacao.js` (release Latest do GitHub).
- `src/componentes/` — barras, janelas (`EscolhaConcurso`, `EscolhaDisciplina`, `ListaQuestoes`, `BuscaQuestoes`, `PainelConta`), `QuestaoItem`, `CriticaQuestao`, `PlacarSessao`, `CadernoImpressao`, `TelaLogin`, `teclado.js`.
- `src/estilos.js` — cores e estilos alinhados ao `questoes-web`.
- `plugins/cmake-recente.js` — CMake 3.31.6 para contornar limite de caminhos no Windows.

## Regras e convenções

- **Paridade com `questoes-web`**: `selecao.js`, `sessao.js`, `busca.js`, `titulos.js`, o formato de `historico.js` e o layout do `caderno.js` seguem a mesma lógica do `questoes-web`. Preserve compatibilidade de chaves/regras entre os dois apps.
- **Offline e timeout**: o app mantém cópia local de concursos/tópicos/questões para abrir sem internet e aborta requisições após 15 s com mensagem clara.
- **Auto-atualização**: consulta a release *Latest* no GitHub (no máx. 1x/hora) comparando com `version` em `app.json`; ao lançar versão nova, atualize `version` e `android.versionCode`.
- **CNG / Expo SDK 58**: nunca edite `android/` manualmente; consulte a documentação do Expo SDK 58 ao alterar APIs nativas (`expo-print`, `expo-sqlite`, `expo-file-system`, `expo-intent-launcher`).
- **Idioma**: código, identificadores e UI em português (pt-BR).

## Verificação antes de concluir

1. Rode `npm run lint` e resolva todos os avisos/erros.
2. Se alterou `selecao.js`, `sessao.js`, `busca.js` ou `titulos.js`, avalie replicar em `questoes-web` (onde há testes unitários em `test/`).
