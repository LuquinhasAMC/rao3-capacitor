# Read AO3 (RAO3) — React + Capacitor

Cliente não-oficial do [Archive of Our Own](https://archiveofourown.org) para Android, feito com React e empacotado com Capacitor.
**Sem afiliação com o AO3 ou com a OTW.** Se o app for útil, apoie o arquivo em https://otw.org/donate.

landingpage: [RAO3](https://rao3.vercel.app)

> English version: [README.en.md](README.en.md)

## O que tem no app

- **Busca** por texto, com pesquisa avançada (filtros de obra) e histórico de pesquisas no aparelho.
- **Tela de obra** com tags, avisos, estatísticas, capítulos e símbolos de categoria/rating.
- **Leitor** de capítulos com ajustes de fonte, entrelinha, largura e tema (claro/escuro/preto).
- **Biblioteca** em três abas: obras salvas, histórico de leitura e obras baixadas.
- **Offline**: baixar capítulos de uma obra, apagar capítulos avulsos ou a obra inteira.
- **Tradução no aparelho** (Android) via ML Kit, com cache de parágrafos; os modelos ficam no Play Services.
- **Ajustes**: aparência, leitura, tradução, armazenamento/dados e sobre.
- **Atualizações** pelas releases públicas do GitHub: verificação na abertura do app e botão "Verificar" na tela Sobre, com download do APK anexado à release.

## Stack

React 19 · Vite 8 · Tailwind v4 · shadcn/Radix · React Router (hash) · i18next (pt/en) · Zustand · axios · cheerio/slim · DOMPurify · Capacitor 8

## Rodar (web/dev, sem CORS via proxy)

```bash
npm install
npm run dev          # http://127.0.0.1:5173 — /ao3/* é proxiado para o AO3
npm test             # vitest
npm run typecheck
npm run lint
npm run build        # gera dist/
```

A versão mostrada em Ajustes/Sobre vem do `package.json` (injetada no build por `__APP_VERSION__`), então não existe número de versão fixo no código.

## Android (APK)

```bash
npm run build
npx cap sync
npx cap open android   # ou: ./android/gradlew -p android app:assembleDebug
```

No app nativo as requisições usam o plugin HTTP do Cordova (`cordova-plugin-advanced-http`), sem CORS.
Na web em produção, hospede atrás de um proxy reverso que exponha o AO3 em `/ao3/*` (igual ao `server.proxy` do `vite.config.ts`) ou use o shell Capacitor.

## Rede e limites

- Fila com 1 requisição a cada 1500 ms e no máximo 10 por minuto por sessão.
- Repetições curtas só para falhas passageiras: 5xx (1 tentativa), 429 (2, com espera maior), timeout (1). Bloqueio e falta de rede falham na hora.
- Cache: capítulos 30 dias (IndexedDB), busca 6 h, obra 24 h, recentes 2 h.
- Resposta de desafio anti-robôs (403/418 ou HTML de challenge) muda o domínio para o modo WebView por 24 h, que resolve o desafio com cookies e JS reais.
- Só conteúdo público, sem login. Bloqueio mostra mensagem explicando e um link para apoiar a OTW.

## Privacidade

Nenhum dado pessoal é coletado e nada é enviado para servidores próprios.
Favoritos, histórico, ajustes, capítulos baixados e cache ficam no aparelho (`localStorage`/IndexedDB).
A única chamada externa fora do AO3 é a API pública do GitHub, para verificar a última release.
