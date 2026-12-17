import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Backpack,
  Ban,
  Camera,
  CheckCircle2,
  ClipboardList,
  Crosshair,
  DoorOpen,
  Droplet,
  Flag,
  FolderOpen,
  Hammer,
  Heart,
  Home,
  LogOut,
  Map as MapIcon,
  Mountain,
  Pause,
  RotateCcw,
  Save,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Terminal,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { COMMANDER_ORDERS } from '../game/data';
import {
  BASE_CAPTURE_TURNS_REQUIRED,
  canBuildCover,
  canUnitCaptureCamp,
  computeCombatPreview,
  getBuildingInteraction,
  getClimbableLadder,
  getMoraleSurvivabilityBonus,
  getUnitCpCost,
  isUnitInCrater,
} from '../game/engine';
import { getUnitAltitudeInfo, TERRAIN_LEVEL_METERS } from '../game/elevation';
import type {
  BattleShoutEvent,
  BattleState,
  DifficultyId,
  DismemberedLimb,
  InventoryItemId,
  MissionResultSnapshot,
  ShoutEmotion,
  UnitStance,
  WeaponMode,
} from '../game/types';
import type { Locale, UiKey } from '../game/i18n';
import { useI18n } from '../i18n/I18nContext';
import type { GraphicsQuality, GraphicsSettings } from '../game/three/webgl';
import {
  DEFAULT_GRAPHICS_SETTINGS,
  type AntiAliasingMode,
  type LowToUltra,
  type OffToHigh,
  type OffToUltra,
} from '../game/three/graphicsSettings';
import {
  DEFAULT_CAMERA_SETTINGS,
  toggleCameraShoulder,
  type CameraSettings,
} from '../game/three/cameraController';
import {
  DEFAULT_AUDIO_SETTINGS,
  type AudioSettings,
} from '../game/audio';
import {
  DEFAULT_RENDER_EFFECTS,
  TIME_OF_DAY_LIST,
  type RenderEffectKey,
  type RenderEffectsSettings,
  type TimeOfDaySelection,
} from '../game/three/watercolorRender';
import { FactionCrest } from './FactionCrest';
import { LanguageSwitcher } from './LanguageSwitcher';
import { WeatherIcon } from './MissionBriefingModal';
import type { BattleCameraStyle, RoutePreviewInfo } from './TacticalScene3D';

const CAMERA_UI_COPY: Record<
  Locale,
  {
    mapBtn: string;
    mapTitle: string;
    sectionTitle: string;
    resetBtn: string;
    distance: string;
    height: string;
    fov: string;
    sensitivity: string;
    followSpeed: string;
    shoulder: string;
    shoulderSideLabel: string;
    shoulderRight: string;
    shoulderLeft: string;
    shoulderBtn: string;
    bob: string;
    autoReturn: string;
    adaptiveDist: string;
    introFlyover: string;
    audioSectionTitle: string;
    audioMaster: string;
    audioMusic: string;
    audioUi: string;
    audioAmbient: string;
    audioSfx: string;
    skipIntroBtn: string;
    introEyebrow: string;
  }
> = {
  ru: {
    mapBtn: 'Карта [M]',
    mapTitle: 'Открыть тактическую карту штаба 2D [M]',
    sectionTitle: 'Камера от 3-го лица',
    resetBtn: 'Сброс',
    distance: 'Дистанция',
    height: 'Высота',
    fov: 'Угол обзора (FOV)',
    sensitivity: 'Чувств. поворота',
    followSpeed: 'Плавность следования',
    shoulder: 'Смещение (плечо)',
    shoulderSideLabel: 'Активное плечо [X]',
    shoulderRight: 'Правое',
    shoulderLeft: 'Левое',
    shoulderBtn: 'Плечо [X]',
    bob: 'Покачивание шага',
    autoReturn: 'Автовозврат за спину',
    adaptiveDist: 'Адаптивная дистанция',
    introFlyover: 'Пролёт в начале миссии',
    audioSectionTitle: 'Звук и окружение',
    audioMaster: 'Общая громкость',
    audioMusic: 'Музыка',
    audioUi: 'Интерфейс',
    audioAmbient: 'Окружение (природа/город)',
    audioSfx: 'Игровые эффекты',
    skipIntroBtn: 'Пропустить [Space]',
    introEyebrow: 'ОБЗОР ПОЛЯ БОЯ',
  },
  en: {
    mapBtn: 'Map [M]',
    mapTitle: 'Open 2D Staff Tactical Map [M]',
    sectionTitle: '3rd-Person Camera',
    resetBtn: 'Reset',
    distance: 'Distance',
    height: 'Height',
    fov: 'Field of View (FOV)',
    sensitivity: 'Turn Sensitivity',
    followSpeed: 'Follow Smoothing',
    shoulder: 'Shoulder Offset',
    shoulderSideLabel: 'Camera Shoulder [X]',
    shoulderRight: 'Right',
    shoulderLeft: 'Left',
    shoulderBtn: 'Shoulder [X]',
    bob: 'Stride Bob',
    autoReturn: 'Auto-Return Behind',
    adaptiveDist: 'Adaptive Distance',
    introFlyover: 'Mission Intro Flyover',
    audioSectionTitle: 'Audio & Soundscape',
    audioMaster: 'Master Volume',
    audioMusic: 'Music',
    audioUi: 'Interface (UI)',
    audioAmbient: 'Environment & Ambience',
    audioSfx: 'Gameplay Effects',
    skipIntroBtn: 'Skip Intro [Space]',
    introEyebrow: 'BATTLEFIELD RECONNAISSANCE',
  },
  uk: {
    mapBtn: 'Карта [M]',
    mapTitle: 'Відкрити тактичну карту штабу 2D [M]',
    sectionTitle: 'Камера від 3-ї особи',
    resetBtn: 'Скинути',
    distance: 'Дистанція',
    height: 'Висота',
    fov: 'Кут огляду (FOV)',
    sensitivity: 'Чутл. повороту',
    followSpeed: 'Плавність слідування',
    shoulder: 'Зміщення (плече)',
    shoulderSideLabel: 'Активне плече [X]',
    shoulderRight: 'Праве',
    shoulderLeft: 'Ліве',
    shoulderBtn: 'Плече [X]',
    bob: 'Похитування кроку',
    autoReturn: 'Автоповернення за спину',
    adaptiveDist: 'Адаптивна дистанція',
    introFlyover: 'Проліт на початку місії',
    audioSectionTitle: 'Звук та оточення',
    audioMaster: 'Загальна гучність',
    audioMusic: 'Музика',
    audioUi: 'Інтерфейс',
    audioAmbient: 'Оточення (природа/місто)',
    audioSfx: 'Ігрові ефекти',
    skipIntroBtn: 'Пропустити [Space]',
    introEyebrow: 'ОГЛЯД ПОЛЯ БОЮ',
  },
};

function getBlockReasonKey(reason: string | null | undefined): UiKey | null {
  switch (reason) {
    case 'blocked_bounds':
      return 'hudBlockBounds';
    case 'blocked_building':
      return 'hudBlockBuilding';
    case 'blocked_wall':
      return 'hudBlockWall';
    case 'blocked_water':
      return 'hudBlockWater';
    case 'blocked_chasm':
      return 'hudBlockChasm';
    case 'blocked_cliff':
      return 'hudBlockCliff';
    case 'blocked_obstacle':
      return 'hudBlockObstacle';
    case 'blocked_unit':
      return 'hudBlockUnit';
    case 'blocked_interior':
      return 'hudBlockInterior';
    case 'blocked_rotation':
      return 'hudBlockRotation';
    case 'insufficient_ap':
      return 'hudBlockAp';
    default:
      return null;
  }
}

function getModifierLabelKey(modKey: string, positive?: boolean): UiKey | null {
  switch (modKey) {
    case 'radiator':
      return 'hudModRadiator';
    case 'flank':
      return 'hudModFlank';
    case 'elevation':
      return positive ? 'hudModHighGround' : 'hudModLowGround';
    case 'cover':
      return 'hudModCover';
    case 'building':
      return 'hudModBuilding';
    case 'crater':
      return 'hudModCrater';
    case 'buff':
      return 'hudModBuff';
    case 'morale':
      return 'hudModMorale';
    default:
      return null;
  }
}

const LIMB_LABELS: Record<Locale, Record<DismemberedLimb, string>> = {
  ru: {
    leftArm: 'лев. рука',
    rightArm: 'прав. рука',
    leftLeg: 'лев. нога',
    rightLeg: 'прав. нога',
    head: 'голова',
  },
  en: {
    leftArm: 'left arm',
    rightArm: 'right arm',
    leftLeg: 'left leg',
    rightLeg: 'right leg',
    head: 'head',
  },
  uk: {
    leftArm: 'лів. рука',
    rightArm: 'прав. рука',
    leftLeg: 'лів. нога',
    rightLeg: 'прав. нога',
    head: 'голова',
  },
};

function formatSeveredLimbs(limbs: DismemberedLimb[], locale: Locale): string {
  const dict = LIMB_LABELS[locale];
  return limbs.map((l) => dict[l] ?? l).join(', ');
}

function formatShortTankOrSoldier(name: string, isTank: boolean): string {
  if (isTank) {
    return name
      .replace(
        /^(Тяжёлый танк|Важкий танк|Средний танк|Середній танк|Лёгкий танк|Легкий танк|Танк|САУ|Heavy Tank|Medium Tank|Light Tank|Tank Destroyer|Assault Gun|Tank|SPG)\s+/i,
        '',
      )
      .split(' (')[0]
      .trim();
  }
  return name.split(' ')[0];
}

const HUD_COPY: Record<
  Locale,
  {
    phaseImperial: string;
    phaseArdenna: string;
    openBriefingTitle: string;
    sideObjShort: string;
    secretsShort: string;
    altitudeTitle: string;
    unitM: string;
    moraleTitle: string;
    moraleArdShort: string;
    moraleImpShort: string;
    dmgShort: string;
    holdEnemyBase: string;
    enemyHoldingBase: string;
    turnsInRow: string;
    cpAria: (cp: number, max: number) => string;
    enemiesBtn: (alive: number) => string;
    enemiesTitle: string;
    briefingTitle: string;
    quickSaveAria: string;
    quickSaveTitle: string;
    slotsLabel: string;
    slotsAria: string;
    camAria: string;
    camTitle: string;
    camBlitzShort: string;
    camOverviewShort: string;
    camFreeShort: string;
    soundTitle: string;
    pauseAria: string;
    pauseTitleAttr: string;
    imperialSoldierFallback: string;
    ageYears: (age: number) => string;
    valkyriaBeam: string;
    atGrenades: (n: number) => string;
    lancerRocket: string;
    imperialBioFallback: string;
    armorLabel: string;
    atDmgLabel: string;
    accShortLabel: string;
    dossierBtnShort: string;
    fieldPackTitle: (name: string) => string;
    closeInvBtn: string;
    repairKit: string;
    repairKitDesc: string;
    medkitDesc: string;
    ammoPackDesc: string;
    mineOnlyGround: string;
    mineOnlyInfantry: string;
    minePlaceDesc: string;
    enemyTurnBanner: string;
    aiAdaptation: string;
    maimedTitle: (limbs: string) => string;
    woundedLabel: string;
    maimedTag: string;
    bleedTag: string;
    critTag: string;
    woundTag: string;
    seaLevelTitle: (zone: string, m: number) => string;
    altBadgeHigh: (abs: number, rel: string, tier: number) => string;
    altBadgeZero: (abs: number) => string;
    coverBuilding: string;
    coverField: string;
    inCraterTag: string;
    tankCapTag: (rem: number, max: number) => string;
    critWoundTag: string;
    woundedBadge: string;
    lossPrefix: string;
    climbTitle: string;
    climbUp: string;
    climbDown: string;
    buildingFallback: string;
    exitBuildingTitle: string;
    exitBuildingBtn: string;
    holdBaseBtn: (cur: number, req: number) => string;
    buildCoverTitle: string;
    buildCoverBtn: (n: number) => string;
    stanceTitle: string;
    invTitle: string;
    invBtn: (n: number) => string;
    aimPrimaryBtn: string;
    toMapBtn: string;
    targetModeHeader: string;
    primaryWeapon: string;
    noTargets: string;
    maimedParen: (limbs: string) => string;
    woundedShort: string;
    accCol: string;
    repairCol: string;
    dmgCol: string;
    highGroundPreview: (m: string, dmg: number, acc: number) => string;
    lowGroundPreview: (m: string, dmg: number, acc: number) => string;
    proneBonus: string;
    crouchBonus: string;
    craterPenalty: string;
    radiatorCrit: string;
    flankBonus: string;
    inBuildingCover: (arm: number, eva: number) => string;
    fieldCoverPreview: (arm: number, eva: number) => string;
    targetMoralePreview: (pct: number) => string;
    targetProne: string;
    targetCrouch: string;
    counterFire: string;
    noLos: string;
    weaponSwitchBtn: string;
    applyBtn: string;
    fireBtn: string;
    toMoveBtn: string;
    pauseStats: (turn: number, cp: number, maxCp: number, def: number, tot: number) => string;
    quickSaveBtn: string;
    quickLoadBtn: string;
    cheatsOnSuffix: string;
    toTitleBtn: string;
    victorySub: string;
    rankLabel: string;
    turnsPar: (par: number) => string;
    defeatedCol: string;
    damageTakenCol: string;
    weatherCol: string;
    spoilsCol: string;
  }
> = {
  ru: {
    phaseImperial: 'ФАЗА ИМПЕРИИ',
    phaseArdenna: 'ФАЗА АРДЕННЫ',
    openBriefingTitle: 'Открыть подробный брифинг, условия и доп. задания',
    sideObjShort: 'Доп. задания:',
    secretsShort: 'Секреты:',
    altitudeTitle: 'Базовая высота района и максимальный перепад высот на карте',
    unitM: 'м',
    moraleTitle: 'Боевой дух растёт за каждого поверженного врага и усиливает живучесть (снижение урона, броню и уклон)',
    moraleArdShort: 'Дух Ард.:',
    moraleImpShort: 'Имп.:',
    dmgShort: 'ур.',
    holdEnemyBase: 'УДЕРЖАНИЕ БАЗЫ ВРАГА: ',
    enemyHoldingBase: 'ВРАГ УДЕРЖИВАЕТ БАЗУ: ',
    turnsInRow: 'хода подряд',
    cpAria: (cp, max) => `Командные очки: ${cp} из ${max}`,
    enemiesBtn: (alive) => `Враги (${alive})`,
    enemiesTitle: 'Разведданные и биографии бойцов противника',
    briefingTitle: 'Цели, условия, доп. задания и погода',
    quickSaveAria: 'Быстрое сохранение',
    quickSaveTitle: 'Быстрое сохранение [F5] · Загрузка [F9]',
    slotsLabel: 'Слоты',
    slotsAria: 'Сохранения и слоты',
    camAria: 'Переключить 3D-камеру',
    camTitle: 'Переключить 3D-камеру [V]: 3-е лицо → Обзор → Свободная камера',
    camBlitzShort: '3-е лицо [V]',
    camOverviewShort: 'Обзор [V]',
    camFreeShort: 'Свободная [V]',
    soundTitle: 'Звук [N]',
    pauseAria: 'Пауза',
    pauseTitleAttr: 'Пауза [Esc]',
    imperialSoldierFallback: 'Боец Империи',
    ageYears: (age) => `${age} лет`,
    valkyriaBeam: 'ЛУЧ ВАЛЬКИРИИ',
    atGrenades: (n) => `ПТ-ГРАНАТЫ ×${n}`,
    lancerRocket: 'КОПЬЁ-ГРАНАТОМЁТ',
    imperialBioFallback: 'Кадровый боец Восточной Империи Кронос.',
    armorLabel: 'Броня:',
    atDmgLabel: 'Урон ПТ:',
    accShortLabel: 'Точн.:',
    dossierBtnShort: 'Досье',
    fieldPackTitle: (name) => `Полевой ранец · ${name}`,
    closeInvBtn: 'Закрыть [I]',
    repairKit: 'Ремкомплект',
    repairKitDesc: 'Ремонт +45% прочности (15 AP)',
    medkitDesc: '+45% HP · стоп кровь и лечение ран (15 AP)',
    ammoPackDesc: 'Полный спец-БК и +18% урона (15 AP)',
    mineOnlyGround: 'Только на земле (1-й этаж)',
    mineOnlyInfantry: 'Только для пехоты',
    minePlaceDesc: 'Установить на землю: 120 ур. (25 AP)',
    enemyTurnBanner: 'Ход Восточной Империи Кронос · Передвижение противника…',
    aiAdaptation: 'Адаптация ИИ:',
    maimedTitle: (limbs) => `Тяжёлое увечье: ${limbs}`,
    woundedLabel: 'Ранение',
    maimedTag: 'УВЕЧЬЕ',
    bleedTag: 'КРОВЬ',
    critTag: 'ТЯЖ.',
    woundTag: 'РАНА',
    seaLevelTitle: (zone, m) => `${zone} · ${m} м над уровнем моря`,
    altBadgeHigh: (abs, rel, tier) => `ВЫСОТА ${abs}м (+${rel}м · УР.${tier})`,
    altBadgeZero: (abs) => `ВЫСОТА ${abs}м (УР.0)`,
    coverBuilding: 'Стены здания (+26 бр./+24 укл.)',
    coverField: 'Укрытие (+18 бр./+20 укл.)',
    inCraterTag: 'В ВОРОНКЕ: -52% хода · -22% точн.',
    tankCapTag: (rem, max) => `Лимит хода: ${rem}/${max}`,
    critWoundTag: 'ТЯЖ. РАНА',
    woundedBadge: 'РАНЕНИЕ',
    lossPrefix: 'ПОТЕРЯ:',
    climbTitle: 'Подняться/спуститься по лестнице [F]',
    climbUp: 'На 2-й эт. [F]',
    climbDown: 'Спуститься [F]',
    buildingFallback: 'Здание',
    exitBuildingTitle: 'Выйти из здания на улицу [G]',
    exitBuildingBtn: 'Выйти [G]',
    holdBaseBtn: (cur, req) => `Удерживать базу (${cur}/${req})`,
    buildCoverTitle: 'Возвести полевое укрытие из мешков с песком перед бойцом (40 AP) [B]',
    buildCoverBtn: (n) => `Укрытие [B] (${n})`,
    stanceTitle: 'Стойка [C]: Присев (+22% защиты, +8% точн.), Лёжа (+42% защиты, +18% точн.)',
    invTitle: 'Инвентарь: аптечки, патроны, мины [I]',
    invBtn: (n) => `Инвентарь (${n})`,
    aimPrimaryBtn: 'Прицел [Space]',
    toMapBtn: 'К карте [Tab]',
    targetModeHeader: 'РЕЖИМ ПРИЦЕЛИВАНИЯ',
    primaryWeapon: 'Основное оружие',
    noTargets: 'Нет целей в секторе',
    maimedParen: (limbs) => `УВЕЧЬЕ (${limbs})`,
    woundedShort: 'РАНЕН',
    accCol: 'Точность:',
    repairCol: 'Ремонт:',
    dmgCol: 'Урон:',
    highGroundPreview: (m, dmg, acc) => `ВЫСОТА +${m}м (+${dmg}% ур., +${acc}% точн.)`,
    lowGroundPreview: (m, dmg, acc) => `СНИЗУ ВВЕРХ ${m} (${dmg}% ур., ${acc}% точн.)`,
    proneBonus: 'ЛЁЖА +18%',
    crouchBonus: 'ПРИСЕВ +8%',
    craterPenalty: 'ВОРОНКА (-22% точн.)',
    radiatorCrit: 'РАДИАТОР ×2.2',
    flankBonus: 'ФЛАНГ ×1.35',
    inBuildingCover: (arm, eva) => `В здании (+${arm} бр. / +${eva} укл.)`,
    fieldCoverPreview: (arm, eva) => `Укрытие (+${arm} бр. / +${eva} укл.)`,
    targetMoralePreview: (pct) => `Дух цели -${pct}% ур.`,
    targetProne: 'Цель лёжа (-42%)',
    targetCrouch: 'Цель присев (-22%)',
    counterFire: 'Ответный огонь',
    noLos: 'Препятствие на линии огня',
    weaponSwitchBtn: 'Оружие [E]',
    applyBtn: 'Применить [Space]',
    fireBtn: 'Огонь! [Space]',
    toMoveBtn: 'К движению [Tab]',
    pauseStats: (turn, cp, maxCp, def, tot) =>
      `Ход ${turn} · Очки приказов: ${cp}/${maxCp} · Уничтожено врагов: ${def}/${tot}`,
    quickSaveBtn: 'Быстр. сохр. [F5]',
    quickLoadBtn: 'Быстр. загр. [F9]',
    cheatsOnSuffix: ' · ВКЛ',
    toTitleBtn: 'На титульный экран',
    victorySub: 'ОПЕРАЦИЯ УСПЕШНО ЗАВЕРШЕНА',
    rankLabel: 'РАНГ',
    turnsPar: (par) => `Ходов (норма ${par})`,
    defeatedCol: 'Уничтожено',
    damageTakenCol: 'Урон отряду',
    weatherCol: 'Погода:',
    spoilsCol: 'Трофеи и снабжение:',
  },
  en: {
    phaseImperial: 'IMPERIAL PHASE',
    phaseArdenna: 'ARDENNA PHASE',
    openBriefingTitle: 'Open mission briefing, conditions & side objectives',
    sideObjShort: 'Side Ops:',
    secretsShort: 'Secrets:',
    altitudeTitle: 'Sector base elevation and maximum map elevation drop',
    unitM: 'm',
    moraleTitle: 'Morale rises with every enemy defeated and boosts survivability (damage reduction, armor & evasion)',
    moraleArdShort: 'Ard. Morale:',
    moraleImpShort: 'Imp.:',
    dmgShort: 'dmg',
    holdEnemyBase: 'HOLDING ENEMY BASE: ',
    enemyHoldingBase: 'ENEMY HOLDING BASE: ',
    turnsInRow: 'turns in a row',
    cpAria: (cp, max) => `Command Points: ${cp} of ${max}`,
    enemiesBtn: (alive) => `Foes (${alive})`,
    enemiesTitle: 'Enemy intelligence and unit biographies',
    briefingTitle: 'Objectives, conditions, side missions & weather',
    quickSaveAria: 'Quick Save',
    quickSaveTitle: 'Quick Save [F5] · Quick Load [F9]',
    slotsLabel: 'Slots',
    slotsAria: 'Save & Load Slots',
    camAria: 'Switch 3D Camera',
    camTitle: 'Switch 3D Camera [V]: 3rd-Person → Overview → Free-Roam',
    camBlitzShort: '3rd-P [V]',
    camOverviewShort: 'Overview [V]',
    camFreeShort: 'Free [V]',
    soundTitle: 'Audio [N]',
    pauseAria: 'Pause',
    pauseTitleAttr: 'Pause [Esc]',
    imperialSoldierFallback: 'Imperial Soldier',
    ageYears: (age) => `Age ${age}`,
    valkyriaBeam: 'VALKYRIA BEAM',
    atGrenades: (n) => `AT GRENADES ×${n}`,
    lancerRocket: 'AT LANCE',
    imperialBioFallback: 'Regular soldier of the Eastern Empire of Kronos.',
    armorLabel: 'Armor:',
    atDmgLabel: 'vs Armor:',
    accShortLabel: 'Acc.:',
    dossierBtnShort: 'Dossier',
    fieldPackTitle: (name) => `Field Pack · ${name}`,
    closeInvBtn: 'Close [I]',
    repairKit: 'Repair Kit',
    repairKitDesc: 'Restore +45% hull HP (15 AP)',
    medkitDesc: '+45% HP · stops bleeding & heals wounds (15 AP)',
    ammoPackDesc: 'Full special ammo & +18% damage (15 AP)',
    mineOnlyGround: 'Ground level only (1st floor)',
    mineOnlyInfantry: 'Infantry only',
    minePlaceDesc: 'Plant on ground: 120 dmg (25 AP)',
    enemyTurnBanner: 'Eastern Empire of Kronos Phase · Enemy maneuvering…',
    aiAdaptation: 'AI Adaptation:',
    maimedTitle: (limbs) => `Severe injury: ${limbs}`,
    woundedLabel: 'Wounded',
    maimedTag: 'MAIMED',
    bleedTag: 'BLEED',
    critTag: 'CRIT',
    woundTag: 'WOUND',
    seaLevelTitle: (zone, m) => `${zone} · ${m}m above sea level`,
    altBadgeHigh: (abs, rel, tier) => `ALT ${abs}m (+${rel}m · T${tier})`,
    altBadgeZero: (abs) => `ALT ${abs}m (T0)`,
    coverBuilding: 'Building Walls (+26 arm/+24 eva)',
    coverField: 'Cover (+18 arm/+20 eva)',
    inCraterTag: 'IN CRATER: -52% move · -22% acc',
    tankCapTag: (rem, max) => `Move cap: ${rem}/${max}`,
    critWoundTag: 'CRIT. WOUND',
    woundedBadge: 'WOUNDED',
    lossPrefix: 'LOST:',
    climbTitle: 'Climb up/down ladder [F]',
    climbUp: 'Climb 2F [F]',
    climbDown: 'Climb Down [F]',
    buildingFallback: 'Building',
    exitBuildingTitle: 'Exit building to street [G]',
    exitBuildingBtn: 'Exit [G]',
    holdBaseBtn: (cur, req) => `Hold Base (${cur}/${req})`,
    buildCoverTitle: 'Build sandbag field cover in front of soldier (40 AP) [B]',
    buildCoverBtn: (n) => `Cover [B] (${n})`,
    stanceTitle: 'Stance [C]: Crouch (+22% def, +8% acc), Prone (+42% def, +18% acc)',
    invTitle: 'Field Kit: medkits, ammo, mines [I]',
    invBtn: (n) => `Kit (${n})`,
    aimPrimaryBtn: 'Aim [Space]',
    toMapBtn: 'Map [Tab]',
    targetModeHeader: 'TARGETING MODE',
    primaryWeapon: 'Primary Weapon',
    noTargets: 'No targets in sector',
    maimedParen: (limbs) => `MAIMED (${limbs})`,
    woundedShort: 'WOUNDED',
    accCol: 'Accuracy:',
    repairCol: 'Repair:',
    dmgCol: 'Damage:',
    highGroundPreview: (m, dmg, acc) => `HIGH GROUND +${m}m (+${dmg}% dmg, +${acc}% acc)`,
    lowGroundPreview: (m, dmg, acc) => `UPHILL ${m} (${dmg}% dmg, ${acc}% acc)`,
    proneBonus: 'PRONE +18%',
    crouchBonus: 'CROUCH +8%',
    craterPenalty: 'CRATER (-22% acc)',
    radiatorCrit: 'RADIATOR ×2.2',
    flankBonus: 'FLANK ×1.35',
    inBuildingCover: (arm, eva) => `Indoors (+${arm} arm / +${eva} eva)`,
    fieldCoverPreview: (arm, eva) => `Cover (+${arm} arm / +${eva} eva)`,
    targetMoralePreview: (pct) => `Target morale -${pct}% dmg`,
    targetProne: 'Target prone (-42%)',
    targetCrouch: 'Target crouched (-22%)',
    counterFire: 'Counter-fire',
    noLos: 'Line of sight blocked',
    weaponSwitchBtn: 'Weapon [E]',
    applyBtn: 'Apply [Space]',
    fireBtn: 'Fire! [Space]',
    toMoveBtn: 'Move [Tab]',
    pauseStats: (turn, cp, maxCp, def, tot) =>
      `Turn ${turn} · Command Points: ${cp}/${maxCp} · Enemies defeated: ${def}/${tot}`,
    quickSaveBtn: 'Quick Save [F5]',
    quickLoadBtn: 'Quick Load [F9]',
    cheatsOnSuffix: ' · ON',
    toTitleBtn: 'Return to Title Screen',
    victorySub: 'OPERATION COMPLETED',
    rankLabel: 'RANK',
    turnsPar: (par) => `Turns (Par ${par})`,
    defeatedCol: 'Defeated',
    damageTakenCol: 'Damage Taken',
    weatherCol: 'Weather:',
    spoilsCol: 'Spoils & Supplies:',
  },
  uk: {
    phaseImperial: 'ФАЗА ІМПЕРІЇ',
    phaseArdenna: 'ФАЗА АРДЕННИ',
    openBriefingTitle: 'Відкрити докладний брифінг, умови та дод. завдання',
    sideObjShort: 'Дод. цілі:',
    secretsShort: 'Секрети:',
    altitudeTitle: 'Базова висота району й максимальний перепад висот на карті',
    unitM: 'м',
    moraleTitle: 'Бойовий дух зростає за кожного знищеного ворога й підсилює живучість (зниження шкоди, броню та ухилення)',
    moraleArdShort: 'Дух Ард.:',
    moraleImpShort: 'Імп.:',
    dmgShort: 'шк.',
    holdEnemyBase: 'УТРИМАННЯ БАЗИ ВОРОГА: ',
    enemyHoldingBase: 'ВОРОГ УТРИМУЄ БАЗУ: ',
    turnsInRow: 'ходи поспіль',
    cpAria: (cp, max) => `Командні очки: ${cp} із ${max}`,
    enemiesBtn: (alive) => `Вороги (${alive})`,
    enemiesTitle: 'Розвіддані та біографії бійців противника',
    briefingTitle: 'Цілі, умови, дод. завдання та погода',
    quickSaveAria: 'Швидке збереження',
    quickSaveTitle: 'Швидке збереження [F5] · Завантаження [F9]',
    slotsLabel: 'Слоти',
    slotsAria: 'Збереження та слоти',
    camAria: 'Перемкнути 3D-камеру',
    camTitle: 'Перемкнути 3D-камеру [V]: 3-тя особа → Огляд → Вільна камера',
    camBlitzShort: '3-тя ос. [V]',
    camOverviewShort: 'Огляд [V]',
    camFreeShort: 'Вільна [V]',
    soundTitle: 'Звук [N]',
    pauseAria: 'Пауза',
    pauseTitleAttr: 'Пауза [Esc]',
    imperialSoldierFallback: 'Боєць Імперії',
    ageYears: (age) => `${age} років`,
    valkyriaBeam: 'ПРОМІНЬ ВАЛЬКІРІЇ',
    atGrenades: (n) => `ПТ-ГРАНАТИ ×${n}`,
    lancerRocket: 'СПИС-ГРАНАТОМЕТ',
    imperialBioFallback: 'Кадровий боєць Східної Імперії Кронос.',
    armorLabel: 'Броня:',
    atDmgLabel: 'Шкода ПТ:',
    accShortLabel: 'Влучн.:',
    dossierBtnShort: 'Досьє',
    fieldPackTitle: (name) => `Польовий ранець · ${name}`,
    closeInvBtn: 'Закрити [I]',
    repairKit: 'Ремкомплект',
    repairKitDesc: 'Ремонт +45% міцності (15 AP)',
    medkitDesc: '+45% HP · зупиняє кров і лікує рани (15 AP)',
    ammoPackDesc: 'Повний спец-БК і +18% шкоди (15 AP)',
    mineOnlyGround: 'Лише на землі (1-й поверх)',
    mineOnlyInfantry: 'Лише для піхоти',
    minePlaceDesc: 'Встановити на землю: 120 шк. (25 AP)',
    enemyTurnBanner: 'Хід Східної Імперії Кронос · Пересування противника…',
    aiAdaptation: 'Адаптація ШІ:',
    maimedTitle: (limbs) => `Тяжке каліцтво: ${limbs}`,
    woundedLabel: 'Поранення',
    maimedTag: 'КАЛІЦТВО',
    bleedTag: 'КРОВ',
    critTag: 'ТЯЖ.',
    woundTag: 'РАНА',
    seaLevelTitle: (zone, m) => `${zone} · ${m} м над рівнем моря`,
    altBadgeHigh: (abs, rel, tier) => `ВИСОТА ${abs}м (+${rel}м · Р.${tier})`,
    altBadgeZero: (abs) => `ВИСОТА ${abs}м (Р.0)`,
    coverBuilding: 'Стіни будівлі (+26 бр./+24 ухил.)',
    coverField: 'Укриття (+18 бр./+20 ухил.)',
    inCraterTag: 'У ВИРВІ: -52% ходу · -22% влучн.',
    tankCapTag: (rem, max) => `Ліміт ходу: ${rem}/${max}`,
    critWoundTag: 'ТЯЖ. РАНА',
    woundedBadge: 'ПОРАНЕННЯ',
    lossPrefix: 'ВТРАТА:',
    climbTitle: 'Піднятися/спуститися драбиною [F]',
    climbUp: 'На 2-й пов. [F]',
    climbDown: 'Спуститися [F]',
    buildingFallback: 'Будівля',
    exitBuildingTitle: 'Вийти з будівлі на вулицю [G]',
    exitBuildingBtn: 'Вийти [G]',
    holdBaseBtn: (cur, req) => `Утримувати базу (${cur}/${req})`,
    buildCoverTitle: 'Звести польове укриття з мішків із піском перед бійцем (40 AP) [B]',
    buildCoverBtn: (n) => `Укриття [B] (${n})`,
    stanceTitle: 'Стійка [C]: Присів (+22% захисту, +8% влучн.), Лежачи (+42% захисту, +18% влучн.)',
    invTitle: 'Спорядження: аптечки, набої, міни [I]',
    invBtn: (n) => `Спорядж. (${n})`,
    aimPrimaryBtn: 'Приціл [Space]',
    toMapBtn: 'До карти [Tab]',
    targetModeHeader: 'РЕЖИМ ПРИЦІЛЮВАННЯ',
    primaryWeapon: 'Основна зброя',
    noTargets: 'Немає цілей у секторі',
    maimedParen: (limbs) => `КАЛІЦТВО (${limbs})`,
    woundedShort: 'ПОРАНЕНИЙ',
    accCol: 'Влучність:',
    repairCol: 'Ремонт:',
    dmgCol: 'Шкода:',
    highGroundPreview: (m, dmg, acc) => `ВИСОТА +${m}м (+${dmg}% шк., +${acc}% влучн.)`,
    lowGroundPreview: (m, dmg, acc) => `ЗНИЗУ ВГОРУ ${m} (${dmg}% шк., ${acc}% влучн.)`,
    proneBonus: 'ЛЕЖАЧИ +18%',
    crouchBonus: 'ПРИСІВ +8%',
    craterPenalty: 'ВИРВА (-22% влучн.)',
    radiatorCrit: 'РАДІАТОР ×2.2',
    flankBonus: 'ФЛАНГ ×1.35',
    inBuildingCover: (arm, eva) => `У будівлі (+${arm} бр. / +${eva} ухил.)`,
    fieldCoverPreview: (arm, eva) => `Укриття (+${arm} бр. / +${eva} ухил.)`,
    targetMoralePreview: (pct) => `Дух цілі -${pct}% шк.`,
    targetProne: 'Ціль лежачи (-42%)',
    targetCrouch: 'Ціль присіла (-22%)',
    counterFire: 'Вогонь у відповідь',
    noLos: 'Перешкода на лінії вогню',
    weaponSwitchBtn: 'Зброя [E]',
    applyBtn: 'Застосувати [Space]',
    fireBtn: 'Вогонь! [Space]',
    toMoveBtn: 'До руху [Tab]',
    pauseStats: (turn, cp, maxCp, def, tot) =>
      `Хід ${turn} · Очки наказів: ${cp}/${maxCp} · Знищено ворогів: ${def}/${tot}`,
    quickSaveBtn: 'Швидк. збер. [F5]',
    quickLoadBtn: 'Швидк. зав. [F9]',
    cheatsOnSuffix: ' · УВІМК',
    toTitleBtn: 'На титульний екран',
    victorySub: 'ОПЕРАЦІЮ УСПІШНО ЗАВЕРШЕНО',
    rankLabel: 'РАНГ',
    turnsPar: (par) => `Ходів (норма ${par})`,
    defeatedCol: 'Знищено',
    damageTakenCol: 'Шкода загону',
    weatherCol: 'Погода:',
    spoilsCol: 'Трофеї та постачання:',
  },
};

function AnimeEmotionIcon({ emotion }: { emotion: ShoutEmotion }) {
  if (emotion === 'fierce') {
    return (
      <svg viewBox="0 0 28 28" className="w-5 h-5" aria-hidden="true">
        <path
          d="M7 11 Q11 11 11 7 M21 11 Q17 11 17 7 M7 17 Q11 17 11 21 M21 17 Q17 17 17 21"
          fill="none"
          stroke="#C92A2A"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (emotion === 'determined') {
    return (
      <svg viewBox="0 0 28 28" className="w-5 h-5" aria-hidden="true">
        <polygon
          points="14,2 17,10 26,10 19,15 22,25 14,19 6,25 9,15 2,10 11,10"
          fill="#E09224"
          stroke="#241B12"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (emotion === 'focus') {
    return (
      <svg viewBox="0 0 28 28" className="w-5 h-5" aria-hidden="true">
        <path
          d="M14 2 L17.2 10.8 L26 14 L17.2 17.2 L14 26 L10.8 17.2 L2 14 L10.8 10.8 Z"
          fill="#3B9BE0"
          stroke="#16283D"
          strokeWidth="1.5"
        />
        <circle cx="14" cy="14" r="2.5" fill="#FFFFFF" />
      </svg>
    );
  }
  if (emotion === 'triumph') {
    return (
      <svg viewBox="0 0 28 28" className="w-5 h-5" aria-hidden="true">
        <path
          d="M12 3 L14.5 9.5 L21 12 L14.5 14.5 L12 21 L9.5 14.5 L3 12 L9.5 9.5 Z"
          fill="#F2B830"
          stroke="#241B12"
          strokeWidth="1.4"
        />
        <path
          d="M22 16 L23.2 19.2 L26.4 20.4 L23.2 21.6 L22 24.8 L20.8 21.6 L17.6 20.4 L20.8 19.2 Z"
          fill="#FFE588"
          stroke="#241B12"
          strokeWidth="1.1"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 28" className="w-5 h-5" aria-hidden="true">
      <path d="M10 5 L10 16 M18 5 L18 16" stroke="#C92A2A" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="10" cy="21.5" r="2.1" fill="#C92A2A" />
      <circle cx="18" cy="21.5" r="2.1" fill="#C92A2A" />
    </svg>
  );
}

interface BattleHUDProps {
  battle: BattleState;
  trainingLevel: number;
  cameraStyle: BattleCameraStyle;
  cameraSettings?: CameraSettings;
  audioSettings?: AudioSettings;
  introFlyoverActive?: boolean;
  tacticalMapOpen?: boolean;
  graphicsQuality?: GraphicsQuality;
  graphicsSettings?: GraphicsSettings;
  renderEffects?: RenderEffectsSettings;
  timeOfDay?: TimeOfDaySelection;
  difficulty?: DifficultyId;
  debugColliders?: boolean;
  routePreview?: RoutePreviewInfo | null;
  muted: boolean;
  paused: boolean;
  hasQuickSave: boolean;
  inspectedEnemyId: string | null;
  result: MissionResultSnapshot | null;
  onToggleCameraStyle: () => void;
  onChangeCameraSettings?: (settings: CameraSettings) => void;
  onToggleShoulder?: () => void;
  onChangeAudioSettings?: (settings: AudioSettings) => void;
  onSkipIntroFlyover?: () => void;
  onToggleTacticalMap?: () => void;
  onChangeGraphicsQuality?: (q: GraphicsQuality) => void;
  onChangeGraphicsSettings?: (patch: Partial<GraphicsSettings>) => void;
  onChangeRenderEffects?: (effects: RenderEffectsSettings) => void;
  onChangeTimeOfDay?: (tod: TimeOfDaySelection) => void;
  onChangeDifficulty?: (d: DifficultyId) => void;
  onToggleDebugColliders?: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onOpenBriefing: () => void;
  onQuickSave: () => void;
  onQuickLoad: () => void;
  onOpenSaveLoad: () => void;
  onOpenCheats: () => void;
  onInspectEnemy: (unitId: string | null) => void;
  onSelectUnit: (unitId: string) => void;
  onReturnToCommand: () => void;
  onCancelTarget: () => void;
  onEnterTargetMode: (mode?: WeaponMode) => void;
  onToggleWeaponMode: () => void;
  onCycleTarget: (dir: 1 | -1) => void;
  onFire: () => void;
  onCaptureCamp: () => void;
  onClimbLadder: () => void;
  onBuildingAction: (action?: 'enter' | 'exit' | 'floor_up' | 'floor_down') => void;
  onBuildCover: () => void;
  onSetStance: (stance: UnitStance) => void;
  onUseInventoryItem: (itemId: InventoryItemId) => void;
  onApplyOrder: (orderId: string) => void;
  onEndTurn: () => void;
  onRestartMission: () => void;
  onReturnToHub: () => void;
  onReturnToTitle: () => void;
  onContinueAfterVictory: () => void;
}

export function BattleHUD({
  battle,
  trainingLevel,
  cameraStyle,
  cameraSettings = DEFAULT_CAMERA_SETTINGS,
  audioSettings = DEFAULT_AUDIO_SETTINGS,
  introFlyoverActive = false,
  tacticalMapOpen = false,
  graphicsQuality = 'high',
  graphicsSettings = DEFAULT_GRAPHICS_SETTINGS,
  renderEffects = DEFAULT_RENDER_EFFECTS,
  timeOfDay = 'auto',
  difficulty = 'normal',
  debugColliders = false,
  routePreview = null,
  muted,
  paused,
  hasQuickSave,
  inspectedEnemyId,
  result,
  onToggleCameraStyle,
  onChangeCameraSettings,
  onToggleShoulder,
  onChangeAudioSettings,
  onSkipIntroFlyover,
  onToggleTacticalMap,
  onChangeGraphicsQuality,
  onChangeGraphicsSettings,
  onChangeRenderEffects,
  onChangeTimeOfDay,
  onChangeDifficulty,
  onToggleDebugColliders,
  onToggleMute,
  onTogglePause,
  onOpenBriefing,
  onQuickSave,
  onQuickLoad,
  onOpenSaveLoad,
  onOpenCheats,
  onInspectEnemy,
  onSelectUnit,
  onReturnToCommand,
  onCancelTarget,
  onEnterTargetMode,
  onToggleWeaponMode,
  onCycleTarget,
  onFire,
  onCaptureCamp,
  onClimbLadder,
  onBuildingAction,
  onBuildCover,
  onSetStance,
  onUseInventoryItem,
  onApplyOrder,
  onEndTurn,
  onRestartMission,
  onReturnToHub,
  onReturnToTitle,
  onContinueAfterVictory,
}: BattleHUDProps) {
  const { locale, t, tx } = useI18n();
  const copy = HUD_COPY[locale];
  const camCopy = CAMERA_UI_COPY[locale];
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [advancedGfxOpen, setAdvancedGfxOpen] = useState(false);
  const [visibleShout, setVisibleShout] = useState<BattleShoutEvent | null>(null);

  useEffect(() => {
    if (paused || result) {
      setSettingsOpen(false);
    }
  }, [paused, result]);

  useEffect(() => {
    const shout = battle.activeShout;
    if (!shout) return;
    setVisibleShout(shout);
    const timer = window.setTimeout(() => {
      setVisibleShout((cur) => (cur?.id === shout.id ? null : cur));
    }, 2650);
    return () => window.clearTimeout(timer);
  }, [battle.activeShout?.id]);

  // Close inventory drawer when leaving action mode or switching unit
  useEffect(() => {
    if (battle.phase !== 'player_action') {
      setInventoryOpen(false);
    }
  }, [battle.phase, battle.selectedUnitId]);

  // [I] shortcut to toggle tactical field pack during action mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || paused || result) return;
      if (e.code === 'KeyI' && battle.phase === 'player_action') {
        e.preventDefault();
        setInventoryOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [battle.phase, paused, result]);

  const activeUnit = battle.units.find((u) => u.id === battle.selectedUnitId && u.alive) ?? null;
  const targetUnit = battle.units.find((u) => u.id === battle.targetUnitId && u.alive) ?? null;
  const preview =
    activeUnit && targetUnit
      ? computeCombatPreview(activeUnit, targetUnit, battle.weaponMode, battle)
      : null;

  const capturableCampId = activeUnit ? canUnitCaptureCamp(battle, activeUnit.id) : null;
  const capturableCamp = capturableCampId
    ? battle.camps.find((c) => c.id === capturableCampId) ?? null
    : null;
  const climbInfo = activeUnit ? getClimbableLadder(battle, activeUnit.id) : null;
  const buildingInfo = activeUnit ? getBuildingInteraction(battle, activeUnit.id) : null;
  const buildCoverAvailable = activeUnit ? canBuildCover(battle, activeUnit.id) : false;
  const activeTankInCrater = activeUnit?.isTank ? isUnitInCrater(activeUnit, battle.craters ?? []) : false;
  const activeUnitAltitude = activeUnit
    ? getUnitAltitudeInfo(activeUnit, battle.obstacles, battle.baseAltitudeM)
    : null;
  const maxMapElevationTier = battle.obstacles.reduce(
    (acc, o) => Math.max(acc, o.kind === 'plateau' && !o.destroyed ? (o.elevationLevel ?? 0) : 0),
    0,
  );
  const friendlyUnits = battle.units.filter((u) => u.faction === 'ardenna');
  const enemyUnits = battle.units.filter((u) => u.faction === 'imperial');
  const inspectedEnemy = inspectedEnemyId
    ? enemyUnits.find((e) => e.id === inspectedEnemyId) ?? null
    : null;
  const moraleArdenna = battle.morale?.ardenna ?? 50;
  const moraleImperial = battle.morale?.imperial ?? 50;
  const ardMoraleBonus = getMoraleSurvivabilityBonus(moraleArdenna);
  const impMoraleBonus = getMoraleSurvivabilityBonus(moraleImperial);
  const latestLog = battle.logs[0];
  const contestedBases = battle.camps.filter(
    (c) => c.captureFaction && c.captureFaction !== c.owner,
  );

  const isPlayerTurn = battle.phase !== 'enemy_turn';

  if (introFlyoverActive && !paused && !result) {
    return (
      <div
        data-testid="mission-intro-overlay"
        className="fixed inset-0 pointer-events-none select-none z-25 flex flex-col justify-between"
      >
        {/* Subtle watercolor cinema letterbox top bar */}
        <div className="w-full h-11 bg-[#17130F]/88 border-b border-[#C9A45A]/55 px-5 flex items-center justify-between">
          <span className="text-[10px] font-mono-tabular uppercase tracking-[0.26em] text-[#DFB970] font-bold">
            {camCopy.introEyebrow} · {tx(battle.chapterCode)}
          </span>
          <span className="text-[10px] font-mono-tabular text-[#D9CCB4]">
            {tx(battle.weather.shortLabel)}
          </span>
        </div>

        {/* Bottom cinema bar with mission title & skippable action */}
        <div className="w-full bg-[#17130F]/90 border-t border-[#C9A45A]/60 px-5 py-3 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="font-display text-lg md:text-xl font-bold text-[#FAF2DF] tracking-wide truncate">
              {tx(battle.missionTitle)}
            </div>
            <div className="text-xs text-[#D6C8AF] truncate mt-0.5">
              {tx(battle.objectiveText)}
            </div>
          </div>
          {onSkipIntroFlyover && (
            <button
              type="button"
              data-testid="skip-intro-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onSkipIntroFlyover();
              }}
              className="pointer-events-auto shrink-0 px-4 py-1.5 bg-[#2A4C72] hover:bg-[#36608F] border border-[#DFB970] text-[#FAF3E2] text-xs font-bold tracking-wide transition-colors cursor-pointer shadow-md"
            >
              {camCopy.skipIntroBtn}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 pointer-events-none select-none z-20 flex flex-col justify-between p-2.5 md:p-3">
      {/* TOP PERIMETER CLUSTER (Warm Cream-Parchment & Matte-Gold, zero backdrop-blur) */}
      <div className="flex items-start justify-between gap-2.5">
        {/* ZONE 1 — Top-Left: Compact Cream-Parchment Mission & Weather Card */}
        <div
          data-testid="hud-mission-card"
          className="pointer-events-auto bg-[#F6EEDC]/94 border border-[#A98242] border-l-4 border-l-[#1F4A73] px-2.5 py-1.5 max-w-[310px] text-[#241C14] shadow-md"
        >
          <div className="flex items-start gap-2">
            <FactionCrest
              nation={battle.phase === 'enemy_turn' ? 'imperial' : 'ardenna'}
              size={26}
              className="shrink-0 mt-0.5"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1.5 text-[10px] font-mono-tabular font-bold text-[#7A561E]">
                <div className="flex items-center gap-1">
                  <span>{t('hudTurnLabel', { turn: battle.turn })}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      battle.phase === 'enemy_turn' ? 'text-[#962626]' : 'text-[#1E4A75]'
                    }
                  >
                    {battle.phase === 'enemy_turn' ? copy.phaseImperial : copy.phaseArdenna}
                  </span>
                </div>
                <span
                  title={`${tx(battle.weather.name)}: ${tx(battle.weather.effectSummary)}`}
                  className="inline-flex items-center gap-1 text-[#21517D] shrink-0"
                >
                  <WeatherIcon weatherId={battle.weather.id} className="w-3 h-3" />
                  <span>{tx(battle.weather.shortLabel)}</span>
                </span>
              </div>
              <p className="text-[11px] text-[#241C14] font-semibold mt-0.5 leading-snug">
                {battle.isTankOnly && (
                  <span className="inline-block mr-1 px-1 py-0.2 bg-[#1D4872] border border-[#84BAE8] text-[9px] font-mono-tabular font-bold text-[#F5F9FF] align-middle">
                    {t('tagTanksOnly').toUpperCase()}
                  </span>
                )}
                {tx(battle.objectiveText)}
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenBriefing();
                }}
                className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-mono-tabular text-[#5C4B36] hover:text-[#1D4872] cursor-pointer"
                title={copy.openBriefingTitle}
              >
                <span className="whitespace-nowrap">
                  {copy.sideObjShort}{' '}
                  <strong className="text-[#21643A]">
                    {(battle.sideObjectives ?? []).filter((s) => s.completed).length}/
                    {(battle.sideObjectives ?? []).length}
                  </strong>
                </span>
                <span className="whitespace-nowrap">
                  {copy.secretsShort}{' '}
                  <strong className="text-[#8B5D15]">
                    {(battle.secrets ?? []).filter((s) => s.discovered).length}/
                    {(battle.secrets ?? []).length}
                  </strong>
                </span>
                <span
                  data-testid="sector-altitude-badge"
                  className="inline-flex items-center gap-0.5 text-[#28537A] whitespace-nowrap font-semibold"
                  title={copy.altitudeTitle}
                >
                  <Mountain className="w-2.5 h-2.5 shrink-0" />
                  <span>
                    {battle.baseAltitudeM} {copy.unitM}
                    {maxMapElevationTier > 0
                      ? ` (+${(maxMapElevationTier * TERRAIN_LEVEL_METERS).toFixed(1)}${copy.unitM})`
                      : ''}
                  </span>
                </span>
              </button>
              {/* Compact Dual-Faction Morale Strip */}
              <div
                data-testid="morale-hud-strip"
                className="mt-1 pt-1 border-t border-[#B89758]/40 flex items-center justify-between gap-2 text-[9.5px] font-mono-tabular"
                title={copy.moraleTitle}
              >
                <span className="text-[#1E4B78] font-semibold">
                  {copy.moraleArdShort} <strong>{moraleArdenna}%</strong>
                  {ardMoraleBonus.reductionPct > 0 && (
                    <span className="text-[#1F6A3C]">
                      {' '}
                      (-{ardMoraleBonus.reductionPct}% {copy.dmgShort})
                    </span>
                  )}
                </span>
                <span className="text-[#8E2525] font-semibold">
                  {copy.moraleImpShort} <strong>{moraleImperial}%</strong>
                  {impMoraleBonus.reductionPct > 0 && (
                    <span className="text-[#8A4E16]"> (-{impMoraleBonus.reductionPct}%)</span>
                  )}
                </span>
              </div>
            </div>
          </div>
          {contestedBases.map((cb) => (
            <div
              key={cb.id}
              className={`mt-1 px-2 py-0.5 text-[10px] font-mono-tabular font-bold border ${
                cb.captureFaction === 'ardenna'
                  ? 'bg-[#1D4872] border-[#8EC8F5] text-[#F2F9FF]'
                  : 'bg-[#8F2323] border-[#F09A8E] text-[#FFF2F0]'
              }`}
            >
              {cb.captureFaction === 'ardenna' ? copy.holdEnemyBase : copy.enemyHoldingBase}
              {cb.captureTurns ?? 0}/{BASE_CAPTURE_TURNS_REQUIRED} {copy.turnsInRow}
            </div>
          ))}
        </div>

        {/* ZONE 2 — Top-Center: Brass & Parchment CP Medal Ribbon + Slim Combat Toast */}
        <div className="flex flex-col items-center gap-1">
          <div
            aria-label={copy.cpAria(battle.cp, battle.maxCp)}
            className="pointer-events-auto bg-[#F6EEDC]/94 border border-[#A98242] px-3 py-1 flex items-center gap-2.5 shadow-md"
          >
            <div className="flex items-center gap-1">
              {Array.from({ length: battle.maxCp }, (_, idx) => {
                const filled = idx < battle.cp;
                return (
                  <svg
                    key={idx}
                    viewBox="0 0 24 24"
                    className="w-4 h-4"
                    aria-hidden="true"
                  >
                    <polygon
                      points="12,2 21,7 21,17 12,22 3,17 3,7"
                      fill={filled ? '#C99334' : '#DFD3BA'}
                      stroke={filled ? '#7A5416' : '#A69578'}
                      strokeWidth="1.7"
                    />
                    {filled && (
                      <circle cx="12" cy="12" r="3.2" fill="#FFF4D0" />
                    )}
                  </svg>
                );
              })}
            </div>
            <div className="border-l border-[#B89758]/55 pl-2.5 font-mono-tabular leading-none flex items-baseline gap-1.5">
              <span className="text-[10px] font-bold text-[#7A561E]">CP</span>
              <span className="text-sm font-bold text-[#241C14]">
                {battle.cp}/{battle.maxCp}
              </span>
            </div>
          </div>
          {latestLog && cameraStyle !== 'free' && !paused && !result && (
            <div className="bg-[#F6EEDC]/88 border border-[#B89758]/70 px-3 py-0.5 text-[10.5px] font-medium text-[#362B1E] max-w-md truncate shadow-sm">
              {tx(latestLog.text)}
            </div>
          )}
        </div>

        {/* ZONE 3 — Top-Right: Compact Parchment & Matte-Gold System Controls */}
        <div className="pointer-events-auto flex items-center gap-1 flex-wrap justify-end">
          <button
            type="button"
            tabIndex={-1}
            data-testid="enemy-dossier-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              if (inspectedEnemyId) {
                onInspectEnemy(null);
              } else {
                const firstAlive = enemyUnits.find((u) => u.alive) ?? enemyUnits[0];
                onInspectEnemy(firstAlive ? firstAlive.id : null);
              }
            }}
            aria-label={t('hudEnemyDossierTitle')}
            title={copy.enemiesTitle}
            className={`h-8 px-2 border flex items-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-sm ${
              inspectedEnemy
                ? 'bg-[#8C2425] border-[#E08A80] text-[#FFF4F2]'
                : 'bg-[#F5ECDA]/94 hover:bg-[#EAE0C8] border-[#A8534A] text-[#782020]'
            }`}
          >
            <Users className={`w-3.5 h-3.5 ${inspectedEnemy ? 'text-[#FFD5CE]' : 'text-[#962828]'}`} />
            <span className="hidden sm:inline">
              {copy.enemiesBtn(enemyUnits.filter((u) => u.alive).length)}
            </span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenBriefing();
            }}
            aria-label={t('hudBriefingBtn')}
            title={copy.briefingTitle}
            className="h-8 px-2 bg-[#F5ECDA]/94 hover:bg-[#EAE0C8] border border-[#A98242] text-[#2A2016] flex items-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-sm"
          >
            <ClipboardList className="w-3.5 h-3.5 text-[#8A611C]" />
            <span className="hidden xl:inline">{t('hudBriefingBtn')}</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onQuickSave();
            }}
            aria-label={copy.quickSaveAria}
            title={copy.quickSaveTitle}
            className="h-8 px-2 bg-[#F5ECDA]/94 hover:bg-[#EAE0C8] border border-[#3E76A8] text-[#1D4770] flex items-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-sm"
          >
            <Save className="w-3.5 h-3.5 text-[#22588A]" />
            <span className="hidden md:inline">F5</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSaveLoad();
            }}
            aria-label={copy.slotsAria}
            title={t('titleSavesTooltip')}
            className="h-8 px-2 bg-[#F5ECDA]/94 hover:bg-[#EAE0C8] border border-[#A98242] text-[#2A2016] flex items-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-sm"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#8A611C]" />
            <span className="hidden xl:inline">{copy.slotsLabel}</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            data-testid="battle-cheats-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenCheats();
            }}
            aria-label={t('cheatModalTitle')}
            title={t('titleCheatsTooltip')}
            className={`h-8 px-2 border flex items-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-sm ${
              battle.cheats?.enabled
                ? 'bg-[#C99334] hover:bg-[#D8A344] border-[#785314] text-[#1B140C]'
                : 'bg-[#F5ECDA]/94 hover:bg-[#EAE0C8] border-[#A98242] text-[#2A2016]'
            }`}
          >
            <Terminal
              className={`w-3.5 h-3.5 ${
                battle.cheats?.enabled ? 'text-[#1B140C]' : 'text-[#8A611C]'
              }`}
            />
            <span className="hidden xl:inline">
              {battle.cheats?.enabled ? t('btnCheatsOn') : t('btnCheats')}
            </span>
          </button>
          {onToggleTacticalMap && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="tactical-map-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleTacticalMap();
              }}
              aria-label={camCopy.mapTitle}
              title={camCopy.mapTitle}
              className={`h-8 px-2 border flex items-center gap-1 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shadow-sm ${
                tacticalMapOpen
                  ? 'bg-[#C99334] border-[#785314] text-[#1B140C]'
                  : 'bg-[#1E4A75] hover:bg-[#275C8F] border-[#D9B160] text-[#FAF3E2]'
              }`}
            >
              <MapIcon
                className={`w-3.5 h-3.5 ${tacticalMapOpen ? 'text-[#1B140C]' : 'text-[#F3D388]'}`}
              />
              <span className="hidden sm:inline">{camCopy.mapBtn}</span>
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            data-testid="camera-mode-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCameraStyle();
            }}
            aria-label={copy.camAria}
            title={copy.camTitle}
            className={`h-8 px-2 border flex items-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-sm ${
              cameraStyle === 'free'
                ? 'bg-[#1D4A75] border-[#82C8F5] text-[#F5FAFF]'
                : 'bg-[#F5ECDA]/94 hover:bg-[#EAE0C8] border-[#A98242] text-[#2A2016]'
            }`}
          >
            <Camera
              className={`w-3.5 h-3.5 ${cameraStyle === 'free' ? 'text-[#9AD8FF]' : 'text-[#8A611C]'}`}
            />
            <span className="hidden lg:inline">
              {cameraStyle === 'blitz'
                ? copy.camBlitzShort
                : cameraStyle === 'overview'
                  ? copy.camOverviewShort
                  : copy.camFreeShort}
            </span>
          </button>
          <LanguageSwitcher compact />
          <div className="relative">
            <button
              type="button"
              tabIndex={-1}
              data-testid="battle-settings-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                setSettingsOpen((o) => !o);
              }}
              aria-label={t('hudSettingsBtn')}
              title={t('hudSettingsTitle')}
              className={`w-8 h-8 border flex items-center justify-center transition-colors cursor-pointer shadow-sm ${
                settingsOpen || debugColliders
                  ? 'bg-[#1E4A75] border-[#8AC9F8] text-[#F5FAFF]'
                  : 'bg-[#F5ECDA]/94 hover:bg-[#EAE0C8] border-[#A98242] text-[#2A2016]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
            {settingsOpen && (
              <div
                data-testid="battle-settings-popover"
                className="absolute right-0 mt-1.5 w-72 max-h-[78vh] overflow-y-auto bg-[#1C1814]/96 border-2 border-[#C79A4B] p-3 shadow-2xl z-50 text-[#F3EBD8]"
              >
                <div className="flex items-center justify-between border-b border-[#8A7048]/40 pb-1.5 mb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#DFB970]">
                    {t('hudGraphicsLabel')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(false)}
                    aria-label={t('hudEnemyDossierClose')}
                    className="text-[#C7BBA6] hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div
                  data-testid="graphics-quality-selector"
                  className="grid grid-cols-4 gap-1 mb-2"
                >
                  {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      data-testid={`graphics-quality-${tier}`}
                      onClick={() => onChangeGraphicsQuality?.(tier)}
                      className={`py-1.5 text-[10px] font-semibold border transition-colors cursor-pointer ${
                        graphicsSettings.preset === tier
                          ? 'bg-[#2B5982] border-[#9AD2FF] text-white'
                          : 'bg-[#26211B] hover:bg-[#352E25] border-[#8A7048]/50 text-[#D8CCB4]'
                      }`}
                    >
                      {tier === 'low'
                        ? t('hudGraphicsLow')
                        : tier === 'medium'
                          ? t('hudGraphicsMedium')
                          : tier === 'ultra'
                            ? locale === 'en'
                              ? 'Ultra'
                              : 'Ультра'
                            : t('hudGraphicsHigh')}
                    </button>
                  ))}
                </div>
                {onChangeGraphicsSettings && (
                  <div className="mb-2">
                    <button
                      type="button"
                      data-testid="graphics-advanced-toggle"
                      onClick={() => setAdvancedGfxOpen((cur) => !cur)}
                      className="w-full py-1 px-2 text-[10px] font-semibold border border-[#8A7048]/55 bg-[#231E18] hover:bg-[#322B22] text-[#DFB970] flex items-center justify-between cursor-pointer"
                    >
                      <span>
                        {locale === 'en'
                          ? 'Advanced Graphics (13)'
                          : locale === 'uk'
                            ? 'Детальна графіка (13)'
                            : 'Детальная графика (13)'}
                        {graphicsSettings.preset === 'custom' ? ' · Custom' : ''}
                      </span>
                      <span className="font-mono-tabular">{advancedGfxOpen ? '▾' : '▸'}</span>
                    </button>
                    {advancedGfxOpen && (
                      <div
                        data-testid="graphics-advanced-panel"
                        className="mt-1.5 p-2 bg-[#161310]/95 border border-[#8A7048]/45 space-y-1.5 text-[10px]"
                      >
                        {/* 1. Render Scale */}
                        <label className="block">
                          <div className="flex justify-between text-[#D8CCB4] mb-0.5">
                            <span>{locale === 'en' ? 'Render Scale' : 'Масштаб рендера'}</span>
                            <span className="font-mono-tabular text-[#DFB970]">
                              {Math.round(graphicsSettings.renderScale * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            data-testid="gfx-render-scale"
                            min={50}
                            max={125}
                            step={5}
                            value={Math.round(graphicsSettings.renderScale * 100)}
                            onChange={(e) =>
                              onChangeGraphicsSettings({
                                renderScale: Number(e.target.value) / 100,
                              })
                            }
                            className="w-full accent-[#DFB970] h-1.5 cursor-pointer"
                          />
                        </label>
                        {/* 2–13. Granular Quality Selectors */}
                        {(
                          [
                            {
                              id: 'gfx-shadow-quality',
                              key: 'shadowQuality',
                              label: locale === 'en' ? 'Shadow Quality' : locale === 'uk' ? 'Якість тіней' : 'Качество теней',
                              opts: ['off', 'low', 'medium', 'high', 'ultra'] as OffToUltra[],
                            },
                            {
                              id: 'gfx-texture-quality',
                              key: 'textureQuality',
                              label: locale === 'en' ? 'Texture Quality' : locale === 'uk' ? 'Якість текстур' : 'Качество текстур',
                              opts: ['low', 'medium', 'high', 'ultra'] as LowToUltra[],
                            },
                            {
                              id: 'gfx-vegetation-density',
                              key: 'vegetationDensity',
                              label: locale === 'en' ? 'Vegetation Density' : locale === 'uk' ? 'Щільність рослинності' : 'Плотность растительности',
                              opts: ['low', 'medium', 'high', 'ultra'] as LowToUltra[],
                            },
                            {
                              id: 'gfx-draw-distance',
                              key: 'drawDistance',
                              label: locale === 'en' ? 'Draw Distance' : locale === 'uk' ? 'Дальність промальовки' : 'Дальность прорисовки',
                              opts: ['low', 'medium', 'high', 'ultra'] as LowToUltra[],
                            },
                            {
                              id: 'gfx-anti-aliasing',
                              key: 'antiAliasing',
                              label: locale === 'en' ? 'Anti-Aliasing' : locale === 'uk' ? 'Згладжування' : 'Сглаживание',
                              opts: ['off', 'fxaa', 'msaa_2x', 'msaa_4x'] as AntiAliasingMode[],
                            },
                            {
                              id: 'gfx-water-quality',
                              key: 'waterQuality',
                              label: locale === 'en' ? 'Water Quality' : locale === 'uk' ? 'Якість води' : 'Качество воды',
                              opts: ['low', 'medium', 'high', 'ultra'] as LowToUltra[],
                            },
                            {
                              id: 'gfx-particle-quality',
                              key: 'particleQuality',
                              label: locale === 'en' ? 'Particle Quality' : locale === 'uk' ? 'Якість частинок' : 'Качество частиц',
                              opts: ['low', 'medium', 'high', 'ultra'] as LowToUltra[],
                            },
                            {
                              id: 'gfx-character-detail',
                              key: 'characterDetail',
                              label: locale === 'en' ? 'Character Detail' : locale === 'uk' ? 'Деталізація персонажів' : 'Детализация персонажей',
                              opts: ['low', 'medium', 'high', 'ultra'] as LowToUltra[],
                            },
                            {
                              id: 'gfx-outline-quality',
                              key: 'outlineQuality',
                              label: locale === 'en' ? 'Outline Quality' : locale === 'uk' ? 'Якість контурів' : 'Качество контуров',
                              opts: ['off', 'low', 'medium', 'high'] as OffToHigh[],
                            },
                            {
                              id: 'gfx-watercolor-effects',
                              key: 'watercolorEffects',
                              label: locale === 'en' ? 'Watercolor Effects' : locale === 'uk' ? 'Акварельні ефекти' : 'Акварельные эффекты',
                              opts: ['off', 'low', 'medium', 'high'] as OffToHigh[],
                            },
                            {
                              id: 'gfx-ambient-occlusion',
                              key: 'ambientOcclusion',
                              label: locale === 'en' ? 'Ambient Occlusion' : 'Затенение AO',
                              opts: ['off', 'low', 'medium', 'high'] as OffToHigh[],
                            },
                            {
                              id: 'gfx-post-processing',
                              key: 'postProcessing',
                              label: locale === 'en' ? 'Post Processing' : locale === 'uk' ? 'Постобробка' : 'Постобработка',
                              opts: ['off', 'low', 'medium', 'high'] as OffToHigh[],
                            },
                          ] as const
                        ).map((row) => (
                          <label key={row.id} className="flex items-center justify-between gap-2">
                            <span className="text-[#D8CCB4] truncate">{row.label}</span>
                            <select
                              data-testid={row.id}
                              value={graphicsSettings[row.key] as string}
                              onChange={(e) =>
                                onChangeGraphicsSettings({
                                  [row.key]: e.target.value,
                                } as Partial<GraphicsSettings>)
                              }
                              className="bg-[#26211B] border border-[#8A7048]/60 text-[#F3EBD8] px-1.5 py-0.5 text-[10px] font-mono-tabular uppercase cursor-pointer"
                            >
                              {row.opts.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt.replace('_', ' ').toUpperCase()}
                                </option>
                              ))}
                            </select>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                <button
                  type="button"
                  data-testid="debug-colliders-toggle"
                  onClick={() => onToggleDebugColliders?.()}
                  className={`w-full py-1.5 px-2.5 text-[11px] font-semibold border flex items-center justify-between transition-colors cursor-pointer ${
                    debugColliders
                      ? 'bg-[#265239] border-[#8CE6B8] text-[#EEFFF5]'
                      : 'bg-[#26211B] hover:bg-[#352E25] border-[#8A7048]/50 text-[#D8CCB4]'
                  }`}
                >
                  <span>{t('hudDebugColliders')}</span>
                  <span className="font-mono-tabular text-[10px]">
                    {debugColliders ? 'ON' : 'OFF'}
                  </span>
                </button>

                {onChangeTimeOfDay && (
                  <div
                    data-testid="time-of-day-panel"
                    className="mt-3 pt-2.5 border-t border-[#8A7048]/45 space-y-1.5"
                  >
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#DFB970]">
                      {locale === 'en'
                        ? 'Time of Day'
                        : locale === 'uk'
                          ? 'Час доби'
                          : 'Время суток'}
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {(['auto', ...TIME_OF_DAY_LIST] as TimeOfDaySelection[]).map((tod) => {
                        const todLabels: Record<TimeOfDaySelection, string> =
                          locale === 'en'
                            ? {
                                auto: 'Auto',
                                dawn: 'Dawn',
                                morning: 'Morn',
                                noon: 'Noon',
                                evening: 'Eve',
                                sunset: 'Sunset',
                                twilight: 'Dusk',
                                night: 'Night',
                              }
                            : locale === 'uk'
                              ? {
                                  auto: 'Авто',
                                  dawn: 'Світ.',
                                  morning: 'Ранок',
                                  noon: 'Полуд.',
                                  evening: 'Вечір',
                                  sunset: 'Захід',
                                  twilight: 'Сутін.',
                                  night: 'Ніч',
                                }
                              : {
                                  auto: 'Авто',
                                  dawn: 'Рассв.',
                                  morning: 'Утро',
                                  noon: 'Полд.',
                                  evening: 'Вечер',
                                  sunset: 'Закат',
                                  twilight: 'Сумер.',
                                  night: 'Ночь',
                                };
                        return (
                          <button
                            key={tod}
                            type="button"
                            data-testid={`tod-btn-${tod}`}
                            onClick={() => onChangeTimeOfDay(tod)}
                            className={`py-1 px-1 text-[10px] font-semibold border transition-colors cursor-pointer ${
                              timeOfDay === tod
                                ? 'bg-[#7A5124] border-[#F0C875] text-[#FFF8E8]'
                                : 'bg-[#26211B] hover:bg-[#352E25] border-[#8A7048]/45 text-[#D8CCB4]'
                            }`}
                          >
                            {todLabels[tod]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {onChangeRenderEffects && (
                  <div
                    data-testid="render-effects-panel"
                    className="mt-3 pt-2.5 border-t border-[#8A7048]/45 space-y-1.5"
                  >
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#DFB970]">
                      {locale === 'en'
                        ? 'Artistic Render & Effects'
                        : locale === 'uk'
                          ? 'Акварельний рендер та ефекти'
                          : 'Акварельный рендер и эффекты'}
                    </div>
                    <div className="space-y-1">
                      {(
                        [
                          [
                            'stylizedLighting',
                            locale === 'en'
                              ? 'Stylized Lighting & Shadows'
                              : locale === 'uk'
                                ? 'Стилізоване світло і тіні'
                                : 'Стилизованный свет и тени',
                          ],
                          [
                            'artisticOutlines',
                            locale === 'en'
                              ? 'Artistic Ink Outlines'
                              : locale === 'uk'
                                ? 'Художні контури тушшю'
                                : 'Художественные контуры',
                          ],
                          [
                            'watercolorPaper',
                            locale === 'en'
                              ? 'Watercolor Paper & Hatching'
                              : locale === 'uk'
                                ? 'Акварельний папір і штриховка'
                                : 'Акварельная бумага и штриховка',
                          ],
                          [
                            'atmosphericPerspective',
                            locale === 'en'
                              ? 'Atmospheric Perspective'
                              : locale === 'uk'
                                ? 'Атмосферна перспектива'
                                : 'Атмосферная перспектива',
                          ],
                          [
                            'skyAndClouds',
                            locale === 'en'
                              ? 'Painterly Sky & Clouds'
                              : locale === 'uk'
                                ? 'Живописне небо і хмари'
                                : 'Живописное небо и облака',
                          ],
                          [
                            'weatherEffects',
                            locale === 'en'
                              ? 'Weather (Rain / Snow / Mist)'
                              : locale === 'uk'
                                ? 'Погода (дощ / сніг / туман)'
                                : 'Погода (дождь / снег / туман)',
                          ],
                          [
                            'nightLightsAndPuddles',
                            locale === 'en'
                              ? 'Lanterns, Windows & Puddles'
                              : locale === 'uk'
                                ? 'Ліхтарі, вікна та калюжі'
                                : 'Фонари, окна и лужи',
                          ],
                          [
                            'surfaceDetails',
                            locale === 'en'
                              ? 'Curbs, Cracks & Tracks'
                              : locale === 'uk'
                                ? 'Бордюри, тріщини та сліди'
                                : 'Бордюры, трещины и следы',
                          ],
                        ] as Array<[RenderEffectKey, string]>
                      ).map(([effectKey, label]) => {
                        const enabled = renderEffects[effectKey];
                        return (
                          <button
                            key={effectKey}
                            type="button"
                            data-testid={`effect-toggle-${effectKey}`}
                            onClick={() =>
                              onChangeRenderEffects({
                                ...renderEffects,
                                [effectKey]: !enabled,
                              })
                            }
                            className={`w-full py-1 px-2 text-[10px] font-semibold border flex items-center justify-between transition-colors cursor-pointer ${
                              enabled
                                ? 'bg-[#25445E] border-[#8EC8F2] text-[#F0F8FF]'
                                : 'bg-[#221D18] hover:bg-[#2F2821] border-[#8A7048]/40 text-[#AFA38D]'
                            }`}
                          >
                            <span className="truncate pr-2">{label}</span>
                            <span className="font-mono-tabular text-[9px] shrink-0">
                              {enabled ? 'ON' : 'OFF'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {onChangeCameraSettings && (
                  <div
                    data-testid="camera-settings-panel"
                    className="mt-3 pt-2.5 border-t border-[#8A7048]/45 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#DFB970]">
                        {camCopy.sectionTitle}
                      </span>
                      <button
                        type="button"
                        data-testid="camera-settings-reset"
                        onClick={() => onChangeCameraSettings({ ...DEFAULT_CAMERA_SETTINGS })}
                        className="text-[10px] font-mono-tabular text-[#A9CBEB] hover:text-white underline cursor-pointer"
                      >
                        {camCopy.resetBtn}
                      </button>
                    </div>

                    <label className="block text-[11px]">
                      <div className="flex justify-between text-[#D9CCB4]">
                        <span>{camCopy.distance}</span>
                        <span className="font-mono-tabular">{cameraSettings.distanceScale.toFixed(2)}×</span>
                      </div>
                      <input
                        type="range"
                        data-testid="cam-slider-distance"
                        min={0.78}
                        max={1.35}
                        step={0.01}
                        value={cameraSettings.distanceScale}
                        onChange={(e) =>
                          onChangeCameraSettings({
                            ...cameraSettings,
                            distanceScale: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#DFB970] cursor-pointer"
                      />
                    </label>

                    <label className="block text-[11px]">
                      <div className="flex justify-between text-[#D9CCB4]">
                        <span>{camCopy.height}</span>
                        <span className="font-mono-tabular">
                          {cameraSettings.heightOffset >= 0 ? '+' : ''}
                          {cameraSettings.heightOffset.toFixed(2)} m
                        </span>
                      </div>
                      <input
                        type="range"
                        data-testid="cam-slider-height"
                        min={-0.6}
                        max={0.85}
                        step={0.05}
                        value={cameraSettings.heightOffset}
                        onChange={(e) =>
                          onChangeCameraSettings({
                            ...cameraSettings,
                            heightOffset: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#DFB970] cursor-pointer"
                      />
                    </label>

                    <label className="block text-[11px]">
                      <div className="flex justify-between text-[#D9CCB4]">
                        <span>{camCopy.fov}</span>
                        <span className="font-mono-tabular">{Math.round(cameraSettings.fov)}°</span>
                      </div>
                      <input
                        type="range"
                        data-testid="cam-slider-fov"
                        min={40}
                        max={64}
                        step={1}
                        value={cameraSettings.fov}
                        onChange={(e) =>
                          onChangeCameraSettings({
                            ...cameraSettings,
                            fov: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#DFB970] cursor-pointer"
                      />
                    </label>

                    <label className="block text-[11px]">
                      <div className="flex justify-between text-[#D9CCB4]">
                        <span>{camCopy.sensitivity}</span>
                        <span className="font-mono-tabular">{cameraSettings.rotationSensitivity.toFixed(2)}×</span>
                      </div>
                      <input
                        type="range"
                        data-testid="cam-slider-sensitivity"
                        min={0.5}
                        max={2.0}
                        step={0.05}
                        value={cameraSettings.rotationSensitivity}
                        onChange={(e) =>
                          onChangeCameraSettings({
                            ...cameraSettings,
                            rotationSensitivity: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#DFB970] cursor-pointer"
                      />
                    </label>

                    <label className="block text-[11px]">
                      <div className="flex justify-between text-[#D9CCB4]">
                        <span>{camCopy.followSpeed}</span>
                        <span className="font-mono-tabular">{cameraSettings.followSpeed.toFixed(2)}×</span>
                      </div>
                      <input
                        type="range"
                        data-testid="cam-slider-follow"
                        min={0.5}
                        max={2.0}
                        step={0.05}
                        value={cameraSettings.followSpeed}
                        onChange={(e) =>
                          onChangeCameraSettings({
                            ...cameraSettings,
                            followSpeed: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#DFB970] cursor-pointer"
                      />
                    </label>

                    <label className="block text-[11px]">
                      <div className="flex justify-between text-[#D9CCB4]">
                        <span>{camCopy.shoulder}</span>
                        <span className="font-mono-tabular">
                          {cameraSettings.shoulderOffset >= 0 ? '+' : ''}
                          {cameraSettings.shoulderOffset.toFixed(2)} m
                        </span>
                      </div>
                      <input
                        type="range"
                        data-testid="cam-slider-shoulder"
                        min={-0.75}
                        max={0.75}
                        step={0.05}
                        value={cameraSettings.shoulderOffset}
                        onChange={(e) =>
                          onChangeCameraSettings({
                            ...cameraSettings,
                            shoulderOffset: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#DFB970] cursor-pointer"
                      />
                    </label>

                    <label className="block text-[11px]">
                      <div className="flex justify-between text-[#D9CCB4]">
                        <span>{camCopy.bob}</span>
                        <span className="font-mono-tabular">{Math.round(cameraSettings.bobIntensity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        data-testid="cam-slider-bob"
                        min={0}
                        max={1}
                        step={0.05}
                        value={cameraSettings.bobIntensity}
                        onChange={(e) =>
                          onChangeCameraSettings({
                            ...cameraSettings,
                            bobIntensity: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#DFB970] cursor-pointer"
                      />
                    </label>

                    <button
                      type="button"
                      data-testid="cam-toggle-shoulder"
                      onClick={() =>
                        onToggleShoulder
                          ? onToggleShoulder()
                          : onChangeCameraSettings(toggleCameraShoulder(cameraSettings))
                      }
                      className="w-full py-1.5 px-2.5 text-[11px] font-semibold border flex items-center justify-between transition-colors cursor-pointer bg-[#2B4359] hover:bg-[#355470] border-[#8EC8F2]/70 text-[#F2F8FF]"
                    >
                      <span>{camCopy.shoulderSideLabel}</span>
                      <span className="font-mono-tabular text-[10px]">
                        {cameraSettings.shoulderSide === 1
                          ? camCopy.shoulderRight
                          : camCopy.shoulderLeft}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="cam-toggle-adaptive"
                      onClick={() =>
                        onChangeCameraSettings({
                          ...cameraSettings,
                          adaptiveDistance: !cameraSettings.adaptiveDistance,
                        })
                      }
                      className={`w-full py-1.5 px-2.5 text-[11px] font-semibold border flex items-center justify-between transition-colors cursor-pointer ${
                        cameraSettings.adaptiveDistance
                          ? 'bg-[#2B5982] border-[#9AD2FF] text-white'
                          : 'bg-[#26211B] hover:bg-[#352E25] border-[#8A7048]/50 text-[#D8CCB4]'
                      }`}
                    >
                      <span>{camCopy.adaptiveDist}</span>
                      <span className="font-mono-tabular text-[10px]">
                        {cameraSettings.adaptiveDistance ? 'ON' : 'OFF'}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="cam-toggle-autoreturn"
                      onClick={() =>
                        onChangeCameraSettings({
                          ...cameraSettings,
                          autoReturnBehindUnit: !cameraSettings.autoReturnBehindUnit,
                        })
                      }
                      className={`w-full py-1.5 px-2.5 text-[11px] font-semibold border flex items-center justify-between transition-colors cursor-pointer ${
                        cameraSettings.autoReturnBehindUnit
                          ? 'bg-[#2B5982] border-[#9AD2FF] text-white'
                          : 'bg-[#26211B] hover:bg-[#352E25] border-[#8A7048]/50 text-[#D8CCB4]'
                      }`}
                    >
                      <span>{camCopy.autoReturn}</span>
                      <span className="font-mono-tabular text-[10px]">
                        {cameraSettings.autoReturnBehindUnit ? 'ON' : 'OFF'}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="cam-toggle-intro"
                      onClick={() =>
                        onChangeCameraSettings({
                          ...cameraSettings,
                          introFlyoverEnabled: !cameraSettings.introFlyoverEnabled,
                        })
                      }
                      className={`w-full py-1.5 px-2.5 text-[11px] font-semibold border flex items-center justify-between transition-colors cursor-pointer ${
                        cameraSettings.introFlyoverEnabled
                          ? 'bg-[#2B5982] border-[#9AD2FF] text-white'
                          : 'bg-[#26211B] hover:bg-[#352E25] border-[#8A7048]/50 text-[#D8CCB4]'
                      }`}
                    >
                      <span>{camCopy.introFlyover}</span>
                      <span className="font-mono-tabular text-[10px]">
                        {cameraSettings.introFlyoverEnabled ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  </div>
                )}

                {onChangeAudioSettings && (
                  <div
                    data-testid="audio-settings-panel"
                    className="mt-3 pt-2.5 border-t border-[#8A7048]/45 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#DFB970]">
                        {camCopy.audioSectionTitle}
                      </span>
                      <button
                        type="button"
                        data-testid="audio-settings-reset"
                        onClick={() => onChangeAudioSettings({ ...DEFAULT_AUDIO_SETTINGS })}
                        className="text-[10px] font-mono-tabular text-[#A9CBEB] hover:text-white underline cursor-pointer"
                      >
                        {camCopy.resetBtn}
                      </button>
                    </div>

                    {(
                      [
                        ['master', camCopy.audioMaster],
                        ['music', camCopy.audioMusic],
                        ['ui', camCopy.audioUi],
                        ['ambient', camCopy.audioAmbient],
                        ['sfx', camCopy.audioSfx],
                      ] as Array<[keyof AudioSettings, string]>
                    ).map(([busKey, label]) => (
                      <label key={busKey} className="block text-[11px]">
                        <div className="flex justify-between text-[#D9CCB4]">
                          <span>{label}</span>
                          <span className="font-mono-tabular">
                            {Math.round(audioSettings[busKey] * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          data-testid={`audio-slider-${busKey}`}
                          min={0}
                          max={1}
                          step={0.02}
                          value={audioSettings[busKey]}
                          onChange={(e) =>
                            onChangeAudioSettings({
                              ...audioSettings,
                              [busKey]: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#DFB970] cursor-pointer"
                        />
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? t('muteEnable') : t('muteDisable')}
            title={copy.soundTitle}
            className="w-8 h-8 bg-[#F5ECDA]/94 hover:bg-[#EAE0C8] border border-[#A98242] text-[#2A2016] flex items-center justify-center transition-colors cursor-pointer shadow-sm"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            aria-label={copy.pauseAria}
            title={copy.pauseTitleAttr}
            className="w-8 h-8 bg-[#F5ECDA]/94 hover:bg-[#EAE0C8] border border-[#A98242] text-[#2A2016] flex items-center justify-center transition-colors cursor-pointer shadow-sm"
          >
            <Pause className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* FREE-ROAM CAMERA CONTROL STRIP */}
      {cameraStyle === 'free' && !paused && !result && (
        <div
          data-testid="free-cam-banner"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none bg-[#12263A]/92 border border-[#74C8F7] px-4 py-1 text-[11px] font-mono-tabular text-[#E5F4FF] shadow-lg whitespace-nowrap"
        >
          {t('hudFreeCamBanner')}
        </div>
      )}

      {/* ENEMY UNIT INTELLIGENCE DOSSIER PANEL (Name, Rank, Age, Origin, Biography & AT Threat) */}
      {inspectedEnemy && !paused && !result && (
        <aside
          data-testid="enemy-dossier-panel"
          className="pointer-events-auto fixed top-20 right-4 z-30 w-80 max-w-[calc(100vw-2rem)] bg-[#1F1715]/96 border-2 border-[#B3433B] text-[#F5EAD8] shadow-2xl p-3.5"
        >
          <div className="flex items-start justify-between gap-2 border-b border-[#B3433B]/45 pb-2">
            <div className="flex items-center gap-2 min-w-0">
              <FactionCrest nation="imperial" size={26} className="shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#F09A8E]">
                  {inspectedEnemy.rank ? tx(inspectedEnemy.rank) : copy.imperialSoldierFallback}
                </div>
                <h3 className="font-display text-lg font-bold text-[#FAF1E0] leading-tight truncate">
                  {tx(inspectedEnemy.name)}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onInspectEnemy(null)}
              aria-label={t('hudEnemyDossierClose')}
              className="text-[#CBBBA3] hover:text-white p-0.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-mono-tabular">
            {inspectedEnemy.age && (
              <span className="px-1.5 py-0.5 bg-[#2E221F] border border-[#8A6D5C]/45 text-[#E8D8C2]">
                {copy.ageYears(inspectedEnemy.age)}
              </span>
            )}
            {inspectedEnemy.origin && (
              <span className="px-1.5 py-0.5 bg-[#2E221F] border border-[#8A6D5C]/45 text-[#E8D8C2]">
                {tx(inspectedEnemy.origin)}
              </span>
            )}
            <span
              className={`px-1.5 py-0.5 border font-bold ${
                inspectedEnemy.alive
                  ? 'bg-[#3C1B19] border-[#E06E63]/65 text-[#FFD2CC]'
                  : 'bg-[#292624] border-[#6E6862] text-[#A8A098]'
              }`}
            >
              {inspectedEnemy.alive
                ? `HP ${Math.round(inspectedEnemy.hp)}/${inspectedEnemy.maxHp}`
                : t('hudUnitIncapacitated')}
            </span>
            {inspectedEnemy.isValkyriaBeam && (
              <span className="px-1.5 py-0.5 bg-[#123A4D] border border-[#62E6FF] text-[#B8F7FF] font-bold">
                {copy.valkyriaBeam}
              </span>
            )}
            {(inspectedEnemy.antiTankGrenades ?? 0) > 0 && (
              <span className="px-1.5 py-0.5 bg-[#522D14] border border-[#F0A44B] text-[#FFE2B8] font-bold">
                {copy.atGrenades(inspectedEnemy.antiTankGrenades ?? 0)}
              </span>
            )}
            {inspectedEnemy.unitClass === 'lancer' && !inspectedEnemy.isValkyriaBeam && (
              <span className="px-1.5 py-0.5 bg-[#522518] border border-[#F0885B] text-[#FFD8C4] font-bold">
                {copy.lancerRocket}
              </span>
            )}
          </div>

          <p className="mt-2.5 text-xs text-[#E3D7C3] leading-relaxed">
            {inspectedEnemy.bio ? tx(inspectedEnemy.bio) : copy.imperialBioFallback}
          </p>

          <div className="mt-2.5 pt-2 border-t border-[#8A6D5C]/35 flex items-center justify-between text-[11px] font-mono-tabular text-[#D9C7A8]">
            <span>
              {copy.armorLabel} {inspectedEnemy.defense}
            </span>
            <span>
              {copy.atDmgLabel} {inspectedEnemy.vsArmor}
            </span>
            <span>
              {copy.accShortLabel} {inspectedEnemy.accuracy}%
            </span>
          </div>

          {/* Quick Enemy Selector Strip */}
          <div className="mt-2.5 pt-2 border-t border-[#8A6D5C]/35 flex flex-wrap gap-1 max-h-24 overflow-y-auto">
            {enemyUnits.map((en) => (
              <button
                key={en.id}
                type="button"
                onClick={() => onInspectEnemy(en.id)}
                className={`px-1.5 py-0.5 text-[10px] border cursor-pointer transition-colors ${
                  en.id === inspectedEnemy.id
                    ? 'bg-[#8F2524] border-[#F5D68E] text-white font-bold'
                    : en.alive
                      ? 'bg-[#2B211E] border-[#785C54]/55 text-[#E3D5C2] hover:bg-[#3B2B26]'
                      : 'bg-[#1C1918] border-[#4A4340]/45 text-[#877F78] line-through'
                }`}
              >
                {tx(en.name).split(' ')[0]}
              </button>
            ))}
          </div>
        </aside>
      )}

      {/* ANIME BATTLE SHOUT CUT-IN STRIP (Valkyria Chronicles Manga-Watercolor Flash) */}
      <AnimatePresence>
        {visibleShout && !paused && !result && (
          <motion.div
            key={visibleShout.id}
            initial={{
              opacity: 0,
              x: visibleShout.faction === 'ardenna' ? -48 : 48,
              scale: 0.94,
            }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{
              opacity: 0,
              x: visibleShout.faction === 'ardenna' ? -28 : 28,
              scale: 0.96,
            }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className={`fixed top-28 z-30 pointer-events-none ${
              visibleShout.faction === 'ardenna' ? 'left-4' : 'right-4'
            }`}
          >
            <div
              className={`relative flex items-center gap-3 px-3.5 py-2.5 max-w-sm border-2 border-[#1D1712] shadow-2xl ${
                visibleShout.faction === 'ardenna'
                  ? 'bg-[#FAF3DF] text-[#1D1712]'
                  : 'bg-[#2B1718] text-[#F8EEE0]'
              }`}
              style={{
                boxShadow:
                  visibleShout.faction === 'ardenna'
                    ? '4px 4px 0 #1C3F60'
                    : '4px 4px 0 #9E2A28',
              }}
            >
              {/* Expressive Manga Emotion Cloud Corner Emblem */}
              <div
                className="absolute -top-3.5 -right-3 w-8 h-8 rounded-full bg-[#FFF9E8] border-2 border-[#1D1712] flex items-center justify-center shadow"
                aria-hidden="true"
              >
                <AnimeEmotionIcon emotion={visibleShout.emotion} />
              </div>

              {/* Watercolor Anime Portrait / Stylized Crest */}
              {visibleShout.portrait ? (
                <img
                  src={visibleShout.portrait}
                  alt={tx(visibleShout.speakerName)}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 object-cover object-top border-2 border-[#1D1712] shrink-0 bg-[#EFE6D2]"
                />
              ) : (
                <div
                  className={`w-14 h-14 border-2 border-[#1D1712] flex items-center justify-center shrink-0 ${
                    visibleShout.faction === 'ardenna' ? 'bg-[#1F466E]' : 'bg-[#7A2020]'
                  }`}
                >
                  <Shield className="w-6 h-6 text-[#F5D68E]" />
                </div>
              )}

              {/* Manga Shout Copy */}
              <div className="min-w-0 pr-3">
                <div
                  className={`text-[10px] font-bold uppercase tracking-wider ${
                    visibleShout.faction === 'ardenna' ? 'text-[#1C446E]' : 'text-[#F09A8E]'
                  }`}
                >
                  {tx(visibleShout.speakerName)}
                </div>
                <p className="font-display text-base font-bold italic leading-tight mt-0.5">
                  {locale === 'en' ? `"${tx(visibleShout.text)}"` : `«${tx(visibleShout.text)}»`}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* BOTTOM TACTICAL PERIMETER (Open Center in 3rd-Person Action Mode!) */}
      <div className="flex flex-col items-center gap-1.5 w-full">
        {/* Route Preview & Collision Block Feedback Strip (Action Mode Only) */}
        {battle.phase === 'player_action' &&
          !paused &&
          !result &&
          (routePreview || battle.lastMoveBlockReason) && (() => {
            const status = routePreview?.status ?? 'blocked';
            const reasonCode = routePreview?.reason ?? battle.lastMoveBlockReason ?? null;
            const reasonKey = getBlockReasonKey(reasonCode);
            const reasonLabel = reasonKey ? t(reasonKey) : null;
            const statusLabel =
              status === 'valid'
                ? t('hudRouteClear')
                : status === 'adjusted'
                  ? t('hudRouteAdjusted')
                  : t('hudRouteBlocked');
            const palette =
              status === 'valid'
                ? 'bg-[#EEF7F0]/95 border-[#3A8F58] text-[#164226]'
                : status === 'adjusted'
                  ? 'bg-[#FAF2DE]/95 border-[#C48C28] text-[#4C330C]'
                  : 'bg-[#FBECEB]/95 border-[#B53A36] text-[#5C1514]';
            return (
              <div
                data-testid="route-preview-banner"
                className={`border px-3 py-0.5 text-[11px] font-mono-tabular flex items-center gap-2 shadow-md max-w-xl ${palette}`}
              >
                {status === 'valid' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#2E7D4B]" />
                ) : status === 'adjusted' ? (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#B37818]" />
                ) : (
                  <Ban className="w-3.5 h-3.5 shrink-0 text-[#A82E2A]" />
                )}
                <span className="font-bold">{statusLabel}</span>
                {routePreview && routePreview.apCost > 0 && (
                  <span className="opacity-90">· {Math.round(routePreview.apCost)} AP</span>
                )}
                {reasonLabel && (
                  <span className="opacity-95 truncate">
                    · {reasonLabel}
                    {routePreview?.blockerLabel ? ` (${tx(routePreview.blockerLabel)})` : ''}
                  </span>
                )}
              </div>
            );
          })()}

        {/* Commander Orders Popover Drawer (Only in Command Mode) */}
        {ordersOpen && battle.phase === 'player_command' && (
          <div className="pointer-events-auto bg-[#F2E9D5] text-[#211C17] border-2 border-[#7E6338] p-3 shadow-2xl w-full max-w-3xl">
            <div className="flex items-center justify-between border-b border-[#8A7048]/35 pb-1.5 mb-2">
              <span className="font-display text-lg font-bold text-[#1C3F60]">
                {t('hudOrdersDrawerTitle')}
              </span>
              <button
                type="button"
                onClick={() => setOrdersOpen(false)}
                className="text-xs font-semibold text-[#615545] hover:text-[#1F1A15] cursor-pointer"
              >
                {t('hudEnemyDossierClose')}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {COMMANDER_ORDERS.map((ord) => {
                const unlocked = trainingLevel >= ord.requiredTrainingLevel;
                const affordable = battle.cp >= ord.cpCost;
                return (
                  <button
                    key={ord.id}
                    type="button"
                    disabled={!unlocked || !affordable}
                    onClick={() => {
                      onApplyOrder(ord.id);
                      setOrdersOpen(false);
                    }}
                    className={`p-2.5 text-left border transition-colors ${
                      unlocked && affordable
                        ? 'bg-[#E7DAC0] hover:bg-[#DCD0B2] border-[#7E6338] cursor-pointer'
                        : 'bg-[#E2D8C4]/55 border-[#8A7048]/25 text-[#7A6F5E] cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>{tx(ord.name)}</span>
                      <span className="font-mono-tabular text-[#8A5D18]">
                        {t('hudOrderCostCp', { cost: ord.cpCost })}
                      </span>
                    </div>
                    <p className="text-[11px] mt-1 leading-snug">
                      {unlocked
                        ? tx(ord.description)
                        : t('hudOrderReqTraining', { lvl: ord.requiredTrainingLevel })}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Tactical Inventory Drawer (Medkit / Extra Ammo / Landmine) */}
        {inventoryOpen && battle.phase === 'player_action' && activeUnit && (
          <div className="pointer-events-auto bg-[#F2E9D5] text-[#211C17] border-2 border-[#7E6338] p-3 shadow-2xl w-full max-w-2xl">
            <div className="flex items-center justify-between border-b border-[#8A7048]/35 pb-1.5 mb-2">
              <span className="font-display text-base font-bold text-[#1C3F60]">
                {copy.fieldPackTitle(tx(activeUnit.name))}
              </span>
              <button
                type="button"
                onClick={() => setInventoryOpen(false)}
                className="text-xs font-semibold text-[#615545] hover:text-[#1F1A15] cursor-pointer"
              >
                {copy.closeInvBtn}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                disabled={
                  activeUnit.inventory.medkit <= 0 ||
                  (activeUnit.hp >= activeUnit.maxHp &&
                    !activeUnit.bleeding &&
                    activeUnit.woundLevel === 'none') ||
                  activeUnit.ap < 15
                }
                onClick={() => {
                  onUseInventoryItem('medkit');
                  setInventoryOpen(false);
                }}
                className={`p-2.5 text-left border transition-colors ${
                  activeUnit.inventory.medkit > 0 &&
                  (activeUnit.hp < activeUnit.maxHp ||
                    activeUnit.bleeding ||
                    activeUnit.woundLevel !== 'none') &&
                  activeUnit.ap >= 15
                    ? 'bg-[#E7DAC0] hover:bg-[#DCD0B2] border-[#2E7047] cursor-pointer'
                    : 'bg-[#E2D8C4]/55 border-[#8A7048]/25 text-[#7A6F5E] cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-1">
                    <Heart className="w-3.5 h-3.5 text-[#2E7047]" />
                    {activeUnit.isTank ? copy.repairKit : t('hudInvMedkit')}
                  </span>
                  <span className="font-mono-tabular">×{activeUnit.inventory.medkit}</span>
                </div>
                <p className="text-[11px] mt-1 leading-snug">
                  {activeUnit.isTank ? copy.repairKitDesc : copy.medkitDesc}
                </p>
              </button>

              <button
                type="button"
                disabled={activeUnit.inventory.ammo_pack <= 0 || activeUnit.ap < 15}
                onClick={() => {
                  onUseInventoryItem('ammo_pack');
                  setInventoryOpen(false);
                }}
                className={`p-2.5 text-left border transition-colors ${
                  activeUnit.inventory.ammo_pack > 0 && activeUnit.ap >= 15
                    ? 'bg-[#E7DAC0] hover:bg-[#DCD0B2] border-[#8A5D18] cursor-pointer'
                    : 'bg-[#E2D8C4]/55 border-[#8A7048]/25 text-[#7A6F5E] cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-[#9A6714]" />
                    {t('hudInvAmmo')}
                  </span>
                  <span className="font-mono-tabular">×{activeUnit.inventory.ammo_pack}</span>
                </div>
                <p className="text-[11px] mt-1 leading-snug">{copy.ammoPackDesc}</p>
              </button>

              <button
                type="button"
                disabled={
                  activeUnit.isTank ||
                  Boolean(activeUnit.platformId || activeUnit.insideBuildingId) ||
                  activeUnit.inventory.mine <= 0 ||
                  activeUnit.ap < 25
                }
                onClick={() => {
                  onUseInventoryItem('mine');
                  setInventoryOpen(false);
                }}
                className={`p-2.5 text-left border transition-colors ${
                  !activeUnit.isTank &&
                  !activeUnit.platformId &&
                  !activeUnit.insideBuildingId &&
                  activeUnit.inventory.mine > 0 &&
                  activeUnit.ap >= 25
                    ? 'bg-[#E7DAC0] hover:bg-[#DCD0B2] border-[#9E2A28] cursor-pointer'
                    : 'bg-[#E2D8C4]/55 border-[#8A7048]/25 text-[#7A6F5E] cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-1">
                    <Swords className="w-3.5 h-3.5 text-[#9E2A28]" />
                    {t('hudInvMine')}
                  </span>
                  <span className="font-mono-tabular">×{activeUnit.inventory.mine}</span>
                </div>
                <p className="text-[11px] mt-1 leading-snug">
                  {activeUnit.platformId || activeUnit.insideBuildingId
                    ? copy.mineOnlyGround
                    : activeUnit.isTank
                      ? copy.mineOnlyInfantry
                      : copy.minePlaceDesc}
                </p>
              </button>
            </div>
          </div>
        )}

        {/* Phase-Specific Tactical Controls */}
        {!isPlayerTurn ? (
          <div className="pointer-events-auto bg-[#7F2020]/95 border-2 border-[#E8B170] px-6 py-2 text-center shadow-lg">
            <div className="text-[#FAF2E0] font-display text-lg font-bold tracking-wide">
              {copy.enemyTurnBanner}
            </div>
            {battle.enemyPostureNote && (
              <div className="text-[11px] text-[#FFE0D6] font-medium">
                {copy.aiAdaptation} {tx(battle.enemyPostureNote)}
              </div>
            )}
          </div>
        ) : battle.phase === 'player_command' ? (
          <div className="pointer-events-auto w-full max-w-5xl bg-[#F5EDDA]/95 border-2 border-[#A98242] px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xl text-[#241C14]">
            {/* Friendly Squad Quick-Select Cards */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
              {friendlyUnits.map((u, idx) => {
                const cost = getUnitCpCost(u, battle.isTankOnly);
                const canSelect = u.alive && battle.cp >= cost;
                const hpPct = Math.round((u.hp / u.maxHp) * 100);
                const shortLabel = formatShortTankOrSoldier(tx(u.name), u.isTank);
                return (
                  <button
                    key={u.id}
                    type="button"
                    disabled={!canSelect}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectUnit(u.id);
                    }}
                    className={`px-2.5 py-1.5 border text-left transition-colors min-w-[114px] ${
                      canSelect
                        ? 'bg-[#FAF4E4] hover:bg-[#EAE0C6] border-[#255582]/70 text-[#1F1A14] cursor-pointer'
                        : 'bg-[#E5DAC2]/65 border-[#B5A589] text-[#857A6B] cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10.5px] font-mono-tabular font-bold">
                      <span className="text-[#8F6018]">[{idx + 1}]</span>
                      <span className="text-[#1F4A73]">{cost} CP</span>
                    </div>
                    <div className="flex items-center justify-between gap-1 text-xs font-bold">
                      <span className="truncate">{shortLabel}</span>
                      {u.alive && (u.bleeding || u.woundLevel !== 'none') && (
                        <span
                          className="text-[9px] px-1 bg-[#8C2022] border border-[#E07A70] text-[#FFF1EE] font-mono-tabular shrink-0"
                          title={
                            u.severedLimbs.length > 0
                              ? copy.maimedTitle(formatSeveredLimbs(u.severedLimbs, locale))
                              : u.bleeding
                                ? t('hudBleedingBadge')
                                : copy.woundedLabel
                          }
                        >
                          {u.severedLimbs.length > 0
                            ? copy.maimedTag
                            : u.bleeding
                              ? copy.bleedTag
                              : u.woundLevel === 'critical'
                                ? copy.critTag
                                : copy.woundTag}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 h-1.5 bg-[#D4C7AC] w-full">
                      <div
                        className={`h-full ${
                          u.woundLevel === 'critical' || u.bleeding
                            ? 'bg-[#C73636]'
                            : 'bg-[#286AA3]'
                        }`}
                        style={{ width: `${u.alive ? hpPct : 0}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Command Mode Actions */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setOrdersOpen((o) => !o);
                }}
                className="px-3.5 py-2 bg-[#1F4A73] hover:bg-[#285E91] border border-[#D8B05E] text-[#FAF3E2] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#F3D284]" />
                <span>{t('hudOrdersBtn')}</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onEndTurn();
                }}
                className="px-4 py-2 bg-[#8F2524] hover:bg-[#A62D2C] border border-[#E6B28B] text-[#FAF3E2] text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                {t('hudEndTurnBtn')}
              </button>
            </div>
          </div>
        ) : battle.phase === 'player_action' && activeUnit ? (
          /* STAGE 9: OPEN-CENTER 3-ZONE BOTTOM LAYOUT — LEAVES CHARACTER BOOTS & LEGS 100% UNOBSTRUCTED */
          <div
            data-testid="hud-action-perimeter"
            className="w-full flex items-end justify-between gap-2.5"
          >
            {/* ZONE 4 — Bottom-Left: Stance, Field Engineering & Return-to-Command Controls */}
            <div className="pointer-events-auto flex flex-col items-start gap-1.5 max-w-[275px]">
              {/* Contextual immediate interactions (Ladder / Door / Base Capture) */}
              {(climbInfo || buildingInfo || capturableCampId) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {climbInfo && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onClimbLadder();
                      }}
                      title={copy.climbTitle}
                      className="px-2.5 py-1.5 bg-[#8B5D18] hover:bg-[#A46E1E] border border-[#F5D68E] text-[#FFF8E6] text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-md"
                    >
                      {climbInfo.action === 'up' ? (
                        <ArrowUp className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowDown className="w-3.5 h-3.5" />
                      )}
                      <span>{climbInfo.action === 'up' ? copy.climbUp : copy.climbDown}</span>
                    </button>
                  )}

                  {buildingInfo && (
                    <>
                      <button
                        type="button"
                        data-testid="building-action-btn"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onBuildingAction(buildingInfo.action);
                        }}
                        title={`${buildingInfo.building.label ? tx(buildingInfo.building.label) : copy.buildingFallback} — ${tx(buildingInfo.label)}`}
                        className="px-2.5 py-1.5 bg-[#215946] hover:bg-[#2A7058] border border-[#96E8BE] text-[#F2FFF8] text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-md"
                      >
                        {buildingInfo.action === 'enter' ? (
                          <DoorOpen className="w-3.5 h-3.5" />
                        ) : buildingInfo.action === 'exit' ? (
                          <LogOut className="w-3.5 h-3.5" />
                        ) : buildingInfo.action === 'floor_up' ? (
                          <ArrowUp className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowDown className="w-3.5 h-3.5" />
                        )}
                        <span>{tx(buildingInfo.label)}</span>
                      </button>
                      {buildingInfo.canExit && buildingInfo.action !== 'exit' && (
                        <button
                          type="button"
                          data-testid="building-exit-btn"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onBuildingAction('exit');
                          }}
                          title={copy.exitBuildingTitle}
                          className="px-2 py-1.5 bg-[#6E4420] hover:bg-[#855429] border border-[#EBC186] text-[#FFF4E0] text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-md"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>{copy.exitBuildingBtn}</span>
                        </button>
                      )}
                    </>
                  )}

                  {capturableCampId && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onCaptureCamp();
                      }}
                      className="px-3 py-1.5 bg-[#256B41] hover:bg-[#2F8250] border border-[#A6E8BC] text-[#FAF3E2] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-md"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>
                        {copy.holdBaseBtn(
                          capturableCamp?.captureTurns ?? 0,
                          BASE_CAPTURE_TURNS_REQUIRED,
                        )}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {/* Stance + Build Cover + Return-to-Command Card */}
              <div className="bg-[#F6EEDC]/94 border border-[#A98242] p-1.5 shadow-md flex flex-col gap-1.5">
                {!activeUnit.isTank && (
                  <div className="flex items-center gap-1.5">
                    <div
                      className="flex items-center border border-[#A98242]/75 bg-[#EBE0C6]"
                      title={copy.stanceTitle}
                    >
                      {(
                        [
                          ['standing', t('hudStanceStanding')],
                          ['crouching', t('hudStanceCrouching')],
                          ['prone', t('hudStanceProne')],
                        ] as [UnitStance, string][]
                      ).map(([st, lbl]) => (
                        <button
                          key={st}
                          type="button"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSetStance(st);
                          }}
                          className={`px-2 py-1 text-[10.5px] font-bold transition-colors cursor-pointer ${
                            activeUnit.stance === st
                              ? 'bg-[#1F4A73] text-[#FAF3E2]'
                              : 'text-[#4D3F2E] hover:bg-[#DFD2B4]'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      data-testid="build-cover-btn"
                      disabled={!buildCoverAvailable}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onBuildCover();
                      }}
                      title={copy.buildCoverTitle}
                      className={`px-2 py-1 text-[10.5px] font-bold flex items-center gap-1 border whitespace-nowrap ${
                        buildCoverAvailable
                          ? 'bg-[#6D4D1E] hover:bg-[#825C24] border-[#DFB970] text-[#FFF6E0] cursor-pointer'
                          : 'bg-[#E5DAC2] border-[#BFB196] text-[#8F8472] cursor-not-allowed'
                      }`}
                    >
                      <Hammer className="w-3 h-3" />
                      <span>{copy.buildCoverBtn(activeUnit.inventory.sandbag_kit ?? 0)}</span>
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onReturnToCommand();
                    }}
                    className="px-2.5 py-1 bg-[#EAE0C8] hover:bg-[#DDD0B0] border border-[#9E793D] text-[#2A2016] text-[11px] font-bold cursor-pointer whitespace-nowrap"
                  >
                    {copy.toMapBtn}
                  </button>
                  {cameraStyle === 'blitz' && (onToggleShoulder || onChangeCameraSettings) && (
                    <button
                      type="button"
                      data-testid="hud-shoulder-swap-btn"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        if (onToggleShoulder) {
                          onToggleShoulder();
                        } else if (onChangeCameraSettings) {
                          onChangeCameraSettings(toggleCameraShoulder(cameraSettings));
                        }
                      }}
                      title={camCopy.shoulderSideLabel}
                      className="px-2 py-1 bg-[#EAE0C8] hover:bg-[#DDD0B0] border border-[#9E793D] text-[#2A2016] text-[10.5px] font-bold cursor-pointer whitespace-nowrap"
                    >
                      {camCopy.shoulderBtn}
                    </button>
                  )}
                  <span className="text-[10px] font-mono-tabular text-[#61503A] px-1 whitespace-nowrap hidden sm:inline">
                    WASD · Space · M · I
                  </span>
                </div>
              </div>
            </div>

            {/* ZONE 5 — Bottom-Center: Ultra-Slim Artistic AP Ruler Gauge (<= 28px tall, NEVER covers character legs/boots!) */}
            <div
              data-testid="hud-ap-ruler"
              className="pointer-events-none flex flex-col items-center mb-0.5 shrink-0"
            >
              <div className="w-[230px] sm:w-[290px] bg-[#F6EEDC]/92 border border-[#A98242] px-2.5 py-1 shadow-md">
                <div className="flex items-center justify-between text-[10px] font-mono-tabular leading-none mb-1">
                  <span className="font-bold tracking-wider text-[#7A5416]">AP</span>
                  <span className="font-bold text-[#241C14]">
                    {Math.round(activeUnit.ap)} / {Math.round(activeUnit.maxAp)}
                  </span>
                </div>
                <div className="relative h-2 bg-[#DCD0B6] border border-[#9D7A42]/65 overflow-hidden">
                  <div
                    className="h-full bg-[#D1932C] transition-[width] duration-75"
                    style={{
                      width: `${Math.min(100, Math.max(0, Math.round((activeUnit.ap / Math.max(1, activeUnit.maxAp)) * 100)))}%`,
                    }}
                  />
                  {/* Fine military ruler tick marks */}
                  <div className="absolute inset-0 flex justify-between px-3 pointer-events-none">
                    {[0, 1, 2, 3, 4, 5, 6].map((tick) => (
                      <span
                        key={tick}
                        className="w-px h-full bg-[#3A2B18]/28"
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* ZONE 6 — Bottom-Right: Active Soldier Parchment Dossier & Combat Actions Card */}
            <div
              data-testid="hud-unit-card"
              className="pointer-events-auto bg-[#F6EEDC]/95 border border-[#A98242] border-r-4 border-r-[#1F4A73] px-2.5 py-2 shadow-lg text-[#241C14] w-[285px] sm:w-[310px] shrink-0"
            >
              <div className="flex items-center gap-2.5">
                {activeUnit.portrait ? (
                  <img
                    src={activeUnit.portrait}
                    alt={tx(activeUnit.name)}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 object-cover object-top border-2 border-[#A98242] shrink-0 bg-[#E6DAC0]"
                  />
                ) : (
                  <div className="w-11 h-11 bg-[#1F4A73] border-2 border-[#A98242] flex items-center justify-center shrink-0">
                    <Shield className="w-5 h-5 text-[#F7E8C2]" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="font-display font-bold text-sm text-[#1E1710] truncate">
                      {tx(activeUnit.name)}
                    </span>
                    {activeUnit.insideBuildingId && (
                      <span
                        data-testid="unit-indoors-badge"
                        className="text-[9.5px] px-1 py-0.2 bg-[#1E583A] border border-[#7ED8A0] text-[#EFFDF4] font-bold flex items-center gap-0.5"
                      >
                        <Home className="w-2.5 h-2.5" />
                        {t('hudIndoorsBadge', { floor: (activeUnit.buildingFloor ?? 0) + 1 })}
                      </span>
                    )}
                    {activeUnitAltitude && (
                      <span
                        data-testid="unit-elevation-badge"
                        title={copy.seaLevelTitle(
                          tx(activeUnitAltitude.zoneLabel),
                          activeUnitAltitude.absoluteMeters,
                        )}
                        className={`text-[9.5px] px-1 py-0.2 border font-bold font-mono-tabular inline-flex items-center gap-0.5 ${
                          activeUnit.elevation > 0
                            ? 'bg-[#7A5416] border-[#E8C46E] text-[#FFF6DC]'
                            : 'bg-[#EAE0C8] border-[#B29764] text-[#4E3F2C]'
                        }`}
                      >
                        <Mountain className="w-2.5 h-2.5" />
                        {activeUnit.elevation > 0
                          ? copy.altBadgeHigh(
                              activeUnitAltitude.absoluteMeters,
                              activeUnitAltitude.relativeMeters.toFixed(1),
                              activeUnit.elevation,
                            )
                          : copy.altBadgeZero(activeUnitAltitude.absoluteMeters)}
                      </span>
                    )}
                    {activeUnit.inCover && (
                      <span className="text-[10px] text-[#1D6B3C] font-bold">
                        {activeUnit.insideBuildingId ? copy.coverBuilding : copy.coverField}
                      </span>
                    )}
                    {activeTankInCrater && (
                      <span className="text-[9.5px] px-1 bg-[#8C2020] text-[#FFF0EE] font-bold">
                        {copy.inCraterTag}
                      </span>
                    )}
                    {activeUnit.isTank && (
                      <span className="text-[9.5px] px-1 bg-[#EAE0C8] border border-[#A98242] text-[#6B4A14] font-mono-tabular font-bold">
                        {copy.tankCapTag(
                          Math.round(battle.tankTurnMoveRemaining ?? activeUnit.ap),
                          Math.round(battle.tankMaxMovePerTurn ?? activeUnit.maxAp),
                        )}
                      </span>
                    )}
                    {activeUnit.bleeding && (
                      <span className="text-[9.5px] px-1 bg-[#8C1C1F] text-[#FFF0EE] font-bold flex items-center gap-0.5">
                        <Droplet className="w-2.5 h-2.5 fill-current" />
                        {t('hudBleedingBadge')}
                      </span>
                    )}
                    {!activeUnit.bleeding && activeUnit.woundLevel === 'critical' && (
                      <span className="text-[9.5px] px-1 bg-[#8C2620] text-[#FFF0EE] font-bold">
                        {copy.critWoundTag}
                      </span>
                    )}
                    {!activeUnit.bleeding && activeUnit.woundLevel === 'wounded' && (
                      <span className="text-[9.5px] px-1 bg-[#9E5A28] text-[#FFF4E8] font-semibold">
                        {copy.woundedBadge}
                      </span>
                    )}
                    {activeUnit.severedLimbs.length > 0 && (
                      <span className="text-[9.5px] px-1 bg-[#6E1216] text-[#FFE8E8] font-bold flex items-center gap-0.5">
                        <AlertTriangle className="w-2.5 h-2.5" />
                        {copy.lossPrefix} {formatSeveredLimbs(activeUnit.severedLimbs, locale)}
                      </span>
                    )}
                  </div>

                  {/* HP Readout Bar */}
                  <div className="mt-1 font-mono-tabular text-[10.5px]">
                    <div className="flex justify-between text-[#4A3C2A] font-bold leading-none">
                      <span>HP</span>
                      <span>
                        {Math.round(activeUnit.hp)}/{activeUnit.maxHp}
                      </span>
                    </div>
                    <div className="h-2 bg-[#D6C9AE] border border-[#9E8458]/50 mt-0.5">
                      <div
                        className={`h-full ${
                          activeUnit.woundLevel === 'critical' || activeUnit.bleeding
                            ? 'bg-[#C43434]'
                            : 'bg-[#256AA3]'
                        }`}
                        style={{
                          width: `${Math.round((activeUnit.hp / Math.max(1, activeUnit.maxHp)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Compact Combat Action Strip (Aim / Secondary / Field Pack) */}
              <div className="mt-2 pt-1.5 border-t border-[#B89758]/45 flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={activeUnit.hasFiredThisAction}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onEnterTargetMode('primary');
                  }}
                  className={`flex-1 py-1.5 px-2 text-[11px] font-bold flex items-center justify-center gap-1 border whitespace-nowrap ${
                    activeUnit.hasFiredThisAction
                      ? 'bg-[#E5DAC2] text-[#8E8371] border-[#BFB196] cursor-not-allowed'
                      : 'bg-[#1C4670] hover:bg-[#25598D] text-[#FAF3E2] border-[#DFB970] cursor-pointer'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{copy.aimPrimaryBtn}</span>
                </button>

                <button
                  type="button"
                  disabled={activeUnit.hasFiredThisAction || activeUnit.secondaryAmmo <= 0}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onEnterTargetMode('secondary');
                  }}
                  className={`py-1.5 px-2 text-[11px] font-bold flex items-center gap-1 border whitespace-nowrap ${
                    activeUnit.hasFiredThisAction || activeUnit.secondaryAmmo <= 0
                      ? 'bg-[#E5DAC2] text-[#8E8371] border-[#BFB196] cursor-not-allowed'
                      : 'bg-[#6E4C1B] hover:bg-[#855C22] text-[#FAF3E2] border-[#DFB970] cursor-pointer'
                  }`}
                >
                  {activeUnit.unitClass === 'engineer' ? (
                    <Wrench className="w-3 h-3 shrink-0" />
                  ) : (
                    <Swords className="w-3 h-3 shrink-0" />
                  )}
                  <span className="max-w-[82px] truncate">
                    {tx(activeUnit.secondaryLabel)} ({activeUnit.secondaryAmmo})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setInventoryOpen((o) => !o);
                  }}
                  title={copy.invTitle}
                  className={`py-1.5 px-2 text-[11px] font-bold flex items-center gap-1 border cursor-pointer whitespace-nowrap ${
                    inventoryOpen
                      ? 'bg-[#C99334] border-[#785314] text-[#1C140C]'
                      : 'bg-[#EAE0C8] hover:bg-[#DDD0B0] border-[#9E793D] text-[#2A2016]'
                  }`}
                >
                  <Backpack className="w-3.5 h-3.5 shrink-0 text-[#7A5416]" />
                  <span>
                    {activeUnit.inventory.medkit +
                      activeUnit.inventory.ammo_pack +
                      activeUnit.inventory.mine}
                  </span>
                </button>
              </div>
            </div>
          </div>
        ) : battle.phase === 'player_target' && activeUnit ? (
          <div className="pointer-events-auto w-full max-w-5xl bg-[#F5EDDA]/96 border-2 border-[#A98242] px-4 py-2 flex flex-wrap items-center justify-between gap-3 shadow-2xl text-[#241C14]">
            {/* Target Analysis Readout */}
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <div className="text-[10.5px] font-mono-tabular font-bold text-[#8A5E18]">
                  {copy.targetModeHeader} ·{' '}
                  {battle.weaponMode === 'secondary'
                    ? tx(activeUnit.secondaryLabel)
                    : copy.primaryWeapon}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-display font-bold text-[#1E1710]">
                    {targetUnit
                      ? `${targetUnit.rank ? `${tx(targetUnit.rank)} ` : ''}${tx(targetUnit.name)}`
                      : copy.noTargets}
                  </span>
                  {targetUnit && targetUnit.faction === 'imperial' && (
                    <button
                      type="button"
                      onClick={() => onInspectEnemy(targetUnit.id)}
                      className="text-[10px] px-1.5 py-0.5 bg-[#E6D6C4] hover:bg-[#D9C4AC] border border-[#9E5248] text-[#7A201E] font-bold cursor-pointer"
                    >
                      {copy.dossierBtnShort}
                    </button>
                  )}
                  {targetUnit && targetUnit.bleeding && (
                    <span className="text-[10px] px-1.5 py-0.5 bg-[#8C1C1F] text-[#FFF0EE] font-bold">
                      {t('hudBleedingBadge')}
                    </span>
                  )}
                  {targetUnit && targetUnit.severedLimbs.length > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 bg-[#6E1216] text-[#FFE8E8] font-bold">
                      {copy.maimedParen(formatSeveredLimbs(targetUnit.severedLimbs, locale))}
                    </span>
                  )}
                  {targetUnit &&
                    !targetUnit.bleeding &&
                    targetUnit.severedLimbs.length === 0 &&
                    targetUnit.woundLevel !== 'none' && (
                      <span className="text-[10px] px-1.5 py-0.5 bg-[#9E5A28] text-[#FFF4E8] font-semibold">
                        {targetUnit.woundLevel === 'critical'
                          ? copy.critWoundTag
                          : copy.woundedShort}
                      </span>
                    )}
                </div>
              </div>

              {preview && targetUnit && (
                <div className="flex flex-wrap items-center gap-2.5 font-mono-tabular text-xs border-l border-[#B89758]/55 pl-4">
                  <span>
                    {copy.accCol} <strong className="text-[#1F4A73]">{preview.hitChance}%</strong>
                  </span>
                  <span>
                    {preview.isRepairOrHeal ? `${copy.repairCol} ` : `${copy.dmgCol} `}
                    <strong
                      data-testid="preview-damage-value"
                      className={preview.isRepairOrHeal ? 'text-[#1E6B3C]' : 'text-[#9E2424]'}
                    >
                      {preview.isRepairOrHeal
                        ? `+${preview.expectedDamage}`
                        : preview.minDamage !== undefined &&
                            preview.maxDamage !== undefined &&
                            preview.minDamage !== preview.maxDamage
                          ? `${preview.minDamage}–${preview.maxDamage}`
                          : `~${preview.expectedDamage}`}
                    </strong>
                  </span>
                  {preview.modifiers && preview.modifiers.length > 0 && (
                    <div
                      data-testid="preview-modifiers-list"
                      className="flex flex-wrap items-center gap-1"
                    >
                      {preview.modifiers
                        .filter((m) => m.key === 'buff')
                        .map((m) => {
                          const labelKey = getModifierLabelKey(m.key, m.positive);
                          return (
                            <span
                              key={m.key}
                              className={`px-1.5 py-0.5 text-[10px] border font-semibold ${
                                m.positive
                                  ? 'bg-[#E2F3E7] border-[#388E56] text-[#174D2A]'
                                  : 'bg-[#FBE6E4] border-[#C4504A] text-[#7A1D1A]'
                              }`}
                            >
                              {labelKey ? t(labelKey) : tx(m.label)} {m.value}
                            </span>
                          );
                        })}
                    </div>
                  )}
                  {preview.hasHighGround && (
                    <span
                      data-testid="preview-altitude-advantage"
                      className="text-[#85580F] font-bold inline-flex items-center gap-1"
                    >
                      <Mountain className="w-3 h-3" />
                      {copy.highGroundPreview(
                        Math.abs(
                          preview.altitudeDeltaMeters ??
                            (preview.elevationDiff ?? 1) * TERRAIN_LEVEL_METERS,
                        ).toFixed(1),
                        preview.elevationDamageModPct ??
                          ((preview.elevationDiff ?? 1) >= 2 ? 32 : 20),
                        preview.elevationAccuracyMod ?? 15,
                      )}
                    </span>
                  )}
                  {preview.hasLowGroundPenalty && (
                    <span
                      data-testid="preview-altitude-penalty"
                      className="text-[#A3361F] font-bold inline-flex items-center gap-1"
                    >
                      <Mountain className="w-3 h-3" />
                      {copy.lowGroundPreview(
                        preview.altitudeDeltaMeters !== undefined
                          ? `${preview.altitudeDeltaMeters.toFixed(1)}${copy.unitM}`
                          : '',
                        preview.elevationDamageModPct ?? -10,
                        preview.elevationAccuracyMod ?? -10,
                      )}
                    </span>
                  )}
                  {preview.attackerStance === 'prone' && (
                    <span className="text-[#1E6B3C] font-bold">{copy.proneBonus}</span>
                  )}
                  {preview.attackerStance === 'crouching' && (
                    <span className="text-[#1E6B3C] font-semibold">{copy.crouchBonus}</span>
                  )}
                  {preview.tankInCrater && (
                    <span className="text-[#A62424] font-bold">{copy.craterPenalty}</span>
                  )}
                  {preview.isCriticalWeakpoint && (
                    <span className="text-[#185B8F] font-bold">{copy.radiatorCrit}</span>
                  )}
                  {preview.isFlanking && (
                    <span className="text-[#8C5B0E] font-bold">{copy.flankBonus}</span>
                  )}
                  {preview.targetInsideBuilding ? (
                    <span className="text-[#1D643A] font-semibold">
                      {copy.inBuildingCover(
                        preview.coverArmorBonus ?? 26,
                        preview.coverEvasionBonus ?? 24,
                      )}
                    </span>
                  ) : (
                    preview.targetInCover && (
                      <span className="text-[#594B38] font-semibold">
                        {copy.fieldCoverPreview(
                          preview.coverArmorBonus ?? 18,
                          preview.coverEvasionBonus ?? 20,
                        )}
                      </span>
                    )
                  )}
                  {(preview.moraleDamageReductionPct ?? 0) > 0 && (
                    <span className="text-[#7A5416] font-semibold">
                      {copy.targetMoralePreview(preview.moraleDamageReductionPct ?? 0)}
                    </span>
                  )}
                  {preview.targetStance === 'prone' && (
                    <span className="text-[#594B38]">{copy.targetProne}</span>
                  )}
                  {preview.targetStance === 'crouching' && (
                    <span className="text-[#594B38]">{copy.targetCrouch}</span>
                  )}
                  {preview.willTriggerCounter && (
                    <span className="text-[#A62424] font-bold">{copy.counterFire}</span>
                  )}
                  {!preview.inRange && (
                    <span className="text-[#A62424] font-bold">{t('hudPreviewOutOfRange')}</span>
                  )}
                  {preview.inRange && !preview.hasLos && (
                    <span className="text-[#A62424] font-bold">{copy.noLos}</span>
                  )}
                </div>
              )}
            </div>

            {/* Target Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCycleTarget(-1);
                }}
                aria-label={t('hudTargetPrev')}
                className="px-2.5 py-1.5 bg-[#EAE0C8] hover:bg-[#DDD0B0] border border-[#9E793D] text-[#241C14] text-xs font-bold cursor-pointer"
              >
                ◀
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCycleTarget(1);
                }}
                aria-label={t('hudTargetNext')}
                className="px-2.5 py-1.5 bg-[#EAE0C8] hover:bg-[#DDD0B0] border border-[#9E793D] text-[#241C14] text-xs font-bold cursor-pointer"
              >
                ▶
              </button>
              <button
                type="button"
                disabled={activeUnit.secondaryAmmo <= 0 && battle.weaponMode === 'primary'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleWeaponMode();
                }}
                className="px-3 py-1.5 bg-[#EAE0C8] hover:bg-[#DDD0B0] border border-[#9E793D] text-[#241C14] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                {copy.weaponSwitchBtn}
              </button>
              <button
                type="button"
                disabled={!preview || !preview.inRange || !preview.hasLos}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onFire();
                }}
                className={`px-5 py-1.5 text-xs font-bold border whitespace-nowrap ${
                  preview && preview.inRange && preview.hasLos
                    ? preview.isRepairOrHeal
                      ? 'bg-[#256B41] hover:bg-[#2F8250] text-[#FAF3E2] border-[#9BE6B5] cursor-pointer'
                      : 'bg-[#A62827] hover:bg-[#C23231] text-[#FAF3E2] border-[#F2C15B] cursor-pointer'
                    : 'bg-[#E5DAC2] text-[#8E8371] border-[#BFB196] cursor-not-allowed'
                }`}
              >
                {preview?.isRepairOrHeal ? copy.applyBtn : copy.fireBtn}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCancelTarget();
                }}
                className="px-3 py-1.5 bg-[#EAE0C8] hover:bg-[#DDD0B0] border border-[#9E793D] text-[#241C14] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                {copy.toMoveBtn}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* PAUSE MODAL (Single focused world-matched archival card) */}
      {paused && !result && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-title"
          className="fixed inset-0 z-40 pointer-events-auto bg-[#120F0C]/78 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md parchment-surface text-[#211C17] border-2 border-[#7E6338] p-7 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs font-mono-tabular text-[#8F2524] font-semibold uppercase">
                {t('pauseTitle')}
              </p>
              <LanguageSwitcher compact />
            </div>
            <h2 id="pause-title" className="font-display text-3xl font-bold mt-1">
              {tx(battle.missionTitle)}
            </h2>
            <p className="text-xs text-[#5C5142] mt-1">
              {copy.pauseStats(
                battle.turn,
                battle.cp,
                battle.maxCp,
                battle.enemiesDefeated,
                battle.totalEnemies,
              )}
            </p>

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={onTogglePause}
                className="w-full py-3 bg-[#1C3F60] hover:bg-[#25527C] text-[#F8F1E1] border border-[#DFB970] font-semibold text-sm cursor-pointer"
              >
                {t('pauseResume')}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onQuickSave}
                  className="py-2.5 bg-[#E6DAC0] hover:bg-[#DCD0B2] text-[#1C3F60] border border-[#7E6338]/70 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{copy.quickSaveBtn}</span>
                </button>
                <button
                  type="button"
                  disabled={!hasQuickSave}
                  onClick={onQuickLoad}
                  className={`py-2.5 border font-semibold text-xs flex items-center justify-center gap-1.5 ${
                    hasQuickSave
                      ? 'bg-[#E6DAC0] hover:bg-[#DCD0B2] text-[#211C17] border-[#7E6338]/70 cursor-pointer'
                      : 'bg-[#E6DAC0]/50 text-[#8A7F6E] border-[#7E6338]/30 cursor-not-allowed'
                  }`}
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>{copy.quickLoadBtn}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={onOpenSaveLoad}
                className="w-full py-2.5 bg-[#E6DAC0] hover:bg-[#DCD0B2] text-[#211C17] border border-[#7E6338]/70 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <FolderOpen className="w-4 h-4" />
                <span>{t('pauseSaveLoad')}</span>
              </button>
              <button
                type="button"
                onClick={onOpenCheats}
                className="w-full py-2.5 bg-[#211B13] hover:bg-[#2E251A] text-[#F4E6C5] border border-[#C79A4B] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Terminal className="w-4 h-4 text-[#E5BC68]" />
                <span>
                  {t('pauseCheats')}
                  {battle.cheats?.enabled ? copy.cheatsOnSuffix : ''}
                </span>
              </button>
              {/* Graphics Quality & Debug Colliders Controls */}
              <div className="bg-[#E6DAC0] border border-[#7E6338]/60 p-2.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#3D3122] mb-1.5">
                  <span>{t('hudGraphicsLabel')}</span>
                  <span className="font-mono-tabular uppercase text-[#1C3F60]">
                    {graphicsSettings.preset === 'custom'
                      ? 'Custom'
                      : graphicsQuality === 'low'
                        ? t('hudGraphicsLow')
                        : graphicsQuality === 'medium'
                          ? t('hudGraphicsMedium')
                          : graphicsQuality === 'ultra'
                            ? locale === 'en'
                              ? 'Ultra'
                              : 'Ультра'
                            : t('hudGraphicsHigh')}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1 mb-2">
                  {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => onChangeGraphicsQuality?.(tier)}
                      className={`py-1.5 text-[11px] font-semibold border transition-colors cursor-pointer ${
                        graphicsSettings.preset === tier
                          ? 'bg-[#1C3F60] text-[#F8F1E1] border-[#DFB970]'
                          : 'bg-[#F2E9D5] hover:bg-[#DCD0B2] text-[#211C17] border-[#7E6338]/55'
                      }`}
                    >
                      {tier === 'low'
                        ? t('hudGraphicsLow')
                        : tier === 'medium'
                          ? t('hudGraphicsMedium')
                          : tier === 'ultra'
                            ? locale === 'en'
                              ? 'Ultra'
                              : 'Ультра'
                            : t('hudGraphicsHigh')}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onToggleDebugColliders?.()}
                  className={`w-full py-1.5 px-2.5 text-xs font-semibold border flex items-center justify-between cursor-pointer ${
                    debugColliders
                      ? 'bg-[#235443] text-[#F2FFF8] border-[#8CE6B8]'
                      : 'bg-[#F2E9D5] hover:bg-[#DCD0B2] text-[#3D3122] border-[#7E6338]/55'
                  }`}
                >
                  <span>{t('hudDebugColliders')}</span>
                  <span className="font-mono-tabular">
                    {debugColliders ? t('hudDebugCollidersOn') : t('hudDebugCollidersOff')}
                  </span>
                </button>
                {onChangeDifficulty && (
                  <div className="mt-2 pt-2 border-t border-[#7E6338]/35">
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#3D3122] mb-1">
                      <span>{t('difficultyLabel')}</span>
                      <span className="font-mono-tabular uppercase text-[#1C3F60]">
                        {difficulty === 'story'
                          ? t('diffStory')
                          : difficulty === 'normal'
                            ? t('diffNormal')
                            : difficulty === 'hard'
                              ? t('diffHard')
                              : t('diffExpert')}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {(['story', 'normal', 'hard', 'expert'] as DifficultyId[]).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => onChangeDifficulty(d)}
                          className={`py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                            difficulty === d
                              ? 'bg-[#1C3F60] text-[#F8F1E1] border-[#DFB970]'
                              : 'bg-[#F2E9D5] hover:bg-[#DCD0B2] text-[#211C17] border-[#7E6338]/55'
                          }`}
                        >
                          {d === 'story'
                            ? t('diffStory')
                            : d === 'normal'
                              ? t('diffNormal')
                              : d === 'hard'
                                ? t('diffHard')
                                : t('diffExpert')}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={onRestartMission}
                className="w-full py-2.5 bg-[#E6DAC0] hover:bg-[#DCD0B2] text-[#211C17] border border-[#7E6338]/60 font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{t('pauseRestart')}</span>
              </button>
              <button
                type="button"
                onClick={onReturnToHub}
                className="w-full py-2.5 bg-[#E6DAC0] hover:bg-[#DCD0B2] text-[#211C17] border border-[#7E6338]/60 font-medium text-sm cursor-pointer"
              >
                {t('pauseReturnHub')}
              </button>
              <button
                type="button"
                onClick={onReturnToTitle}
                className="w-full py-2 text-xs text-[#615545] hover:text-[#1F1A15] cursor-pointer"
              >
                {copy.toTitleBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT DEBRIEF MODAL */}
      {result && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="result-title"
          className="fixed inset-0 z-40 pointer-events-auto bg-[#120F0C]/82 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg parchment-surface text-[#211C17] border-2 border-[#7E6338] p-7 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#8A7048]/35 pb-4">
              <div>
                <p
                  className={`text-xs font-semibold tracking-wider ${
                    result.outcome === 'victory' ? 'text-[#1C3F60]' : 'text-[#8F2524]'
                  }`}
                >
                  {result.outcome === 'victory' ? copy.victorySub : t('resultDefeatTitle')}
                </p>
                <h2 id="result-title" className="font-display text-3xl font-bold mt-1">
                  {tx(result.missionTitle)}
                </h2>
                {result.defeatReason && (
                  <p className="text-xs text-[#8F2524] mt-1 font-medium">
                    {tx(result.defeatReason)}
                  </p>
                )}
              </div>

              {/* Brass Seal Rank */}
              <div
                className={`w-16 h-16 shrink-0 border-2 flex flex-col items-center justify-center font-display ${
                  result.outcome === 'victory'
                    ? 'bg-[#1C3F60] text-[#F5D68E] border-[#DFB970]'
                    : 'bg-[#7A2020] text-[#F8F1E1] border-[#E09B92]'
                }`}
              >
                <span className="text-[10px] font-sans tracking-wider">{copy.rankLabel}</span>
                <span className="text-3xl font-bold leading-none">{result.rank}</span>
              </div>
            </div>

            {/* 3 Tabular Mastery Metrics */}
            <div className="grid grid-cols-3 gap-3 my-5 text-center bg-[#E7DAC0] border border-[#8A7048]/40 p-3 font-mono-tabular">
              <div>
                <div className="text-[11px] text-[#665947]">{copy.turnsPar(result.parTurns)}</div>
                <div className="text-lg font-bold text-[#1F1A15]">{result.turns}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#665947]">{copy.defeatedCol}</div>
                <div className="text-lg font-bold text-[#1C3F60]">
                  {result.enemiesDefeated}/{result.totalEnemies}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#665947]">{copy.damageTakenCol}</div>
                <div className="text-lg font-bold text-[#8F2524]">{result.damageTaken}</div>
              </div>
            </div>

            {/* Side Objectives & Secrets Summary */}
            <div className="mb-3 bg-[#E7DAC0] border border-[#8A7048]/35 px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
              <span>
                {copy.sideObjShort}{' '}
                <strong className="text-[#1C3F60]">
                  {result.completedSideObjectives?.length ?? 0}/{(battle.sideObjectives ?? []).length}
                </strong>
              </span>
              <span>
                {copy.secretsShort}{' '}
                <strong className="text-[#8A5D18]">
                  {result.secretsFoundCount ?? 0}/{(battle.secrets ?? []).length}
                </strong>
              </span>
              <span>
                {copy.weatherCol} <strong>{tx(battle.weather.name)}</strong>
              </span>
            </div>

            {/* Earned Campaign Resources */}
            <div className="flex items-center justify-between text-xs font-mono-tabular bg-[#EFE5CF] border border-[#8A7048]/30 px-4 py-2.5 mb-6">
              <span>{copy.spoilsCol}</span>
              <div className="flex items-center gap-3 font-bold">
                <span className="text-[#8A5D18]">+{result.rewardDct} DCT</span>
                <span className="text-[#1C3F60]">
                  +{result.rewardAet} {t('resAether')}
                </span>
                <span className="text-[#3C6135]">+{result.rewardExp} EXP</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              {result.outcome === 'victory' ? (
                <button
                  type="button"
                  data-start="true"
                  onClick={onContinueAfterVictory}
                  className="flex-1 py-3 bg-[#1C3F60] hover:bg-[#25527C] text-[#F8F1E1] border border-[#DFB970] font-semibold text-sm cursor-pointer"
                >
                  {t('resultContinueBtn')}
                </button>
              ) : (
                <button
                  type="button"
                  data-start="true"
                  onClick={onRestartMission}
                  className="flex-1 py-3 bg-[#8F2524] hover:bg-[#A82E2D] text-[#F8F1E1] border border-[#E5A79E] font-semibold text-sm cursor-pointer"
                >
                  {t('resultRetryBtn')}
                </button>
              )}

              <button
                type="button"
                onClick={onReturnToHub}
                className="px-5 py-3 bg-[#E6DAC0] hover:bg-[#DCD0B2] text-[#211C17] border border-[#7E6338]/65 font-semibold text-sm cursor-pointer whitespace-nowrap"
              >
                {t('resultBackHubBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
