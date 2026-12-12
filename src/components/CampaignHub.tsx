import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpCircle,
  Award,
  BookOpen,
  Building2,
  Check,
  FolderOpen,
  Lock,
  Map as MapIcon,
  Palette,
  Shield,
  Sparkles,
  Swords,
  Terminal,
  Users,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import {
  BASE_FACILITIES,
  BASE_POLICIES,
  CHARACTER_SKINS,
  FACTION_CRESTS,
  LORE_ENTRIES,
  MISSIONS,
  SCHWARZWALD_MISSION_INDEX,
  SCHWARZWALD_TACTICAL_MAP_IMAGE,
  SCHWARZWALD_TANK_MISSION,
  TANK_EMBLEMS,
  TANK_PARTS,
  TANK_SKINS,
  TROPHIES,
  WEAPONS,
  getCharacterSkinById,
  getMissionByIndex,
  getTankEmblemById,
  getTankPartById,
  getTankSkinById,
  getWeaponById,
} from '../game/data';
import {
  ACCURACY_PER_LEVEL,
  AP_PER_LEVEL,
  MAX_CHARACTER_LEVEL,
  getLevelUpCost,
  getTankCustomBonuses,
  isStoryCosmeticUnlocked,
} from '../game/engine';
import { formatSaveTimestamp } from '../game/saves';
import type {
  BaseFacilityId,
  BasePolicyId,
  CampaignState,
  CharacterSkinId,
  DifficultyId,
  HubTab,
  TankEmblemId,
  TankPartId,
  TankPartSlot,
  TankSkinId,
  TrophyTier,
} from '../game/types';
import { useI18n } from '../i18n/I18nContext';
import { FactionCrest } from './FactionCrest';
import { BaseCampDiorama3D, UnitInspector3D, WarTableMap3D } from './HubDiorama3D';
import { LanguageSwitcher } from './LanguageSwitcher';
import { MedievalWorldMap } from './MedievalWorldMap';

interface CampaignHubProps {
  campaign: CampaignState;
  activeTab: HubTab;
  muted: boolean;
  onChangeTab: (tab: HubTab) => void;
  onChangeDifficulty?: (difficulty: DifficultyId) => void;
  onToggleMute: () => void;
  onOpenSaveLoad: () => void;
  onOpenCheats: () => void;
  onLaunchMission: (missionIndex: number, includeStory: boolean) => void;
  onUpgradeFacility: (facilityId: BaseFacilityId) => void;
  onSelectPolicy: (policyId: BasePolicyId) => void;
  onLevelUpCharacter: (characterId: string) => void;
  onEquipOrBuyWeapon: (characterId: string, weaponId: string) => void;
  onEquipTankSkin: (skinId: TankSkinId) => void;
  onEquipTankEmblem: (emblemId: TankEmblemId) => void;
  onPurchaseOrEquipTankPart: (partId: TankPartId) => void;
  onEquipCharacterSkin: (characterId: string, skinId: CharacterSkinId) => void;
  onReturnToTitle: () => void;
}

const TROPHY_TIER_STYLE: Record<TrophyTier, string> = {
  bronze: 'border-[#B87643] text-[#7D4B24] bg-[#F3E2D2]',
  silver: 'border-[#7E92A8] text-[#2F465E] bg-[#E3ECF5]',
  gold: 'border-[#C99B3B] text-[#78530E] bg-[#F7E9C4]',
  aether: 'border-[#2D94B8] text-[#0E5470] bg-[#D9F2FA]',
};

export function CampaignHub({
  campaign,
  activeTab,
  muted,
  onChangeTab,
  onChangeDifficulty,
  onToggleMute,
  onOpenSaveLoad,
  onOpenCheats,
  onLaunchMission,
  onUpgradeFacility,
  onSelectPolicy,
  onLevelUpCharacter,
  onEquipOrBuyWeapon,
  onEquipTankSkin,
  onEquipTankEmblem,
  onPurchaseOrEquipTankPart,
  onEquipCharacterSkin,
  onReturnToTitle,
}: CampaignHubProps) {
  const { locale, t, tx } = useI18n();
  const L = (ru: string, en: string, uk: string) => (locale === 'en' ? en : locale === 'uk' ? uk : ru);
  const trophyTierLabel = (tier: TrophyTier) =>
    tier === 'bronze'
      ? t('trophyTierBronze')
      : tier === 'silver'
        ? t('trophyTierSilver')
        : tier === 'gold'
          ? t('trophyTierGold')
          : t('trophyTierAether');

  const [selectedMissionIdx, setSelectedMissionIdx] = useState(
    Math.min(campaign.highestUnlockedMission, MISSIONS.length - 1),
  );
  const [mapViewMode, setMapViewMode] = useState<'medieval' | '3d'>('medieval');
  const [selectedCharId, setSelectedCharId] = useState(campaign.roster[0].id);
  const [loreCategory, setLoreCategory] = useState<'all' | 'nations' | 'politics' | 'technology' | 'chronicle'>('all');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const squadDetailRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (squadDetailRef.current) {
      squadDetailRef.current.scrollTop = 0;
    }
  }, [selectedCharId]);

  const selectedMission = getMissionByIndex(selectedMissionIdx);
  const isMissionUnlocked =
    Boolean(selectedMission.isSpecialMission) ||
    selectedMissionIdx <= campaign.highestUnlockedMission;
  const selectedChar =
    campaign.roster.find((c) => c.id === selectedCharId) ?? campaign.roster[0];
  const charWeapons = WEAPONS.filter((w) => w.unitClass === selectedChar.unitClass);
  const levelCost = getLevelUpCost(selectedChar.level, campaign.base.facilities.training);
  const tankBonuses = selectedChar.isTank
    ? getTankCustomBonuses(campaign.tankCustomization)
    : null;
  const completedCount = campaign.completedMissions.length;

  const flashFeedback = (msg: string) => {
    setFeedbackMsg(msg);
    window.setTimeout(() => setFeedbackMsg((cur) => (cur === msg ? null : cur)), 2600);
  };

  return (
    <div
      data-testid="campaign-hub"
      className="w-full h-full parchment-dark flex flex-col overflow-hidden text-[#211C17]"
    >
      {/* Top Book Chronicle Binding Bar (Compact, single-row, world-matched) */}
      <header className="shrink-0 bg-[#1B1713] border-b border-[#B38234]/40 px-4 md:px-6 py-3 flex items-center justify-between gap-3 text-[#F3EBD8]">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onReturnToTitle}
            className="font-display text-lg md:text-xl font-bold text-[#F3EBD8] hover:text-[#DFB970] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t('gameTitleMain')}
          </button>
          <span className="text-[#B38234]/60" aria-hidden="true">
            ·
          </span>
          {/* Book Mode Chapter Tabs */}
          <nav role="tablist" aria-label={t('hubNavLabel')} className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: 'map', label: t('tabMap'), icon: MapIcon },
                { id: 'base', label: t('tabBase'), icon: Building2 },
                { id: 'squad', label: t('tabSquad'), icon: Users },
                {
                  id: 'trophies',
                  label: t('tabTrophies', {
                    unlocked: (campaign.unlockedTrophies ?? []).length,
                    total: TROPHIES.length,
                  }),
                  icon: Award,
                },
                { id: 'lore', label: t('tabLore'), icon: BookOpen },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => onChangeTab(tab.id)}
                  className={`px-2.5 md:px-3 py-1.5 text-xs md:text-sm font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                    active
                      ? 'bg-[#F2E9D5] text-[#1C3F60] border-[#D9B166] font-semibold'
                      : 'bg-transparent text-[#D6CBB4] border-transparent hover:text-[#F8F1E1] hover:border-[#D9B166]/35'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Live Treasury, Save/Load, Language & Audio Strip */}
        <div className="flex items-center gap-2 text-xs font-mono-tabular shrink-0">
          <div className="hidden 2xl:flex items-center gap-2.5 text-[#E6DAC0]">
            <span>
              <strong className="text-[#E4BA66]">{campaign.base.dct}</strong> DCT
            </span>
            <span aria-hidden="true" className="text-[#8C7B63]">
              /
            </span>
            <span>
              <strong className="text-[#77C8F5]">{campaign.base.aet}</strong> {t('resAether')}
            </span>
            <span aria-hidden="true" className="text-[#8C7B63]">
              /
            </span>
            <span>
              <strong className="text-[#9FD68E]">{campaign.base.exp}</strong> EXP
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenSaveLoad}
            title={t('titleSavesTooltip')}
            className="h-8 px-2.5 flex items-center gap-1.5 border border-[#D4B475]/55 text-[#F2E9D5] hover:bg-[#2B241D] cursor-pointer text-xs font-sans font-medium"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#DFB970]" />
            <span className="hidden sm:inline">{t('btnSaves')}</span>
          </button>

          <button
            type="button"
            data-testid="hub-cheats-btn"
            onClick={onOpenCheats}
            title={t('titleCheatsTooltip')}
            className={`h-8 px-2.5 flex items-center gap-1.5 border cursor-pointer text-xs font-sans font-semibold transition-colors ${
              campaign.cheats?.enabled
                ? 'bg-[#D4A14A] text-[#1A140C] border-[#F3D289] hover:bg-[#E2B25F]'
                : 'border-[#D4B475]/55 text-[#F2E9D5] hover:bg-[#2B241D]'
            }`}
          >
            <Terminal className={`w-3.5 h-3.5 ${campaign.cheats?.enabled ? 'text-[#1A140C]' : 'text-[#DFB970]'}`} />
            <span className="hidden sm:inline">
              {campaign.cheats?.enabled ? t('btnCheatsOn') : t('btnCheats')}
            </span>
          </button>

          <LanguageSwitcher compact />

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? t('muteEnable') : t('muteDisable')}
            className="w-8 h-8 flex items-center justify-center border border-[#D4B475]/40 text-[#F2E9D5] hover:bg-[#2B241D] cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Open Archival Book Spread */}
      <main className="flex-1 overflow-hidden p-4 md:p-6">
        <div className="w-full h-full max-w-[1380px] mx-auto parchment-surface border-2 border-[#7E6338] shadow-2xl flex flex-col overflow-hidden relative">
          {feedbackMsg && (
            <div
              role="status"
              className="absolute top-3 right-4 z-30 bg-[#1C3F60] text-[#F8F1E1] border border-[#DFB970] px-4 py-1.5 text-xs font-medium shadow-md"
            >
              {feedbackMsg}
            </div>
          )}

          {/* TAB 1: GEOPOLITICAL CAMPAIGN MAP & OPERATIONS */}
          {activeTab === 'map' && (
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
              {/* Left 7 cols: Medieval Geopolitical Map of Continent Valdoria (+ 3D War Table Toggle) */}
              <div className="lg:col-span-7 border-b lg:border-b-0 lg:border-r border-[#8A7048]/35 p-5 flex flex-col overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#1F1A15]">
                      {t('atlasTitle')}
                    </h2>
                    <p className="text-xs text-[#615545]">
                      {t('atlasSubtitle')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex border border-[#8A7048]/55 bg-[#E6DAC0] text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setMapViewMode('medieval')}
                        className={`px-2.5 py-1 cursor-pointer transition-colors ${
                          mapViewMode === 'medieval'
                            ? 'bg-[#1C3F60] text-[#F8F1E1]'
                            : 'text-[#3A3024] hover:bg-[#DBD0B4]'
                        }`}
                      >
                        {t('viewWorldMap')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setMapViewMode('3d')}
                        className={`px-2.5 py-1 cursor-pointer transition-colors ${
                          mapViewMode === '3d'
                            ? 'bg-[#1C3F60] text-[#F8F1E1]'
                            : 'text-[#3A3024] hover:bg-[#DBD0B4]'
                        }`}
                      >
                        {t('view3dTable')}
                      </button>
                    </div>
                    <span className="text-xs font-mono-tabular text-[#1C3F60] font-semibold">
                      {t('victoriesCount', { done: campaign.completedMissions.length, total: MISSIONS.length })}
                    </span>
                  </div>
                </div>

                <div className="flex-1 relative border border-[#8A7048]/55 bg-[#211B15] overflow-hidden min-h-[300px]">
                  {mapViewMode === 'medieval' ? (
                    <MedievalWorldMap
                      campaign={campaign}
                      selectedMissionIdx={selectedMissionIdx}
                      onSelectMission={setSelectedMissionIdx}
                    />
                  ) : (
                    <>
                      <WarTableMap3D
                        campaign={campaign}
                        selectedMissionIdx={selectedMissionIdx}
                        onSelectMission={setSelectedMissionIdx}
                      />
                      <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-1.5 bg-[#15120E]/88 border border-[#569EDB]/60 px-2 py-1 text-[10px] text-[#E6F1FC]">
                        <FactionCrest nation="federation" size={20} />
                        <span className="font-semibold">{tx('Атлантическая Федерация')}</span>
                      </div>
                      <div className="pointer-events-none absolute bottom-2.5 left-2.5 flex items-center gap-1.5 bg-[#15120E]/88 border border-[#6EB5F0]/70 px-2 py-1 text-[10px] text-[#E6F1FC]">
                        <FactionCrest nation="ardenna" size={22} />
                        <span className="font-semibold">{tx('Княжество Арденна')}</span>
                      </div>
                      <div className="pointer-events-none absolute top-2.5 right-2.5 flex items-center gap-1.5 bg-[#1C1111]/90 border border-[#D95A52]/70 px-2 py-1 text-[10px] text-[#FCE6E4]">
                        <span className="font-semibold">{tx('Империя Кронос')}</span>
                        <FactionCrest nation="imperial" size={22} />
                      </div>
                    </>
                  )}
                </div>

                {/* 12-Chapter selector grid (6 x 2) */}
                <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-6 gap-1.5">
                  {MISSIONS.map((m) => {
                    const unlocked = m.index <= campaign.highestUnlockedMission;
                    const active = selectedMissionIdx === m.index;
                    const rank = campaign.bestRanks[m.index];
                    const isUrban =
                      m.theme === 'brul_city' ||
                      m.theme === 'osthaven_urban' ||
                      m.theme === 'eisengrad_capital';
                    const isNaval = m.theme === 'naval_dreadnought';
                    const isAirship = m.theme === 'sky_airship';
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedMissionIdx(m.index)}
                        className={`px-2 py-1.5 text-left border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1C3F60] text-[#F7F0DF] border-[#1C3F60]'
                            : unlocked
                              ? 'bg-[#E8DCC2] text-[#211C17] border-[#8A7048]/45 hover:bg-[#DFD0B0]'
                              : 'bg-[#E2D8C4]/60 text-[#7A6F5E] border-[#8A7048]/25'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono-tabular">
                          <span className="truncate">{tx(m.chapterCode)}</span>
                          {!unlocked ? (
                            <Lock className="w-2.5 h-2.5 shrink-0" />
                          ) : rank ? (
                            <span className="font-bold text-[#E6B85C]">{rank}</span>
                          ) : isNaval ? (
                            <span className={`text-[9px] font-bold uppercase ${active ? 'text-[#89D8FF]' : 'text-[#185B8C]'}`}>
                              {t('tagSea')}
                            </span>
                          ) : isAirship ? (
                            <span className={`text-[9px] font-bold uppercase ${active ? 'text-[#FFE08A]' : 'text-[#8C5B14]'}`}>
                              {t('tagSky')}
                            </span>
                          ) : isUrban ? (
                            <span className={`text-[9px] font-bold uppercase ${active ? 'text-[#F0CB74]' : 'text-[#8F2524]'}`}>
                              {t('tagCity')}
                            </span>
                          ) : null}
                        </div>
                        <div className="text-[11px] font-semibold truncate mt-0.5">{tx(m.title)}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Always-Unlocked Special Tank-Only Operation Card (Sector 7: Battle for Schwarzwald) */}
                <div
                  data-testid="hub-tank-mission-card"
                  className={`mt-2.5 border-2 transition-colors flex items-center justify-between gap-3 p-2 ${
                    selectedMissionIdx === SCHWARZWALD_MISSION_INDEX
                      ? 'bg-[#1C3F60] text-[#F7F0DF] border-[#DFB970]'
                      : 'bg-[#211B15] text-[#F4EBD6] border-[#B38234]/75 hover:border-[#DFB970]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedMissionIdx(SCHWARZWALD_MISSION_INDEX)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <img
                      src={SCHWARZWALD_TACTICAL_MAP_IMAGE}
                      alt={tx(SCHWARZWALD_TANK_MISSION.title)}
                      data-testid="hub-tank-map-thumb"
                      referrerPolicy="no-referrer"
                      className="w-24 h-14 object-cover border border-[#DFB970]/70 shrink-0 bg-[#15120E]"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[10px] font-mono-tabular uppercase tracking-wider">
                        <span className="text-[#E6BC6A] font-bold">
                          {tx(SCHWARZWALD_TANK_MISSION.chapterCode)}
                        </span>
                        <span className="px-1.5 py-0.2 bg-[#8F2524] text-[#FFF4E6] font-bold">
                          {t('tagTanksOnly')}
                        </span>
                        {campaign.bestRanks[SCHWARZWALD_MISSION_INDEX] && (
                          <span className="text-[#F5D68E] font-bold">
                            {t('rankShort', { rank: campaign.bestRanks[SCHWARZWALD_MISSION_INDEX] })}
                          </span>
                        )}
                      </div>
                      <div className="font-display text-base font-bold leading-tight truncate mt-0.5">
                        {tx(SCHWARZWALD_TANK_MISSION.title)}
                      </div>
                      <div className="text-[11px] text-[#D8CCB4] truncate">
                        {t('schwarzwaldCardDesc')}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    data-testid="hub-launch-tank-mission-btn"
                    onClick={() => onLaunchMission(SCHWARZWALD_MISSION_INDEX, true)}
                    className="px-3.5 py-2 bg-[#8F2524] hover:bg-[#A82E2D] border border-[#DFB970] text-[#FFF8E8] text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                  >
                    {t('btnToBattle')}
                  </button>
                </div>
              </div>

              {/* Right 5 cols: Mission Operational Briefing */}
              <div className="lg:col-span-5 p-6 flex flex-col justify-between overflow-y-auto chronicle-scroll">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#8F2524] tracking-wide">
                    <span>
                      {tx(selectedMission.chapterCode)} · {tx(selectedMission.date)}
                    </span>
                    {selectedMission.isTankOnly && (
                      <span className="px-1.5 py-0.5 bg-[#1C3F60] text-[#F8F1E1] text-[10px] font-mono-tabular font-bold uppercase tracking-wider">
                        {t('tagTanksOnly')}
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-3xl font-bold text-[#1F1A15] mt-1">
                    {tx(selectedMission.title)}
                  </h3>
                  <p className="text-sm text-[#574C3D] mt-1">{tx(selectedMission.subtitle)}</p>

                  {selectedMission.tacticalMapImage && (
                    <div className="mt-3 border-2 border-[#7E6338] bg-[#1A1511] p-1">
                      <img
                        src={selectedMission.tacticalMapImage}
                        alt={tx(selectedMission.title)}
                        referrerPolicy="no-referrer"
                        className="w-full h-36 object-cover"
                      />
                    </div>
                  )}

                  <div className="my-5 border-t border-b border-[#8A7048]/35 py-4 space-y-3 text-sm">
                    <div>
                      <span className="text-xs font-semibold text-[#1C3F60] block">
                        {t('missionObjectiveHeader')}
                      </span>
                      <p className="text-[#211C17] font-medium mt-0.5">
                        {tx(selectedMission.objectiveText)}
                      </p>
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-[#8F2524] block">
                        {t('missionDefeatHeader')}
                      </span>
                      <p className="text-[#4B4135] mt-0.5">{tx(selectedMission.defeatText)}</p>
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-[#5C4B32] block">
                        {t('missionSideSecretsHeader', { region: tx(selectedMission.regionLabel) })}
                      </span>
                      <ul className="mt-1 space-y-1 text-xs text-[#2E271E]">
                        {selectedMission.sideObjectives.map((so) => (
                          <li key={so.id} className="flex items-start justify-between gap-2">
                            <span>• {tx(so.title)}</span>
                            <span className="font-mono-tabular text-[#8A5D18] shrink-0">+{so.rewardDct} DCT</span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#1C3F60] font-medium">
                        <Sparkles className="w-3.5 h-3.5 text-[#B88628]" />
                        <span>
                          {t('missionSecretsInfo', {
                            total: selectedMission.secrets.length,
                            found: selectedMission.secrets.filter((s) =>
                              (campaign.discoveredSecrets ?? []).includes(s.id),
                            ).length,
                          })}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Rewards & Parameters */}
                  <div className="grid grid-cols-3 gap-3 text-center bg-[#E7DAC0] border border-[#8A7048]/35 p-3 font-mono-tabular">
                    <div>
                      <div className="text-[11px] text-[#665947]">{t('rewardDctLabel')}</div>
                      <div className="text-base font-bold text-[#8A5D18]">
                        +{selectedMission.rewardDct}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#665947]">{t('resAether')}</div>
                      <div className="text-base font-bold text-[#1C3F60]">
                        +{selectedMission.rewardAet}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#665947]">{t('rewardExpLabel')}</div>
                      <div className="text-base font-bold text-[#3C6135]">
                        +{selectedMission.rewardExp}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between text-xs text-[#5C5142] font-mono-tabular">
                    <span>{t('baseCpLabel', { cp: selectedMission.baseCp })}</span>
                    <span>{t('parTurnsLabel', { turns: selectedMission.parTurns })}</span>
                    <span>{t('enemiesCountLabel', { count: selectedMission.enemies.length })}</span>
                  </div>

                  {onChangeDifficulty && (
                    <div
                      data-testid="hub-difficulty-selector"
                      className="mt-4 bg-[#E7DAC0] border border-[#8A7048]/45 p-2.5"
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#3D3122] mb-1.5">
                        <span>{t('difficultyLabel')}</span>
                        <span className="font-mono-tabular uppercase text-[#1C3F60]">
                          {(campaign.difficulty ?? 'normal') === 'story'
                            ? t('diffStory')
                            : (campaign.difficulty ?? 'normal') === 'normal'
                              ? t('diffNormal')
                              : (campaign.difficulty ?? 'normal') === 'hard'
                                ? t('diffHard')
                                : t('diffExpert')}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {(['story', 'normal', 'hard', 'expert'] as DifficultyId[]).map((d) => (
                          <button
                            key={d}
                            type="button"
                            data-testid={`hub-diff-${d}`}
                            onClick={() => onChangeDifficulty(d)}
                            className={`py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                              (campaign.difficulty ?? 'normal') === d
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
                      <p className="text-[11px] text-[#574C3D] mt-1.5 leading-snug">
                        {(campaign.difficulty ?? 'normal') === 'story'
                          ? t('diffDescStory')
                          : (campaign.difficulty ?? 'normal') === 'normal'
                            ? t('diffDescNormal')
                            : (campaign.difficulty ?? 'normal') === 'hard'
                              ? t('diffDescHard')
                              : t('diffDescExpert')}
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    disabled={!isMissionUnlocked}
                    onClick={() => onLaunchMission(selectedMission.index, true)}
                    className={`w-full py-3.5 px-5 font-semibold text-sm flex items-center justify-center gap-2 transition-colors border ${
                      isMissionUnlocked
                        ? 'bg-[#1C3F60] hover:bg-[#25527C] text-[#F8F1E1] border-[#DFB970] cursor-pointer'
                        : 'bg-[#C9BEA8] text-[#736857] border-[#9E927C] cursor-not-allowed'
                    }`}
                  >
                    <Swords className="w-4 h-4" />
                    <span>
                      {isMissionUnlocked
                        ? t('btnStartOpManga')
                        : t('btnCompletePrevChapter')}
                    </span>
                  </button>

                  {isMissionUnlocked && (
                    <button
                      type="button"
                      onClick={() => onLaunchMission(selectedMission.index, false)}
                      className="w-full py-2.5 px-4 bg-[#E6DAC0] hover:bg-[#DDD0B2] text-[#211C17] border border-[#7E6338]/60 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      {t('btnStartOpDirect')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: STRATEGIC BASE MANAGEMENT */}
          {activeTab === 'base' && (
            <div className="flex-1 overflow-y-auto chronicle-scroll p-6 space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#8A7048]/35 pb-4">
                <div>
                  <h2 className="font-display text-3xl font-bold text-[#1F1A15]">
                    {t('baseTitle')}
                  </h2>
                  <p className="text-sm text-[#5C5142]">
                    {t('baseSubtitle')}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-4 font-mono-tabular text-sm bg-[#E7DAC0] border border-[#8A7048]/40 px-4 py-2">
                  <span>
                    {t('resDinars')}: <strong className="text-[#8A5D18]">{campaign.base.dct}</strong>
                  </span>
                  <span>
                    {t('resAether')}: <strong className="text-[#1C3F60]">{campaign.base.aet}</strong>
                  </span>
                  <span>
                    {t('baseMorale')} <strong className="text-[#3A6134]">{campaign.base.morale}%</strong>
                  </span>
                  <span>
                    {t('baseInfluence')} <strong>{campaign.base.politicalInfluence}%</strong>
                  </span>
                </div>
              </div>

              {/* Live 3D Evolving Base Camp Diorama */}
              <BaseCampDiorama3D
                facilities={campaign.base.facilities}
                tankCustomization={campaign.tankCustomization}
              />

              {/* 4 Upgradeable Base Facilities */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {BASE_FACILITIES.map((fac) => {
                  const lvl = campaign.base.facilities[fac.id];
                  const isMax = lvl >= 3;
                  const nextCost = isMax ? null : fac.upgradeCosts[lvl - 1];
                  const canAfford =
                    nextCost !== null &&
                    campaign.base.dct >= nextCost.dct &&
                    campaign.base.aet >= nextCost.aet;

                  return (
                    <section
                      key={fac.id}
                      className="bg-[#ECE2CA] border border-[#8A7048]/45 p-5 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="font-display text-2xl font-bold text-[#1F1A15]">
                              {tx(fac.name)}
                            </h3>
                            <p className="text-xs text-[#615545]">{tx(fac.subtitle)}</p>
                          </div>
                          <span className="font-mono-tabular text-xs font-bold text-[#1C3F60] shrink-0">
                            {t('levelOf3', { lvl })}
                          </span>
                        </div>

                        <p className="text-xs text-[#3F362B] leading-relaxed mt-3">
                          {tx(fac.description)}
                        </p>

                        <ul className="mt-3 space-y-1.5 text-xs">
                          {fac.levelEffects.map((eff, idx) => {
                            const unlocked = idx + 1 <= lvl;
                            return (
                              <li
                                key={idx}
                                className={
                                  unlocked
                                    ? 'text-[#1C3F60] font-medium'
                                    : 'text-[#7A6F5E]'
                                }
                              >
                                {unlocked ? '● ' : '○ '}
                                {tx(eff)}
                              </li>
                            );
                          })}
                        </ul>
                      </div>

                      <div className="pt-3 border-t border-[#8A7048]/25 flex items-center justify-between gap-3">
                        {isMax ? (
                          <span className="text-xs font-semibold text-[#3C6135] flex items-center gap-1.5">
                            <Check className="w-4 h-4" /> {t('facilityMaxed')}
                          </span>
                        ) : (
                          <>
                            <span className="text-xs font-mono-tabular text-[#574C3D]">
                              {t('priceLabel')} <strong>{nextCost!.dct} DCT</strong> ·{' '}
                              <strong>{nextCost!.aet} {t('resAether')}</strong>
                            </span>
                            <button
                              type="button"
                              disabled={!canAfford}
                              onClick={() => {
                                onUpgradeFacility(fac.id);
                                flashFeedback(t('feedbackFacilityUpgraded', { name: tx(fac.name), lvl: lvl + 1 }));
                              }}
                              className={`px-4 py-2 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                                canAfford
                                  ? 'bg-[#1C3F60] hover:bg-[#25527C] text-[#F8F1E1] cursor-pointer'
                                  : 'bg-[#CFC4AE] text-[#7A6F5E] cursor-not-allowed'
                              }`}
                            >
                              <ArrowUpCircle className="w-3.5 h-3.5" />
                              <span>{t('btnUpgradeFacility')}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>

              {/* Strategic Base Directives / Policies */}
              <section className="pt-2">
                <h3 className="font-display text-2xl font-bold text-[#1F1A15] mb-1">
                  {t('basePoliciesTitle')}
                </h3>
                <p className="text-xs text-[#615545] mb-3">
                  {t('basePoliciesSubtitle')}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {BASE_POLICIES.map((pol) => {
                    const active = campaign.base.activePolicy === pol.id;
                    return (
                      <button
                        key={pol.id}
                        type="button"
                        onClick={() => {
                          onSelectPolicy(pol.id);
                          flashFeedback(t('feedbackPolicyActive', { name: tx(pol.name) }));
                        }}
                        className={`text-left p-4 border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1C3F60] text-[#F7F0DF] border-[#D9B166]'
                            : 'bg-[#E7DAC0] text-[#211C17] border-[#8A7048]/45 hover:bg-[#DED0B2]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm">{tx(pol.name)}</span>
                          {active && <Check className="w-4 h-4 text-[#E6BE6A] shrink-0" />}
                        </div>
                        <p
                          className={`text-xs font-mono-tabular mt-1.5 ${
                            active ? 'text-[#E8C884]' : 'text-[#1C3F60]'
                          }`}
                        >
                          {tx(pol.effectSummary)}
                        </p>
                        <p
                          className={`text-xs mt-2 leading-relaxed ${
                            active ? 'text-[#DCE4EE]' : 'text-[#574C3D]'
                          }`}
                        >
                          {tx(pol.description)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* TAB 3: SQUAD ROSTER, DEEP BACKSTORIES & PROGRESSION */}
          {activeTab === 'squad' && (
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
              {/* Left 4 cols: Roster List */}
              <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#8A7048]/35 p-4 overflow-y-auto chronicle-scroll space-y-2">
                <div className="flex items-baseline justify-between px-1 pb-2">
                  <h2 className="font-display text-xl font-bold">{t('squadTitle')}</h2>
                  <span className="text-xs font-mono-tabular text-[#3C6135] font-semibold">
                    {t('squadExpLabel', { exp: campaign.base.exp })}
                  </span>
                </div>

                {campaign.roster.map((c) => {
                  const active = c.id === selectedChar.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCharId(c.id)}
                      className={`w-full p-2.5 flex items-center gap-3 border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1C3F60] text-[#F8F1E1] border-[#DFB970]'
                          : 'bg-[#E9DEC6] text-[#211C17] border-[#8A7048]/35 hover:bg-[#E0D2B4]'
                      }`}
                    >
                      <div className="w-12 h-14 shrink-0 border border-[#7E6338]/50 bg-[#1C324A] overflow-hidden flex items-center justify-center">
                        {c.portrait ? (
                          <img
                            src={c.portrait}
                            alt={tx(c.name)}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                        ) : c.isTank ? (
                          <svg viewBox="0 0 48 56" className="w-full h-full p-1" aria-hidden="true">
                            <rect x="6" y="19" width="32" height="18" rx="3" fill="#2B5987" stroke="#E8F3FC" strokeWidth="1.5" />
                            <rect x="14" y="23" width="14" height="10" rx="2" fill="#3B72A8" stroke="#E8F3FC" strokeWidth="1.2" />
                            <rect x="28" y="26.5" width="15" height="3" fill="#E8F3FC" />
                            <rect x="4" y="24" width="4" height="8" fill="#63D2FF" />
                          </svg>
                        ) : (
                          <svg viewBox="0 0 48 56" className="w-full h-full p-1.5" aria-hidden="true">
                            <circle cx="24" cy="28" r="14" fill="none" stroke="#D4E8FA" strokeWidth="1.6" />
                            <path d="M16,36 L32,20 M18,22 L30,34" stroke="#E6BE6A" strokeWidth="2.6" strokeLinecap="round" />
                            <circle cx="24" cy="28" r="4" fill="#1C324A" stroke="#E6BE6A" strokeWidth="1.5" />
                          </svg>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm truncate">{tx(c.name)}</span>
                          <span
                            className={`text-xs font-mono-tabular shrink-0 ${
                              active ? 'text-[#E6BE6A]' : 'text-[#1C3F60]'
                            }`}
                          >
                            {t('rankOfMax', { lvl: c.level, max: MAX_CHARACTER_LEVEL })}
                          </span>
                        </div>
                        <p
                          className={`text-xs truncate ${
                            active ? 'text-[#D6E1EE]' : 'text-[#615545]'
                          }`}
                        >
                          {tx(c.rank)} · {tx(c.classLabel)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right 8 cols: Detailed Character Dossier, Backstory, Level-Up & Armory */}
              <div
                ref={squadDetailRef}
                className="lg:col-span-8 p-6 overflow-y-auto chronicle-scroll space-y-6"
              >
                <div className="flex flex-col sm:flex-row gap-5 items-start">
                  {/* Anime Watercolor Portrait + Interactive 3D Model Turntable */}
                  <div className="flex items-start gap-3 shrink-0">
                    {selectedChar.portrait && (
                      <div className="w-32 sm:w-36 aspect-[3/4] shrink-0 border-2 border-[#7E6338] bg-[#E8DCC2] overflow-hidden shadow-md">
                        <img
                          src={selectedChar.portrait}
                          alt={tx(selectedChar.name)}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                    )}
                    <UnitInspector3D
                      character={selectedChar}
                      tankCustomization={campaign.tankCustomization}
                    />
                  </div>

                  {/* Header, Quote, Stats & Level-Up Action */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <span className="text-xs font-semibold text-[#8F2524]">
                          {tx(selectedChar.rank)} · {tx(selectedChar.classLabel)}
                        </span>
                        <h3 className="font-display text-3xl font-bold text-[#1F1A15]">
                          {tx(selectedChar.name)}
                        </h3>
                      </div>
                      <span className="text-xs font-mono-tabular text-[#574C3D]">
                        {t('ageLabel', { age: selectedChar.age })} · {tx(selectedChar.origin)}
                      </span>
                    </div>

                    <p className="italic text-sm text-[#4A4033] mt-2">
                      «{tx(selectedChar.quote)}»
                    </p>

                    {/* Tabular Combat Stats */}
                    <div className="grid grid-cols-5 gap-2 mt-4 bg-[#E7DAC0] border border-[#8A7048]/35 p-3 text-center font-mono-tabular">
                      <div>
                        <div className="text-[10px] text-[#665947]">{t('statHp')}</div>
                        <div className="text-sm font-bold text-[#1F1A15]">
                          {selectedChar.baseHp + (tankBonuses?.hpBonus ?? 0)}
                          {tankBonuses && tankBonuses.hpBonus > 0 && (
                            <span className="text-[10px] text-[#2B6E44] ml-0.5">
                              +{tankBonuses.hpBonus}
                            </span>
                          )}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#665947]">{t('statAp')}</div>
                        <div className="text-sm font-bold text-[#1F1A15]">
                          {selectedChar.baseAp + (tankBonuses?.apBonus ?? 0)}
                          {tankBonuses && tankBonuses.apBonus !== 0 && (
                            <span
                              className={`text-[10px] ml-0.5 ${
                                tankBonuses.apBonus > 0 ? 'text-[#2B6E44]' : 'text-[#8F2524]'
                              }`}
                            >
                              {tankBonuses.apBonus > 0
                                ? `+${tankBonuses.apBonus}`
                                : tankBonuses.apBonus}
                            </span>
                          )}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#665947]">{t('statDef')}</div>
                        <div className="text-sm font-bold text-[#1F1A15]">
                          {selectedChar.baseDefense + (tankBonuses?.defenseBonus ?? 0)}
                          {tankBonuses && tankBonuses.defenseBonus > 0 && (
                            <span className="text-[10px] text-[#2B6E44] ml-0.5">
                              +{tankBonuses.defenseBonus}
                            </span>
                          )}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#665947]">{t('statAcc')}</div>
                        <div className="text-sm font-bold text-[#1F1A15]">
                          {selectedChar.baseAccuracy + (tankBonuses?.accuracyBonus ?? 0)}%
                          {tankBonuses && tankBonuses.accuracyBonus > 0 && (
                            <span className="text-[10px] text-[#2B6E44] ml-0.5">
                              +{tankBonuses.accuracyBonus}
                            </span>
                          )}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#665947]">{t('statRank')}</div>
                        <div className="text-sm font-bold text-[#1C3F60]">
                          {selectedChar.level}/{MAX_CHARACTER_LEVEL}
                        </div>
                      </div>
                    </div>

                    {/* Level Up Button (20-Rank Progression: +10 AP & +2% Hit Chance per rank) */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-[#5C5142]">
                        {t('secondaryGearLabel')} <strong>{tx(selectedChar.secondaryLabel)}</strong> ·{' '}
                        {L('Прирост за ранг:', 'Per rank:', 'Приріст за ранг:')}{' '}
                        <strong className="font-mono-tabular text-[#1C3F60]">
                          +{AP_PER_LEVEL} AP / +{ACCURACY_PER_LEVEL}% {L('точн.', 'ACC', 'влучн.')}
                        </strong>
                      </span>
                      {selectedChar.level < MAX_CHARACTER_LEVEL ? (
                        <button
                          type="button"
                          disabled={campaign.base.exp < levelCost}
                          onClick={() => {
                            onLevelUpCharacter(selectedChar.id);
                            flashFeedback(
                              t('feedbackLevelUp', {
                                name: tx(selectedChar.name),
                                lvl: selectedChar.level + 1,
                                ap: AP_PER_LEVEL,
                                acc: ACCURACY_PER_LEVEL,
                              }),
                            );
                          }}
                          className={`px-4 py-2 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                            campaign.base.exp >= levelCost
                              ? 'bg-[#3C6135] hover:bg-[#497541] text-[#F8F1E1] cursor-pointer'
                              : 'bg-[#CFC4AE] text-[#7A6F5E] cursor-not-allowed'
                          }`}
                        >
                          <ArrowUpCircle className="w-3.5 h-3.5" />
                          <span>
                            {t('btnLevelUp', {
                              lvl: selectedChar.level + 1,
                              cost: levelCost,
                              ap: AP_PER_LEVEL,
                              acc: ACCURACY_PER_LEVEL,
                            })}
                          </span>
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-[#3C6135]">
                          {t('maxRankReached')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* TANK CUSTOMIZATION WORKSHOP (Parts / Story Skins / Emblems) OR CHARACTER SKINS */}
                {selectedChar.isTank ? (
                  <section
                    data-testid="tank-customization-panel"
                    className="border-t border-[#8A7048]/35 pt-4 space-y-5"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="font-display text-xl font-bold text-[#1F1A15] flex items-center gap-2">
                        <Wrench className="w-4 h-4 text-[#1C3F60]" />
                        <span>{t('sectionTankWorkshop')}</span>
                      </h4>
                      <span className="text-xs font-mono-tabular text-[#5C5142]">
                        {L('Казна:', 'Treasury:', 'Скарбниця:')}{' '}
                        <strong className="text-[#8A5D18]">{campaign.base.dct} DCT</strong> ·{' '}
                        <strong className="text-[#1C3F60]">{campaign.base.aet} {t('resAether')}</strong> ·{' '}
                        {L('Сюжет:', 'Story:', 'Сюжет:')} {completedCount}/{MISSIONS.length}
                      </span>
                    </div>

                    {/* 1. Tank 3D Parts & Armor Attachments */}
                    <div className="space-y-3">
                      <div className="text-xs font-semibold uppercase tracking-wider text-[#1C3F60]">
                        {t('tankCustomPartsTitle')}
                      </div>
                      {(
                        [
                          { slot: 'front', title: L('Лоб корпуса', 'Front Glacis', 'Лоб корпусу') },
                          { slot: 'skirts', title: L('Борта и ходовая', 'Side Skirts & Suspension', 'Борти й ходова') },
                          { slot: 'turret', title: L('Башня и прицел', 'Turret & Optics', 'Башта й приціл') },
                        ] as { slot: TankPartSlot; title: string }[]
                      ).map(({ slot, title }) => {
                        const slotParts = TANK_PARTS.filter((p) => p.slot === slot);
                        const equippedId = campaign.tankCustomization.parts[slot];
                        return (
                          <div key={slot} className="space-y-1.5">
                            <div className="text-xs font-semibold text-[#5C5142]">{title}</div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                              {slotParts.map((part) => {
                                const equipped = equippedId === part.id;
                                const owned = campaign.tankCustomization.unlockedParts.includes(part.id);
                                const canAfford =
                                  campaign.base.dct >= part.costDct &&
                                  campaign.base.aet >= part.costAet;
                                return (
                                  <div
                                    key={part.id}
                                    className={`p-3 border flex flex-col justify-between gap-2 text-xs ${
                                      equipped
                                        ? 'bg-[#DFD2B6] border-[#1C3F60]'
                                        : 'bg-[#ECE2CA] border-[#8A7048]/35'
                                    }`}
                                  >
                                    <div>
                                      <div className="flex items-start justify-between gap-1.5">
                                        <span className="font-semibold text-[#1F1A15] leading-snug">
                                          {tx(part.name)}
                                        </span>
                                        {equipped && (
                                          <Check className="w-3.5 h-3.5 text-[#1C3F60] shrink-0 mt-0.5" />
                                        )}
                                      </div>
                                      <p className="text-[11px] font-mono-tabular text-[#1C3F60] font-semibold mt-1">
                                        {tx(part.effectSummary)}
                                      </p>
                                      <p className="text-[11px] text-[#574C3D] mt-1 leading-snug">
                                        {tx(part.description)}
                                      </p>
                                    </div>
                                    <div className="pt-2 border-t border-[#8A7048]/20 flex items-center justify-between gap-2">
                                      {equipped ? (
                                        <span className="text-[11px] font-semibold text-[#1C3F60]">
                                          {t('btnEquipped')}
                                        </span>
                                      ) : owned ? (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            onPurchaseOrEquipTankPart(part.id);
                                            flashFeedback(t('feedbackTankPart', { name: tx(getTankPartById(part.id).name) }));
                                          }}
                                          className="w-full py-1.5 px-2.5 bg-[#1C3F60] hover:bg-[#25527C] text-[#F8F1E1] text-[11px] font-semibold cursor-pointer"
                                        >
                                          {t('btnEquip')}
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          disabled={!canAfford}
                                          onClick={() => {
                                            onPurchaseOrEquipTankPart(part.id);
                                            flashFeedback(t('feedbackTankPart', { name: tx(getTankPartById(part.id).name) }));
                                          }}
                                          className={`w-full py-1.5 px-2.5 text-[11px] font-semibold font-mono-tabular ${
                                            canAfford
                                              ? 'bg-[#3C6135] hover:bg-[#497541] text-[#F8F1E1] cursor-pointer'
                                              : 'bg-[#CFC4AE] text-[#7A6F5E] cursor-not-allowed'
                                          }`}
                                        >
                                          {t('btnBuyAndEquip', { dct: part.costDct, aet: part.costAet })}
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* 2. Tank Story-Unlocked Camouflage Skins */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#1C3F60] flex items-center gap-1.5">
                          <Palette className="w-3.5 h-3.5" />
                          {t('tankSkinsTitle')}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {TANK_SKINS.map((skin) => {
                          const unlocked = isStoryCosmeticUnlocked(
                            campaign,
                            skin.requiredCompletedMissions,
                          );
                          const equipped = campaign.tankCustomization.skinId === skin.id;
                          return (
                            <button
                              key={skin.id}
                              type="button"
                              disabled={!unlocked}
                              onClick={() => {
                                onEquipTankSkin(skin.id);
                                flashFeedback(t('feedbackTankSkin', { name: tx(getTankSkinById(skin.id).name) }));
                              }}
                              className={`p-3 border text-left transition-colors flex flex-col justify-between gap-2 ${
                                equipped
                                  ? 'bg-[#1C3F60] text-[#F8F1E1] border-[#DFB970]'
                                  : unlocked
                                    ? 'bg-[#ECE2CA] hover:bg-[#E2D4B6] text-[#211C17] border-[#8A7048]/40 cursor-pointer'
                                    : 'bg-[#E5DBC7]/60 text-[#7A6F5E] border-[#8A7048]/25 cursor-not-allowed'
                              }`}
                            >
                              <div className="flex items-start gap-2.5">
                                <div className="w-9 h-9 shrink-0 border border-[#1E1A15]/60 flex overflow-hidden">
                                  <span
                                    className="w-2/3 h-full block"
                                    style={{ backgroundColor: skin.swatchPrimary }}
                                  />
                                  <span
                                    className="w-1/3 h-full block"
                                    style={{ backgroundColor: skin.swatchAccent }}
                                  />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-xs font-bold truncate">{tx(skin.name)}</span>
                                    {equipped ? (
                                      <Check className="w-3.5 h-3.5 text-[#E6BE6A] shrink-0" />
                                    ) : !unlocked ? (
                                      <Lock className="w-3.5 h-3.5 shrink-0" />
                                    ) : null}
                                  </div>
                                  <p
                                    className={`text-[11px] truncate ${
                                      equipped ? 'text-[#D6E1EE]' : 'text-[#5C5142]'
                                    }`}
                                  >
                                    {tx(skin.subtitle)}
                                  </p>
                                </div>
                              </div>
                              <div
                                className={`text-[10px] font-mono-tabular ${
                                  equipped
                                    ? 'text-[#E8C884]'
                                    : unlocked
                                      ? 'text-[#3C6135]'
                                      : 'text-[#8F2524]'
                                }`}
                              >
                                {equipped
                                  ? t('btnEquipped')
                                  : unlocked
                                    ? `${L('Открыто', 'Unlocked', 'Відкрито')} · ${tx(skin.unlockLabel)}`
                                    : `${t('btnLockedCosmetic')} · ${tx(skin.unlockLabel)}`}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 3. Tank Tactical Emblems */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#1C3F60] flex items-center gap-1.5">
                          <Shield className="w-3.5 h-3.5" />
                          {t('tankEmblemsTitle')}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {TANK_EMBLEMS.map((emb) => {
                          const unlocked = isStoryCosmeticUnlocked(
                            campaign,
                            emb.requiredCompletedMissions,
                          );
                          const equipped = campaign.tankCustomization.emblemId === emb.id;
                          return (
                            <button
                              key={emb.id}
                              type="button"
                              disabled={!unlocked}
                              onClick={() => {
                                onEquipTankEmblem(emb.id);
                                flashFeedback(t('feedbackTankEmblem', { name: tx(getTankEmblemById(emb.id).name) }));
                              }}
                              className={`p-3 border text-left transition-colors flex flex-col justify-between gap-2 ${
                                equipped
                                  ? 'bg-[#1C3F60] text-[#F8F1E1] border-[#DFB970]'
                                  : unlocked
                                    ? 'bg-[#ECE2CA] hover:bg-[#E2D4B6] text-[#211C17] border-[#8A7048]/40 cursor-pointer'
                                    : 'bg-[#E5DBC7]/60 text-[#7A6F5E] border-[#8A7048]/25 cursor-not-allowed'
                              }`}
                            >
                              <div className="flex items-start gap-2.5">
                                <div
                                  className="w-9 h-9 shrink-0 border-2 flex items-center justify-center"
                                  style={{
                                    backgroundColor: emb.primaryCss,
                                    borderColor: emb.accentCss,
                                  }}
                                >
                                  <Shield className="w-4 h-4" style={{ color: emb.accentCss }} />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-xs font-bold truncate">{tx(emb.name)}</span>
                                    {equipped ? (
                                      <Check className="w-3.5 h-3.5 text-[#E6BE6A] shrink-0" />
                                    ) : !unlocked ? (
                                      <Lock className="w-3.5 h-3.5 shrink-0" />
                                    ) : null}
                                  </div>
                                  <p
                                    className={`text-[11px] truncate ${
                                      equipped ? 'text-[#D6E1EE]' : 'text-[#5C5142]'
                                    }`}
                                  >
                                    {tx(emb.subtitle)}
                                  </p>
                                </div>
                              </div>
                              <div
                                className={`text-[10px] font-mono-tabular ${
                                  equipped
                                    ? 'text-[#E8C884]'
                                    : unlocked
                                      ? 'text-[#3C6135]'
                                      : 'text-[#8F2524]'
                                }`}
                              >
                                {equipped
                                  ? t('btnEquipped')
                                  : unlocked
                                    ? `${L('Открыто', 'Unlocked', 'Відкрито')} · ${tx(emb.unlockLabel)}`
                                    : `${t('btnLockedCosmetic')} · ${tx(emb.unlockLabel)}`}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </section>
                ) : (
                  <section
                    data-testid="character-skins-panel"
                    className="border-t border-[#8A7048]/35 pt-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="font-display text-xl font-bold text-[#1F1A15] flex items-center gap-2">
                        <Palette className="w-4 h-4 text-[#1C3F60]" />
                        <span>{t('charSkinsTitle')}</span>
                      </h4>
                      <span className="text-xs font-mono-tabular text-[#5C5142]">
                        {t('victoriesCount', { done: completedCount, total: MISSIONS.length })}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {CHARACTER_SKINS.map((skin) => {
                        const unlocked = isStoryCosmeticUnlocked(
                          campaign,
                          skin.requiredCompletedMissions,
                        );
                        const equipped = (selectedChar.skinId ?? 'squad7_blue') === skin.id;
                        return (
                          <button
                            key={skin.id}
                            type="button"
                            disabled={!unlocked}
                            onClick={() => {
                              onEquipCharacterSkin(selectedChar.id, skin.id);
                              flashFeedback(
                                t('feedbackCharSkin', { name: tx(getCharacterSkinById(skin.id).name) }),
                              );
                            }}
                            className={`p-3 border text-left transition-colors flex flex-col justify-between gap-2 ${
                              equipped
                                ? 'bg-[#1C3F60] text-[#F8F1E1] border-[#DFB970]'
                                : unlocked
                                  ? 'bg-[#ECE2CA] hover:bg-[#E2D4B6] text-[#211C17] border-[#8A7048]/40 cursor-pointer'
                                  : 'bg-[#E5DBC7]/60 text-[#7A6F5E] border-[#8A7048]/25 cursor-not-allowed'
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <div className="w-9 h-9 shrink-0 border border-[#1E1A15]/60 flex overflow-hidden">
                                <span
                                  className="w-2/3 h-full block"
                                  style={{ backgroundColor: skin.swatchPrimary }}
                                />
                                <span
                                  className="w-1/3 h-full block"
                                  style={{ backgroundColor: skin.swatchAccent }}
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-xs font-bold truncate">{tx(skin.name)}</span>
                                  {equipped ? (
                                    <Check className="w-3.5 h-3.5 text-[#E6BE6A] shrink-0" />
                                  ) : !unlocked ? (
                                    <Lock className="w-3.5 h-3.5 shrink-0" />
                                  ) : null}
                                </div>
                                <p
                                  className={`text-[11px] truncate ${
                                    equipped ? 'text-[#D6E1EE]' : 'text-[#5C5142]'
                                  }`}
                                >
                                  {tx(skin.subtitle)}
                                </p>
                              </div>
                            </div>
                            <p
                              className={`text-[11px] leading-snug ${
                                equipped ? 'text-[#DCE5F0]' : 'text-[#574C3D]'
                              }`}
                            >
                              {tx(skin.description)}
                            </p>
                            <div
                              className={`text-[10px] font-mono-tabular ${
                                equipped
                                  ? 'text-[#E8C884]'
                                  : unlocked
                                    ? 'text-[#3C6135]'
                                    : 'text-[#8F2524]'
                              }`}
                            >
                              {equipped
                                ? t('btnEquipped')
                                : unlocked
                                  ? `${L('Открыто', 'Unlocked', 'Відкрито')} · ${tx(skin.unlockLabel)}`
                                  : `${t('btnLockedCosmetic')} · ${tx(skin.unlockLabel)}`}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Full Character Backstory & Squad Bonds */}
                <section className="border-t border-[#8A7048]/30 pt-4">
                  <h4 className="font-display text-xl font-bold text-[#1F1A15] mb-2">
                    {t('sectionBackstory')}
                  </h4>
                  <div className="space-y-2.5 text-sm leading-relaxed text-[#2D261E] max-w-[72ch]">
                    {selectedChar.backstory.map((p, idx) => (
                      <p key={idx}>{tx(p)}</p>
                    ))}
                  </div>
                  <div className="mt-3 pt-3 border-t border-[#8A7048]/20 flex flex-wrap gap-x-6 gap-y-1 text-xs text-[#524637]">
                    {selectedChar.bonds.map((b) => (
                      <span key={b.targetName}>
                        <strong className="text-[#1C3F60]">{tx(b.targetName)}</strong> — {tx(b.relation)}
                      </span>
                    ))}
                  </div>
                </section>

                {/* Potentials (Personal & Battle Skills) */}
                <section className="border-t border-[#8A7048]/30 pt-4">
                  <h4 className="font-display text-xl font-bold text-[#1F1A15] mb-2.5">
                    {t('sectionPotentials')}
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {selectedChar.potentials.map((pot) => {
                      const unlocked = selectedChar.level >= pot.unlockLevel;
                      return (
                        <div
                          key={pot.id}
                          className={`p-3 border text-xs ${
                            unlocked
                              ? 'bg-[#ECE1C8] border-[#8A7048]/45'
                              : 'bg-[#E5DBC7]/55 border-[#8A7048]/20 text-[#7A6F5E]'
                          }`}
                        >
                          <div className="flex items-center justify-between font-semibold">
                            <span className={unlocked ? 'text-[#1C3F60]' : ''}>{tx(pot.name)}</span>
                            <span className="font-mono-tabular">
                              {unlocked ? t('potUnlocked') : t('potUnlockAt', { lvl: pot.unlockLevel })}
                            </span>
                          </div>
                          <p className="mt-1 text-[#574C3D]">{tx(pot.triggerDescription)}</p>
                          <p className="mt-0.5 font-medium text-[#211C17]">{tx(pot.effectText)}</p>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Weapon Armory Loadout */}
                <section className="border-t border-[#8A7048]/30 pt-4">
                  <div className="flex items-baseline justify-between mb-2.5">
                    <h4 className="font-display text-xl font-bold text-[#1F1A15]">
                      {t('sectionArmory')}
                    </h4>
                    <span className="text-xs text-[#615545]">
                      {t('armoryLevelNote', { lvl: campaign.base.facilities.armory })}
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {charWeapons.map((w) => {
                      const equipped = selectedChar.equippedWeaponId === w.id;
                      const unlocked = campaign.base.unlockedWeapons.includes(w.id);
                      const armoryMet = campaign.base.facilities.armory >= w.requiredArmoryLevel;
                      const canBuy =
                        armoryMet &&
                        campaign.base.dct >= w.costDct &&
                        campaign.base.aet >= w.costAet;

                      return (
                        <div
                          key={w.id}
                          className={`p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            equipped
                              ? 'bg-[#DFD2B6] border-[#1C3F60]'
                              : 'bg-[#ECE2CA] border-[#8A7048]/35'
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm text-[#1F1A15]">{tx(w.name)}</span>
                              <span className="text-xs font-mono-tabular text-[#5C5142]">
                                {t('weaponTier', { tier: w.tier })}
                              </span>
                            </div>
                            <p className="text-xs text-[#574C3D] mt-0.5">{tx(w.description)}</p>
                            <p className="text-xs font-mono-tabular text-[#1C3F60] mt-1">
                              {t('weaponStats', {
                                inf: w.vsInfantry,
                                arm: w.vsArmor,
                                shots: w.shots,
                                range: w.range,
                              })}{' '}
                              · {t('statAcc')}: {w.accuracy}%
                            </p>
                          </div>

                          <div className="shrink-0">
                            {equipped ? (
                              <span className="text-xs font-semibold text-[#1C3F60] flex items-center gap-1">
                                <Check className="w-4 h-4" /> {t('btnWeaponEquipped')}
                              </span>
                            ) : !armoryMet ? (
                              <span className="text-xs text-[#8F2524]">
                                {t('btnWeaponLocked', { lvl: w.requiredArmoryLevel })}
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={!unlocked && !canBuy}
                                onClick={() => {
                                  onEquipOrBuyWeapon(selectedChar.id, w.id);
                                  flashFeedback(
                                    t('feedbackWeaponEquipped', {
                                      char: tx(selectedChar.name),
                                      weapon: tx(getWeaponById(w.id).name),
                                    }),
                                  );
                                }}
                                className={`px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                                  unlocked || canBuy
                                    ? 'bg-[#1C3F60] hover:bg-[#25527C] text-[#F8F1E1] cursor-pointer'
                                    : 'bg-[#CFC4AE] text-[#7A6F5E] cursor-not-allowed'
                                }`}
                              >
                                {unlocked
                                  ? t('btnWeaponEquip')
                                  : t('btnBuyAndEquip', { dct: w.costDct, aet: w.costAet })}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* TAB 4: TROPHY ROOM & ACHIEVEMENT MEDALS */}
          {activeTab === 'trophies' && (
            <div
              data-testid="trophy-room-panel"
              className="flex-1 overflow-y-auto chronicle-scroll p-6 space-y-5"
            >
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#8A7048]/35 pb-4">
                <div>
                  <h2 className="font-display text-3xl font-bold text-[#1F1A15]">
                    {t('trophiesTitle')}
                  </h2>
                  <p className="text-sm text-[#5C5142]">
                    {t('trophiesSubtitle')}
                  </p>
                </div>
                <div className="bg-[#E7DAC0] border border-[#8A7048]/45 px-4 py-2 font-mono-tabular text-sm">
                  {t('trophiesCount', {
                    unlocked: (campaign.unlockedTrophies ?? []).length,
                    total: TROPHIES.length,
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {TROPHIES.map((trophy) => {
                  const record = (campaign.unlockedTrophies ?? []).find((tr) => tr.id === trophy.id);
                  const unlocked = Boolean(record);
                  return (
                    <article
                      key={trophy.id}
                      className={`p-4 border flex flex-col justify-between gap-3 ${
                        unlocked
                          ? 'bg-[#EFE4CB] border-[#B38234]'
                          : 'bg-[#E3D9C4]/65 border-[#8A7048]/30 opacity-85'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-11 h-11 shrink-0 border-2 flex items-center justify-center ${
                            unlocked
                              ? TROPHY_TIER_STYLE[trophy.tier]
                              : 'border-[#8A7E6B] bg-[#D6CCB8] text-[#6E6454]'
                          }`}
                        >
                          {unlocked ? <Award className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 border ${TROPHY_TIER_STYLE[trophy.tier]}`}
                            >
                              {trophyTierLabel(trophy.tier)}
                            </span>
                            {unlocked && (
                              <span className="text-[10px] font-mono-tabular text-[#3C6135] font-bold">
                                {L('ПОЛУЧЕНО', 'UNLOCKED', 'ОТРИМАНО')}
                              </span>
                            )}
                          </div>
                          <h3 className="font-display text-xl font-bold text-[#1F1A15] mt-1 leading-tight">
                            {tx(trophy.title)}
                          </h3>
                          <p className="text-xs text-[#4A4033] mt-1 leading-snug">
                            {tx(trophy.description)}
                          </p>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-[#8A7048]/25 flex items-center justify-between text-[11px] font-mono-tabular">
                        <span className="text-[#8A5D18] font-bold">
                          +{trophy.rewardDct} DCT · +{trophy.rewardExp} EXP
                        </span>
                        <span className="text-[#665947] truncate max-w-[160px]" title={tx(trophy.flavor)}>
                          {record ? formatSaveTimestamp(record.unlockedAt) : tx(trophy.flavor)}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 5: GEOPOLITICAL LORE, HERALDIC CRESTS & CHRONICLE ARCHIVE */}
          {activeTab === 'lore' && (
            <div className="flex-1 overflow-y-auto chronicle-scroll p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#8A7048]/35 pb-4">
                <div>
                  <h2 className="font-display text-3xl font-bold text-[#1F1A15]">
                    {t('loreTitle')}
                  </h2>
                  <p className="text-sm text-[#5C5142]">
                    {t('loreSubtitle')}
                  </p>
                </div>

                {/* Clean interactive filter tabs */}
                <div className="flex items-center gap-1 bg-[#E4D7BC] p-1 border border-[#8A7048]/35">
                  {(
                    [
                      { id: 'all', label: t('loreAll') },
                      { id: 'nations', label: t('loreNations') },
                      { id: 'politics', label: t('lorePolitics') },
                      { id: 'technology', label: t('loreTech') },
                      { id: 'chronicle', label: t('loreChronicle') },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setLoreCategory(f.id)}
                      className={`px-3 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        loreCategory === f.id
                          ? 'bg-[#1C3F60] text-[#F8F1E1]'
                          : 'text-[#4A4033] hover:text-[#1F1A15]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Heraldic Coats of Arms of Warring Nations */}
              {(loreCategory === 'all' || loreCategory === 'nations') && (
                <section
                  data-testid="faction-heraldry-section"
                  className="space-y-3"
                >
                  <h3 className="font-display text-2xl font-bold text-[#1F1A15]">
                    {t('loreCrestsTitle')}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {(['ardenna', 'imperial', 'federation'] as const).map((nationId) => {
                      const crest = FACTION_CRESTS[nationId];
                      return (
                        <article
                          key={nationId}
                          className="bg-[#ECE2CA] border-2 border-[#8A7048]/55 p-4 flex flex-col gap-3"
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className="p-1.5 border shrink-0"
                              style={{
                                backgroundColor: crest.primaryColor,
                                borderColor: crest.accentColor,
                              }}
                            >
                              <FactionCrest nation={nationId} size={52} />
                            </div>
                            <div className="min-w-0">
                              <h4 className="font-display text-xl font-bold text-[#1F1A15] leading-tight">
                                {tx(crest.name)}
                              </h4>
                              <div className="text-[11px] font-semibold text-[#8F2524] mt-0.5">
                                {t('mapCapitalLabel')} {tx(crest.capital)}
                              </div>
                            </div>
                          </div>
                          <p className="text-xs italic font-semibold text-[#1C3F60]">
                            {L('Девиз:', 'Motto:', 'Девіз:')} {tx(crest.motto)}
                          </p>
                          <p className="text-xs text-[#2E271E] leading-relaxed">
                            {tx(crest.heraldryDescription)}
                          </p>
                          <p className="text-[11px] text-[#574C3D] border-t border-[#8A7048]/25 pt-2">
                            <strong>{L('Доктрина:', 'Doctrine:', 'Доктрина:')}</strong> {tx(crest.doctrine)}
                          </p>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Player Political Decisions Chronicle */}
              {(loreCategory === 'all' || loreCategory === 'chronicle') && (
                <section className="bg-[#E8DCC2] border border-[#8A7048]/45 p-5">
                  <h3 className="font-display text-xl font-bold text-[#1C3F60] mb-2">
                    {t('loreDecisionsTitle')}
                  </h3>
                  {campaign.decisionsLog.length === 0 ? (
                    <p className="text-xs text-[#615545]">
                      {t('loreNoDecisions')}
                    </p>
                  ) : (
                    <ul className="space-y-2 text-sm text-[#241E18]">
                      {campaign.decisionsLog.map((d) => (
                        <li key={d.id} className="border-b border-[#8A7048]/20 pb-2 last:border-b-0">
                          <span className="font-semibold text-[#8F2524]">{tx(d.title)}:</span> {tx(d.note)}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}

              {/* Lore Entries Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {LORE_ENTRIES.filter(
                  (entry) => loreCategory === 'all' || entry.category === loreCategory,
                ).map((entry) => {
                  const locked =
                    entry.unlockedByMission !== undefined &&
                    !campaign.completedMissions.includes(entry.unlockedByMission - 1) &&
                    campaign.highestUnlockedMission < entry.unlockedByMission;
                  return (
                    <article
                      key={entry.id}
                      className="bg-[#ECE2CA] border border-[#8A7048]/40 p-5"
                    >
                      <p className="text-xs font-medium text-[#8F2524]">{tx(entry.subtitle)}</p>
                      <h3 className="font-display text-2xl font-bold text-[#1F1A15] mt-0.5">
                        {tx(entry.title)}
                      </h3>
                      {locked ? (
                        <p className="text-xs text-[#736857] mt-3 flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5" />
                          {L(
                            `Рассекретится после прохождения Главы ${entry.unlockedByMission}.`,
                            `Declassified after completing Chapter ${entry.unlockedByMission}.`,
                            `Розсекретиться після проходження Глави ${entry.unlockedByMission}.`,
                          )}
                        </p>
                      ) : (
                        <div className="mt-3 space-y-2 text-sm leading-relaxed text-[#2D261E]">
                          {entry.paragraphs.map((p, idx) => (
                            <p key={idx}>{tx(p)}</p>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
