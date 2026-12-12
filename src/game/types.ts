export type GameScreen = 'title' | 'demo' | 'hub' | 'story' | 'playing' | 'paused' | 'gameover';

export type HubTab = 'map' | 'base' | 'squad' | 'trophies' | 'lore';

export type UnitClass = 'commander' | 'scout' | 'lancer' | 'sniper' | 'engineer' | 'tank';

export type Faction = 'ardenna' | 'imperial';

export type DifficultyId = 'story' | 'normal' | 'hard' | 'expert';

export type NationId = 'ardenna' | 'imperial' | 'federation';

export type EnemyArchetype =
  | 'scout'
  | 'shocktrooper'
  | 'lancer'
  | 'sniper'
  | 'armored_car'
  | 'boss_tank'
  | 'valkyria';

export type BaseFacilityId = 'armory' | 'training' | 'intel' | 'refinery';

export type BasePolicyId = 'rations' | 'munitions' | 'counterintel';

export type WeaponMode = 'primary' | 'secondary';

export interface WeaponSpec {
  id: string;
  name: string;
  unitClass: UnitClass;
  tier: 1 | 2 | 3;
  requiredArmoryLevel: number;
  costDct: number;
  costAet: number;
  vsInfantry: number;
  vsArmor: number;
  shots: number;
  range: number;
  accuracy: number;
  description: string;
}

export interface Potential {
  id: string;
  name: string;
  type: 'personal' | 'battle';
  unlockLevel: number;
  triggerDescription: string;
  effectText: string;
  atkBonus?: number;
  defBonus?: number;
  accBonus?: number;
  apBonus?: number;
}

export interface CharacterProfile {
  id: string;
  name: string;
  rank: string;
  callsign: string;
  unitClass: UnitClass;
  classLabel: string;
  age: number;
  origin: string;
  portrait?: string;
  quote: string;
  backstory: string[];
  bonds: { targetName: string; relation: string }[];
  baseHp: number;
  baseAp: number;
  baseDefense: number;
  baseAccuracy: number;
  baseEvasion: number;
  level: number;
  equippedWeaponId: string;
  potentials: Potential[];
  secondaryLabel: string;
  secondaryMaxAmmo: number;
  isTank?: boolean;
  skinId?: CharacterSkinId;
}

export type WoundLevel = 'none' | 'wounded' | 'critical';

export type DismemberedLimb = 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg' | 'head';

export interface BloodDecal {
  id: number;
  x: number;
  y: number;
  elevation: number;
  radius: number;
  intensity: number;
}

export interface SeveredLimbEvent {
  id: number;
  x: number;
  y: number;
  elevation: number;
  limb: DismemberedLimb;
  faction: Faction;
  coatHex: number;
  timestamp: number;
}

export type TankSkinId =
  | 'ardenna_cobalt'
  | 'brul_olive'
  | 'vallen_ember'
  | 'verden_night'
  | 'imperial_gold';

export type TankEmblemId =
  | 'edelweiss_crest'
  | 'ardenna_lion'
  | 'squad7_wings'
  | 'iron_hammer'
  | 'valkyria_lance';

export type TankPartSlot = 'front' | 'skirts' | 'turret';

export type TankPartId =
  | 'front_standard'
  | 'front_dozer'
  | 'front_reactive'
  | 'skirts_standard'
  | 'skirts_armor'
  | 'skirts_aether'
  | 'turret_standard'
  | 'turret_optics'
  | 'turret_mantlet';

export type CharacterSkinId =
  | 'squad7_blue'
  | 'brul_ranger'
  | 'vallen_foundry'
  | 'verden_stealth'
  | 'royal_parade';

export interface TankSkinSpec {
  id: TankSkinId;
  name: string;
  subtitle: string;
  description: string;
  hullHex: number;
  darkHex: number;
  trimHex: number;
  radiatorHex: number;
  swatchPrimary: string;
  swatchAccent: string;
  requiredCompletedMissions: number;
  unlockLabel: string;
}

export interface TankEmblemSpec {
  id: TankEmblemId;
  name: string;
  subtitle: string;
  description: string;
  primaryCss: string;
  accentCss: string;
  requiredCompletedMissions: number;
  unlockLabel: string;
}

export interface TankPartSpec {
  id: TankPartId;
  slot: TankPartSlot;
  slotLabel: string;
  name: string;
  description: string;
  effectSummary: string;
  costDct: number;
  costAet: number;
  hpBonus?: number;
  defenseBonus?: number;
  apBonus?: number;
  accuracyBonus?: number;
  rangeBonus?: number;
  vsArmorBonus?: number;
  vsInfantryBonus?: number;
  extraAmmo?: number;
}

export interface CharacterSkinSpec {
  id: CharacterSkinId;
  name: string;
  subtitle: string;
  description: string;
  coatHex: number;
  lapelHex: number;
  accentHex: number;
  trimHex: number;
  leatherHex: number;
  swatchPrimary: string;
  swatchAccent: string;
  requiredCompletedMissions: number;
  unlockLabel: string;
}

export interface TankCustomization {
  skinId: TankSkinId;
  emblemId: TankEmblemId;
  parts: Record<TankPartSlot, TankPartId>;
  unlockedParts: TankPartId[];
}

export type WeatherId = 'clear_day' | 'night' | 'rain' | 'snow' | 'fog' | 'wind';

export interface WeatherSpec {
  id: WeatherId;
  name: string;
  shortLabel: string;
  description: string;
  effectSummary: string;
  accuracyDelta: number;
  rangeMultiplier: number;
  apSpeedMultiplier: number;
  flankBonusDelta: number;
  coverBonusDelta: number;
  sniperPenalty: number;
  critBonus: number;
}

export type TrophyTier = 'bronze' | 'silver' | 'gold' | 'aether';

export type TrophyId =
  | 'trophy_first_blood'
  | 'trophy_weakpoint'
  | 'trophy_barrel_blast'
  | 'trophy_high_ground'
  | 'trophy_dismember'
  | 'trophy_field_medic'
  | 'trophy_first_secret'
  | 'trophy_master_secrets'
  | 'trophy_side_quest'
  | 'trophy_base_capture'
  | 'trophy_weather_veteran'
  | 'trophy_tank_custom'
  | 'trophy_s_rank'
  | 'trophy_chronicler';

export interface TrophySpec {
  id: TrophyId;
  title: string;
  description: string;
  flavor: string;
  tier: TrophyTier;
  rewardDct: number;
  rewardExp: number;
}

export interface UnlockedTrophyRecord {
  id: TrophyId;
  unlockedAt: string;
}

export interface FactionCrestSpec {
  id: NationId;
  name: string;
  shortName: string;
  motto: string;
  capital: string;
  heraldryDescription: string;
  doctrine: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export type SideObjectiveKind =
  | 'high_ground_shot'
  | 'destroy_obstacles'
  | 'defeat_count'
  | 'weakpoint_hit'
  | 'no_casualties'
  | 'flank_or_sniper_kill'
  | 'par_turns';

export interface MissionSideObjectiveSpec {
  id: string;
  title: string;
  description: string;
  kind: SideObjectiveKind;
  targetCount: number;
  rewardDct: number;
  rewardAet: number;
  rewardExp: number;
}

export interface BattleSideObjective extends MissionSideObjectiveSpec {
  progress: number;
  completed: boolean;
}

export type SecretKind = 'aether_cache' | 'intel_dossier' | 'prototype_crate' | 'ancient_relic';

export interface MapSecretSpec {
  id: string;
  kind: SecretKind;
  title: string;
  description: string;
  x: number;
  y: number;
  elevation: number;
  rewardDct: number;
  rewardAet: number;
  rewardExp: number;
  tacticalBonusText: string;
}

export interface BattleSecret extends MapSecretSpec {
  discovered: boolean;
  discoveredBy?: string;
}

export type SaveSlotId = 'quick' | 'slot_1' | 'slot_2' | 'slot_3' | 'slot_4' | 'slot_5';

export interface GameSaveSlot {
  slotId: SaveSlotId;
  savedAt: string;
  label: string;
  screen: 'hub' | 'playing';
  campaign: CampaignState;
  battle: BattleState | null;
  meta: {
    missionTitle: string;
    turn?: number;
    weatherName?: string;
    completedCount: number;
    trophiesCount: number;
  };
}

export interface BaseFacilitySpec {
  id: BaseFacilityId;
  name: string;
  subtitle: string;
  description: string;
  levelEffects: [string, string, string];
  upgradeCosts: { dct: number; aet: number }[];
}

export interface BasePolicySpec {
  id: BasePolicyId;
  name: string;
  effectSummary: string;
  description: string;
}

export interface CommanderOrderSpec {
  id: string;
  name: string;
  cpCost: number;
  requiredTrainingLevel: number;
  description: string;
  effect: 'defense_all' | 'attack_all' | 'repair_tank' | 'rally_ap';
}

export interface BaseState {
  facilities: Record<BaseFacilityId, number>;
  activePolicy: BasePolicyId;
  unlockedWeapons: string[];
  dct: number; // Динары (финансы)
  aet: number; // Этерит (стратегический ресурс)
  exp: number; // Боевой опыт отряда
  morale: number; // 0..100
  politicalInfluence: number; // 0..100
}

export interface LoreEntry {
  id: string;
  category: 'nations' | 'politics' | 'technology' | 'chronicle';
  title: string;
  subtitle: string;
  paragraphs: string[];
  unlockedByMission?: number;
}

export interface StoryChoice {
  id: string;
  label: string;
  consequenceHint: string;
  dctDelta?: number;
  aetDelta?: number;
  moraleDelta?: number;
  influenceDelta?: number;
  chronicleNote: string;
  responseLine: {
    speaker: string;
    role: string;
    portrait?: string;
    text: string;
  };
}

export interface StoryDialogueLine {
  speaker: string;
  role: string;
  portrait?: string;
  side: 'left' | 'right' | 'center';
  text: string;
  sfx?: string;
  mood?: 'tense' | 'action' | 'tactical' | 'dramatic' | 'calm';
}

export interface StoryScene {
  id: string;
  missionIndex: number;
  timing: 'pre' | 'post';
  chapterLabel: string;
  title: string;
  location: string;
  date: string;
  atmosphere: 'dawn' | 'dusk' | 'night' | 'fortress';
  lines: StoryDialogueLine[];
  choice?: {
    prompt: string;
    options: StoryChoice[];
  };
}

export type ObstacleKind =
  | 'sandbag'
  | 'wall'
  | 'grass'
  | 'trench'
  | 'water'
  | 'bridge'
  | 'building'
  | 'rail'
  | 'tower'
  | 'crate'
  | 'barrel'
  | 'fence'
  | 'plateau'
  | 'ramp'
  | 'chasm';

export type UnitStance = 'standing' | 'crouching' | 'prone';

export type InventoryItemId = 'medkit' | 'ammo_pack' | 'mine';

export interface UnitInventory {
  medkit: number;
  ammo_pack: number;
  mine: number;
  sandbag_kit?: number;
}

export interface BattleCrater {
  id: string;
  x: number;
  y: number;
  radius: number;
}

export interface WoodDebrisEvent {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  dirX: number;
  dirY: number;
  kind: ObstacleKind;
  timestamp: number;
}

export interface BattleMine {
  id: string;
  x: number;
  y: number;
  ownerFaction: Faction;
  damage: number;
  radius: number;
  triggered: boolean;
}

export interface MapObstacle {
  id: string;
  kind: ObstacleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  blocksMovement: boolean;
  blocksSight: boolean;
  grantsCover: boolean;
  destructibleByTank?: boolean;
  destructibleByFire?: boolean;
  isWooden?: boolean;
  explosive?: boolean;
  hp?: number;
  maxHp?: number;
  destroyed?: boolean;
  ladderSide?: 'west' | 'east' | 'north' | 'south';
  /** Terrain elevation tier for plateaus (1 or 2) or base elevation of a building/tower on a terrace. */
  elevationLevel?: number;
  /** Ramp lower/upper elevation tiers and ascending direction. */
  rampFrom?: number;
  rampTo?: number;
  rampDir?: 'west' | 'east' | 'north' | 'south';
  /** True when infantry can enter this building through its doorway and fight from windows. */
  enterable?: boolean;
  /** Doorway side facing the street/approach for enterable buildings. */
  doorSide?: 'west' | 'east' | 'north' | 'south';
  /** Number of playable interior floors (1 or 2) for enterable buildings. */
  floors?: number;
  /** Visual number of exterior stories (1..4) for authentic European urban proportions. */
  stories?: 1 | 2 | 3 | 4;
  /** Optional architectural landmark / roof / style hint for modular 3D renderer. */
  archStyle?:
    | 'townhouse'
    | 'corner_shop'
    | 'city_hall'
    | 'clock_tower'
    | 'cathedral'
    | 'palace'
    | 'warehouse'
    | 'factory_hall'
    | 'blast_furnace'
    | 'lighthouse'
    | 'bunker'
    | 'fortress_gate'
    | 'bastion_tower'
    | 'temple_ruin'
    | 'colonnade'
    | 'chalet'
    | 'windmill'
    | 'chapel'
    | 'train_car'
    | 'crane'
    | 'ruined_facade'
    | 'archway'
    | 'market_stall'
    | 'fountain'
    | 'monument';
  roofStyle?: 'pitched' | 'mansard' | 'gabled' | 'flat' | 'dome';
  /** Optional hex facade tint override for block-by-block color rhythm. */
  facadeTint?: number;
  /** True when the structure is a major city landmark shown with bold calligraphy on the 2D tactical map. */
  isLandmark?: boolean;
  label?: string;
}

export interface MapRoadSpec {
  id: string;
  kind: 'boulevard' | 'street' | 'alley' | 'dirt_road' | 'rail_line' | 'tram_line' | 'canal' | 'promenade' | 'runway';
  /** Polyline waypoints in world px coordinates. */
  points: { x: number; y: number }[];
  width: number;
  hasSidewalks?: boolean;
  label?: string;
}

export interface MapDistrictZone {
  id: string;
  name: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  kind?: 'district' | 'plaza' | 'park' | 'water' | 'landmark' | 'high_place' | 'railway';
}

export interface MapTacticalArrow {
  points: { x: number; y: number }[];
  color?: 'ardenna' | 'imperial' | 'neutral';
  dashed?: boolean;
}

export interface CampPoint {
  id: string;
  name: string;
  x: number;
  y: number;
  radius: number;
  owner: Faction;
  initialOwner?: Faction;
  isObjective: boolean;
  captureFaction?: Faction | null;
  captureTurns?: number; // 0..2 turns held uncontested -> automatic map win at 2!
}

export type EnemyTacticalPosture =
  | 'balanced'
  | 'anti_armor'
  | 'high_ground_counter'
  | 'defend_base'
  | 'base_assault'
  | 'regroup';

export interface EnemySpawn {
  id: string;
  name: string;
  rank?: string;
  age?: number;
  origin?: string;
  bio?: string;
  archetype: EnemyArchetype;
  unitClass: UnitClass;
  x: number;
  y: number;
  facing: number; // radians
  hp: number;
  defense: number;
  ap: number;
  range: number;
  vsInfantry: number;
  vsArmor: number;
  shots: number;
  accuracy: number;
  isBoss?: boolean;
  isTank?: boolean;
  isValkyriaBeam?: boolean;
  antiTankGrenades?: number;
  patrolTarget?: { x: number; y: number };
}

export type MissionTheme =
  | 'valley_bridge'
  | 'brul_city'
  | 'foundry_dusk'
  | 'harbor_coast'
  | 'verden_night'
  | 'alpine_snow'
  | 'osthaven_urban'
  | 'aether_ruins'
  | 'iron_bastion'
  | 'eisengrad_capital'
  | 'naval_dreadnought'
  | 'sky_airship';

export interface PlayerTankSpawnSpec {
  id: string;
  name: string;
  rank: string;
  portrait?: string;
  hp: number;
  ap: number;
  defense: number;
  accuracy: number;
  vsInfantry: number;
  vsArmor: number;
  range: number;
  secondaryLabel?: string;
  secondaryMaxAmmo?: number;
  useCustomEdelweiss?: boolean;
}

export interface MissionConfig {
  id: string;
  index: number;
  chapterCode: string;
  title: string;
  subtitle: string;
  date: string;
  location: string;
  mapCoords: { x: number; y: number }; // on SVG geopolitical map (0..1000 x 0..560)
  theme: MissionTheme;
  /** Base altitude above sea level (meters) for the valley floor of this sector. */
  baseAltitudeM?: number;
  isTankOnly?: boolean;
  isSpecialMission?: boolean;
  tacticalMapImage?: string;
  objectiveText: string;
  defeatText: string;
  tacticalTip: string;
  regionLabel: string;
  winConditions: string[];
  loseConditions: string[];
  sideObjectives: MissionSideObjectiveSpec[];
  secrets: MapSecretSpec[];
  width: number;
  height: number;
  baseCp: number;
  parTurns: number;
  rewardDct: number;
  rewardAet: number;
  rewardExp: number;
  playerSpawns: {
    characterId: string;
    x: number;
    y: number;
    facing: number;
    tankSpec?: PlayerTankSpawnSpec;
  }[];
  enemies: EnemySpawn[];
  obstacles: MapObstacle[];
  camps: CampPoint[];
  initialMines?: { x: number; y: number; faction: Faction }[];
  victoryType: 'capture_camp' | 'defeat_boss';
  /** Stage 3 map geometry schema version (3 = overhauled world-scale locations). */
  mapGeometryVersion?: number;
  /** Optional authored roads, boulevards, alleys, tramlines, and railways rendered in 3D & 2D tactical map. */
  roads?: MapRoadSpec[];
  /** Optional named districts, plazas, parks, and high places rendered on the 2D parchment map. */
  districts?: MapDistrictZone[];
  /** Optional strategic ink arrows drawn on the 2D parchment tactical map. */
  tacticalArrows?: MapTacticalArrow[];
}

export interface BattleUnit {
  id: string;
  characterId?: string;
  name: string;
  rank?: string;
  age?: number;
  origin?: string;
  bio?: string;
  faction: Faction;
  unitClass: UnitClass;
  archetype?: EnemyArchetype;
  portrait?: string;
  x: number;
  y: number;
  facing: number;
  hp: number;
  maxHp: number;
  ap: number;
  maxAp: number;
  defense: number;
  accuracy: number;
  evasion: number;
  vsInfantry: number;
  vsArmor: number;
  shots: number;
  range: number;
  secondaryLabel: string;
  secondaryAmmo: number;
  secondaryMaxAmmo: number;
  isTank: boolean;
  isBoss: boolean;
  isValkyriaBeam?: boolean;
  antiTankGrenades?: number;
  alive: boolean;
  koTimer: number; // 0..1 for KO dissolve animation
  inCover: boolean;
  actedCountThisTurn: number;
  hasFiredThisAction: boolean;
  attackBuff: number; // multiplier bonus e.g. 0.25
  defenseBuff: number;
  activePotentialName: string | null;
  hitFlashTimer: number;
  recoilTimer: number;
  walkCycle: number;
  elevation: number; // 0 = ground, 1 = 2nd floor / level-1 terrace, 2 = level-2 summit / elevated 2nd floor
  platformId: string | null;
  /** ID of the enterable building the unit is currently inside, or null if outdoors. */
  insideBuildingId?: string | null;
  /** 0 = ground floor inside building, 1 = 2nd floor inside building. */
  buildingFloor?: number;
  stance: UnitStance;
  inventory: UnitInventory;
  woundLevel: WoundLevel;
  bleeding: boolean;
  severedLimbs: DismemberedLimb[];
  skinId?: CharacterSkinId;
}

export type BattlePhase = 'player_command' | 'player_action' | 'player_target' | 'enemy_turn';

export interface CombatPreview {
  attackerId: string;
  targetId: string;
  weaponMode: WeaponMode;
  distance: number;
  inRange: boolean;
  hasLos: boolean;
  hitChance: number; // 0..100
  expectedDamage: number;
  minDamage?: number;
  maxDamage?: number;
  modifiers?: { key: string; label: string; value: string; positive?: boolean }[];
  isCriticalWeakpoint: boolean;
  isFlanking: boolean;
  hasHighGround: boolean;
  hasLowGroundPenalty?: boolean;
  elevationDiff?: number;
  attackerElevation?: number;
  targetElevation?: number;
  altitudeDeltaMeters?: number;
  elevationDamageModPct?: number;
  elevationAccuracyMod?: number;
  elevationRangeMod?: number;
  targetInsideBuilding?: boolean;
  attackerStance: UnitStance;
  targetStance: UnitStance;
  targetInCover: boolean;
  coverArmorBonus: number;
  coverEvasionBonus: number;
  tankInCrater: boolean;
  moraleDamageReductionPct: number;
  isValkyriaBeam?: boolean;
  isAntiTankGrenade?: boolean;
  willTriggerCounter: boolean;
  isRepairOrHeal: boolean;
  isAreaBlast: boolean;
  weaponName: string;
}

export interface BattleLogEntry {
  id: number;
  turn: number;
  text: string;
  tone: 'info' | 'player' | 'enemy' | 'potential' | 'objective';
}

export type ShoutEmotion = 'fierce' | 'determined' | 'focus' | 'triumph' | 'alarm';

export interface BattleShoutEvent {
  id: number;
  unitId: string;
  characterId?: string;
  speakerName: string;
  faction: Faction;
  portrait?: string;
  text: string;
  emotion: ShoutEmotion;
  x: number;
  y: number;
  timestamp: number;
}

export interface BattleEffectEvent {
  id: number;
  kind:
    | 'shot'
    | 'explosion'
    | 'heal'
    | 'potential'
    | 'capture'
    | 'ko'
    | 'order'
    | 'blood'
    | 'dismember'
    | 'secret'
    | 'valkyria_beam'
    | 'crush'
    | 'build_cover'
    | 'wood_smash';
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  damage?: number;
  isCrit?: boolean;
  label?: string;
  timestamp: number;
}

export interface BattleTacticalCounters {
  highGroundHits: number;
  obstaclesDestroyed: number;
  weakpointHits: number;
  flankOrSniperKills: number;
  dismemberments: number;
  bleedHeals: number;
  secretsFound: number;
  baseCapturedVictory: boolean;
}

export interface BattleState {
  missionId: string;
  missionIndex: number;
  missionTitle: string;
  chapterCode: string;
  location: string;
  regionLabel: string;
  objectiveText: string;
  defeatText: string;
  winConditions: string[];
  loseConditions: string[];
  victoryType: 'capture_camp' | 'defeat_boss';
  theme: MissionConfig['theme'];
  /** Base altitude above sea level (meters) for the sector floor. */
  baseAltitudeM: number;
  weather: WeatherSpec;
  sideObjectives: BattleSideObjective[];
  secrets: BattleSecret[];
  tacticalCounters: BattleTacticalCounters;
  width: number;
  height: number;
  turn: number;
  phase: BattlePhase;
  cp: number;
  maxCp: number;
  enemyCp: number;
  selectedUnitId: string | null;
  targetUnitId: string | null;
  weaponMode: WeaponMode;
  units: BattleUnit[];
  obstacles: MapObstacle[];
  camps: CampPoint[];
  mines: BattleMine[];
  craters: BattleCrater[];
  woodDebrisEvents: WoodDebrisEvent[];
  tankTurnMoveRemaining: number;
  tankMaxMovePerTurn: number;
  /** Individual per-turn driving AP budget per player tank (supports multi-tank armored missions). */
  tankTurnMoveByUnit?: Record<string, number>;
  isTankOnly?: boolean;
  isSpecialMission?: boolean;
  tacticalMapImage?: string;
  morale: { ardenna: number; imperial: number };
  ardennaKills: number;
  imperialKills: number;
  logs: BattleLogEntry[];
  effects: BattleEffectEvent[];
  nextEventId: number;
  outcome: 'ongoing' | 'victory' | 'defeat';
  defeatReason?: string;
  enemiesDefeated: number;
  totalEnemies: number;
  damageTaken: number;
  interceptionCooldown: number;
  aiThinkingTimer: number;
  aiActiveEnemyId: string | null;
  enemyPosture?: EnemyTacticalPosture;
  enemyPostureNote?: string;
  activeShout: BattleShoutEvent | null;
  hasTriggeredShoutYet?: boolean;
  bloodDecals: BloodDecal[];
  severedLimbs: SeveredLimbEvent[];
  tankCustomization: TankCustomization;
  cheats?: CheatConfig;
  difficulty?: DifficultyId;
  /** Last collision / pathing block reason code for HUD feedback (cleared on successful move). */
  lastMoveBlockReason?: string | null;
  /** Stage 3 map geometry schema version stored for safe save migration. */
  mapGeometryVersion?: number;
  /** Live authored road/railway/canal ribbons synchronized between 3D world and 2D tactical map. */
  roads?: MapRoadSpec[];
  /** Live named districts/plazas/parks synchronized with 2D tactical map. */
  districts?: MapDistrictZone[];
  /** Optional staff map tactical arrows. */
  tacticalArrows?: MapTacticalArrow[];
}

export interface CheatConfig {
  enabled: boolean;
  godMode: boolean;
  infiniteAp: boolean;
  infiniteCp: boolean;
  perfectAccuracy: boolean;
  oneHitKill: boolean;
}

export type CheatFlagKey = Exclude<keyof CheatConfig, 'enabled'>;

export interface MissionResultSnapshot {
  outcome: 'victory' | 'defeat';
  missionIndex: number;
  missionTitle: string;
  turns: number;
  parTurns: number;
  rank: 'S' | 'A' | 'B' | 'C' | 'F';
  enemiesDefeated: number;
  totalEnemies: number;
  damageTaken: number;
  rewardDct: number;
  rewardAet: number;
  rewardExp: number;
  defeatReason?: string;
  completedSideObjectives: BattleSideObjective[];
  secretsFoundCount: number;
  weatherId: WeatherId;
  baseCapturedVictory: boolean;
}

export interface CampaignState {
  highestUnlockedMission: number; // 0..9
  completedMissions: number[];
  roster: CharacterProfile[];
  base: BaseState;
  decisionsLog: { id: string; title: string; note: string }[];
  playedStories: string[];
  totalVictories: number;
  bestRanks: Record<number, 'S' | 'A' | 'B' | 'C'>;
  tankCustomization: TankCustomization;
  unlockedTrophies: UnlockedTrophyRecord[];
  discoveredSecrets: string[];
  /** Tracks one-time side objective IDs already rewarded so players cannot infinitely farm them on replay. */
  completedSideObjectives?: string[];
  difficulty?: DifficultyId;
  cheats?: CheatConfig;
}
