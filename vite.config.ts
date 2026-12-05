import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// Versão única do app: o package.json é a fonte da verdade (o build Android
// lê o mesmo campo para o versionName). É injetada no bundle para que as telas
// de Ajustes/Sobre nunca mostrem um valor fixo ou desatualizado.
const pkg = JSON.parse(
  readFileSync(resolve(import.meta.dirname, "package.json"), "utf8"),
) as { version?: string }

// https://vite.dev/config/
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version ?? "0.0.0"),
  },
  plugins: [
    react(),
    tailwindcss(),
    // O `define` só é aplicado no build; em desenvolvimento o Vite 8 não
    // substitui o identificador, então a versão vinha do fallback ("0.0.0")
    // nas telas de Ajustes/Sobre. O global abaixo vale apenas no dev server
    // e é lido por src/constants/version.ts.
    {
      name: 'app-version-dev',
      apply: 'serve',
      transformIndexHtml: () => [
        {
          tag: 'script',
          children: `window.__APP_VERSION__ = ${JSON.stringify(pkg.version ?? '0.0.0')};`,
          injectTo: 'head-prepend',
        },
      ],
    },
  ],
  server: {
    // Escuta em todas as interfaces (0.0.0.0): além do 127.0.0.1, o dev server
    // responde pelo IP da máquina na rede local, para abrir o app no tablet ou
    // no celular durante o desenvolvimento. O proxy /ao3 também vale para eles.
    host: true,
    proxy: {
      '/ao3': {
        target: 'https://archiveofourown.org',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/ao3/, ''),
      },
    },
  },
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
})
