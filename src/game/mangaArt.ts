import type { MissionConfig, StoryDialogueLine, StoryScene } from './types';

export type MissionTheme = MissionConfig['theme'];

export type MangaMoodGraphic =
  | 'speedlines'
  | 'sunburst'
  | 'tactical_grid'
  | 'halftone_tense'
  | 'radio_wave'
  | 'watercolor_calm';

export interface MangaPanelArt {
  imageSrc: string;
  alt: string;
  objectPosition: string;
  zoomScale: number;
  flipX: boolean;
  imageFilter: string;
  scrimGradient: string;
  moodGraphic: MangaMoodGraphic;
  fallbackGradient: string;
  isRadioIntercept: boolean;
  accentHex: string;
}

export const MANGA_BACKDROPS = {
  valley_bridge: '/src/assets/images/manga_bg_valley_bridge_1796661658630.jpg',
  european_city: '/src/assets/images/manga_bg_european_city_1796661659499.jpg',
  foundry_fortress: '/src/assets/images/manga_bg_foundry_fortress_1796661660579.jpg',
  alpine_night: '/src/assets/images/manga_bg_alpine_night_1796661662018.jpg',
  naval_dreadnought: '/src/assets/images/manga_bg_naval_dreadnought_1796661663576.jpg',
  sky_airship: '/src/assets/images/manga_bg_sky_airship_1796661664545.jpg',
  dawn_citadel: '/src/assets/images/title_bg_1796548939306.jpg',
} as const;

export type MangaBackdropKey = keyof typeof MANGA_BACKDROPS;

interface ThemeArtProfile {
  primary: MangaBackdropKey;
  secondary: MangaBackdropKey;
  radio: MangaBackdropKey;
  alt: string;
  baseFilter: string;
  fallbackGradient: string;
  accentHex: string;
}

const THEME_ART_PROFILES: Record<MissionTheme, ThemeArtProfile> = {
  valley_bridge: {
    primary: 'valley_bridge',
    secondary: 'dawn_citadel',
    radio: 'foundry_fortress',
    alt: 'Акварельный пейзаж долины и каменного виадука Брюль на рассвете',
    baseFilter: 'contrast(1.04) saturate(1.08)',
    fallbackGradient: 'linear-gradient(135deg, #D9B77A 0%, #6F9176 55%, #2D4A53 100%)',
    accentHex: '#C8923A',
  },
  brul_city: {
    primary: 'european_city',
    secondary: 'valley_bridge',
    radio: 'foundry_fortress',
    alt: 'Акварельная панорама старинных кварталов и ратушной площади Брюль-Града',
    baseFilter: 'contrast(1.05) saturate(1.04)',
    fallbackGradient: 'linear-gradient(135deg, #E2C59B 0%, #9E6F4E 55%, #3B3530 100%)',
    accentHex: '#B84A32',
  },
  foundry_dusk: {
    primary: 'foundry_fortress',
    secondary: 'european_city',
    radio: 'foundry_fortress',
    alt: 'Индустриальные литейные цеха и бастионы Валлена в багровых лучах заката',
    baseFilter: 'contrast(1.08) saturate(1.12)',
    fallbackGradient: 'linear-gradient(135deg, #D46B34 0%, #7C2F28 55%, #231817 100%)',
    accentHex: '#D15B2E',
  },
  harbor_coast: {
    primary: 'naval_dreadnought',
    secondary: 'foundry_fortress',
    radio: 'naval_dreadnought',
    alt: 'Прибрежная гавань, утесы и боевые корабли в штормовых волнах',
    baseFilter: 'contrast(1.05) saturate(1.06) hue-rotate(-4deg)',
    fallbackGradient: 'linear-gradient(135deg, #8BA9B8 0%, #3F637A 55%, #1A2A36 100%)',
    accentHex: '#2E678E',
  },
  verden_night: {
    primary: 'alpine_night',
    secondary: 'valley_bridge',
    radio: 'foundry_fortress',
    alt: 'Ночной хвойный лес и лунные перевалы Вердена в дымке тумана',
    baseFilter: 'contrast(1.08) saturate(0.96) brightness(0.92)',
    fallbackGradient: 'linear-gradient(135deg, #324B6B 0%, #1C2B42 58%, #0E1522 100%)',
    accentHex: '#59A6D4',
  },
  alpine_snow: {
    primary: 'alpine_night',
    secondary: 'dawn_citadel',
    radio: 'foundry_fortress',
    alt: 'Заснеженный альпийский хребет и каменные укрепления под лунным небом',
    baseFilter: 'contrast(1.06) saturate(1.05) brightness(1.02)',
    fallbackGradient: 'linear-gradient(135deg, #B8D4E6 0%, #527391 55%, #1E2C3E 100%)',
    accentHex: '#63B4E0',
  },
  osthaven_urban: {
    primary: 'european_city',
    secondary: 'naval_dreadnought',
    radio: 'foundry_fortress',
    alt: 'Портовые кварталы и каменные набережные Остхавена в закатной дымке',
    baseFilter: 'contrast(1.08) saturate(1.08) sepia(0.14)',
    fallbackGradient: 'linear-gradient(135deg, #C99D6E 0%, #5B6B7A 55%, #232A33 100%)',
    accentHex: '#A6693B',
  },
  aether_ruins: {
    primary: 'alpine_night',
    secondary: 'dawn_citadel',
    radio: 'foundry_fortress',
    alt: 'Древние руины валькирий с сияющими кристаллами этерита среди гор',
    baseFilter: 'contrast(1.1) saturate(1.18) hue-rotate(8deg)',
    fallbackGradient: 'linear-gradient(135deg, #4FB6C9 0%, #2B456B 55%, #121A2B 100%)',
    accentHex: '#43B8D4',
  },
  iron_bastion: {
    primary: 'foundry_fortress',
    secondary: 'dawn_citadel',
    radio: 'foundry_fortress',
    alt: 'Монументальная крепость Железного Бастиона с башнями и укреплениями',
    baseFilter: 'contrast(1.1) saturate(1.02) brightness(0.94)',
    fallbackGradient: 'linear-gradient(135deg, #994D33 0%, #4A312A 55%, #1A1514 100%)',
    accentHex: '#B8342A',
  },
  eisengrad_capital: {
    primary: 'european_city',
    secondary: 'foundry_fortress',
    radio: 'foundry_fortress',
    alt: 'Столичные кварталы Айзенграда под багровым небом осады',
    baseFilter: 'contrast(1.12) saturate(1.06) sepia(0.22) hue-rotate(-14deg)',
    fallbackGradient: 'linear-gradient(135deg, #B86548 0%, #54302C 55%, #1E1718 100%)',
    accentHex: '#B8282E',
  },
  naval_dreadnought: {
    primary: 'naval_dreadnought',
    secondary: 'sky_airship',
    radio: 'naval_dreadnought',
    alt: 'Палуба гигантского имперского дредноута, рассекающего штормовые волны',
    baseFilter: 'contrast(1.08) saturate(1.08)',
    fallbackGradient: 'linear-gradient(135deg, #6E8EA6 0%, #2C4A63 55%, #13212E 100%)',
    accentHex: '#2C6FA3',
  },
  sky_airship: {
    primary: 'sky_airship',
    secondary: 'foundry_fortress',
    radio: 'sky_airship',
    alt: 'Флагманский воздушный дредноут Империи над золотым морем облаков',
    baseFilter: 'contrast(1.06) saturate(1.14)',
    fallbackGradient: 'linear-gradient(135deg, #E8B464 0%, #5A7DA6 55%, #243452 100%)',
    accentHex: '#D98E2B',
  },
};

// Varied cinematic panel camera crops & reverse angles so consecutive frames feel storyboarded while staying in the exact mission setting
const CAMERA_FRAMINGS: ReadonlyArray<{ pos: string; zoom: number; flipX: boolean }> = [
  { pos: '50% 34%', zoom: 1.03, flipX: false }, // Panel 1: Establishing wide vista
  { pos: '16% 44%', zoom: 1.22, flipX: false }, // Panel 2: Left architectural close-up
  { pos: '84% 36%', zoom: 1.24, flipX: false }, // Panel 3: Right landmark / spire close-up
  { pos: '44% 62%', zoom: 1.18, flipX: true }, // Panel 4: Reverse-angle low-horizon shot
  { pos: '26% 24%', zoom: 1.2, flipX: false }, // Panel 5: High atmospheric / radio intercept shot
  { pos: '72% 48%', zoom: 1.14, flipX: true }, // Panel 6: Climax reverse hero composition
];

function fallbackThemeFromAtmosphere(atmosphere: StoryScene['atmosphere']): MissionTheme {
  switch (atmosphere) {
    case 'dusk':
      return 'foundry_dusk';
    case 'night':
      return 'verden_night';
    case 'fortress':
      return 'iron_bastion';
    case 'dawn':
    default:
      return 'valley_bridge';
  }
}

export function getSceneHeaderBackdrop(
  scene: StoryScene,
  missionTheme?: MissionTheme,
  tacticalMapImage?: string,
): { imageSrc: string; fallbackGradient: string; alt: string } {
  const theme = missionTheme ?? fallbackThemeFromAtmosphere(scene.atmosphere);
  const profile = THEME_ART_PROFILES[theme];
  if (tacticalMapImage) {
    return {
      imageSrc: tacticalMapImage,
      fallbackGradient: profile.fallbackGradient,
      alt: `Тактическая карта операции: ${scene.title}`,
    };
  }
  return {
    imageSrc: MANGA_BACKDROPS[profile.primary],
    fallbackGradient: profile.fallbackGradient,
    alt: profile.alt,
  };
}

export function resolveMangaPanelArt(
  scene: StoryScene,
  line: StoryDialogueLine,
  panelIndex: number,
  missionTheme?: MissionTheme,
  tacticalMapImage?: string,
): MangaPanelArt {
  const theme = missionTheme ?? fallbackThemeFromAtmosphere(scene.atmosphere);
  const profile = THEME_ART_PROFILES[theme];

  const isRadioIntercept =
    /радио|перехват|эфир|кронос|импери/i.test(line.role) ||
    Boolean(line.portrait && line.portrait.includes('antagonist'));

  const mood = line.mood ?? (panelIndex % 2 === 0 ? 'tactical' : 'tense');

  // Keep non-radio panels grounded in the exact mission scenery (or custom tactical map); enemy radio intercepts cut to imperial stronghold art
  const useCustomMap = Boolean(tacticalMapImage && !isRadioIntercept);
  const backdropKey: MangaBackdropKey = isRadioIntercept ? profile.radio : profile.primary;

  const framing = CAMERA_FRAMINGS[panelIndex % CAMERA_FRAMINGS.length];
  const moodZoomBoost = mood === 'action' || mood === 'dramatic' ? 0.03 : 0;

  // Mood-tailored filter & measured contrast scrim so artwork stays luminous while speech balloons pop
  let moodFilter = profile.baseFilter;
  let scrimGradient =
    'linear-gradient(180deg, rgba(16,13,10,0.12) 0%, rgba(16,13,10,0.06) 40%, rgba(16,13,10,0.48) 100%)';
  let moodGraphic: MangaMoodGraphic = 'watercolor_calm';

  if (isRadioIntercept) {
    moodFilter = 'contrast(1.18) saturate(0.75) sepia(0.28) hue-rotate(-18deg) brightness(0.84)';
    scrimGradient =
      'linear-gradient(180deg, rgba(36,10,12,0.34) 0%, rgba(18,10,12,0.18) 45%, rgba(16,8,10,0.62) 100%)';
    moodGraphic = 'radio_wave';
  } else if (mood === 'action') {
    moodFilter = `${profile.baseFilter} brightness(1.03)`;
    scrimGradient =
      'linear-gradient(180deg, rgba(20,16,12,0.10) 0%, rgba(20,16,12,0.08) 45%, rgba(18,12,10,0.46) 100%)';
    moodGraphic = 'speedlines';
  } else if (mood === 'dramatic') {
    moodFilter = `${profile.baseFilter} contrast(1.12) saturate(1.14)`;
    scrimGradient =
      'linear-gradient(180deg, rgba(26,14,8,0.16) 0%, rgba(180,96,32,0.08) 42%, rgba(20,12,8,0.52) 100%)';
    moodGraphic = 'sunburst';
  } else if (mood === 'tactical') {
    moodFilter = `${profile.baseFilter} saturate(0.92)`;
    scrimGradient =
      'linear-gradient(180deg, rgba(14,28,48,0.22) 0%, rgba(16,32,54,0.12) 45%, rgba(14,22,34,0.52) 100%)';
    moodGraphic = 'tactical_grid';
  } else if (mood === 'tense') {
    moodFilter = `${profile.baseFilter} contrast(1.1) brightness(0.94)`;
    scrimGradient =
      'linear-gradient(180deg, rgba(24,12,12,0.24) 0%, rgba(18,14,12,0.12) 45%, rgba(18,12,12,0.56) 100%)';
    moodGraphic = 'halftone_tense';
  }

  return {
    imageSrc: useCustomMap && tacticalMapImage ? tacticalMapImage : MANGA_BACKDROPS[backdropKey],
    alt: useCustomMap ? `Тактическая карта операции: ${scene.title}` : profile.alt,
    objectPosition: framing.pos,
    zoomScale: Number(Math.min(1.24, framing.zoom + moodZoomBoost).toFixed(2)),
    flipX: isRadioIntercept || useCustomMap ? false : framing.flipX,
    imageFilter: moodFilter,
    scrimGradient,
    moodGraphic,
    fallbackGradient: profile.fallbackGradient,
    isRadioIntercept,
    accentHex: isRadioIntercept ? '#B8282E' : profile.accentHex,
  };
}
