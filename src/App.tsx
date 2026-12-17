import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { BattleCameraStyle, RoutePreviewInfo } from './components/TacticalScene3D';
import { TitleScreen } from './components/TitleScreen';
import { TrophyToast } from './components/TrophyToast';

const BattleHUD = lazy(() =>
  import('./components/BattleHUD').then((m) => ({ default: m.BattleHUD })),
);
const CampaignHub = lazy(() =>
  import('./components/CampaignHub').then((m) => ({ default: m.CampaignHub })),
);
const CheatModal = lazy(() =>
  import('./components/CheatModal').then((m) => ({ default: m.CheatModal })),
);
const MangaBriefing = lazy(() =>
  import('./components/MangaBriefing').then((m) => ({ default: m.MangaBriefing })),
);
const MissionBriefingModal = lazy(() =>
  import('./components/MissionBriefingModal').then((m) => ({ default: m.MissionBriefingModal })),
);
const SaveLoadModal = lazy(() =>
  import('./components/SaveLoadModal').then((m) => ({ default: m.SaveLoadModal })),
);
const StoryCutscene = lazy(() =>
  import('./components/StoryCutscene').then((m) => ({ default: m.StoryCutscene })),
);
const TacticalScene3D = lazy(() =>
  import('./components/TacticalScene3D').then((m) => ({ default: m.TacticalScene3D })),
);
const TacticalMap2D = lazy(() =>
  import('./components/TacticalMap2D').then((m) => ({ default: m.TacticalMap2D })),
);
const CharacterInspector3D = lazy(() =>
  import('./components/CharacterInspector3D').then((m) => ({ default: m.CharacterInspector3D })),
);
import { useI18n } from './i18n/I18nContext';
import { audioEngine, type AudioSettings } from './game/audio';
import {
  saveGraphicsQuality,
  type GraphicsQuality,
  type GraphicsSettings,
} from './game/three/webgl';
import {
  clampGraphicsSettings,
  deriveBaseQualityTier,
  getGraphicsSettingsForPreset,
  loadGraphicsSettings,
  saveGraphicsSettings,
} from './game/three/graphicsSettings';
import {
  clampCameraSettings,
  loadCameraSettings,
  saveCameraSettings,
  toggleCameraShoulder,
  type CameraSettings,
} from './game/three/cameraController';
import {
  getDefaultEffectsForQuality,
  loadRenderEffectsSettings,
  loadTimeOfDaySelection,
  saveRenderEffectsSettings,
  saveTimeOfDaySelection,
  TIME_OF_DAY_LIST,
  type RenderEffectsSettings,
  type TimeOfDaySelection,
} from './game/three/watercolorRender';
import {
  MISSIONS,
  SCHWARZWALD_MISSION_INDEX,
  STORY_SCENES,
  getMissionByIndex,
  getStorySceneForMission,
} from './game/data';
import {
  deleteSaveSlot,
  getSlotDisplayName,
  loadAllSaveSlots,
  SAVE_SLOT_IDS,
  saveGameToSlot,
  unlockTrophiesInCampaign,
} from './game/saves';
import {
  applyBattleCheatInstantVictory,
  applyBattleCheatRefill,
  applyCheatMaxSquadRank,
  applyCheatResources,
  applyCheatUnlockAll,
  applyCommanderOrder,
  applyMissionResultToCampaign,
  attackObstacle,
  buildCover,
  calculateMissionResult,
  captureCamp,
  climbLadder,
  computeCombatPreview,
  createBattleState,
  createInitialCampaignState,
  DEFAULT_CHEATS,
  equipCharacterSkin,
  equipTankEmblem,
  equipTankSkin,
  executeAttack,
  executeDemoBattleStep,
  executeEnemyActionStep,
  getDistance,
  interactWithBuilding,
  levelUpCharacter,
  moveUnitStep,
  normalizeCampaignCustomization,
  normalizeCheats,
  parseCheatCode,
  purchaseOrEquipTankPart,
  purchaseOrEquipWeapon,
  returnToCommandMode,
  selectUnitForAction,
  setBasePolicy,
  setCampaignDifficulty,
  setCheatsEnabled,
  setUnitStance,
  startEnemyPhase,
  syncBattleCheats,
  toggleCheatFlag,
  upgradeBaseFacility,
  useInventoryItem,
} from './game/engine';
import type {
  BaseFacilityId,
  BasePolicyId,
  BattleState,
  CampaignState,
  CharacterSkinId,
  CheatConfig,
  CheatFlagKey,
  DifficultyId,
  GameSaveSlot,
  GameScreen,
  HubTab,
  InventoryItemId,
  MissionResultSnapshot,
  SaveSlotId,
  StoryChoice,
  StoryScene,
  TankEmblemId,
  TankPartId,
  TankSkinId,
  TrophyId,
  TrophySpec,
  UnitStance,
  WeaponMode,
} from './game/types';

const SAVE_KEY = 'ardenna_chronicles_save_v1';

function loadSavedCampaign(): CampaignState | null {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CampaignState;
    if (!parsed || !Array.isArray(parsed.roster) || !parsed.base) return null;
    return normalizeCampaignCustomization(parsed);
  } catch {
    return null;
  }
}

export default function App() {
  const { locale, t, tx } = useI18n();
  const searchParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const autostart = searchParams?.get('autostart') === '1';
  const inspectStudio = searchParams?.get('inspect') === '1';
  const startInDemo = searchParams?.get('demo') === '1';
  const startInBriefing = searchParams?.get('briefing') === '1';
  const specialParam = searchParams?.get('special');
  const requestedMission =
    specialParam === 'schwarzwald'
      ? SCHWARZWALD_MISSION_INDEX
      : Math.max(
          0,
          Math.min(MISSIONS.length - 1, Number.parseInt(searchParams?.get('mission') ?? '0', 10) || 0),
        );

  const [savedExists, setSavedExists] = useState<boolean>(() => Boolean(loadSavedCampaign()));
  const [campaign, setCampaign] = useState<CampaignState>(
    () => loadSavedCampaign() ?? createInitialCampaignState(),
  );
  const [screen, setScreen] = useState<GameScreen>(() =>
    autostart ? 'playing' : startInBriefing ? 'story' : startInDemo ? 'demo' : 'title',
  );
  const [hubTab, setHubTab] = useState<HubTab>('map');
  const [activeStory, setActiveStory] = useState<StoryScene | null>(() =>
    startInBriefing
      ? (getStorySceneForMission(requestedMission, 'pre') ?? STORY_SCENES[0] ?? null)
      : null,
  );
  const [battle, setBattle] = useState<BattleState | null>(() => {
    if (!autostart) return null;
    const initCamp = loadSavedCampaign() ?? createInitialCampaignState();
    const weatherParam = searchParams?.get('weather') as BattleState['weather']['id'] | null;
    let initBattle = createBattleState(
      getMissionByIndex(requestedMission),
      initCamp,
      weatherParam ? { weatherOverride: weatherParam } : undefined,
    );
    if (searchParams?.get('qa') === '1') {
      const qaUnitId = searchParams.get('selectUnit') || 'p_viktor';
      const ux = Number.parseFloat(searchParams.get('unitX') ?? '');
      const uy = Number.parseFloat(searchParams.get('unitY') ?? '');
      const uf = Number.parseFloat(searchParams.get('unitFacing') ?? '');
      if (Number.isFinite(ux) && Number.isFinite(uy)) {
        initBattle = {
          ...initBattle,
          phase: 'player_action',
          selectedUnitId: qaUnitId,
          units: initBattle.units.map((u) =>
            u.id === qaUnitId
              ? {
                  ...u,
                  x: ux,
                  y: uy,
                  facing: Number.isFinite(uf) ? uf : u.facing,
                }
              : u,
          ),
        };
      }
    }
    return initBattle;
  });
  const [demoMissionIdx, setDemoMissionIdx] = useState<number>(0);
  const [demoBattle, setDemoBattle] = useState<BattleState | null>(() =>
    startInDemo ? createBattleState(MISSIONS[0], createInitialCampaignState()) : null,
  );
  const [inspectedEnemyId, setInspectedEnemyId] = useState<string | null>(null);
  const [resultSnapshot, setResultSnapshot] = useState<MissionResultSnapshot | null>(null);
  const [muted, setMuted] = useState<boolean>(false);
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() =>
    audioEngine.getSettings(),
  );
  const [cameraStyle, setCameraStyle] = useState<BattleCameraStyle>('blitz');
  const [cameraSettings, setCameraSettings] = useState<CameraSettings>(() =>
    loadCameraSettings(),
  );
  const [introFlyoverActive, setIntroFlyoverActive] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('intro') === '1') return true;
    if (params.get('skipIntro') === '1' || params.get('autostart') === '1' || params.get('unit')) {
      return false;
    }
    return Boolean(params.get('mission')) && loadCameraSettings().introFlyoverEnabled;
  });
  const [tacticalMapOpen, setTacticalMapOpen] = useState<boolean>(false);
  const [graphicsSettings, setGraphicsSettings] = useState<GraphicsSettings>(() => {
    const q = new URLSearchParams(window.location.search).get('quality');
    if (q === 'low' || q === 'medium' || q === 'high' || q === 'ultra') {
      return getGraphicsSettingsForPreset(q);
    }
    return loadGraphicsSettings();
  });
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(() => {
    const q = new URLSearchParams(window.location.search).get('quality');
    if (q === 'low' || q === 'medium' || q === 'high' || q === 'ultra') return q;
    return deriveBaseQualityTier(loadGraphicsSettings());
  });
  const [renderEffects, setRenderEffects] = useState<RenderEffectsSettings>(() => {
    const base = loadRenderEffectsSettings();
    const rawOff = new URLSearchParams(window.location.search).get('disableEffects');
    if (rawOff) {
      const next = { ...base };
      for (const key of rawOff.split(',')) {
        if (key in next) {
          next[key as keyof RenderEffectsSettings] = false;
        }
      }
      return next;
    }
    return base;
  });
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDaySelection>(() => {
    const todParam = new URLSearchParams(window.location.search).get('tod');
    if (todParam === 'auto' || (todParam && (TIME_OF_DAY_LIST as readonly string[]).includes(todParam))) {
      return todParam as TimeOfDaySelection;
    }
    return loadTimeOfDaySelection();
  });
  const [debugColliders, setDebugColliders] = useState<boolean>(false);
  const [routePreview, setRoutePreview] = useState<RoutePreviewInfo | null>(null);
  const [saveSlots, setSaveSlots] = useState<Record<SaveSlotId, GameSaveSlot | null>>(() =>
    loadAllSaveSlots(),
  );
  const [saveModalOpen, setSaveModalOpen] = useState<boolean>(false);
  const [cheatModalOpen, setCheatModalOpen] = useState<boolean>(false);
  const [briefingOpen, setBriefingOpen] = useState<boolean>(false);
  const [briefingIsStart, setBriefingIsStart] = useState<boolean>(false);
  const [trophyQueue, setTrophyQueue] = useState<TrophySpec[]>([]);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const battleRef = useRef(battle);
  const campaignRef = useRef(campaign);
  const screenRef = useRef(screen);
  const hubTabRef = useRef(hubTab);
  battleRef.current = battle;
  campaignRef.current = campaign;
  screenRef.current = screen;
  hubTabRef.current = hubTab;

  const flashBanner = useCallback((text: string) => {
    setStatusBanner(text);
    window.setTimeout(() => {
      setStatusBanner((cur) => (cur === text ? null : cur));
    }, 2600);
  }, []);

  const handleChangeGraphicsQuality = useCallback(
    (quality: GraphicsQuality) => {
      const nextSettings = getGraphicsSettingsForPreset(quality);
      setGraphicsQuality(quality);
      setGraphicsSettings(nextSettings);
      saveGraphicsQuality(quality);
      saveGraphicsSettings(nextSettings);
      const presetEffects = getDefaultEffectsForQuality(quality);
      setRenderEffects(presetEffects);
      saveRenderEffectsSettings(presetEffects);
      const tierLabel =
        quality === 'low'
          ? t('hudGraphicsLow')
          : quality === 'medium'
            ? t('hudGraphicsMedium')
            : quality === 'ultra'
              ? 'Ultra'
              : t('hudGraphicsHigh');
      flashBanner(t('bannerGraphicsChanged', { tier: tierLabel }));
    },
    [flashBanner, t],
  );

  const handleChangeGraphicsSettings = useCallback((patch: Partial<GraphicsSettings>) => {
    setGraphicsSettings((prev) => {
      const next = clampGraphicsSettings({ ...prev, ...patch, preset: patch.preset ?? 'custom' });
      saveGraphicsSettings(next);
      setGraphicsQuality(deriveBaseQualityTier(next));
      return next;
    });
  }, []);

  const handleChangeRenderEffects = useCallback((next: RenderEffectsSettings) => {
    setRenderEffects(next);
    saveRenderEffectsSettings(next);
  }, []);

  const handleChangeTimeOfDay = useCallback((next: TimeOfDaySelection) => {
    setTimeOfDay(next);
    saveTimeOfDaySelection(next);
  }, []);

  const handleChangeDifficulty = useCallback(
    (difficulty: DifficultyId) => {
      setCampaign((prev) => setCampaignDifficulty(prev, difficulty));
      setBattle((prev) => (prev ? { ...prev, difficulty } : prev));
      const tierLabel =
        difficulty === 'story'
          ? t('diffStory')
          : difficulty === 'normal'
            ? t('diffNormal')
            : difficulty === 'hard'
              ? t('diffHard')
              : t('diffExpert');
      flashBanner(t('bannerDifficultyChanged', { tier: tierLabel }));
    },
    [flashBanner, t],
  );

  const handleToggleDebugColliders = useCallback(() => {
    setDebugColliders((cur) => {
      const next = !cur;
      flashBanner(next ? t('bannerDebugCollidersOn') : t('bannerDebugCollidersOff'));
      return next;
    });
  }, [flashBanner, t]);

  const handleChangeCameraSettings = useCallback((next: CameraSettings) => {
    const clamped = clampCameraSettings(next);
    saveCameraSettings(clamped);
    setCameraSettings(clamped);
  }, []);

  const handleToggleShoulder = useCallback(() => {
    setCameraSettings((cur) => {
      const next = toggleCameraShoulder(cur);
      saveCameraSettings(next);
      return next;
    });
  }, []);

  const handleChangeAudioSettings = useCallback((next: AudioSettings) => {
    audioEngine.unlock();
    const applied = audioEngine.setSettings(next);
    setAudioSettings(applied);
  }, []);

  const handleSkipIntroFlyover = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playPageTurn();
    setIntroFlyoverActive(false);
  }, []);

  const handleToggleTacticalMap = useCallback(() => {
    setTacticalMapOpen((cur) => {
      audioEngine.playPageTurn();
      return !cur;
    });
  }, []);

  useEffect(() => {
    if (!battle || battle.phase !== 'player_action') {
      setRoutePreview(null);
    }
  }, [battle?.phase, battle?.selectedUnitId, battle?.missionId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('qa') !== '1') return;
    (window as unknown as Record<string, unknown>).__ARDENNA_QA__ = {
      placeUnit: (unitId: string, x: number, y: number, facing: number, elevation = 0) => {
        setBattle((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            phase: 'player_action',
            selectedUnitId: unitId,
            units: prev.units.map((u) =>
              u.id === unitId ? { ...u, x, y, facing, elevation, alive: true } : u,
            ),
          };
        });
      },
      selectFirstAliveUnit: () => {
        setBattle((prev) => {
          if (!prev) return prev;
          const u =
            prev.units.find((x) => x.faction === 'ardenna' && x.alive && !x.isTank) ??
            prev.units.find((x) => x.faction === 'ardenna' && x.alive);
          if (!u) return prev;
          return {
            ...prev,
            phase: 'player_action',
            selectedUnitId: u.id,
          };
        });
      },
      setCommandMode: () => {
        setBattle((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            phase: 'player_command',
            selectedUnitId: null,
          };
        });
      },
      setCameraStyle: (style: BattleCameraStyle) => setCameraStyle(style),
      setTacticalMapOpen: (open: boolean) => setTacticalMapOpen(open),
      setTimeOfDay: (tod: TimeOfDaySelection) => setTimeOfDay(tod),
      setGraphicsPreset: (preset: GraphicsQuality) => {
        const next = getGraphicsSettingsForPreset(preset);
        setGraphicsSettings(next);
        setGraphicsQuality(deriveBaseQualityTier(next));
      },
      toggleShoulder: () => {
        setCameraSettings((prev) => ({
          ...prev,
          shoulderSide: prev.shoulderSide === 1 ? -1 : 1,
        }));
      },
      setWeather: (weatherId: BattleState['weather']['id']) => {
        setBattle((prev) => {
          if (!prev) return prev;
          const next = createBattleState(
            getMissionByIndex(requestedMission),
            campaign,
            { weatherOverride: weatherId },
          );
          return { ...prev, weather: next.weather };
        });
      },
    };
    return () => {
      delete (window as unknown as Record<string, unknown>).__ARDENNA_QA__;
    };
  }, []);

  const dismissTrophy = useCallback((id: TrophyId) => {
    setTrophyQueue((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const awardTrophies = useCallback((ids: TrophyId[]) => {
    if (ids.length === 0) return;
    let newlyUnlocked: TrophySpec[] = [];
    setCampaign((prev) => {
      const res = unlockTrophiesInCampaign(prev, ids);
      newlyUnlocked = res.newlyUnlocked;
      return res.campaign;
    });
    window.setTimeout(() => {
      if (newlyUnlocked.length === 0) return;
      audioEngine.playTrophyUnlock();
      setTrophyQueue((prev) => {
        const existing = new Set(prev.map((x) => x.id));
        const additions = newlyUnlocked.filter((t) => !existing.has(t.id));
        return [...prev, ...additions];
      });
      for (const t of newlyUnlocked) {
        window.setTimeout(() => {
          setTrophyQueue((prev) => prev.filter((item) => item.id !== t.id));
        }, 4800);
      }
    }, 0);
  }, []);

  // Persist campaign progress locally
  useEffect(() => {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(campaign));
      setSavedExists(true);
    } catch {
      // Ignore storage quota errors in private frames
    }
  }, [campaign]);

  // Mirror state machine to document.body.dataset.state & sync Web Audio music
  useEffect(() => {
    const bodyState =
      screen === 'playing'
        ? 'playing'
        : screen === 'paused'
          ? 'paused'
          : screen === 'gameover'
            ? 'gameover'
            : screen === 'title'
              ? 'title'
              : screen === 'demo'
                ? 'demo'
                : 'playing';
    document.body.dataset.state = bodyState;

    audioEngine.setPaused(screen === 'paused');
    if (screen === 'playing') {
      audioEngine.setMusicMode('battle');
    } else if (screen === 'hub' || screen === 'story') {
      audioEngine.setMusicMode('chronicle');
    } else {
      audioEngine.setMusicMode('silent');
    }
  }, [screen]);

  // Title Screen Idle Attract Demo Launcher (8.5s without input -> AI-vs-AI 3D battle reel)
  useEffect(() => {
    if (screen !== 'title' || saveModalOpen) return;
    let timerId = 0;
    const armIdleTimer = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        const nextIdx = Math.floor(Math.random() * MISSIONS.length);
        setDemoMissionIdx(nextIdx);
        setDemoBattle(createBattleState(MISSIONS[nextIdx], createInitialCampaignState()));
        setScreen('demo');
      }, 8500);
    };

    armIdleTimer();
    const onActivity = () => armIdleTimer();
    window.addEventListener('keydown', onActivity);
    window.addEventListener('pointerdown', onActivity);
    window.addEventListener('mousemove', onActivity);
    return () => {
      window.clearTimeout(timerId);
      window.removeEventListener('keydown', onActivity);
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('mousemove', onActivity);
    };
  }, [screen, saveModalOpen]);

  // Demo Attract Mode: Exit immediately to Title Screen on ANY keypress or mouse click
  useEffect(() => {
    if (screen !== 'demo') return;
    const exitToTitle = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      setDemoBattle(null);
      setScreen('title');
    };
    // Tiny arming guard so a residual pointerup doesn't cancel immediately
    const arm = window.setTimeout(() => {
      window.addEventListener('keydown', exitToTitle, { capture: true });
      window.addEventListener('pointerdown', exitToTitle, { capture: true });
    }, 180);
    return () => {
      window.clearTimeout(arm);
      window.removeEventListener('keydown', exitToTitle, { capture: true });
      window.removeEventListener('pointerdown', exitToTitle, { capture: true });
    };
  }, [screen]);

  // Demo Attract Mode AI-vs-AI Step Loop + Chapter Highlight Cycling
  useEffect(() => {
    if (screen !== 'demo') return;
    if (!demoBattle) {
      setDemoBattle(createBattleState(MISSIONS[demoMissionIdx], createInitialCampaignState()));
      return;
    }
    const stepTimer = window.setInterval(() => {
      setDemoBattle((prev) => {
        if (!prev) return prev;
        if (prev.outcome !== 'ongoing') {
          const nextIdx = (prev.missionIndex + 1) % MISSIONS.length;
          setDemoMissionIdx(nextIdx);
          return createBattleState(MISSIONS[nextIdx], createInitialCampaignState());
        }
        return executeDemoBattleStep(prev);
      });
    }, 820);

    // Cut to next chapter highlight every 16 seconds for dynamic battle montage
    const cutTimer = window.setInterval(() => {
      setDemoMissionIdx((cur) => {
        const nextIdx = (cur + 1) % MISSIONS.length;
        setDemoBattle(createBattleState(MISSIONS[nextIdx], createInitialCampaignState()));
        return nextIdx;
      });
    }, 16000);

    return () => {
      window.clearInterval(stepTimer);
      window.clearInterval(cutTimer);
    };
  }, [screen, demoBattle === null, demoMissionIdx]);

  const handleToggleMute = useCallback(() => {
    audioEngine.unlock();
    const next = audioEngine.toggleMute();
    setMuted(next);
  }, []);

  // Live Battle Trophy & Secret Sync Watcher
  useEffect(() => {
    if (!battle) return;
    const toAward: TrophyId[] = [];
    if (battle.enemiesDefeated >= 1) toAward.push('trophy_first_blood');
    if (battle.tacticalCounters.weakpointHits >= 1) toAward.push('trophy_weakpoint');
    if (battle.tacticalCounters.highGroundHits >= 1) toAward.push('trophy_high_ground');
    if (battle.tacticalCounters.dismemberments >= 1) toAward.push('trophy_dismember');
    if (battle.tacticalCounters.obstaclesDestroyed >= 1) toAward.push('trophy_barrel_blast');
    if (battle.sideObjectives.some((s) => s.completed)) toAward.push('trophy_side_quest');

    const discoveredIds = battle.secrets.filter((s) => s.discovered).map((s) => s.id);
    if (discoveredIds.length > 0) {
      toAward.push('trophy_first_secret');
      setCampaign((prev) => {
        const merged = Array.from(new Set([...(prev.discoveredSecrets ?? []), ...discoveredIds]));
        if (merged.length === (prev.discoveredSecrets ?? []).length) return prev;
        if (merged.length >= 3) {
          toAward.push('trophy_master_secrets');
        }
        return { ...prev, discoveredSecrets: merged };
      });
    }
    if (toAward.length > 0) {
      awardTrophies(toAward);
    }
  }, [
    battle?.enemiesDefeated,
    battle?.tacticalCounters.weakpointHits,
    battle?.tacticalCounters.highGroundHits,
    battle?.tacticalCounters.dismemberments,
    battle?.tacticalCounters.obstaclesDestroyed,
    battle?.tacticalCounters.secretsFound,
    battle?.sideObjectives,
    awardTrophies,
  ]);

  // 5-Slot + Quick Save / Load System
  const handleSaveSlot = useCallback(
    (slotId: SaveSlotId) => {
      const curScreen = screenRef.current;
      if (curScreen === 'title') return;
      const curBattle =
        curScreen === 'playing' || curScreen === 'paused' || curScreen === 'gameover'
          ? battleRef.current
          : null;
      audioEngine.unlock();
      audioEngine.playStamp();
      const saveScreen: 'hub' | 'playing' = curBattle ? 'playing' : 'hub';
      saveGameToSlot(slotId, {
        screen: saveScreen,
        campaign: campaignRef.current,
        battle: curBattle,
      });
      setSaveSlots(loadAllSaveSlots());
      awardTrophies(['trophy_chronicler']);
      flashBanner(t('bannerSaved', { slot: tx(getSlotDisplayName(slotId)) }));
    },
    [awardTrophies, flashBanner, t, tx],
  );

  const handleLoadSlot = useCallback(
    (slotId: SaveSlotId) => {
      const all = loadAllSaveSlots();
      const slot = all[slotId];
      if (!slot) return;
      audioEngine.unlock();
      audioEngine.playPageTurn();
      setCampaign(normalizeCampaignCustomization(slot.campaign));
      setHubTab('map');
      setResultSnapshot(null);
      setActiveStory(null);
      setBriefingOpen(false);
      setSaveModalOpen(false);
      if (slot.battle) {
        setBattle(slot.battle);
        setScreen('playing');
      } else {
        setBattle(null);
        setScreen('hub');
      }
      setSaveSlots(all);
      flashBanner(t('bannerLoaded', { slot: tx(getSlotDisplayName(slotId)) }));
    },
    [flashBanner, t, tx],
  );

  const handleDeleteSlot = useCallback(
    (slotId: SaveSlotId) => {
      deleteSaveSlot(slotId);
      setSaveSlots(loadAllSaveSlots());
      flashBanner(t('bannerDeleted', { slot: tx(getSlotDisplayName(slotId)) }));
    },
    [flashBanner, t, tx],
  );

  const launchBattle = useCallback((missionIdx: number, campState?: CampaignState) => {
    const mission = getMissionByIndex(missionIdx);
    const sourceCampaign = campState ?? campaignRef.current;
    audioEngine.unlock();
    audioEngine.playStamp();
    setResultSnapshot(null);
    setBattle(createBattleState(mission, sourceCampaign));
    setBriefingIsStart(true);
    setBriefingOpen(true);
    setIntroFlyoverActive(cameraSettings.introFlyoverEnabled);
    setScreen('playing');
  }, [cameraSettings.introFlyoverEnabled]);

  const handleLaunchMission = useCallback(
    (missionIdx: number, includeStory: boolean) => {
      audioEngine.unlock();
      audioEngine.playPageTurn();
      if (includeStory) {
        const preScene = getStorySceneForMission(missionIdx, 'pre');
        if (preScene) {
          setActiveStory(preScene);
          setScreen('story');
          return;
        }
      }
      launchBattle(missionIdx);
    },
    [launchBattle],
  );

  const handleStartNew = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playPageTurn();
    const fresh = createInitialCampaignState();
    setCampaign(fresh);
    const intro = STORY_SCENES.find((s) => s.missionIndex === 0 && s.timing === 'pre') ?? null;
    if (intro) {
      setActiveStory(intro);
      setScreen('story');
    } else {
      launchBattle(0, fresh);
    }
  }, [launchBattle]);

  const handleContinue = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playPageTurn();
    setHubTab('map');
    setScreen('hub');
  }, []);

  const handleApplyStoryChoice = useCallback((choice: StoryChoice) => {
    audioEngine.playStamp();
    setCampaign((prev) => ({
      ...prev,
      base: {
        ...prev.base,
        dct: Math.max(0, prev.base.dct + (choice.dctDelta ?? 0)),
        aet: Math.max(0, prev.base.aet + (choice.aetDelta ?? 0)),
        morale: Math.max(15, Math.min(100, prev.base.morale + (choice.moraleDelta ?? 0))),
        politicalInfluence: Math.max(
          0,
          Math.min(100, prev.base.politicalInfluence + (choice.influenceDelta ?? 0)),
        ),
      },
      decisionsLog: prev.decisionsLog.some((d) => d.id === choice.id)
        ? prev.decisionsLog
        : [
            ...prev.decisionsLog,
            { id: choice.id, title: choice.label, note: choice.chronicleNote },
          ],
    }));
  }, []);

  const handleCompleteStory = useCallback(() => {
    if (!activeStory) {
      setScreen('hub');
      return;
    }
    const story = activeStory;
    setCampaign((prev) => ({
      ...prev,
      playedStories: prev.playedStories.includes(story.id)
        ? prev.playedStories
        : [...prev.playedStories, story.id],
    }));
    setActiveStory(null);
    if (story.timing === 'pre') {
      launchBattle(story.missionIndex);
    } else {
      setHubTab('map');
      setScreen('hub');
    }
  }, [activeStory, launchBattle]);

  // --- Base Management & Roster Progression Handlers ---
  const handleUpgradeFacility = useCallback((facilityId: BaseFacilityId) => {
    setCampaign((prev) => {
      const res = upgradeBaseFacility(prev, facilityId);
      if (res.ok) audioEngine.playStamp();
      return res.campaign;
    });
  }, []);

  const handleSelectPolicy = useCallback((policyId: BasePolicyId) => {
    audioEngine.playPageTurn();
    setCampaign((prev) => setBasePolicy(prev, policyId));
  }, []);

  const handleLevelUpCharacter = useCallback((characterId: string) => {
    setCampaign((prev) => {
      const res = levelUpCharacter(prev, characterId);
      if (res.ok) audioEngine.playPotentialChime();
      return res.campaign;
    });
  }, []);

  const handleEquipOrBuyWeapon = useCallback((characterId: string, weaponId: string) => {
    setCampaign((prev) => {
      const res = purchaseOrEquipWeapon(prev, characterId, weaponId);
      if (res.ok) audioEngine.playStamp();
      return res.campaign;
    });
  }, []);

  const handleEquipTankSkin = useCallback((skinId: TankSkinId) => {
    setCampaign((prev) => {
      const res = equipTankSkin(prev, skinId);
      if (res.ok) audioEngine.playStamp();
      return res.campaign;
    });
  }, []);

  const handleEquipTankEmblem = useCallback((emblemId: TankEmblemId) => {
    setCampaign((prev) => {
      const res = equipTankEmblem(prev, emblemId);
      if (res.ok) audioEngine.playStamp();
      return res.campaign;
    });
  }, []);

  const handlePurchaseOrEquipTankPart = useCallback(
    (partId: TankPartId) => {
      let ok = false;
      setCampaign((prev) => {
        const res = purchaseOrEquipTankPart(prev, partId);
        ok = res.ok;
        if (res.ok) audioEngine.playStamp();
        return res.campaign;
      });
      window.setTimeout(() => {
        if (ok) awardTrophies(['trophy_tank_custom']);
      }, 0);
    },
    [awardTrophies],
  );

  const handleEquipCharacterSkin = useCallback((characterId: string, skinId: CharacterSkinId) => {
    setCampaign((prev) => {
      const res = equipCharacterSkin(prev, characterId, skinId);
      if (res.ok) audioEngine.playStamp();
      return res.campaign;
    });
  }, []);

  // --- Tactical Battle Handlers ---
  const finalizeOutcomeIfEnded = useCallback(
    (nextBattle: BattleState) => {
      if (nextBattle.outcome === 'ongoing') return;
      const snap = calculateMissionResult(nextBattle, campaignRef.current);
      audioEngine.playFanfare(snap.outcome === 'victory');
      let updatedCampaign: CampaignState | null = null;
      setCampaign((prev) => {
        updatedCampaign = applyMissionResultToCampaign(prev, snap);
        return updatedCampaign;
      });

      if (snap.outcome === 'victory') {
        const winTrophies: TrophyId[] = [];
        if (snap.rank === 'S') winTrophies.push('trophy_s_rank');
        if (snap.baseCapturedVictory) winTrophies.push('trophy_base_capture');
        if (snap.weatherId !== 'clear_day') winTrophies.push('trophy_weather_veteran');
        if (snap.completedSideObjectives.length > 0) winTrophies.push('trophy_side_quest');
        window.setTimeout(() => {
          if (winTrophies.length > 0) awardTrophies(winTrophies);
        }, 120);
      }

      // Brief dramatic beat before displaying result modal
      window.setTimeout(() => {
        setResultSnapshot(snap);
        setScreen('gameover');
      }, 450);
    },
    [awardTrophies],
  );

  // --- Cheat System Handlers (Campaign + Live Battle Sync) ---
  const syncLiveBattleWithCheats = useCallback((nextCheats: CheatConfig) => {
    setBattle((prev) => (prev ? syncBattleCheats(prev, nextCheats) : prev));
  }, []);

  const handleSetCheatsEnabled = useCallback(
    (enabled: boolean) => {
      audioEngine.playStamp();
      setCampaign((prev) => {
        const next = setCheatsEnabled(prev, enabled);
        syncLiveBattleWithCheats(normalizeCheats(next.cheats));
        return next;
      });
      flashBanner(enabled ? t('bannerCheatsOn') : t('bannerCheatsOff'));
    },
    [syncLiveBattleWithCheats, flashBanner, t],
  );

  const handleToggleCheatFlag = useCallback(
    (flag: CheatFlagKey) => {
      audioEngine.playStamp();
      setCampaign((prev) => {
        const next = toggleCheatFlag(prev, flag);
        syncLiveBattleWithCheats(normalizeCheats(next.cheats));
        return next;
      });
    },
    [syncLiveBattleWithCheats],
  );

  const handleEnableAllCheats = useCallback(() => {
    audioEngine.playStamp();
    const allOn: CheatConfig = {
      enabled: true,
      godMode: true,
      infiniteAp: true,
      infiniteCp: true,
      perfectAccuracy: true,
      oneHitKill: true,
    };
    setCampaign((prev) => ({ ...prev, cheats: allOn }));
    syncLiveBattleWithCheats(allOn);
    flashBanner(t('bannerAllCheatsOn'));
  }, [syncLiveBattleWithCheats, flashBanner, t]);

  const handleDisableAllCheats = useCallback(() => {
    audioEngine.playPageTurn();
    const allOff: CheatConfig = { ...DEFAULT_CHEATS };
    setCampaign((prev) => ({ ...prev, cheats: allOff }));
    syncLiveBattleWithCheats(allOff);
    flashBanner(t('bannerAllCheatsOff'));
  }, [syncLiveBattleWithCheats, flashBanner, t]);

  const handleCheatResources = useCallback(() => {
    audioEngine.playStamp();
    setCampaign((prev) => {
      const next = applyCheatResources(prev);
      syncLiveBattleWithCheats(normalizeCheats(next.cheats));
      return next;
    });
    flashBanner(t('bannerCheatResources'));
  }, [syncLiveBattleWithCheats, flashBanner, t]);

  const handleCheatUnlockAll = useCallback(() => {
    audioEngine.playStamp();
    setCampaign((prev) => {
      const next = applyCheatUnlockAll(prev);
      syncLiveBattleWithCheats(normalizeCheats(next.cheats));
      return next;
    });
    flashBanner(t('bannerCheatUnlockAll'));
  }, [syncLiveBattleWithCheats, flashBanner, t]);

  const handleCheatMaxRank = useCallback(() => {
    audioEngine.playStamp();
    setCampaign((prev) => {
      const next = applyCheatMaxSquadRank(prev);
      syncLiveBattleWithCheats(normalizeCheats(next.cheats));
      return next;
    });
    flashBanner(t('bannerCheatMaxRank'));
  }, [syncLiveBattleWithCheats, flashBanner, t]);

  const handleCheatBattleRefill = useCallback(() => {
    if (!battleRef.current || battleRef.current.outcome !== 'ongoing') return;
    audioEngine.playPotentialChime();
    setCampaign((prev) => setCheatsEnabled(prev, true));
    setBattle((prev) => {
      if (!prev) return prev;
      const withEnabled = syncBattleCheats(prev, { ...normalizeCheats(prev.cheats), enabled: true });
      return applyBattleCheatRefill(withEnabled);
    });
    flashBanner(t('bannerCheatRefill'));
  }, [flashBanner, t]);

  const handleCheatInstantVictory = useCallback(() => {
    const cur = battleRef.current;
    if (!cur || cur.outcome !== 'ongoing') return;
    setCampaign((prev) => setCheatsEnabled(prev, true));
    const won = applyBattleCheatInstantVictory(cur);
    setBattle(won);
    finalizeOutcomeIfEnded(won);
  }, [finalizeOutcomeIfEnded]);

  const handleSubmitCheatCode = useCallback(
    (rawCode: string): { ok: boolean; message: string } => {
      const action = parseCheatCode(rawCode);
      if (!action) {
        return {
          ok: false,
          message: t('cheatCodeUnknown', { code: rawCode.trim() }),
        };
      }
      if (action === 'enableAll') {
        handleEnableAllCheats();
        return { ok: true, message: t('cheatCodeArdenna') };
      }
      if (action === 'resources') {
        handleCheatResources();
        return { ok: true, message: t('cheatCodeGold') };
      }
      if (action === 'unlockAll') {
        handleCheatUnlockAll();
        return { ok: true, message: t('cheatCodeUnlockAll') };
      }
      if (action === 'maxRank') {
        handleCheatMaxRank();
        return { ok: true, message: t('cheatCodeMaxRank') };
      }
      if (action === 'refill') {
        if (!battleRef.current || battleRef.current.outcome !== 'ongoing') {
          return { ok: false, message: t('cheatCodeBattleOnly', { code: 'REFILL' }) };
        }
        handleCheatBattleRefill();
        return { ok: true, message: t('cheatCodeRefillOk') };
      }
      if (action === 'victory') {
        if (!battleRef.current || battleRef.current.outcome !== 'ongoing') {
          return { ok: false, message: t('cheatCodeBattleOnly', { code: 'VICTORY' }) };
        }
        handleCheatInstantVictory();
        setCheatModalOpen(false);
        return { ok: true, message: t('cheatCodeVictoryOk') };
      }
      handleToggleCheatFlag(action);
      return { ok: true, message: t('cheatCodeApplied', { code: rawCode.trim().toUpperCase() }) };
    },
    [
      handleEnableAllCheats,
      handleCheatResources,
      handleCheatUnlockAll,
      handleCheatMaxRank,
      handleCheatBattleRefill,
      handleCheatInstantVictory,
      handleToggleCheatFlag,
      t,
    ],
  );

  const handleSelectUnit = useCallback((unitId: string) => {
    setBattle((prev) => {
      if (!prev) return prev;
      const next = selectUnitForAction(prev, unitId, campaignRef.current);
      if (next !== prev) {
        audioEngine.playStamp();
        const u = next.units.find((x) => x.id === unitId);
        if (u?.activePotentialName) audioEngine.playPotentialChime();
      }
      return next;
    });
  }, []);

  const handleMoveInput = useCallback(
    (dx: number, dy: number, dt: number, speedScale = 1) => {
      setBattle((prev) => {
        if (!prev || prev.phase !== 'player_action' || !prev.selectedUnitId || prev.outcome !== 'ongoing') {
          return prev;
        }
        const res = moveUnitStep(prev, prev.selectedUnitId, dx, dy, dt, true, speedScale);
        if (res.interceptedBy) {
          audioEngine.playGunshot(false);
        }
        if (res.state.outcome !== 'ongoing' && prev.outcome === 'ongoing') {
          finalizeOutcomeIfEnded(res.state);
        }
        return res.state;
      });
    },
    [finalizeOutcomeIfEnded],
  );

  const pickBestTargetId = (b: BattleState, mode: WeaponMode): string | null => {
    const active = b.units.find((u) => u.id === b.selectedUnitId && u.alive);
    if (!active) return null;
    const isRepair = mode === 'secondary' && active.unitClass === 'engineer';
    const candidates = b.units
      .filter((u) => {
        if (!u.alive || u.id === active.id) return false;
        return isRepair ? u.faction === 'ardenna' : u.faction === 'imperial';
      })
      .sort((a, c) => getDistance(active.x, active.y, a.x, a.y) - getDistance(active.x, active.y, c.x, c.y));

    // Prefer targets actually in range + LOS
    const valid = candidates.find((cand) => {
      const p = computeCombatPreview(active, cand, mode, b);
      return p.inRange && p.hasLos;
    });
    return valid?.id ?? candidates[0]?.id ?? null;
  };

  const handleEnterTargetMode = useCallback((requestedMode?: WeaponMode) => {
    setBattle((prev) => {
      if (!prev || !prev.selectedUnitId || prev.outcome !== 'ongoing') return prev;
      const active = prev.units.find((u) => u.id === prev.selectedUnitId && u.alive);
      if (!active || active.hasFiredThisAction) return prev;
      const mode: WeaponMode = requestedMode ?? prev.weaponMode;
      const targetId = pickBestTargetId(prev, mode);
      audioEngine.playPageTurn();
      return {
        ...prev,
        phase: 'player_target',
        weaponMode: mode,
        targetUnitId: targetId,
      };
    });
  }, []);

  const handleSelectTarget = useCallback((targetId: string) => {
    setBattle((prev) => {
      if (!prev || !prev.selectedUnitId || prev.outcome !== 'ongoing') return prev;
      audioEngine.playPageTurn();
      return {
        ...prev,
        phase: 'player_target',
        targetUnitId: targetId,
      };
    });
  }, []);

  const handleToggleWeaponMode = useCallback(() => {
    setBattle((prev) => {
      if (!prev || !prev.selectedUnitId) return prev;
      const active = prev.units.find((u) => u.id === prev.selectedUnitId && u.alive);
      if (!active) return prev;
      const nextMode: WeaponMode =
        prev.weaponMode === 'primary' && active.secondaryAmmo > 0 ? 'secondary' : 'primary';
      const targetId = pickBestTargetId(prev, nextMode);
      audioEngine.playPageTurn();
      return {
        ...prev,
        weaponMode: nextMode,
        targetUnitId: targetId,
      };
    });
  }, []);

  const handleCycleTarget = useCallback((dir: 1 | -1) => {
    setBattle((prev) => {
      if (!prev || !prev.selectedUnitId) return prev;
      const active = prev.units.find((u) => u.id === prev.selectedUnitId && u.alive);
      if (!active) return prev;
      const isRepair = prev.weaponMode === 'secondary' && active.unitClass === 'engineer';
      const list = prev.units.filter(
        (u) => u.alive && u.id !== active.id && (isRepair ? u.faction === 'ardenna' : u.faction === 'imperial'),
      );
      if (list.length === 0) return prev;
      const curIdx = list.findIndex((u) => u.id === prev.targetUnitId);
      const nextIdx = (curIdx + dir + list.length) % list.length;
      audioEngine.playPageTurn();
      return {
        ...prev,
        targetUnitId: list[nextIdx].id,
      };
    });
  }, []);

  const handleFire = useCallback(
    (explicitTargetId?: string) => {
      setBattle((prev) => {
        if (!prev || !prev.selectedUnitId || prev.outcome !== 'ongoing') return prev;
        const tgtId = explicitTargetId ?? prev.targetUnitId;
        if (!tgtId) return prev;
        const active = prev.units.find((u) => u.id === prev.selectedUnitId && u.alive);
        if (!active) return prev;

        const res = executeAttack(prev, active.id, tgtId, prev.weaponMode);
        if (res.preview?.isRepairOrHeal) {
          audioEngine.playRepair();
          window.setTimeout(() => awardTrophies(['trophy_field_medic']), 0);
        } else if (res.preview?.inRange && res.preview?.hasLos) {
          const heavy =
            res.preview.isAreaBlast ||
            active.isTank ||
            active.unitClass === 'lancer' ||
            res.preview.isCriticalWeakpoint;
          audioEngine.playGunshot(heavy);
        }
        if (res.state.activeShout && res.state.activeShout.id !== prev.activeShout?.id) {
          audioEngine.playBattleShoutAccent(res.state.activeShout.faction === 'ardenna');
        }

        if (res.state.outcome !== 'ongoing' && prev.outcome === 'ongoing') {
          finalizeOutcomeIfEnded(res.state);
        }
        return res.state;
      });
    },
    [finalizeOutcomeIfEnded, awardTrophies],
  );

  const handleCaptureCamp = useCallback(() => {
    setBattle((prev) => {
      if (!prev || !prev.selectedUnitId || prev.outcome !== 'ongoing') return prev;
      const next = captureCamp(prev, prev.selectedUnitId);
      if (next !== prev) {
        audioEngine.playPotentialChime();
        if (next.outcome !== 'ongoing') {
          finalizeOutcomeIfEnded(next);
        }
      }
      return next;
    });
  }, [finalizeOutcomeIfEnded]);

  const handleClimbLadder = useCallback(() => {
    setBattle((prev) => {
      if (!prev || !prev.selectedUnitId || prev.outcome !== 'ongoing') return prev;
      const next = climbLadder(prev, prev.selectedUnitId);
      if (next !== prev) {
        audioEngine.playStamp();
      }
      return next;
    });
  }, []);

  const handleBuildingAction = useCallback(
    (action?: 'enter' | 'exit' | 'floor_up' | 'floor_down') => {
      setBattle((prev) => {
        if (!prev || !prev.selectedUnitId || prev.outcome !== 'ongoing') return prev;
        const next = interactWithBuilding(prev, prev.selectedUnitId, action);
        if (next !== prev) {
          audioEngine.playStamp();
        }
        return next;
      });
    },
    [],
  );

  const handleBuildCover = useCallback(() => {
    setBattle((prev) => {
      if (!prev || !prev.selectedUnitId || prev.outcome !== 'ongoing') return prev;
      const res = buildCover(prev, prev.selectedUnitId);
      if (res.ok) {
        audioEngine.playStamp();
      }
      return res.state;
    });
  }, []);

  const handleSetStance = useCallback((stance: UnitStance) => {
    setBattle((prev) => {
      if (!prev || !prev.selectedUnitId || prev.outcome !== 'ongoing') return prev;
      const next = setUnitStance(prev, prev.selectedUnitId, stance);
      if (next !== prev) {
        audioEngine.playPageTurn();
      }
      return next;
    });
  }, []);

  const handleUseInventoryItem = useCallback(
    (itemId: InventoryItemId) => {
      setBattle((prev) => {
        if (!prev || !prev.selectedUnitId || prev.outcome !== 'ongoing') return prev;
        const res = useInventoryItem(prev, prev.selectedUnitId, itemId);
        if (res.ok) {
          if (itemId === 'medkit') {
            audioEngine.playRepair();
            window.setTimeout(() => awardTrophies(['trophy_field_medic']), 0);
          } else {
            audioEngine.playStamp();
          }
        }
        return res.state;
      });
    },
    [awardTrophies],
  );

  const handleAttackObstacle = useCallback(
    (obstacleId: string) => {
      setBattle((prev) => {
        if (!prev || !prev.selectedUnitId || prev.outcome !== 'ongoing') return prev;
        const active = prev.units.find((u) => u.id === prev.selectedUnitId && u.alive);
        if (!active || active.hasFiredThisAction) return prev;
        const res = attackObstacle(prev, active.id, obstacleId, prev.weaponMode);
        if (res.state !== prev) {
          audioEngine.playGunshot(res.exploded || active.isTank);
          if (res.state.activeShout && res.state.activeShout.id !== prev.activeShout?.id) {
            audioEngine.playBattleShoutAccent(res.state.activeShout.faction === 'ardenna');
          }
          if (res.state.outcome !== 'ongoing' && prev.outcome === 'ongoing') {
            finalizeOutcomeIfEnded(res.state);
          }
        }
        return res.state;
      });
    },
    [finalizeOutcomeIfEnded],
  );

  const handleApplyOrder = useCallback((orderId: string) => {
    setBattle((prev) => {
      if (!prev) return prev;
      const next = applyCommanderOrder(prev, orderId, campaignRef.current.base.facilities.training);
      if (next !== prev) audioEngine.playPotentialChime();
      return next;
    });
  }, []);

  const handleReturnToCommand = useCallback(() => {
    audioEngine.playPageTurn();
    setBattle((prev) => (prev ? returnToCommandMode(prev) : prev));
  }, []);

  const handleCancelTarget = useCallback(() => {
    audioEngine.playPageTurn();
    setBattle((prev) =>
      prev && prev.phase === 'player_target'
        ? { ...prev, phase: 'player_action', targetUnitId: null }
        : prev,
    );
  }, []);

  const handleEndTurn = useCallback(() => {
    audioEngine.playStamp();
    setBattle((prev) => {
      if (!prev) return prev;
      const next = startEnemyPhase(prev);
      if (next.outcome !== 'ongoing' && prev.outcome === 'ongoing') {
        finalizeOutcomeIfEnded(next);
      }
      return next;
    });
  }, [finalizeOutcomeIfEnded]);

  // Decay visual timers (hitFlash, recoil, KO dissolve) with wall-clock elapsed time
  useEffect(() => {
    if (screen !== 'playing') return;
    let lastTickMs = performance.now();
    const id = window.setInterval(() => {
      const nowMs = performance.now();
      const dtSec = Math.min(0.125, Math.max(0.004, (nowMs - lastTickMs) / 1000));
      lastTickMs = nowMs;
      setBattle((prev) => {
        if (!prev) return prev;
        let changed = false;
        const units = prev.units.map((u) => {
          if (u.hitFlashTimer > 0 || u.recoilTimer > 0 || (!u.alive && u.koTimer > 0)) {
            changed = true;
            return {
              ...u,
              hitFlashTimer: Math.max(0, u.hitFlashTimer - dtSec),
              recoilTimer: Math.max(0, u.recoilTimer - dtSec),
              koTimer: !u.alive ? Math.max(0, u.koTimer - dtSec * 2) : u.koTimer,
            };
          }
          return u;
        });
        return changed ? { ...prev, units } : prev;
      });
    }, 50);
    return () => window.clearInterval(id);
  }, [screen]);

  // Enemy AI Phase step runner (realistic paced turn execution)
  useEffect(() => {
    if (screen !== 'playing' || !battle || battle.phase !== 'enemy_turn' || battle.outcome !== 'ongoing') {
      return;
    }
    const timer = window.setTimeout(() => {
      setBattle((prev) => {
        if (!prev || prev.phase !== 'enemy_turn' || prev.outcome !== 'ongoing') return prev;
        const beforeEffects = prev.effects.length;
        const next = executeEnemyActionStep(prev);
        if (next.effects.length > beforeEffects) {
          audioEngine.playGunshot(false);
        }
        if (next.activeShout && next.activeShout.id !== prev.activeShout?.id) {
          audioEngine.playBattleShoutAccent(next.activeShout.faction === 'ardenna');
        }
        if (next.outcome !== 'ongoing' && prev.outcome === 'ongoing') {
          finalizeOutcomeIfEnded(next);
        }
        return next;
      });
    }, 680);
    return () => window.clearTimeout(timer);
  }, [screen, battle, finalizeOutcomeIfEnded]);

  // Global Gameplay Keyboard Shortcuts (F5/F9 Quick Save/Load, F8 Cheats, Pause, Mute, Target/Fire, Tab, 1-6 Squad)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      const isTypingTarget =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        Boolean(target?.isContentEditable);

      if (e.code === 'F8') {
        e.preventDefault();
        if (screen !== 'demo') {
          audioEngine.playPageTurn();
          setCheatModalOpen((open) => !open);
        }
        return;
      }

      if (isTypingTarget) {
        if (e.code === 'Escape' && cheatModalOpen) {
          e.preventDefault();
          setCheatModalOpen(false);
        }
        return;
      }

      if (e.code === 'F5') {
        e.preventDefault();
        if (screen !== 'title') {
          handleSaveSlot('quick');
        }
        return;
      }
      if (e.code === 'F9') {
        e.preventDefault();
        handleLoadSlot('quick');
        return;
      }
      if (e.code === 'F7') {
        e.preventDefault();
        if (screen === 'playing' || screen === 'paused') {
          handleToggleDebugColliders();
        }
        return;
      }
      if (e.code === 'KeyN') {
        handleToggleMute();
        return;
      }
      if (e.code === 'KeyM') {
        if (
          screen === 'playing' &&
          battleRef.current &&
          battleRef.current.outcome === 'ongoing' &&
          !saveModalOpen &&
          !briefingOpen &&
          !cheatModalOpen
        ) {
          e.preventDefault();
          handleToggleTacticalMap();
        } else {
          handleToggleMute();
        }
        return;
      }

      if (saveModalOpen || briefingOpen || cheatModalOpen) {
        if (e.code === 'Escape') {
          e.preventDefault();
          setSaveModalOpen(false);
          setBriefingOpen(false);
          setCheatModalOpen(false);
        }
        return;
      }

      if (tacticalMapOpen) {
        if (e.code === 'Escape') {
          e.preventDefault();
          setTacticalMapOpen(false);
        }
        return;
      }

      if (screen === 'playing' && introFlyoverActive && !briefingOpen) {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
          e.preventDefault();
          handleSkipIntroFlyover();
        }
        return;
      }

      if (screen === 'playing' || screen === 'paused') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          setScreen((cur) => (cur === 'playing' ? 'paused' : 'playing'));
          return;
        }
      }

      if (screen !== 'playing' || !battleRef.current || battleRef.current.outcome !== 'ongoing') {
        return;
      }
      if (e.code === 'KeyV') {
        e.preventDefault();
        setCameraStyle((cur) =>
          cur === 'blitz' ? 'overview' : cur === 'overview' ? 'free' : 'blitz',
        );
        return;
      }
      if (e.code === 'KeyX') {
        e.preventDefault();
        handleToggleShoulder();
        return;
      }
      // While in Free-Roam camera mode, let WASD/E/Q/Space fly camera without triggering combat keys
      if (cameraStyle === 'free') {
        return;
      }
      const b = battleRef.current;

      if (b.phase === 'player_command') {
        const digitMatch = e.code.match(/^Digit([1-6])$/);
        if (digitMatch) {
          const idx = Number(digitMatch[1]) - 1;
          const friendlies = b.units.filter((u) => u.faction === 'ardenna');
          const chosen = friendlies[idx];
          if (chosen && chosen.alive) handleSelectUnit(chosen.id);
        }
      } else if (b.phase === 'player_action') {
        if (e.code === 'Space') {
          e.preventDefault();
          handleEnterTargetMode('primary');
        } else if (e.code === 'KeyE') {
          e.preventDefault();
          handleEnterTargetMode('secondary');
        } else if (e.code === 'KeyF') {
          e.preventDefault();
          handleClimbLadder();
        } else if (e.code === 'KeyG') {
          e.preventDefault();
          handleBuildingAction('exit');
        } else if (e.code === 'KeyB') {
          e.preventDefault();
          handleBuildCover();
        } else if (e.code === 'KeyC') {
          e.preventDefault();
          const active = b.units.find((u) => u.id === b.selectedUnitId && u.alive && !u.isTank);
          if (active) {
            const nextStance: UnitStance =
              active.stance === 'standing'
                ? 'crouching'
                : active.stance === 'crouching'
                  ? 'prone'
                  : 'standing';
            handleSetStance(nextStance);
          }
        } else if (e.code === 'Tab') {
          e.preventDefault();
          handleReturnToCommand();
        }
      } else if (b.phase === 'player_target') {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          handleFire();
        } else if (e.code === 'KeyE') {
          e.preventDefault();
          handleToggleWeaponMode();
        } else if (e.code === 'Tab') {
          e.preventDefault();
          handleCancelTarget();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    cameraStyle,
    saveModalOpen,
    cheatModalOpen,
    briefingOpen,
    introFlyoverActive,
    tacticalMapOpen,
    handleSaveSlot,
    handleLoadSlot,
    handleToggleMute,
    handleToggleTacticalMap,
    handleToggleShoulder,
    handleSkipIntroFlyover,
    handleSelectUnit,
    handleEnterTargetMode,
    handleClimbLadder,
    handleBuildingAction,
    handleBuildCover,
    handleSetStance,
    handleReturnToCommand,
    handleCancelTarget,
    handleFire,
    handleToggleWeaponMode,
    handleToggleDebugColliders,
  ]);

  const handleContinueAfterVictory = useCallback(() => {
    const mIdx = resultSnapshot?.missionIndex ?? battle?.missionIndex ?? 0;
    const postScene = getStorySceneForMission(mIdx, 'post');
    setResultSnapshot(null);
    setBattle(null);
    if (postScene) {
      setActiveStory(postScene);
      setScreen('story');
    } else {
      setHubTab('map');
      setScreen('hub');
    }
  }, [resultSnapshot, battle]);

  const hasAnySaveSlot = SAVE_SLOT_IDS.some((id) => Boolean(saveSlots[id]));

  const saveContextLabel =
    screen === 'playing' || screen === 'paused'
      ? battle
        ? t('saveCtxBattle', {
            chapter: tx(battle.chapterCode),
            title: tx(battle.missionTitle),
            turn: battle.turn,
          })
        : t('saveCtxOperation')
      : screen === 'hub'
        ? t('saveCtxHub', { done: campaign.completedMissions.length, total: MISSIONS.length })
        : t('saveCtxTitle');

  if (inspectStudio) {
    return (
      <Suspense fallback={<div className="h-screen w-screen bg-[#eae2d1]" />}>
        <CharacterInspector3D />
      </Suspense>
    );
  }

  return (
    <div className="w-full h-full overflow-hidden relative">
      {/* Celebratory Trophy Unlock Pop-ups */}
      <TrophyToast trophies={trophyQueue} onDismiss={dismissTrophy} />

      {/* Quick Save / Load Confirmation Banner */}
      {statusBanner && (
        <div
          role="status"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[95] bg-[#191410] border-2 border-[#DFB86B] text-[#FAF2E1] px-5 py-2 text-xs font-bold uppercase tracking-[0.14em] shadow-2xl pointer-events-none"
        >
          {statusBanner}
        </div>
      )}

      <Suspense
        fallback={
          <div className="w-full h-full flex items-center justify-center bg-[#181E28] text-[#DFB970] font-display text-lg tracking-[0.2em] uppercase">
            <span>{t('gameSubtitleRibbon')}</span>
          </div>
        }
      >
      {screen === 'title' && (
        <TitleScreen
          hasSavedCampaign={savedExists && campaign.totalVictories > 0}
          hasAnySaveSlot={hasAnySaveSlot}
          difficulty={campaign.difficulty ?? 'normal'}
          onChangeDifficulty={handleChangeDifficulty}
          muted={muted}
          onToggleMute={handleToggleMute}
          onStartNew={handleStartNew}
          onContinue={handleContinue}
          onOpenHub={() => {
            audioEngine.unlock();
            audioEngine.playPageTurn();
            setHubTab('map');
            setScreen('hub');
          }}
          onLaunchTankMission={() => handleLaunchMission(SCHWARZWALD_MISSION_INDEX, true)}
          onOpenSaves={() => {
            audioEngine.unlock();
            audioEngine.playPageTurn();
            setSaveSlots(loadAllSaveSlots());
            setSaveModalOpen(true);
          }}
        />
      )}

      {screen === 'hub' && (
        <CampaignHub
          campaign={campaign}
          activeTab={hubTab}
          muted={muted}
          onChangeTab={(tab) => {
            audioEngine.playPageTurn();
            setHubTab(tab);
          }}
          onChangeDifficulty={handleChangeDifficulty}
          onToggleMute={handleToggleMute}
          onOpenSaveLoad={() => {
            audioEngine.playPageTurn();
            setSaveSlots(loadAllSaveSlots());
            setSaveModalOpen(true);
          }}
          onOpenCheats={() => {
            audioEngine.playPageTurn();
            setCheatModalOpen(true);
          }}
          onLaunchMission={handleLaunchMission}
          onUpgradeFacility={handleUpgradeFacility}
          onSelectPolicy={handleSelectPolicy}
          onLevelUpCharacter={handleLevelUpCharacter}
          onEquipOrBuyWeapon={handleEquipOrBuyWeapon}
          onEquipTankSkin={handleEquipTankSkin}
          onEquipTankEmblem={handleEquipTankEmblem}
          onPurchaseOrEquipTankPart={handlePurchaseOrEquipTankPart}
          onEquipCharacterSkin={handleEquipCharacterSkin}
          onReturnToTitle={() => {
            audioEngine.playPageTurn();
            setScreen('title');
          }}
        />
      )}

      {screen === 'story' && activeStory && activeStory.timing === 'pre' && (
        <MangaBriefing
          scene={activeStory}
          missionTheme={getMissionByIndex(activeStory.missionIndex)?.theme}
          tacticalMapImage={getMissionByIndex(activeStory.missionIndex)?.tacticalMapImage}
          onApplyChoice={handleApplyStoryChoice}
          onComplete={handleCompleteStory}
        />
      )}

      {screen === 'story' && activeStory && activeStory.timing === 'post' && (
        <StoryCutscene
          scene={activeStory}
          onApplyChoice={handleApplyStoryChoice}
          onComplete={handleCompleteStory}
        />
      )}

      {screen === 'demo' && demoBattle && (
        <div
          data-testid="demo-attract-screen"
          className="relative w-full h-full overflow-hidden bg-[#181E28] select-none cursor-pointer"
        >
          <TacticalScene3D
            battle={demoBattle}
            locale={locale}
            paused={false}
            cameraStyle="overview"
            graphicsQuality={graphicsQuality}
            graphicsSettings={graphicsSettings}
            renderEffects={renderEffects}
            timeOfDay={timeOfDay}
            demoMode={true}
            onSelectUnit={() => {}}
            onMoveInput={() => {}}
            onSelectTarget={() => {}}
            onFireAtTarget={() => {}}
          />
          <div className="pointer-events-none fixed top-4 left-4 z-30 bg-[#17130F]/92 border-2 border-[#DFB970] px-5 py-2 text-left shadow-2xl">
            <div className="text-[11px] font-mono-tabular uppercase tracking-[0.2em] text-[#DFB970]">
              {t('titleDemoOverlay', { chapter: tx(demoBattle.chapterCode) })}
            </div>
            <div className="font-display text-lg font-bold text-[#FAF2DF] mt-0.5">
              {tx(demoBattle.missionTitle)}
            </div>
          </div>
          <div className="pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2 z-30 bg-[#17130F]/92 border border-[#DFB970]/75 px-6 py-2 text-xs font-semibold tracking-wide text-[#F6EBD2] shadow-xl">
            {t('titleDemoExit')}
          </div>
        </div>
      )}

      {(screen === 'playing' || screen === 'paused' || screen === 'gameover') && battle && (
        <div className="relative w-full h-full">
          <TacticalScene3D
            battle={battle}
            locale={locale}
            paused={
              screen !== 'playing' ||
              briefingOpen ||
              saveModalOpen ||
              cheatModalOpen ||
              tacticalMapOpen
            }
            cameraStyle={cameraStyle}
            cameraSettings={cameraSettings}
            graphicsQuality={graphicsQuality}
            graphicsSettings={graphicsSettings}
            renderEffects={renderEffects}
            timeOfDay={timeOfDay}
            debugColliders={debugColliders}
            introFlyoverActive={introFlyoverActive && !briefingOpen}
            onSelectUnit={handleSelectUnit}
            onMoveInput={handleMoveInput}
            onSelectTarget={handleSelectTarget}
            onFireAtTarget={(id) => handleFire(id)}
            onAttackObstacle={handleAttackObstacle}
            onInspectEnemy={(id) => setInspectedEnemyId(id)}
            onRoutePreviewChange={setRoutePreview}
            onIntroFlyoverFinish={() => setIntroFlyoverActive(false)}
          />
          <BattleHUD
            battle={battle}
            trainingLevel={campaign.base.facilities.training}
            cameraStyle={cameraStyle}
            cameraSettings={cameraSettings}
            audioSettings={audioSettings}
            introFlyoverActive={introFlyoverActive && !briefingOpen}
            tacticalMapOpen={tacticalMapOpen}
            graphicsQuality={graphicsQuality}
            graphicsSettings={graphicsSettings}
            renderEffects={renderEffects}
            timeOfDay={timeOfDay}
            difficulty={battle.difficulty ?? campaign.difficulty ?? 'normal'}
            debugColliders={debugColliders}
            routePreview={routePreview}
            muted={muted}
            paused={screen === 'paused'}
            hasQuickSave={Boolean(saveSlots.quick)}
            inspectedEnemyId={inspectedEnemyId}
            result={screen === 'gameover' ? resultSnapshot : null}
            onToggleCameraStyle={() =>
              setCameraStyle((cur) =>
                cur === 'blitz' ? 'overview' : cur === 'overview' ? 'free' : 'blitz',
              )
            }
            onChangeCameraSettings={handleChangeCameraSettings}
            onToggleShoulder={handleToggleShoulder}
            onChangeAudioSettings={handleChangeAudioSettings}
            onSkipIntroFlyover={handleSkipIntroFlyover}
            onToggleTacticalMap={handleToggleTacticalMap}
            onChangeGraphicsQuality={handleChangeGraphicsQuality}
            onChangeGraphicsSettings={handleChangeGraphicsSettings}
            onChangeRenderEffects={handleChangeRenderEffects}
            onChangeTimeOfDay={handleChangeTimeOfDay}
            onChangeDifficulty={handleChangeDifficulty}
            onToggleDebugColliders={handleToggleDebugColliders}
            onToggleMute={handleToggleMute}
            onTogglePause={() =>
              setScreen((cur) => (cur === 'playing' ? 'paused' : 'playing'))
            }
            onOpenBriefing={() => {
              audioEngine.playPageTurn();
              setBriefingIsStart(false);
              setBriefingOpen(true);
            }}
            onQuickSave={() => handleSaveSlot('quick')}
            onQuickLoad={() => handleLoadSlot('quick')}
            onOpenSaveLoad={() => {
              audioEngine.playPageTurn();
              setSaveSlots(loadAllSaveSlots());
              setSaveModalOpen(true);
            }}
            onOpenCheats={() => {
              audioEngine.playPageTurn();
              setCheatModalOpen(true);
            }}
            onInspectEnemy={(id) => setInspectedEnemyId(id)}
            onSelectUnit={handleSelectUnit}
            onReturnToCommand={handleReturnToCommand}
            onCancelTarget={handleCancelTarget}
            onEnterTargetMode={handleEnterTargetMode}
            onToggleWeaponMode={handleToggleWeaponMode}
            onCycleTarget={handleCycleTarget}
            onFire={() => handleFire()}
            onCaptureCamp={handleCaptureCamp}
            onClimbLadder={handleClimbLadder}
            onBuildingAction={handleBuildingAction}
            onBuildCover={handleBuildCover}
            onSetStance={handleSetStance}
            onUseInventoryItem={handleUseInventoryItem}
            onApplyOrder={handleApplyOrder}
            onEndTurn={handleEndTurn}
            onRestartMission={() => {
              setTacticalMapOpen(false);
              setInspectedEnemyId(null);
              launchBattle(battle.missionIndex);
            }}
            onReturnToHub={() => {
              setTacticalMapOpen(false);
              setInspectedEnemyId(null);
              setResultSnapshot(null);
              setBattle(null);
              setBriefingOpen(false);
              setHubTab('map');
              setScreen('hub');
            }}
            onReturnToTitle={() => {
              setTacticalMapOpen(false);
              setInspectedEnemyId(null);
              setResultSnapshot(null);
              setBattle(null);
              setBriefingOpen(false);
              setScreen('title');
            }}
            onContinueAfterVictory={handleContinueAfterVictory}
          />

          {tacticalMapOpen && screen === 'playing' && (
            <TacticalMap2D
              battle={battle}
              onSelectUnit={(unitId) => {
                handleSelectUnit(unitId);
                setCameraStyle('blitz');
                setTacticalMapOpen(false);
              }}
              onClose={() => setTacticalMapOpen(false)}
            />
          )}

          {briefingOpen && (
            <MissionBriefingModal
              battle={battle}
              isStartOfMission={briefingIsStart}
              onStart={() => {
                audioEngine.playStamp();
                setBriefingOpen(false);
              }}
            />
          )}
        </div>
      )}

      {saveModalOpen && (
        <SaveLoadModal
          slots={saveSlots}
          canSave={screen !== 'title'}
          contextLabel={saveContextLabel}
          onSaveSlot={handleSaveSlot}
          onLoadSlot={handleLoadSlot}
          onDeleteSlot={handleDeleteSlot}
          onClose={() => setSaveModalOpen(false)}
        />
      )}

      <CheatModal
        open={cheatModalOpen}
        cheats={normalizeCheats(campaign.cheats)}
        inBattle={Boolean(
          battle && battle.outcome === 'ongoing' && (screen === 'playing' || screen === 'paused'),
        )}
        onClose={() => setCheatModalOpen(false)}
        onSetEnabled={handleSetCheatsEnabled}
        onToggleFlag={handleToggleCheatFlag}
        onEnableAllFlags={handleEnableAllCheats}
        onDisableAllFlags={handleDisableAllCheats}
        onGrantResources={handleCheatResources}
        onUnlockAll={handleCheatUnlockAll}
        onMaxSquadRank={handleCheatMaxRank}
        onBattleRefill={handleCheatBattleRefill}
        onBattleInstantVictory={handleCheatInstantVictory}
        onSubmitCode={handleSubmitCheatCode}
      />
      </Suspense>
    </div>
  );
}
