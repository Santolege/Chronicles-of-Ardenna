/**
 * Relative asset URL resolution for root deploys, Vite dev server, and nested
 * subdirectory hosts (e.g., itch.io `/html/game/index.html`).
 *
 * All runtime images live in `public/assets/...` so Vite copies them cleanly
 * into `dist/assets/...` and relative `./assets/...` paths resolve from any
 * document base path without HTTP 404 errors.
 */

export function resolveAssetUrl(relativePath: string): string {
  const cleaned = relativePath.replace(/^\.?\//, '');
  const metaEnv = (import.meta as unknown as { env?: { BASE_URL?: string } }).env;
  const rawBase = metaEnv?.BASE_URL;
  // Always emit `./` when BASE_URL is unset or `/` so nested static hosts (itch.io) never hit root 404
  const base =
    !rawBase || rawBase === '/'
      ? './'
      : rawBase.endsWith('/')
        ? rawBase
        : `${rawBase}/`;
  return `${base}${cleaned}`;
}

/**
 * Normalizes legacy `/src/assets/...` or `/assets/...` URLs (including older
 * localStorage saves from Stages 1-4) into safe relative `./assets/...` URLs.
 */
export function normalizeAssetUrl(url: string | undefined | null): string {
  if (!url) return '';
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  if (url.startsWith('/src/assets/')) {
    return resolveAssetUrl(url.slice('/src/'.length));
  }
  if (url.startsWith('src/assets/')) {
    return resolveAssetUrl(url.slice('src/'.length));
  }
  if (url.startsWith('/assets/')) {
    return resolveAssetUrl(url.slice(1));
  }
  if (url.startsWith('assets/')) {
    return resolveAssetUrl(url);
  }
  return url;
}

export const PORTRAIT_ASSETS = {
  commander: resolveAssetUrl('assets/images/portrait_commander_1796548941267.jpg'),
  scout: resolveAssetUrl('assets/images/portrait_scout_1796548943772.jpg'),
  lancer: resolveAssetUrl('assets/images/portrait_lancer_1796548943415.jpg'),
  sniper: resolveAssetUrl('assets/images/portrait_sniper_1796548943228.jpg'),
  antagonist: resolveAssetUrl('assets/images/portrait_antagonist_1796548944401.jpg'),
} as const;

export const GAME_IMAGE_ASSETS = {
  titleBg: resolveAssetUrl('assets/images/title_bg_1796548939306.jpg'),
  ...PORTRAIT_ASSETS,
} as const;

export const MANGA_BACKDROP_ASSETS = {
  valley_bridge: resolveAssetUrl('assets/images/manga_bg_valley_bridge_1796661658630.jpg'),
  european_city: resolveAssetUrl('assets/images/manga_bg_european_city_1796661659499.jpg'),
  foundry_fortress: resolveAssetUrl('assets/images/manga_bg_foundry_fortress_1796661660579.jpg'),
  alpine_night: resolveAssetUrl('assets/images/manga_bg_alpine_night_1796661662018.jpg'),
  naval_dreadnought: resolveAssetUrl('assets/images/manga_bg_naval_dreadnought_1796661663576.jpg'),
  sky_airship: resolveAssetUrl('assets/images/manga_bg_sky_airship_1796661664545.jpg'),
  dawn_citadel: resolveAssetUrl('assets/images/title_bg_1796548939306.jpg'),
} as const;

export const SCHWARZWALD_MAP_ASSET = resolveAssetUrl('assets/aistudio/image_9f0c93db.png');
