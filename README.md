# Read AO3 (RAO3) — React + Capacitor

Cliente não-oficial e educacional do Archive of Our Own. **Sem afiliação com o AO3/OTW** — apoie em https://otwblog.org.

Stack: React 19 + Vite + Tailwind v4 + shadcn (Radix) + React Router (hash) + i18n (pt/en) + Zustand + axios + cheerio/slim + DOMPurify + Capacitor 8.

## Rodar (web/dev, sem CORS via proxy)

```bash
npm install
npm run dev        # http://localhost:5173 — /ao3/* proxia para o AO3
npm test           # vitest
npm run build      # gera dist/
```

## Android (APK)

```bash
npm run build
npx cap sync
npx cap open android   # ou: ./android/gradlew -p android app:assembleDebug
```

No app nativo, as requisições usam o plugin HTTP nativo (`@capacitor-community/http`), sem CORS.
Na web em produção, hospede atrás de um proxy reverso que exponha o AO3 em `/ao3/*`
(igual ao `server.proxy` do `vite.config.ts`) ou use o shell Capacitor.

## Ética de scraping (OTW)

- `User-Agent: RAO3/1.0 - Educational Fanfiction Reader`
- 1 req / 1500ms, máx 10 req/min, backoff 2s→4s→8s→16s→32s (5 tentativas)
- Cache: capítulos 30d, busca 6h, obra 24h, recentes 2h
- Só conteúdo público. 403 => mensagem educativa + link OTW.

## Tradução offline

Via `@huggingface/transformers` (NLLB-200, ONNX/WebGPU) carregado sob demanda com
cache de parágrafos. Requer o download do checkpoint no primeiro uso.

## Privacidade

Nenhum dado pessoal coletado. Favoritos/histórico só no aparelho (localStorage).
