import { normalizeAssetUrl } from './assets';
import {
  findNearestValidDestination,
  resolveUnitOverlaps,
  validateUnitPlacement,
} from './collisions';
import { findMissionById, getTrophyById, MISSIONS } from './data';
import { getDefaultBaseAltitudeM, getTerrainElevationTierAt } from './elevation';
import { normalizeCampaignCustomization, normalizeCheats } from './engine';
import { MAP_GEOMETRY_VERSION } from './worldScale';
import type {
  BattleState,
  CampaignState,
  GameSaveSlot,
  SaveSlotId,
  TrophyId,
  TrophySpec,
} from './types';

const STORAGE_KEY = 'ardenna_chronicles_saves_v1';
const SAVE_SCHEMA_VERSION = 3;

export const SAVE_SLOT_IDS: SaveSlotId[] = [
  'quick',
  'slot_1',
  'slot_2',
  'slot_3',
  'slot_4',
  'slot_5',
];

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function resolveStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function getSlotDisplayName(slotId: SaveSlotId): string {
  switch (slotId) {
    case 'quick':
      return 'Быстрое сохранение (F5/F9)';
    case 'slot_1':
      return 'Ячейка 1';
    case 'slot_2':
      return 'Ячейка 2';
    case 'slot_3':
      return 'Ячейка 3';
    case 'slot_4':
      return 'Ячейка 4';
    case 'slot_5':
      return 'Ячейка 5';
  }
}

export function formatSaveTimestamp(iso: string, locale: 'ru' | 'en' | 'uk' = 'ru'): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const intlLocale = locale === 'en' ? 'en-US' : locale === 'uk' ? 'uk-UA' : 'ru-RU';
    return d.toLocaleString(intlLocale, {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const formatSaveDate = formatSaveTimestamp;

function migrateBattleState(battle: BattleState | null, campaign: CampaignState): BattleState | null {
  if (!battle) return null;
  const savedGeoVer = battle.mapGeometryVersion ?? 1;
  const currentMission = findMissionById(battle.missionId);
  const hasCanonicalGeometryMismatch =
    Boolean(currentMission) &&
    (battle.width !== currentMission!.width ||
      battle.height !== currentMission!.height ||
      (battle.obstacles?.length ?? 0) === 0 ||
      ((currentMission!.roads?.length ?? 0) > 0 && (battle.roads?.length ?? 0) === 0));
  const needsGeometryMigration =
    Boolean(currentMission) &&
    ((savedGeoVer < MAP_GEOMETRY_VERSION &&
      (currentMission!.mapGeometryVersion ?? 1) >= MAP_GEOMETRY_VERSION) ||
      hasCanonicalGeometryMismatch);

  const oldW = Math.max(1, battle.width || 1656);
  const oldH = Math.max(1, battle.height || 1034);
  const targetW = needsGeometryMigration && currentMission ? currentMission.width : battle.width;
  const targetH = needsGeometryMigration && currentMission ? currentMission.height : battle.height;
  const targetObstacles =
    needsGeometryMigration && currentMission
      ? currentMission.obstacles.map((o) => ({ ...o, destroyed: false }))
      : battle.obstacles;
  const targetCamps =
    needsGeometryMigration && currentMission
      ? currentMission.camps.map((c) => {
          const prev = (battle.camps ?? []).find((pc) => pc.id === c.id);
          return {
            ...c,
            owner: prev?.owner ?? c.owner,
            initialOwner: c.initialOwner ?? c.owner,
            captureFaction: prev?.captureFaction ?? null,
            captureTurns: prev?.captureTurns ?? 0,
          };
        })
      : battle.camps;

  const migrated: BattleState = {
    ...battle,
    width: targetW,
    height: targetH,
    obstacles: targetObstacles,
    camps: targetCamps,
    roads:
      needsGeometryMigration && currentMission?.roads
        ? currentMission.roads.map((r) => ({ ...r, points: r.points.map((p) => ({ ...p })) }))
        : (battle.roads ?? currentMission?.roads ?? []),
    districts:
      needsGeometryMigration && currentMission?.districts
        ? currentMission.districts.map((d) => ({ ...d }))
        : (battle.districts ?? currentMission?.districts ?? []),
    tacticalArrows:
      needsGeometryMigration && currentMission?.tacticalArrows
        ? currentMission.tacticalArrows.map((a) => ({ ...a, points: a.points.map((p) => ({ ...p })) }))
        : (battle.tacticalArrows ?? currentMission?.tacticalArrows ?? []),
    mapGeometryVersion: needsGeometryMigration
      ? MAP_GEOMETRY_VERSION
      : (battle.mapGeometryVersion ?? MAP_GEOMETRY_VERSION),
    difficulty: battle.difficulty ?? campaign.difficulty ?? 'normal',
    baseAltitudeM: battle.baseAltitudeM ?? getDefaultBaseAltitudeM(battle.theme),
    cheats: normalizeCheats(battle.cheats ?? campaign.cheats),
    lastMoveBlockReason: null,
    tankTurnMoveByUnit: battle.tankTurnMoveByUnit ?? undefined,
    tacticalMapImage: battle.tacticalMapImage
      ? normalizeAssetUrl(battle.tacticalMapImage)
      : battle.tacticalMapImage,
    units: (battle.units ?? []).map((u) => {
      const scaledX = needsGeometryMigration
        ? Math.max(40, Math.min(targetW - 40, Math.round((u.x / oldW) * targetW)))
        : u.x;
      const scaledY = needsGeometryMigration
        ? Math.max(40, Math.min(targetH - 40, Math.round((u.y / oldH) * targetH)))
        : u.y;
      return {
        ...u,
        portrait: u.portrait ? normalizeAssetUrl(u.portrait) : u.portrait,
        x: scaledX,
        y: scaledY,
        insideBuildingId: needsGeometryMigration ? null : (u.insideBuildingId ?? null),
        buildingFloor: needsGeometryMigration ? 0 : (u.buildingFloor ?? 0),
        platformId: needsGeometryMigration ? null : (u.platformId ?? null),
        elevation: needsGeometryMigration
          ? getTerrainElevationTierAt(scaledX, scaledY, targetObstacles)
          : u.elevation,
        severedLimbs: u.severedLimbs ?? [],
        stance: u.stance ?? 'standing',
        woundLevel: u.woundLevel ?? 'none',
        bleeding: Boolean(u.bleeding),
      };
    }),
    craters: needsGeometryMigration ? [] : (battle.craters ?? []),
    woodDebrisEvents: battle.woodDebrisEvents ?? [],
    bloodDecals: needsGeometryMigration ? [] : (battle.bloodDecals ?? []),
    severedLimbs: battle.severedLimbs ?? [],
    mines: needsGeometryMigration ? [] : (battle.mines ?? []),
    sideObjectives: battle.sideObjectives ?? [],
    secrets:
      needsGeometryMigration && currentMission
        ? currentMission.secrets.map((s) => {
            const prev = (battle.secrets ?? []).find((ps) => ps.id === s.id);
            return { ...s, discovered: Boolean(prev?.discovered), discoveredBy: prev?.discoveredBy };
          })
        : (battle.secrets ?? []),
  };

  // Relocate any unit that ended up inside an updated building, wall, water, or chasm
  for (let i = 0; i < migrated.units.length; i++) {
    const u = migrated.units[i];
    if (!u.alive) continue;
    const check = validateUnitPlacement(u, u.x, u.y, u.facing, migrated, { allowTankCrush: false });
    if (!check.valid) {
      const fallback = findNearestValidDestination(u, u.x, u.y, migrated, 480);
      if (fallback) {
        u.x = fallback.x;
        u.y = fallback.y;
        u.elevation = getTerrainElevationTierAt(u.x, u.y, migrated.obstacles);
      } else if (currentMission) {
        const homeCamp = currentMission.camps.find((c) => c.owner === u.faction) ?? currentMission.camps[0];
        if (homeCamp) {
          const nearCamp = findNearestValidDestination(u, homeCamp.x, homeCamp.y, migrated, 360);
          if (nearCamp) {
            u.x = nearCamp.x;
            u.y = nearCamp.y;
            u.elevation = getTerrainElevationTierAt(u.x, u.y, migrated.obstacles);
          }
        }
      }
    }
  }

  // Prevent post-load intersections or units embedded in updated map geometry
  resolveUnitOverlaps(migrated);
  return migrated;
}

export function migrateSaveSlot(rawSlot: GameSaveSlot): GameSaveSlot {
  const normalizedCampaign = normalizeCampaignCustomization(rawSlot.campaign);
  const campaign: CampaignState = {
    ...normalizedCampaign,
    roster: (normalizedCampaign.roster ?? []).map((r) => ({
      ...r,
      portrait: r.portrait ? normalizeAssetUrl(r.portrait) : r.portrait,
    })),
    difficulty: normalizedCampaign.difficulty ?? 'normal',
    completedSideObjectives: normalizedCampaign.completedSideObjectives ?? [],
    discoveredSecrets: normalizedCampaign.discoveredSecrets ?? [],
    unlockedTrophies: normalizedCampaign.unlockedTrophies ?? [],
    cheats: normalizeCheats(normalizedCampaign.cheats),
  };
  const battle = migrateBattleState(rawSlot.battle ?? null, campaign);
  return {
    ...rawSlot,
    campaign,
    battle,
    meta: {
      missionTitle: rawSlot.meta?.missionTitle ?? battle?.missionTitle ?? 'Штаб 7-го отряда',
      turn: rawSlot.meta?.turn ?? battle?.turn,
      weatherName: rawSlot.meta?.weatherName ?? battle?.weather?.shortLabel,
      completedCount: rawSlot.meta?.completedCount ?? campaign.completedMissions.length,
      trophiesCount: rawSlot.meta?.trophiesCount ?? campaign.unlockedTrophies.length,
    },
  };
}

function emptySlotRecord(): Record<SaveSlotId, GameSaveSlot | null> {
  return {
    quick: null,
    slot_1: null,
    slot_2: null,
    slot_3: null,
    slot_4: null,
    slot_5: null,
  };
}

function cloneSafe<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

export function loadAllSaveSlots(storage?: StorageLike): Record<SaveSlotId, GameSaveSlot | null> {
  const result = emptySlotRecord();
  const target = resolveStorage(storage);
  if (!target) return result;
  try {
    const raw = target.getItem(STORAGE_KEY);
    if (!raw) return result;
    const parsed = JSON.parse(raw) as Partial<Record<SaveSlotId, GameSaveSlot | null>>;
    if (!parsed || typeof parsed !== 'object') return result;
    for (const key of SAVE_SLOT_IDS) {
      const slot = parsed[key];
      if (slot && typeof slot === 'object' && slot.campaign) {
        result[key] = migrateSaveSlot(slot);
      } else {
        result[key] = null;
      }
    }
    return result;
  } catch {
    return result;
  }
}

export function persistAllSaveSlots(
  store: Record<SaveSlotId, GameSaveSlot | null>,
  storage?: StorageLike,
): boolean {
  const target = resolveStorage(storage);
  if (!target) return false;
  try {
    const payload = { ...store, __schemaVersion: SAVE_SCHEMA_VERSION };
    target.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export interface SaveSlotPayload {
  screen: 'hub' | 'playing';
  campaign: CampaignState;
  battle: BattleState | null;
  customLabel?: string;
}

export function buildSaveSlot(slotId: SaveSlotId, payload: SaveSlotPayload): GameSaveSlot {
  const normalizedCampaign = normalizeCampaignCustomization(payload.campaign);
  const now = new Date();
  const { screen, battle, customLabel } = payload;

  const missionTitle =
    screen === 'playing' && battle
      ? `${battle.chapterCode}: ${battle.missionTitle}`
      : `Штаб 7-го отряда (Побед: ${normalizedCampaign.completedMissions.length}/${MISSIONS.length})`;

  const label =
    customLabel ??
    (slotId === 'quick'
      ? screen === 'playing' && battle
        ? `Быстрое · Ход ${battle.turn} (${battle.missionTitle})`
        : 'Быстрое · Штаб отряда'
      : screen === 'playing' && battle
        ? `Бой · Ход ${battle.turn} · ${battle.missionTitle}`
        : `Кампания · ${normalizedCampaign.completedMissions.length}/${MISSIONS.length} глав`);

  return {
    slotId,
    savedAt: now.toISOString(),
    label,
    screen,
    campaign: cloneSafe(normalizedCampaign),
    battle: battle ? cloneSafe(battle) : null,
    meta: {
      missionTitle,
      turn: screen === 'playing' && battle ? battle.turn : undefined,
      weatherName: screen === 'playing' && battle ? battle.weather?.shortLabel : undefined,
      completedCount: normalizedCampaign.completedMissions.length,
      trophiesCount: normalizedCampaign.unlockedTrophies.length,
    },
  };
}

export function saveGameToSlot(
  slotId: SaveSlotId,
  payload: SaveSlotPayload,
  storage?: StorageLike,
): { ok: boolean; slot: GameSaveSlot; all: Record<SaveSlotId, GameSaveSlot | null> } {
  const store = loadAllSaveSlots(storage);
  const slot = buildSaveSlot(slotId, payload);
  const next: Record<SaveSlotId, GameSaveSlot | null> = { ...store, [slotId]: slot };
  const ok = persistAllSaveSlots(next, storage);
  return { ok, slot, all: next };
}

export function loadGameFromSlot(slotId: SaveSlotId, storage?: StorageLike): GameSaveSlot | null {
  const store = loadAllSaveSlots(storage);
  const slot = store[slotId];
  if (!slot) return null;
  return cloneSafe(migrateSaveSlot(slot));
}

export function deleteSaveSlot(
  slotId: SaveSlotId,
  storage?: StorageLike,
): Record<SaveSlotId, GameSaveSlot | null> {
  const store = loadAllSaveSlots(storage);
  const next: Record<SaveSlotId, GameSaveSlot | null> = { ...store, [slotId]: null };
  persistAllSaveSlots(next, storage);
  return next;
}

export function exportSaveSlotToJson(slot: GameSaveSlot): string {
  return JSON.stringify(slot, null, 2);
}

export function parseImportedSaveJson(raw: string): GameSaveSlot | null {
  try {
    const parsed = JSON.parse(raw) as Partial<GameSaveSlot>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.campaign ||
      typeof parsed.campaign !== 'object' ||
      !Array.isArray(parsed.campaign.roster)
    ) {
      return null;
    }
    const candidate: GameSaveSlot = {
      slotId: (parsed.slotId as SaveSlotId) ?? 'slot_1',
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
      label: typeof parsed.label === 'string' ? parsed.label : 'Импортированное сохранение',
      screen: parsed.screen === 'playing' && parsed.battle ? 'playing' : 'hub',
      campaign: parsed.campaign,
      battle: parsed.battle ?? null,
      meta: parsed.meta ?? {
        missionTitle: 'Импортированная кампания',
        completedCount: parsed.campaign.completedMissions?.length ?? 0,
        trophiesCount: parsed.campaign.unlockedTrophies?.length ?? 0,
      },
    };
    return migrateSaveSlot(candidate);
  } catch {
    return null;
  }
}

export function unlockTrophiesInCampaign(
  campaign: CampaignState,
  trophyIds: TrophyId[],
): { campaign: CampaignState; newlyUnlocked: TrophySpec[] } {
  const existingRecords = Array.isArray(campaign.unlockedTrophies) ? campaign.unlockedTrophies : [];
  const existing = new Set<TrophyId>(existingRecords.map((r) => r.id));
  const newlyUnlocked: TrophySpec[] = [];
  const addedRecords = [] as CampaignState['unlockedTrophies'];
  let bonusDct = 0;
  let bonusExp = 0;
  const nowIso = new Date().toISOString();

  for (const id of trophyIds) {
    if (existing.has(id)) continue;
    const spec = getTrophyById(id);
    if (!spec || spec.id !== id) continue;
    existing.add(id);
    newlyUnlocked.push(spec);
    addedRecords.push({ id, unlockedAt: nowIso });
    bonusDct += spec.rewardDct;
    bonusExp += spec.rewardExp;
  }

  if (newlyUnlocked.length === 0) {
    return { campaign, newlyUnlocked };
  }

  return {
    campaign: {
      ...campaign,
      unlockedTrophies: [...existingRecords, ...addedRecords],
      base: {
        ...campaign.base,
        dct: campaign.base.dct + bonusDct,
        exp: campaign.base.exp + bonusExp,
      },
    },
    newlyUnlocked,
  };
}
