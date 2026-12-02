/**
 * Versão do app usada nas telas de configuração e sobre.
 *
 * `__APP_VERSION__` é injetado pelo Vite (vite.config.ts) a partir do campo
 * `version` do package.json, então as telas sempre mostram o número atual em
 * vez de um valor fixo. O build Android lê o mesmo campo para o versionName.
 */
export function getAppVersion(): string {
  return typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';
}

/** Versão já resolvida, para quem só precisa do valor. */
export const APP_VERSION = getAppVersion();
