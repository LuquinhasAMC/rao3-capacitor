/**
 * Atualizações pelas releases públicas do GitHub.
 *
 * O app não passa pela Play Store: a versão nova é a "latest release" do
 * repositório e o download é o APK anexado a ela. A API do GitHub aceita CORS,
 * então o WebView do Capacitor busca direto — sem o serviço do AO3.
 */
import { APP_VERSION } from '../constants/version';

export const REPO_URL = 'https://github.com/LuquinhasAMC/rao3-capacitor';
export const RELEASES_URL = `${REPO_URL}/releases`;
export const ISSUES_URL = `${REPO_URL}/issues`;
const LATEST_RELEASE_API = 'https://api.github.com/repos/LuquinhasAMC/rao3-capacitor/releases/latest';
const REQUEST_TIMEOUT_MS = 12000;

export interface ReleaseInfo {
  /** Versão sem o "v" da tag (ex.: `0.2.4`). */
  version: string;
  name: string;
  notes: string;
  /** APK anexado à release, quando existir. */
  apkUrl: string | null;
  pageUrl: string;
}

/** `v0.2.4` / `0.2.4-beta` / `release 0.2.4` → `0.2.4`. */
export function normalizeVersion(raw: string | null | undefined): string {
  const match = String(raw ?? '').match(/\d+(?:\.\d+)*/);
  return match ? match[0] : '';
}

/** 1, 0 ou -1 — comparação numérica por segmento (0.10 > 0.9). */
export function compareVersions(a: string, b: string): number {
  const parse = (version: string) =>
    normalizeVersion(version).split('.').map((part) => Number.parseInt(part, 10) || 0);
  const left = parse(a);
  const right = parse(b);
  for (let i = 0; i < Math.max(left.length, right.length); i += 1) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

export function isNewerVersion(remote: string, local: string = APP_VERSION): boolean {
  return compareVersions(remote, local) > 0;
}

interface GithubRelease {
  tag_name?: string;
  name?: string | null;
  body?: string | null;
  html_url?: string;
  assets?: { name?: string; browser_download_url?: string }[];
}

/**
 * Última release publicada. `null` quando o repositório ainda não publicou
 * nenhuma (404 da API); erro de rede/tempo vira exceção para a tela mostrar
 * "não foi possível verificar" em vez de fingir que está tudo atualizado.
 */
export async function fetchLatestRelease(signal?: AbortSignal): Promise<ReleaseInfo | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const forwardAbort = () => controller.abort();
  signal?.addEventListener('abort', forwardAbort);
  try {
    const response = await fetch(LATEST_RELEASE_API, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`GitHub ${response.status}`);
    const raw = (await response.json()) as GithubRelease;
    const apk = (raw.assets ?? []).find((asset) => /\.apk$/i.test(asset.name ?? ''));
    return {
      version: normalizeVersion(raw.tag_name ?? raw.name),
      name: raw.name?.trim() || raw.tag_name || '',
      notes: (raw.body ?? '').trim(),
      apkUrl: apk?.browser_download_url ?? null,
      pageUrl: raw.html_url || RELEASES_URL,
    };
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
  }
}
