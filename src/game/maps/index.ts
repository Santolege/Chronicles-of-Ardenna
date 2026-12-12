import type { MissionConfig } from '../types';
import { buildBrulBridgeMission } from './brulBridge';
import { buildBrulQuartersMission } from './brulQuarters';
import { buildVallenFoundryMission } from './vallenFoundry';
import { buildHarborCoastMission } from './harborCoast';
import { buildVerdenNightMission } from './verdenNight';
import { buildAlpineSnowMission } from './alpineSnow';
import { buildOsthavenUrbanMission } from './osthavenUrban';
import { buildAetherRuinsMission } from './aetherRuins';
import { buildIronBastionMission } from './ironBastion';
import { buildEisengradCapitalMission } from './eisengradCapital';
import { buildNavalDreadnoughtMission } from './navalDreadnought';
import { buildSkyAirshipMission } from './skyAirship';
import { buildSchwarzwaldMission } from './schwarzwald';

const STAGE3_MISSION_BUILDERS: Record<string, (base: MissionConfig) => MissionConfig> = {
  m1_brul_bridge: buildBrulBridgeMission,
  m2_brul_quarters: buildBrulQuartersMission,
  m3_vallen_foundry: buildVallenFoundryMission,
  m4_harbor_coast: buildHarborCoastMission,
  m5_verden_night: buildVerdenNightMission,
  m6_alpine_snow: buildAlpineSnowMission,
  m7_osthaven_urban: buildOsthavenUrbanMission,
  m8_aether_ruins: buildAetherRuinsMission,
  m9_iron_bastion: buildIronBastionMission,
  m10_eisengrad_capital: buildEisengradCapitalMission,
  m11_naval_dreadnought: buildNavalDreadnoughtMission,
  m12_sky_airship: buildSkyAirshipMission,
  sp_schwarzwald_tanks: buildSchwarzwaldMission,
};

/**
 * Applies the authored Stage 3 World Scale & Level Design geometry overhaul
 * for all 13 Ardenna locations (12 campaign missions + Schwarzwald tank-only special).
 */
export function applyStage3MissionMap(mission: MissionConfig): MissionConfig {
  const builder = STAGE3_MISSION_BUILDERS[mission.id];
  return builder ? builder(mission) : mission;
}

export {
  buildBrulBridgeMission,
  buildBrulQuartersMission,
  buildVallenFoundryMission,
  buildHarborCoastMission,
  buildVerdenNightMission,
  buildAlpineSnowMission,
  buildOsthavenUrbanMission,
  buildAetherRuinsMission,
  buildIronBastionMission,
  buildEisengradCapitalMission,
  buildNavalDreadnoughtMission,
  buildSkyAirshipMission,
  buildSchwarzwaldMission,
};
