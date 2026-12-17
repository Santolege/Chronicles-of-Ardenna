/**
 * Stage 5.5 — Living World Props Library (68 Visually Distinct Early-20th-Century
 * European & Biome Decorative Objects) + Context-Aware Logical Placement Engine.
 *
 * Design principles:
 *  - 68 distinct procedural prop IDs (`WORLD_PROP_CATALOG`), every one crafted from
 *    multi-part composite 3D geometry with baked painterly watercolor vertex colors.
 *  - 100% GPU-instanced (`THREE.InstancedMesh`) sharing 3 lightweight PBR materials
 *    (matte painted world props, metallic/iron hardware, warm emissive lantern glass)
 *    plus batched catenary overhead telegraph/tram wires and hanging clotheslines.
 *  - Strictly contextual placement driven by adjacent Stage 5.4 `BuildingDesignSpec`
 *    families (cafés get tables/chairs/menu boards/awnings; bookshops get bookstalls;
 *    bakeries get bread racks & baskets; railway stations get suitcases, luggage carts
 *    & clocks; plazas get fountains, statues, monuments, kiosks & poster columns;
 *    villages get wells, hay bales, wheelbarrows, fences & clotheslines; harbors &
 *    battleships get mooring bollards, lifebuoys, ropes & deck lamps; airships get
 *    brass conduit pylons & aetherite canisters).
 *  - Zero gameplay interference: strictly avoids all playable roads, bridges, ramps,
 *    ladders, building doorways (`enterable`), unit spawns, objectives/camps, secrets,
 *    and obstacle footprints.
 *  - 100% deterministic (no Math.random), Node-safe (zero DOM dependency), with
 *    camera-distance culling & clean `.dispose()`.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {
  BattleState,
  MapObstacle,
  MissionConfig,
  MissionTheme,
} from '../types';
import {
  type BuildingDesignSpec,
  type UrbanFacadeFamily,
} from './architectureCatalog';
import { BATTLE_SCALE, type GraphicsQuality, worldToThree } from './webgl';

export type WorldPropCategory =
  | 'lighting'
  | 'seating'
  | 'sanitation_postal'
  | 'vehicles_carts'
  | 'containers'
  | 'commerce_kiosks'
  | 'cafe_dining'
  | 'luggage_station'
  | 'civic_monuments'
  | 'fences_garden'
  | 'signage_street'
  | 'utilities_wires'
  | 'rural_domestic'
  | 'industrial'
  | 'maritime_airship';

export type WorldPropDetailTier = 'hero' | 'medium' | 'clutter';

export interface WorldPropDefinition {
  id: string;
  category: WorldPropCategory;
  label: string;
  /** Approximate clearance footprint radius in meters. */
  radiusM: number;
  /** Height in meters (for bounding & placement verification). */
  heightM: number;
  /** Distance culling tier. */
  tier: WorldPropDetailTier;
  /** True when this prop has a warm emissive lantern/glass layer. */
  hasGlow?: boolean;
}

export const WORLD_PROP_CATALOG: readonly WorldPropDefinition[] = [
  // Lighting (5)
  { id: 'gas_streetlamp', category: 'lighting', label: 'Cast-Iron Gas Streetlamp', radiusM: 0.42, heightM: 4.1, tier: 'hero', hasGlow: true },
  { id: 'double_boulevard_lamp', category: 'lighting', label: 'Double Boulevard Lamp', radiusM: 0.55, heightM: 4.6, tier: 'hero', hasGlow: true },
  { id: 'wall_bracket_lantern', category: 'lighting', label: 'Wall Bracket Lantern', radiusM: 0.35, heightM: 2.9, tier: 'medium', hasGlow: true },
  { id: 'dock_harbor_lamp', category: 'lighting', label: 'Harbor Pier Lantern Post', radiusM: 0.44, heightM: 3.7, tier: 'hero', hasGlow: true },
  { id: 'brass_deck_lantern', category: 'lighting', label: 'Naval Brass Deck Lamp', radiusM: 0.36, heightM: 2.3, tier: 'medium', hasGlow: true },

  // Seating (3)
  { id: 'park_bench_wood', category: 'seating', label: 'Slatted Park Bench', radiusM: 0.95, heightM: 0.96, tier: 'medium' },
  { id: 'ornate_stone_bench', category: 'seating', label: 'Carved Stone Plaza Bench', radiusM: 1.0, heightM: 0.82, tier: 'medium' },
  { id: 'station_waiting_bench', category: 'seating', label: 'Railway Platform Bench', radiusM: 1.05, heightM: 1.02, tier: 'medium' },

  // Sanitation & Postal (4)
  { id: 'cast_iron_trash_bin', category: 'sanitation_postal', label: 'Cast-Iron Litter Bin', radiusM: 0.34, heightM: 0.95, tier: 'clutter' },
  { id: 'ornate_park_bin', category: 'sanitation_postal', label: 'Fluted Park Waste Basket', radiusM: 0.36, heightM: 0.92, tier: 'clutter' },
  { id: 'ardenna_postbox', category: 'sanitation_postal', label: 'Ardenna Pillar Postbox', radiusM: 0.38, heightM: 1.48, tier: 'medium' },
  { id: 'wall_letterbox', category: 'sanitation_postal', label: 'Mounted Post Letterbox', radiusM: 0.32, heightM: 1.35, tier: 'clutter' },

  // Bicycles & Carts (6)
  { id: 'vintage_bicycle', category: 'vehicles_carts', label: '1930s Touring Bicycle', radiusM: 0.85, heightM: 1.06, tier: 'medium' },
  { id: 'bicycle_rack_pair', category: 'vehicles_carts', label: 'Iron Bicycle Stand', radiusM: 1.15, heightM: 1.08, tier: 'medium' },
  { id: 'wooden_handcart', category: 'vehicles_carts', label: 'Two-Wheel Wooden Handcart', radiusM: 1.15, heightM: 1.15, tier: 'medium' },
  { id: 'station_luggage_trolley', category: 'vehicles_carts', label: 'Brass Station Luggage Trolley', radiusM: 1.05, heightM: 1.65, tier: 'medium' },
  { id: 'garden_wheelbarrow', category: 'vehicles_carts', label: 'Timber Wheelbarrow', radiusM: 0.88, heightM: 0.78, tier: 'clutter' },
  { id: 'market_pushcart', category: 'vehicles_carts', label: 'Canopied Market Pushcart', radiusM: 1.28, heightM: 2.25, tier: 'hero' },

  // Barrels, Crates & Containers (6)
  { id: 'oak_barrel_single', category: 'containers', label: 'Iron-Hooped Oak Barrel', radiusM: 0.42, heightM: 0.94, tier: 'clutter' },
  { id: 'oak_barrel_cluster', category: 'containers', label: 'Stacked Oak Barrels', radiusM: 0.82, heightM: 1.42, tier: 'medium' },
  { id: 'wine_cask_stand', category: 'containers', label: 'Horizontal Wine Cask on Stand', radiusM: 0.76, heightM: 1.12, tier: 'medium' },
  { id: 'steel_oil_drum', category: 'containers', label: 'Ribbed Steel Oil Drums', radiusM: 0.64, heightM: 0.98, tier: 'clutter' },
  { id: 'wooden_supply_crate_stack', category: 'containers', label: 'Stenciled Cargo Crate Stack', radiusM: 0.92, heightM: 1.38, tier: 'medium' },
  { id: 'milk_churn_cans', category: 'containers', label: 'Tin Dairy Milk Churns', radiusM: 0.48, heightM: 0.76, tier: 'clutter' },

  // Commerce, Kiosks, Bookstalls, Tents & Awnings (8)
  { id: 'newspaper_kiosk', category: 'commerce_kiosks', label: 'Domed Newspaper Kiosk', radiusM: 1.35, heightM: 3.35, tier: 'hero', hasGlow: true },
  { id: 'bookshop_bookstall', category: 'commerce_kiosks', label: 'Sidewalk Bookstall', radiusM: 1.05, heightM: 1.52, tier: 'medium' },
  { id: 'sidewalk_book_box', category: 'commerce_kiosks', label: 'Bouquiniste Book Crate', radiusM: 0.72, heightM: 0.96, tier: 'clutter' },
  { id: 'market_produce_tent', category: 'commerce_kiosks', label: 'Striped Market Canopy Stall', radiusM: 1.55, heightM: 2.75, tier: 'hero' },
  { id: 'flower_vendor_stall', category: 'commerce_kiosks', label: 'Florist Display Stall', radiusM: 1.25, heightM: 2.35, tier: 'hero' },
  { id: 'bakery_bread_rack', category: 'commerce_kiosks', label: 'Bakery Loaf Display Stand', radiusM: 0.82, heightM: 1.48, tier: 'medium' },
  { id: 'striped_shop_canopy', category: 'commerce_kiosks', label: 'Freestanding Cafe Shade Awning', radiusM: 1.35, heightM: 2.65, tier: 'hero' },
  { id: 'wood_pergola_awning', category: 'commerce_kiosks', label: 'Timber Vine Pergola Canopy', radiusM: 1.45, heightM: 2.72, tier: 'hero' },

  // Baskets (3)
  { id: 'wicker_produce_basket', category: 'commerce_kiosks', label: 'Wicker Produce Baskets', radiusM: 0.56, heightM: 0.56, tier: 'clutter' },
  { id: 'bread_wicker_basket', category: 'commerce_kiosks', label: 'Baguette Wicker Basket', radiusM: 0.44, heightM: 0.72, tier: 'clutter' },
  { id: 'laundry_basket', category: 'rural_domestic', label: 'Woven Linen Laundry Basket', radiusM: 0.45, heightM: 0.54, tier: 'clutter' },

  // Cafe Tables, Chairs & Signage (5)
  { id: 'cafe_bistro_table', category: 'cafe_dining', label: 'Marble-Top Bistro Table', radiusM: 0.62, heightM: 0.78, tier: 'medium' },
  { id: 'cafe_table_umbrella', category: 'cafe_dining', label: 'Cafe Table with Parasol', radiusM: 1.18, heightM: 2.48, tier: 'hero' },
  { id: 'cafe_bentwood_chair', category: 'cafe_dining', label: 'Bentwood Bistro Chair', radiusM: 0.42, heightM: 0.88, tier: 'clutter' },
  { id: 'patio_chair_pair', category: 'cafe_dining', label: 'Pair of Wrought-Iron Cafe Chairs', radiusM: 0.72, heightM: 0.88, tier: 'medium' },
  { id: 'cafe_chalkboard_menu', category: 'cafe_dining', label: 'A-Frame Cafe Menu Board', radiusM: 0.44, heightM: 1.18, tier: 'clutter' },

  // Suitcases & Station Gear (2)
  { id: 'leather_suitcase_stack', category: 'luggage_station', label: 'Leather Travel Suitcases', radiusM: 0.58, heightM: 0.88, tier: 'clutter' },
  { id: 'vintage_steamer_trunk', category: 'luggage_station', label: 'Brass-Bound Steamer Trunk', radiusM: 0.66, heightM: 0.72, tier: 'clutter' },

  // Poster Columns, Fountains, Statues & Monuments (7)
  { id: 'morris_poster_column', category: 'civic_monuments', label: 'Morris Litfass Poster Column', radiusM: 0.78, heightM: 3.45, tier: 'hero' },
  { id: 'theater_playbill_board', category: 'civic_monuments', label: 'Framed Playbill Noticeboard', radiusM: 0.85, heightM: 2.35, tier: 'medium' },
  { id: 'tiered_stone_fountain', category: 'civic_monuments', label: 'Tiered Stone Plaza Fountain', radiusM: 1.95, heightM: 2.95, tier: 'hero' },
  { id: 'wall_lion_fountain', category: 'civic_monuments', label: 'Stone Drinking Basin Fountain', radiusM: 0.82, heightM: 1.75, tier: 'medium' },
  { id: 'marble_civic_statue', category: 'civic_monuments', label: 'Classical Civic Hero Statue', radiusM: 1.15, heightM: 3.95, tier: 'hero' },
  { id: 'plaza_bronze_bust', category: 'civic_monuments', label: 'Bronze Memorial Bust Pedestal', radiusM: 0.76, heightM: 2.45, tier: 'hero' },
  { id: 'obelisk_war_monument', category: 'civic_monuments', label: 'Stone Obelisk Monument', radiusM: 1.35, heightM: 4.95, tier: 'hero' },

  // Fences, Flowerbeds & Garden (8)
  { id: 'wrought_iron_fence', category: 'fences_garden', label: 'Wrought-Iron Spear Fence', radiusM: 1.25, heightM: 1.35, tier: 'medium' },
  { id: 'stone_balustrade', category: 'fences_garden', label: 'Carved Stone Balustrade', radiusM: 1.25, heightM: 1.02, tier: 'medium' },
  { id: 'wooden_paddock_fence', category: 'fences_garden', label: 'Split-Rail Pasture Fence', radiusM: 1.32, heightM: 1.08, tier: 'medium' },
  { id: 'white_picket_fence', category: 'fences_garden', label: 'Cottage Picket Fence', radiusM: 1.18, heightM: 1.05, tier: 'medium' },
  { id: 'chain_bollard_fence', category: 'fences_garden', label: 'Iron Bollards & Draped Chain', radiusM: 1.22, heightM: 0.96, tier: 'medium' },
  { id: 'stone_flowerbed_round', category: 'fences_garden', label: 'Circular Floral Bed', radiusM: 1.28, heightM: 0.72, tier: 'medium' },
  { id: 'rectangular_flower_planter', category: 'fences_garden', label: 'Stone Street Flower Planter', radiusM: 0.92, heightM: 0.78, tier: 'clutter' },
  { id: 'terracotta_potted_shrub', category: 'fences_garden', label: 'Terracotta Urn Planter', radiusM: 0.44, heightM: 1.18, tier: 'clutter' },

  // Street Signposts, Clocks, Manholes & Hydrants (6)
  { id: 'wooden_direction_signpost', category: 'signage_street', label: 'Wooden Crossroads Signpost', radiusM: 0.42, heightM: 2.85, tier: 'medium' },
  { id: 'iron_street_signpost', category: 'signage_street', label: 'Enamel Street Fingerpost', radiusM: 0.42, heightM: 3.15, tier: 'medium' },
  { id: 'railway_milepost', category: 'signage_street', label: 'Stone Railway Milepost', radiusM: 0.36, heightM: 1.35, tier: 'clutter' },
  { id: 'cast_iron_manhole', category: 'signage_street', label: 'Cast-Iron Utility Manhole', radiusM: 0.55, heightM: 0.05, tier: 'clutter' },
  { id: 'storm_drain_grate', category: 'signage_street', label: 'Curbside Storm Drain Grate', radiusM: 0.46, heightM: 0.04, tier: 'clutter' },
  { id: 'street_pillar_clock', category: 'signage_street', label: 'Ornamental Street Pillar Clock', radiusM: 0.52, heightM: 3.65, tier: 'hero', hasGlow: true },

  // Utilities, Telegraph Poles & Rural Domestic (8)
  { id: 'telegraph_pole', category: 'utilities_wires', label: 'Timber Telegraph Pole with Insulators', radiusM: 0.46, heightM: 6.6, tier: 'hero' },
  { id: 'tram_catenary_pole', category: 'utilities_wires', label: 'Iron Tramway Catenary Mast', radiusM: 0.48, heightM: 6.4, tier: 'hero' },
  { id: 'fire_hydrant', category: 'utilities_wires', label: 'Cast-Iron Fire Hydrant', radiusM: 0.32, heightM: 0.88, tier: 'clutter' },
  { id: 'stone_village_well', category: 'rural_domestic', label: 'Roofed Stone Village Well', radiusM: 1.12, heightM: 2.75, tier: 'hero' },
  { id: 'cast_iron_water_pump', category: 'rural_domestic', label: 'Village Hand Water Pump', radiusM: 0.48, heightM: 1.32, tier: 'medium' },
  { id: 'clothesline_post_rig', category: 'rural_domestic', label: 'Courtyard Hanging Laundry Line', radiusM: 1.65, heightM: 2.35, tier: 'medium' },
  { id: 'hay_bale_stack', category: 'rural_domestic', label: 'Golden Harvest Hay Bales', radiusM: 1.05, heightM: 1.15, tier: 'medium' },
  { id: 'grain_sack_pile', category: 'rural_domestic', label: 'Burlap Flour & Grain Sacks', radiusM: 0.72, heightM: 0.85, tier: 'clutter' },

  // Industrial, Maritime, Ruins & Airship (9)
  { id: 'timber_log_stack', category: 'industrial', label: 'Stacked Sawmill Timber Logs', radiusM: 1.18, heightM: 1.12, tier: 'medium' },
  { id: 'coal_hopper_pile', category: 'industrial', label: 'Cinder & Coal Bunkering Pile', radiusM: 1.05, heightM: 0.92, tier: 'medium' },
  { id: 'factory_steam_valve', category: 'industrial', label: 'Industrial Steam Manifold', radiusM: 0.56, heightM: 1.48, tier: 'medium' },
  { id: 'dock_mooring_bollard', category: 'maritime_airship', label: 'Heavy Iron Mooring Bollard', radiusM: 0.46, heightM: 0.82, tier: 'medium' },
  { id: 'coiled_hawser_rope', category: 'maritime_airship', label: 'Coiled Hemp Mooring Hawser', radiusM: 0.55, heightM: 0.36, tier: 'clutter' },
  { id: 'maritime_lifebuoy_post', category: 'maritime_airship', label: 'Harbor Lifebuoy Safety Post', radiusM: 0.42, heightM: 1.55, tier: 'medium' },
  { id: 'naval_vent_cowl', category: 'maritime_airship', label: 'Battleship Deck Vent Cowl', radiusM: 0.58, heightM: 1.85, tier: 'hero' },
  { id: 'aether_brass_canister', category: 'maritime_airship', label: 'Pressurized Aetherite Canister', radiusM: 0.46, heightM: 1.42, tier: 'medium', hasGlow: true },
  { id: 'brass_conduit_pylon', category: 'maritime_airship', label: 'Airship Brass Conduit Pylon', radiusM: 0.54, heightM: 3.15, tier: 'hero', hasGlow: true },
  { id: 'ancient_stone_brazier', category: 'civic_monuments', label: 'Ruined Aether Stone Brazier', radiusM: 0.68, heightM: 1.65, tier: 'hero', hasGlow: true },
] as const;

export const WORLD_PROP_BY_ID: ReadonlyMap<string, WorldPropDefinition> = new Map(
  WORLD_PROP_CATALOG.map((p) => [p.id, p]),
);

export interface WorldPropPlacement {
  propId: string;
  /** World X in Three.js meters. */
  x: number;
  /** World Y in Three.js meters. */
  y: number;
  /** World Z in Three.js meters. */
  z: number;
  rotY: number;
  scale: number;
  /** Tactical 2D coordinates for deterministic spatial/collision validation. */
  mapX: number;
  mapY: number;
  /** Context label (e.g. adjacent building family or biome zone). */
  context: string;
}

export interface OverheadWireSpan {
  start: THREE.Vector3;
  end: THREE.Vector3;
  sagM: number;
  kind: 'telegraph' | 'tram' | 'clothesline';
  seed: number;
}

export interface WorldPropsLayoutPlan {
  placements: WorldPropPlacement[];
  wireSpans: OverheadWireSpan[];
  distinctPropIds: string[];
}

export interface WorldPropsSystemHandle {
  root: THREE.Group;
  plan: WorldPropsLayoutPlan;
  instancedMeshCount: number;
  totalInstances: number;
  lanternAnchors: Array<{ x: number; y: number; z: number; lampY: number }>;
  setGlowIntensity: (intensity: number) => void;
  setDrawDistanceScale: (scale: number) => void;
  update: (cameraPos: THREE.Vector3) => void;
  dispose: () => void;
}

// ---------------------------------------------------------------------------
// Deterministic Seeded PRNG (Mulberry32) — ZERO Math.random()!
// ---------------------------------------------------------------------------
function hashString32(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Geometry Builder Helpers (Vertex-Colored Composite Meshes)
// ---------------------------------------------------------------------------
interface PropGeometryPair {
  solid: THREE.BufferGeometry;
  glow: THREE.BufferGeometry | null;
}

const _tmpColor = new THREE.Color();

function paintGeometry(
  raw: THREE.BufferGeometry,
  hex: number,
  shadeBottom = 0.84,
  shadeTop = 1.08,
): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!g.attributes.normal) {
    g.computeVertexNormals();
  }
  // Remove UVs if mixed across primitives so mergeGeometries never mismatches attributes
  if (g.attributes.uv) {
    g.deleteAttribute('uv');
  }
  const pos = g.attributes.position as THREE.BufferAttribute;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const spanY = Math.max(0.001, maxY - minY);
  _tmpColor.setHex(hex);
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - minY) / spanY;
    const mul = shadeBottom + (shadeTop - shadeBottom) * t;
    colors[i * 3] = Math.min(1, _tmpColor.r * mul);
    colors[i * 3 + 1] = Math.min(1, _tmpColor.g * mul);
    colors[i * 3 + 2] = Math.min(1, _tmpColor.b * mul);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  raw.dispose();
  return g;
}

class CompositePartBuilder {
  private solidParts: THREE.BufferGeometry[] = [];
  private glowParts: THREE.BufferGeometry[] = [];

  private addGeom(
    geom: THREE.BufferGeometry,
    hex: number,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
    glow = false,
  ): this {
    if (rx !== 0) geom.rotateX(rx);
    if (ry !== 0) geom.rotateY(ry);
    if (rz !== 0) geom.rotateZ(rz);
    if (px !== 0 || py !== 0 || pz !== 0) geom.translate(px, py, pz);
    const painted = paintGeometry(geom, hex, glow ? 0.98 : 0.84, glow ? 1.05 : 1.07);
    if (glow) {
      this.glowParts.push(painted);
    } else {
      this.solidParts.push(painted);
    }
    return this;
  }

  box(
    w: number,
    h: number,
    d: number,
    hex: number,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
    glow = false,
  ): this {
    return this.addGeom(new THREE.BoxGeometry(w, h, d), hex, px, py, pz, rx, ry, rz, glow);
  }

  cyl(
    rTop: number,
    rBot: number,
    h: number,
    segs: number,
    hex: number,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
    glow = false,
  ): this {
    return this.addGeom(
      new THREE.CylinderGeometry(rTop, rBot, h, segs),
      hex,
      px,
      py,
      pz,
      rx,
      ry,
      rz,
      glow,
    );
  }

  cone(
    r: number,
    h: number,
    segs: number,
    hex: number,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
    glow = false,
  ): this {
    return this.addGeom(new THREE.ConeGeometry(r, h, segs), hex, px, py, pz, rx, ry, rz, glow);
  }

  sphere(
    r: number,
    wSegs: number,
    hSegs: number,
    hex: number,
    px: number,
    py: number,
    pz: number,
    sx = 1,
    sy = 1,
    sz = 1,
    glow = false,
  ): this {
    const g = new THREE.SphereGeometry(r, wSegs, hSegs);
    if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
    return this.addGeom(g, hex, px, py, pz, 0, 0, 0, glow);
  }

  torus(
    r: number,
    tube: number,
    rSegs: number,
    tSegs: number,
    hex: number,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ): this {
    return this.addGeom(
      new THREE.TorusGeometry(r, tube, rSegs, tSegs),
      hex,
      px,
      py,
      pz,
      rx,
      ry,
      rz,
      false,
    );
  }

  dodeca(
    r: number,
    hex: number,
    px: number,
    py: number,
    pz: number,
    sx = 1,
    sy = 1,
    sz = 1,
  ): this {
    const g = new THREE.DodecahedronGeometry(r, 0);
    if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
    return this.addGeom(g, hex, px, py, pz);
  }

  build(): PropGeometryPair {
    const solid =
      this.solidParts.length > 0
        ? mergeGeometries(this.solidParts, false)
        : paintGeometry(new THREE.BoxGeometry(0.1, 0.1, 0.1), 0x888888);
    for (const p of this.solidParts) p.dispose();
    let glow: THREE.BufferGeometry | null = null;
    if (this.glowParts.length > 0) {
      glow = mergeGeometries(this.glowParts, false);
      for (const p of this.glowParts) p.dispose();
    }
    if (!solid) {
      throw new Error('Failed to merge world prop solid geometry');
    }
    solid.computeBoundingSphere();
    if (glow) glow.computeBoundingSphere();
    return { solid, glow };
  }
}

// ---------------------------------------------------------------------------
// 68 Sculpted Procedural Prop Geometry Builders
// ---------------------------------------------------------------------------
export function buildWorldPropGeometry(propId: string): PropGeometryPair {
  const b = new CompositePartBuilder();
  const IRON = 0x2a3139;
  const IRON_DARK = 0x1e242b;
  const BRASS = 0xc59a47;
  const COPPER = 0x567c72;
  const WOOD = 0x7b5435;
  const WOOD_DARK = 0x563923;
  const WOOD_LIGHT = 0xa97d50;
  const STONE = 0xbeb5a5;
  const STONE_DARK = 0x878075;
  const MARBLE = 0xe7dfd1;
  const WARM_GLOW = 0xffe49c;
  const AETHER_GLOW = 0x7fe6ff;
  const RED_FABRIC = 0x9f3b32;
  const BLUE_FABRIC = 0x2c567d;
  const CREAM_FABRIC = 0xefe3cb;
  const GREEN_FOLIAGE = 0x4b7740;
  const WICKER = 0xb98d52;

  switch (propId) {
    // --- LIGHTING ---
    case 'gas_streetlamp':
      b.cyl(0.22, 0.28, 0.22, 8, IRON_DARK, 0, 0.11, 0)
        .cyl(0.14, 0.21, 0.65, 8, IRON, 0, 0.52, 0)
        .cyl(0.065, 0.11, 2.45, 8, IRON, 0, 2.05, 0)
        .box(0.55, 0.05, 0.05, IRON, 0, 3.05, 0)
        .cyl(0.18, 0.12, 0.1, 6, IRON_DARK, 0, 3.3, 0)
        .cyl(0.21, 0.16, 0.44, 6, WARM_GLOW, 0, 3.56, 0, 0, 0, 0, true)
        .cone(0.27, 0.22, 6, IRON_DARK, 0, 3.88, 0)
        .sphere(0.06, 6, 5, BRASS, 0, 4.02, 0);
      break;

    case 'double_boulevard_lamp':
      b.cyl(0.28, 0.34, 0.28, 8, STONE_DARK, 0, 0.14, 0)
        .cyl(0.18, 0.24, 0.85, 8, IRON, 0, 0.68, 0)
        .cyl(0.08, 0.13, 2.85, 8, IRON, 0, 2.45, 0)
        .box(1.18, 0.07, 0.07, IRON, 0, 3.82, 0)
        .cyl(0.05, 0.05, 0.28, 6, IRON, -0.54, 3.96, 0)
        .cyl(0.05, 0.05, 0.28, 6, IRON, 0.54, 3.96, 0)
        .cyl(0.19, 0.14, 0.38, 6, WARM_GLOW, -0.54, 4.24, 0, 0, 0, 0, true)
        .cyl(0.19, 0.14, 0.38, 6, WARM_GLOW, 0.54, 4.24, 0, 0, 0, 0, true)
        .cone(0.24, 0.18, 6, COPPER, -0.54, 4.5, 0)
        .cone(0.24, 0.18, 6, COPPER, 0.54, 4.5, 0)
        .cone(0.14, 0.26, 6, BRASS, 0, 4.02, 0);
      break;

    case 'wall_bracket_lantern':
      b.cyl(0.055, 0.07, 2.35, 6, IRON, 0, 1.18, 0)
        .box(0.06, 0.06, 0.52, IRON, 0, 2.28, 0.24)
        .box(0.04, 0.36, 0.04, IRON, 0, 2.1, 0.14, 0.65, 0, 0)
        .cyl(0.16, 0.12, 0.32, 6, WARM_GLOW, 0, 2.48, 0.44, 0, 0, 0, true)
        .cone(0.22, 0.16, 6, IRON_DARK, 0, 2.72, 0.44);
      break;

    case 'dock_harbor_lamp':
      b.cyl(0.14, 0.17, 3.1, 7, WOOD_DARK, 0, 1.55, 0)
        .box(0.1, 0.1, 0.72, WOOD_DARK, 0, 3.05, 0.28)
        .cyl(0.03, 0.03, 0.26, 5, IRON, 0, 2.86, 0.56)
        .cyl(0.16, 0.16, 0.34, 6, WARM_GLOW, 0, 2.6, 0.56, 0, 0, 0, true)
        .cone(0.22, 0.14, 6, BRASS, 0, 2.82, 0.56)
        .cyl(0.18, 0.18, 0.16, 8, IRON, 0, 0.35, 0);
      break;

    case 'brass_deck_lantern':
      b.cyl(0.16, 0.22, 0.2, 8, IRON_DARK, 0, 0.1, 0)
        .cyl(0.06, 0.08, 1.65, 8, BRASS, 0, 1.0, 0)
        .cyl(0.17, 0.17, 0.34, 8, WARM_GLOW, 0, 1.98, 0, 0, 0, 0, true)
        .torus(0.18, 0.024, 5, 10, BRASS, 0, 1.82, 0, Math.PI / 2)
        .torus(0.18, 0.024, 5, 10, BRASS, 0, 2.14, 0, Math.PI / 2)
        .cone(0.22, 0.16, 8, BRASS, 0, 2.24, 0);
      break;

    // --- SEATING ---
    case 'park_bench_wood':
      for (const sx of [-0.66, 0.66]) {
        b.box(0.07, 0.44, 0.52, IRON, sx, 0.22, 0)
          .box(0.06, 0.56, 0.07, IRON, sx, 0.68, -0.22, -0.18, 0, 0)
          .box(0.06, 0.06, 0.44, IRON, sx, 0.62, 0.02);
      }
      for (const sz of [-0.14, 0.0, 0.14]) {
        b.box(1.56, 0.045, 0.11, WOOD, 0, 0.46, sz);
      }
      for (const sy of [0.64, 0.78, 0.91]) {
        b.box(1.56, 0.1, 0.04, WOOD, 0, sy, -0.22 - (sy - 0.64) * 0.18, -0.18, 0, 0);
      }
      break;

    case 'ornate_stone_bench':
      b.box(1.75, 0.12, 0.62, STONE, 0, 0.48, 0)
        .box(1.82, 0.06, 0.68, MARBLE, 0, 0.55, 0)
        .box(0.24, 0.44, 0.54, STONE_DARK, -0.62, 0.22, 0)
        .box(0.24, 0.44, 0.54, STONE_DARK, 0.62, 0.22, 0)
        .box(0.14, 0.22, 0.56, STONE, -0.82, 0.66, 0)
        .box(0.14, 0.22, 0.56, STONE, 0.82, 0.66, 0);
      break;

    case 'station_waiting_bench':
      for (const sx of [-0.82, 0, 0.82]) {
        b.box(0.08, 0.46, 0.88, IRON_DARK, sx, 0.23, 0)
          .box(0.08, 0.58, 0.08, IRON_DARK, sx, 0.72, 0);
      }
      b.box(1.9, 0.05, 0.34, WOOD_DARK, 0, 0.48, 0.24)
        .box(1.9, 0.05, 0.34, WOOD_DARK, 0, 0.48, -0.24)
        .box(1.9, 0.44, 0.06, WOOD, 0, 0.76, 0);
      break;

    // --- SANITATION & POSTAL ---
    case 'cast_iron_trash_bin':
      b.cyl(0.24, 0.2, 0.76, 8, IRON, 0, 0.42, 0)
        .cyl(0.26, 0.26, 0.07, 8, IRON_DARK, 0, 0.8, 0)
        .cyl(0.24, 0.28, 0.08, 8, IRON_DARK, 0, 0.04, 0)
        .torus(0.24, 0.025, 5, 10, BRASS, 0, 0.62, 0, Math.PI / 2);
      break;

    case 'ornate_park_bin':
      b.cyl(0.26, 0.19, 0.68, 10, 0x355144, 0, 0.38, 0)
        .cyl(0.28, 0.28, 0.06, 10, IRON_DARK, 0, 0.74, 0)
        .cone(0.22, 0.16, 10, 0x355144, 0, 0.86, 0)
        .cyl(0.18, 0.22, 0.08, 10, IRON_DARK, 0, 0.04, 0);
      break;

    case 'ardenna_postbox':
      b.cyl(0.28, 0.32, 0.18, 10, IRON_DARK, 0, 0.09, 0)
        .cyl(0.24, 0.25, 1.05, 10, BLUE_FABRIC, 0, 0.68, 0)
        .cyl(0.28, 0.28, 0.08, 10, BLUE_FABRIC, 0, 1.24, 0)
        .sphere(0.25, 8, 6, BLUE_FABRIC, 0, 1.28, 0, 1, 0.65, 1)
        .box(0.22, 0.06, 0.08, BRASS, 0, 1.04, 0.22)
        .box(0.18, 0.24, 0.05, CREAM_FABRIC, 0, 0.78, 0.23);
      break;

    case 'wall_letterbox':
      b.cyl(0.05, 0.06, 1.15, 6, IRON, 0, 0.58, 0)
        .box(0.36, 0.48, 0.26, 0x9b362b, 0, 1.16, 0.04)
        .box(0.4, 0.06, 0.3, IRON_DARK, 0, 1.42, 0.04, 0.15, 0, 0)
        .box(0.22, 0.05, 0.05, BRASS, 0, 1.28, 0.17);
      break;

    // --- BICYCLES & CARTS ---
    case 'vintage_bicycle':
      b.torus(0.34, 0.032, 6, 14, IRON_DARK, -0.52, 0.34, 0)
        .torus(0.34, 0.032, 6, 14, IRON_DARK, 0.52, 0.34, 0)
        .cyl(0.025, 0.025, 0.62, 5, BLUE_FABRIC, -0.22, 0.56, 0, 0, 0, -0.55)
        .cyl(0.025, 0.025, 0.68, 5, BLUE_FABRIC, 0.06, 0.72, 0, 0, 0, 1.52)
        .cyl(0.025, 0.025, 0.66, 5, BLUE_FABRIC, 0.38, 0.62, 0, 0, 0, 0.32)
        .cyl(0.022, 0.022, 0.56, 5, BLUE_FABRIC, 0.05, 0.48, 0, 0, 0, -0.78)
        .box(0.22, 0.07, 0.13, WOOD_DARK, -0.18, 0.88, 0)
        .box(0.06, 0.04, 0.44, IRON, 0.44, 0.98, 0)
        .box(0.24, 0.18, 0.22, WICKER, 0.56, 0.82, 0);
      break;

    case 'bicycle_rack_pair':
      b.box(1.9, 0.06, 0.62, IRON_DARK, 0, 0.03, 0);
      for (const sx of [-0.62, 0, 0.62]) {
        b.torus(0.26, 0.026, 5, 10, IRON, sx, 0.28, 0);
      }
      for (const bx of [-0.36, 0.36]) {
        b.torus(0.33, 0.03, 5, 12, IRON_DARK, bx, 0.34, -0.45, 0, Math.PI / 2)
          .torus(0.33, 0.03, 5, 12, IRON_DARK, bx, 0.34, 0.45, 0, Math.PI / 2)
          .cyl(0.025, 0.025, 0.72, 5, bx < 0 ? RED_FABRIC : BLUE_FABRIC, bx, 0.68, 0, Math.PI / 2)
          .box(0.14, 0.06, 0.2, WOOD_DARK, bx, 0.86, -0.15)
          .box(0.4, 0.04, 0.05, IRON, bx, 0.96, 0.36);
      }
      break;

    case 'wooden_handcart':
      b.box(1.26, 0.42, 0.84, WOOD, 0, 0.66, 0)
        .box(1.16, 0.32, 0.74, WOOD_DARK, 0, 0.74, 0)
        .torus(0.38, 0.042, 6, 12, WOOD_DARK, 0, 0.38, 0.48)
        .torus(0.38, 0.042, 6, 12, WOOD_DARK, 0, 0.38, -0.48)
        .cyl(0.035, 0.035, 1.06, 6, IRON, 0, 0.38, 0, Math.PI / 2)
        .box(0.75, 0.06, 0.06, WOOD_LIGHT, 0.92, 0.62, 0.32, 0, 0, -0.16)
        .box(0.75, 0.06, 0.06, WOOD_LIGHT, 0.92, 0.62, -0.32, 0, 0, -0.16)
        .box(0.06, 0.42, 0.06, WOOD_DARK, -0.52, 0.22, 0.32)
        .box(0.06, 0.42, 0.06, WOOD_DARK, -0.52, 0.22, -0.32)
        .box(0.46, 0.36, 0.44, 0xcab082, -0.16, 0.98, 0.04);
      break;

    case 'station_luggage_trolley':
      b.box(1.36, 0.08, 0.78, WOOD_DARK, 0, 0.24, 0)
        .cyl(0.14, 0.14, 0.08, 8, IRON_DARK, -0.52, 0.14, 0.36, Math.PI / 2)
        .cyl(0.14, 0.14, 0.08, 8, IRON_DARK, -0.52, 0.14, -0.36, Math.PI / 2)
        .cyl(0.14, 0.14, 0.08, 8, IRON_DARK, 0.52, 0.14, 0.36, Math.PI / 2)
        .cyl(0.14, 0.14, 0.08, 8, IRON_DARK, 0.52, 0.14, -0.36, Math.PI / 2)
        .cyl(0.03, 0.03, 1.32, 6, BRASS, -0.62, 0.9, 0.34)
        .cyl(0.03, 0.03, 1.32, 6, BRASS, -0.62, 0.9, -0.34)
        .cyl(0.03, 0.03, 1.32, 6, BRASS, 0.62, 0.9, 0.34)
        .cyl(0.03, 0.03, 1.32, 6, BRASS, 0.62, 0.9, -0.34)
        .box(1.28, 0.05, 0.05, BRASS, 0, 1.56, 0.34)
        .box(1.28, 0.05, 0.05, BRASS, 0, 1.56, -0.34)
        .box(0.05, 0.05, 0.72, BRASS, 0, 1.56, 0)
        .box(0.62, 0.38, 0.44, 0x764427, -0.18, 0.47, 0)
        .box(0.46, 0.3, 0.36, 0x9b6637, 0.28, 0.43, 0.04)
        .box(0.48, 0.24, 0.34, 0x4b5d47, -0.14, 0.78, -0.02);
      break;

    case 'garden_wheelbarrow':
      b.box(0.78, 0.34, 0.58, WOOD, 0.04, 0.48, 0, 0, 0, 0.12)
        .torus(0.22, 0.038, 6, 12, IRON_DARK, 0.56, 0.22, 0)
        .box(1.18, 0.05, 0.05, WOOD_LIGHT, -0.08, 0.44, 0.24, 0, 0, -0.14)
        .box(1.18, 0.05, 0.05, WOOD_LIGHT, -0.08, 0.44, -0.24, 0, 0, -0.14)
        .box(0.05, 0.34, 0.05, WOOD_DARK, -0.32, 0.18, 0.22)
        .box(0.05, 0.34, 0.05, WOOD_DARK, -0.32, 0.18, -0.22)
        .dodeca(0.24, 0x5c462e, 0.04, 0.66, 0, 1.3, 0.65, 1.0);
      break;

    case 'market_pushcart':
      b.box(1.68, 0.54, 0.96, WOOD, 0, 0.68, 0)
        .torus(0.42, 0.045, 6, 12, WOOD_DARK, -0.22, 0.42, 0.54)
        .torus(0.42, 0.045, 6, 12, WOOD_DARK, -0.22, 0.42, -0.54)
        .box(0.06, 0.48, 0.06, WOOD_DARK, 0.64, 0.24, 0.38)
        .box(0.06, 0.48, 0.06, WOOD_DARK, 0.64, 0.24, -0.38)
        .cyl(0.032, 0.032, 1.38, 6, WOOD_DARK, -0.78, 1.48, 0.44)
        .cyl(0.032, 0.032, 1.38, 6, WOOD_DARK, 0.78, 1.48, 0.44)
        .cyl(0.032, 0.032, 1.38, 6, WOOD_DARK, -0.78, 1.48, -0.44)
        .cyl(0.032, 0.032, 1.38, 6, WOOD_DARK, 0.78, 1.48, -0.44)
        .box(1.88, 0.14, 1.14, RED_FABRIC, 0, 2.16, 0)
        .box(1.88, 0.16, 0.14, CREAM_FABRIC, 0, 2.04, 0.56)
        .box(1.88, 0.16, 0.14, CREAM_FABRIC, 0, 2.04, -0.56)
        .sphere(0.18, 6, 5, 0xd87b33, -0.42, 1.04, 0.1)
        .sphere(0.18, 6, 5, 0x628c3a, 0.02, 1.04, -0.06)
        .sphere(0.18, 6, 5, 0xc84539, 0.44, 1.04, 0.08);
      break;

    // --- CONTAINERS ---
    case 'oak_barrel_single':
      b.cyl(0.28, 0.28, 0.92, 10, WOOD, 0, 0.46, 0)
        .cyl(0.32, 0.32, 0.48, 10, WOOD, 0, 0.46, 0)
        .torus(0.31, 0.022, 5, 10, IRON_DARK, 0, 0.22, 0, Math.PI / 2)
        .torus(0.31, 0.022, 5, 10, IRON_DARK, 0, 0.7, 0, Math.PI / 2);
      break;

    case 'oak_barrel_cluster':
      for (const [bx, bz] of [[-0.36, -0.18], [0.34, -0.16], [0.0, 0.36]]) {
        b.cyl(0.27, 0.27, 0.88, 8, WOOD, bx, 0.44, bz)
          .cyl(0.3, 0.3, 0.44, 8, WOOD_LIGHT, bx, 0.44, bz)
          .torus(0.295, 0.02, 5, 8, IRON_DARK, bx, 0.22, bz, Math.PI / 2)
          .torus(0.295, 0.02, 5, 8, IRON_DARK, bx, 0.66, bz, Math.PI / 2);
      }
      b.cyl(0.25, 0.25, 0.82, 8, WOOD_DARK, -0.02, 1.12, 0.04, Math.PI / 2, 0.4, 0);
      break;

    case 'wine_cask_stand':
      b.box(0.82, 0.38, 0.14, WOOD_DARK, 0, 0.19, 0.28)
        .box(0.82, 0.38, 0.14, WOOD_DARK, 0, 0.19, -0.28)
        .cyl(0.36, 0.36, 1.05, 10, WOOD, 0, 0.68, 0, 0, 0, Math.PI / 2)
        .torus(0.36, 0.025, 5, 10, IRON_DARK, -0.32, 0.68, 0, 0, Math.PI / 2)
        .torus(0.36, 0.025, 5, 10, IRON_DARK, 0.32, 0.68, 0, 0, Math.PI / 2)
        .cyl(0.035, 0.035, 0.16, 6, BRASS, 0.56, 0.56, 0, 0, 0, Math.PI / 2);
      break;

    case 'steel_oil_drum':
      for (const [ox, oz, hex] of [[-0.28, -0.08, 0x4d5b66], [0.3, 0.14, 0x705144]]) {
        b.cyl(0.27, 0.27, 0.94, 10, hex, ox, 0.47, oz)
          .torus(0.275, 0.02, 5, 10, IRON_DARK, ox, 0.32, oz, Math.PI / 2)
          .torus(0.275, 0.02, 5, 10, IRON_DARK, ox, 0.62, oz, Math.PI / 2);
      }
      break;

    case 'wooden_supply_crate_stack':
      b.box(0.88, 0.72, 0.78, WOOD_LIGHT, -0.24, 0.36, -0.1)
        .box(0.68, 0.58, 0.64, WOOD, 0.44, 0.29, 0.22, 0, 0.24, 0)
        .box(0.64, 0.54, 0.6, WOOD, -0.14, 0.98, -0.04, 0, -0.18, 0)
        .box(0.92, 0.08, 0.82, WOOD_DARK, -0.24, 0.72, -0.1);
      break;

    case 'milk_churn_cans':
      for (const [mx, mz] of [[-0.2, 0.06], [0.22, -0.1], [0.02, 0.24]]) {
        b.cyl(0.15, 0.16, 0.52, 8, 0xbec5cc, mx, 0.26, mz)
          .cyl(0.09, 0.15, 0.16, 8, 0xd4dbe2, mx, 0.6, mz)
          .cyl(0.11, 0.11, 0.06, 8, 0x9aa4ae, mx, 0.71, mz);
      }
      break;

    // --- COMMERCE, KIOSKS, BOOKSTALLS & TENTS ---
    case 'newspaper_kiosk':
      b.cyl(1.12, 1.18, 0.24, 8, STONE_DARK, 0, 0.12, 0)
        .cyl(1.02, 1.04, 1.05, 8, 0x2d4e43, 0, 0.76, 0)
        .cyl(0.96, 0.96, 1.02, 8, WARM_GLOW, 0, 1.76, 0, 0, 0, 0, true)
        .cyl(1.06, 1.06, 0.14, 8, 0x2d4e43, 0, 2.3, 0)
        .cone(1.26, 0.78, 8, COPPER, 0, 2.74, 0)
        .cyl(0.08, 0.14, 0.26, 6, BRASS, 0, 3.22, 0)
        .box(1.12, 0.14, 0.42, WOOD_DARK, 0, 1.24, 0.98)
        .box(0.32, 0.12, 0.24, CREAM_FABRIC, -0.26, 1.35, 1.0)
        .box(0.32, 0.1, 0.24, 0xe8d9bc, 0.24, 1.34, 1.0);
      break;

    case 'bookshop_bookstall':
      b.box(1.76, 0.88, 0.72, WOOD_DARK, 0, 0.44, 0)
        .box(1.84, 0.08, 0.84, WOOD, 0, 0.9, 0.04, 0.16, 0, 0)
        .box(1.76, 0.56, 0.08, WOOD_DARK, 0, 1.22, -0.34)
        .box(1.86, 0.08, 0.52, RED_FABRIC, 0, 1.52, -0.14, 0.28, 0, 0);
      for (let i = 0; i < 6; i++) {
        const bx = -0.68 + i * 0.27;
        const bHex = [0x9e3c33, 0x2f5a7f, 0x45704a, 0xc39241, 0x6f435a, 0xd9ccb2][i];
        b.box(0.2, 0.24, 0.16, bHex, bx, 1.04, 0.12, -0.22, 0, 0)
          .box(0.22, 0.18, 0.16, [0x45704a, 0xc39241, 0x9e3c33, 0x2f5a7f, 0xd9ccb2, 0x6f435a][i], bx, 1.12, -0.14);
      }
      break;

    case 'sidewalk_book_box':
      b.box(1.12, 0.44, 0.58, WOOD, 0, 0.68, 0)
        .box(0.08, 0.54, 0.08, WOOD_DARK, -0.48, 0.27, 0.22)
        .box(0.08, 0.54, 0.08, WOOD_DARK, 0.48, 0.27, 0.22)
        .box(0.08, 0.54, 0.08, WOOD_DARK, -0.48, 0.27, -0.22)
        .box(0.08, 0.54, 0.08, WOOD_DARK, 0.48, 0.27, -0.22);
      for (let i = 0; i < 5; i++) {
        b.box(0.16, 0.22, 0.36, [0x9e3c33, 0x3b6588, 0xd5c49c, 0x4e7448, 0x8f5d38][i], -0.4 + i * 0.2, 0.94, 0, 0, 0, (i - 2) * 0.06);
      }
      break;

    case 'market_produce_tent':
      for (const [px, pz] of [[-1.18, -0.82], [1.18, -0.82], [-1.18, 0.82], [1.18, 0.82]]) {
        b.cyl(0.045, 0.05, 2.35, 6, WOOD_DARK, px, 1.18, pz);
      }
      b.box(2.58, 0.14, 1.88, CREAM_FABRIC, 0, 2.38, 0, 0.14, 0, 0)
        .box(2.6, 0.18, 0.42, BLUE_FABRIC, 0, 2.48, -0.45, 0.14, 0, 0)
        .box(2.6, 0.18, 0.42, BLUE_FABRIC, 0, 2.34, 0.45, 0.14, 0, 0)
        .box(2.26, 0.82, 0.96, WOOD, 0, 0.41, -0.1)
        .box(0.54, 0.26, 0.54, WICKER, -0.68, 0.94, 0.02)
        .box(0.54, 0.26, 0.54, WICKER, 0, 0.94, 0.02)
        .box(0.54, 0.26, 0.54, WICKER, 0.68, 0.94, 0.02)
        .sphere(0.22, 6, 5, 0xc74936, -0.68, 1.1, 0.02)
        .sphere(0.22, 6, 5, 0xd99b32, 0, 1.1, 0.02)
        .sphere(0.22, 6, 5, 0x5c893b, 0.68, 1.1, 0.02);
      break;

    case 'flower_vendor_stall':
      b.box(1.92, 0.72, 0.92, WOOD_LIGHT, 0, 0.36, 0)
        .box(1.88, 0.36, 0.54, WOOD, 0, 0.9, -0.18)
        .cyl(0.038, 0.04, 2.15, 6, WOOD_DARK, -0.92, 1.08, -0.42)
        .cyl(0.038, 0.04, 2.15, 6, WOOD_DARK, 0.92, 1.08, -0.42)
        .box(2.12, 0.12, 1.16, 0x3b6e52, 0, 2.2, 0.04, 0.22, 0, 0);
      for (let i = 0; i < 5; i++) {
        const fx = -0.72 + i * 0.36;
        const fHex = [0xe4748f, 0xf2c64b, 0x8e6ec9, 0xf4eee0, 0xdc584e][i];
        b.cyl(0.11, 0.08, 0.24, 6, 0x9b5a3c, fx, 0.84, 0.22)
          .dodeca(0.16, fHex, fx, 1.04, 0.22)
          .dodeca(0.17, [0xf4eee0, 0xe4748f, 0xf2c64b, 0xdc584e, 0x8e6ec9][i], fx, 1.24, -0.16);
      }
      break;

    case 'bakery_bread_rack':
      b.box(1.28, 1.38, 0.56, WOOD_DARK, 0, 0.69, 0)
        .box(1.22, 0.06, 0.5, WOOD_LIGHT, 0, 0.52, 0.04)
        .box(1.22, 0.06, 0.5, WOOD_LIGHT, 0, 0.96, 0.04)
        .box(1.36, 0.12, 0.68, RED_FABRIC, 0, 1.42, 0.04, 0.22, 0, 0);
      for (const bx of [-0.34, 0.0, 0.34]) {
        b.sphere(0.14, 6, 5, 0xc78942, bx, 0.64, 0.06, 1.35, 0.72, 0.9)
          .sphere(0.13, 6, 5, 0xd89f54, bx, 1.08, 0.06, 1.25, 0.7, 0.9);
      }
      break;

    case 'striped_shop_canopy':
      b.cyl(0.045, 0.05, 2.45, 6, IRON, -1.08, 1.22, 0.64)
        .cyl(0.045, 0.05, 2.45, 6, IRON, 1.08, 1.22, 0.64)
        .cyl(0.045, 0.05, 2.65, 6, IRON, -1.08, 1.32, -0.64)
        .cyl(0.045, 0.05, 2.65, 6, IRON, 1.08, 1.32, -0.64)
        .box(2.42, 0.1, 1.56, CREAM_FABRIC, 0, 2.54, 0, 0.16, 0, 0)
        .box(0.42, 0.12, 1.58, RED_FABRIC, -0.78, 2.55, 0, 0.16, 0, 0)
        .box(0.42, 0.12, 1.58, RED_FABRIC, 0.0, 2.55, 0, 0.16, 0, 0)
        .box(0.42, 0.12, 1.58, RED_FABRIC, 0.78, 2.55, 0, 0.16, 0, 0);
      break;

    case 'wood_pergola_awning':
      for (const [px, pz] of [[-1.16, -0.78], [1.16, -0.78], [-1.16, 0.78], [1.16, 0.78]]) {
        b.box(0.12, 2.48, 0.12, WOOD_DARK, px, 1.24, pz);
      }
      b.box(2.58, 0.12, 0.14, WOOD, 0, 2.52, -0.78)
        .box(2.58, 0.12, 0.14, WOOD, 0, 2.52, 0.78);
      for (let i = -3; i <= 3; i++) {
        b.box(0.09, 0.1, 1.82, WOOD_LIGHT, i * 0.36, 2.62, 0);
      }
      b.dodeca(0.32, GREEN_FOLIAGE, -0.82, 2.74, -0.42, 1.4, 0.5, 1.2)
        .dodeca(0.32, 0x5c8c48, 0.68, 2.74, 0.38, 1.4, 0.5, 1.1);
      break;

    // --- BASKETS ---
    case 'wicker_produce_basket':
      b.cyl(0.28, 0.21, 0.38, 8, WICKER, -0.2, 0.19, 0)
        .cyl(0.24, 0.18, 0.32, 8, 0xa87c45, 0.24, 0.16, 0.14)
        .sphere(0.18, 6, 5, 0xc94a3b, -0.2, 0.42, 0, 1.1, 0.75, 1.1)
        .sphere(0.15, 6, 5, 0x70993e, 0.24, 0.35, 0.14, 1.05, 0.72, 1.05);
      break;

    case 'bread_wicker_basket':
      b.cyl(0.26, 0.2, 0.48, 8, WICKER, 0, 0.24, 0)
        .cyl(0.06, 0.06, 0.52, 6, 0xd49c50, -0.07, 0.52, 0.02, 0.12, 0, 0.18)
        .cyl(0.06, 0.06, 0.56, 6, 0xc3843d, 0.08, 0.54, -0.04, -0.1, 0, -0.14);
      break;

    case 'laundry_basket':
      b.cyl(0.3, 0.22, 0.38, 8, WICKER, 0, 0.19, 0)
        .dodeca(0.22, CREAM_FABRIC, -0.06, 0.42, 0, 1.1, 0.65, 1.0)
        .dodeca(0.18, 0x8ea9be, 0.1, 0.44, 0.06, 1.0, 0.6, 0.9);
      break;

    // --- CAFE TABLES & CHAIRS ---
    case 'cafe_bistro_table':
      b.cyl(0.26, 0.32, 0.07, 8, IRON_DARK, 0, 0.035, 0)
        .cyl(0.045, 0.06, 0.68, 8, IRON, 0, 0.38, 0)
        .cyl(0.44, 0.44, 0.055, 12, MARBLE, 0, 0.74, 0)
        .cyl(0.06, 0.05, 0.1, 6, CREAM_FABRIC, 0.14, 0.81, -0.06)
        .cyl(0.045, 0.045, 0.16, 6, 0x3b6340, -0.12, 0.84, 0.08);
      break;

    case 'cafe_table_umbrella':
      b.cyl(0.28, 0.34, 0.08, 8, IRON_DARK, 0, 0.04, 0)
        .cyl(0.05, 0.06, 0.72, 8, IRON, 0, 0.4, 0)
        .cyl(0.48, 0.48, 0.055, 12, MARBLE, 0, 0.76, 0)
        .cyl(0.035, 0.038, 2.38, 6, WOOD, 0, 1.22, 0)
        .cone(1.16, 0.44, 8, CREAM_FABRIC, 0, 2.28, 0)
        .cone(1.18, 0.14, 8, RED_FABRIC, 0, 2.08, 0)
        // Two tucked chairs right beside table
        .box(0.38, 0.05, 0.38, WOOD, -0.62, 0.44, 0)
        .box(0.05, 0.46, 0.38, IRON, -0.8, 0.68, 0)
        .box(0.38, 0.05, 0.38, WOOD, 0.62, 0.44, 0)
        .box(0.05, 0.46, 0.38, IRON, 0.8, 0.68, 0);
      break;

    case 'cafe_bentwood_chair':
      b.cyl(0.21, 0.21, 0.045, 8, WOOD, 0, 0.44, 0);
      for (const [lx, lz] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) {
        b.cyl(0.02, 0.022, 0.44, 5, WOOD_DARK, lx, 0.22, lz);
      }
      b.torus(0.18, 0.022, 5, 10, WOOD_DARK, 0, 0.68, -0.17);
      break;

    case 'patio_chair_pair':
      for (const cx of [-0.36, 0.36]) {
        const rot = cx < 0 ? 0.28 : -0.28;
        b.box(0.38, 0.05, 0.38, IRON, cx, 0.44, 0, 0, rot, 0)
          .box(0.05, 0.44, 0.36, IRON_DARK, cx, 0.22, 0, 0, rot, 0)
          .box(0.38, 0.44, 0.04, IRON, cx, 0.68, -0.18, 0, rot, 0);
      }
      break;

    case 'cafe_chalkboard_menu':
      b.box(0.56, 0.96, 0.05, WOOD_DARK, 0, 0.56, 0.14, -0.18, 0, 0)
        .box(0.46, 0.72, 0.06, 0x22292d, 0, 0.6, 0.15, -0.18, 0, 0)
        .box(0.56, 0.96, 0.05, WOOD_DARK, 0, 0.56, -0.14, 0.18, 0, 0);
      break;

    // --- SUITCASES & LUGGAGE ---
    case 'leather_suitcase_stack':
      b.box(0.68, 0.26, 0.44, 0x79492a, 0, 0.13, 0)
        .box(0.56, 0.22, 0.38, 0x9b683b, -0.04, 0.37, 0.02, 0, 0.22, 0)
        .box(0.18, 0.05, 0.05, BRASS, 0.0, 0.5, 0.02)
        .box(0.24, 0.42, 0.18, 0x5c3722, 0.42, 0.21, -0.04, 0, -0.35, 0);
      break;

    case 'vintage_steamer_trunk':
      b.box(0.92, 0.56, 0.56, 0x4b5c49, 0, 0.28, 0)
        .box(0.94, 0.06, 0.58, WOOD_DARK, 0, 0.58, 0)
        .box(0.08, 0.58, 0.58, BRASS, -0.34, 0.3, 0)
        .box(0.08, 0.58, 0.58, BRASS, 0.34, 0.3, 0);
      break;

    // --- POSTER COLUMNS, FOUNTAINS, STATUES & MONUMENTS ---
    case 'morris_poster_column':
      b.cyl(0.68, 0.74, 0.36, 12, IRON_DARK, 0, 0.18, 0)
        .cyl(0.6, 0.6, 2.05, 12, CREAM_FABRIC, 0, 1.38, 0)
        .cyl(0.61, 0.61, 0.62, 12, BLUE_FABRIC, 0, 1.62, 0)
        .cyl(0.615, 0.615, 0.44, 12, RED_FABRIC, 0, 1.02, 0)
        .cyl(0.72, 0.66, 0.16, 12, 0x2e4a41, 0, 2.48, 0)
        .sphere(0.64, 10, 7, COPPER, 0, 2.66, 0, 1, 0.85, 1)
        .cone(0.14, 0.42, 8, BRASS, 0, 3.24, 0);
      break;

    case 'theater_playbill_board':
      b.cyl(0.06, 0.07, 2.15, 6, IRON_DARK, -0.72, 1.08, 0)
        .cyl(0.06, 0.07, 2.15, 6, IRON_DARK, 0.72, 1.08, 0)
        .box(1.52, 1.18, 0.12, 0x2f4b43, 0, 1.48, 0)
        .box(1.32, 0.94, 0.14, CREAM_FABRIC, 0, 1.48, 0)
        .box(0.54, 0.72, 0.15, RED_FABRIC, -0.34, 1.48, 0)
        .box(0.54, 0.72, 0.15, BLUE_FABRIC, 0.34, 1.48, 0)
        .box(1.64, 0.14, 0.24, COPPER, 0, 2.12, 0);
      break;

    case 'tiered_stone_fountain':
      b.cyl(1.78, 1.9, 0.56, 12, STONE, 0, 0.28, 0)
        .cyl(1.62, 1.62, 0.48, 12, 0x4c8ca6, 0, 0.34, 0)
        .cyl(0.38, 0.52, 1.15, 10, STONE_DARK, 0, 0.88, 0)
        .cyl(0.98, 0.56, 0.28, 12, STONE, 0, 1.48, 0)
        .cyl(0.86, 0.86, 0.12, 12, 0x62a8c2, 0, 1.58, 0)
        .cyl(0.22, 0.3, 0.82, 8, STONE_DARK, 0, 1.98, 0)
        .cyl(0.54, 0.28, 0.2, 10, STONE, 0, 2.4, 0)
        .sphere(0.22, 8, 6, MARBLE, 0, 2.72, 0, 0.85, 1.25, 0.85);
      break;

    case 'wall_lion_fountain':
      b.box(1.16, 0.52, 0.72, STONE, 0, 0.26, 0.14)
        .box(0.96, 0.36, 0.54, 0x5292ad, 0, 0.36, 0.14)
        .box(1.06, 1.56, 0.34, STONE_DARK, 0, 0.84, -0.22)
        .box(1.18, 0.14, 0.42, MARBLE, 0, 1.66, -0.22)
        .sphere(0.18, 7, 6, BRASS, 0, 1.14, -0.02);
      break;

    case 'marble_civic_statue':
      b.box(1.42, 0.34, 1.42, STONE_DARK, 0, 0.17, 0)
        .box(1.12, 1.42, 1.12, STONE, 0, 1.05, 0)
        .box(1.24, 0.14, 1.24, MARBLE, 0, 1.82, 0)
        // Sculpted heroic figure on pedestal
        .cyl(0.28, 0.34, 0.96, 8, MARBLE, 0, 2.38, 0)
        .box(0.64, 0.74, 0.34, MARBLE, 0, 3.12, 0)
        .sphere(0.19, 8, 6, MARBLE, 0, 3.68, 0)
        .cyl(0.05, 0.05, 1.45, 6, BRASS, 0.36, 3.28, 0.12, 0, 0, -0.18);
      break;

    case 'plaza_bronze_bust':
      b.box(0.92, 0.26, 0.92, STONE_DARK, 0, 0.13, 0)
        .cyl(0.32, 0.38, 1.38, 8, STONE, 0, 0.95, 0)
        .box(0.74, 0.12, 0.74, MARBLE, 0, 1.7, 0)
        .box(0.56, 0.36, 0.3, COPPER, 0, 1.94, 0)
        .sphere(0.18, 8, 6, COPPER, 0, 2.28, 0);
      break;

    case 'obelisk_war_monument':
      b.box(1.92, 0.36, 1.92, STONE_DARK, 0, 0.18, 0)
        .box(1.48, 0.42, 1.48, STONE, 0, 0.56, 0)
        .box(1.06, 0.88, 1.06, STONE_DARK, 0, 1.2, 0)
        .cyl(0.28, 0.46, 2.65, 4, STONE, 0, 2.95, 0, 0, Math.PI / 4)
        .cone(0.28, 0.52, 4, BRASS, 0, 4.54, 0, 0, Math.PI / 4);
      break;

    // --- FENCES, FLOWERBEDS & PLANTERS ---
    case 'wrought_iron_fence':
      b.box(2.36, 0.24, 0.26, STONE_DARK, 0, 0.12, 0)
        .box(0.24, 1.32, 0.28, STONE, -1.14, 0.66, 0)
        .box(0.24, 1.32, 0.28, STONE, 1.14, 0.66, 0)
        .box(2.12, 0.05, 0.05, IRON_DARK, 0, 1.12, 0)
        .box(2.12, 0.05, 0.05, IRON_DARK, 0, 0.42, 0);
      for (let i = -4; i <= 4; i++) {
        b.cyl(0.02, 0.02, 0.98, 5, IRON, i * 0.23, 0.72, 0)
          .cone(0.036, 0.1, 4, BRASS, i * 0.23, 1.24, 0);
      }
      break;

    case 'stone_balustrade':
      b.box(2.36, 0.22, 0.36, STONE_DARK, 0, 0.11, 0)
        .box(2.42, 0.14, 0.4, MARBLE, 0, 0.94, 0)
        .box(0.32, 0.96, 0.38, STONE, -1.12, 0.48, 0)
        .box(0.32, 0.96, 0.38, STONE, 1.12, 0.48, 0);
      for (let i = -3; i <= 3; i++) {
        b.cyl(0.075, 0.095, 0.68, 7, STONE, i * 0.28, 0.55, 0);
      }
      break;

    case 'wooden_paddock_fence':
      for (const px of [-1.18, 0, 1.18]) {
        b.box(0.12, 1.08, 0.12, WOOD_DARK, px, 0.54, 0);
      }
      b.box(2.48, 0.1, 0.06, WOOD, 0, 0.88, 0.03)
        .box(2.48, 0.1, 0.06, WOOD, 0, 0.48, 0.03);
      break;

    case 'white_picket_fence':
      b.box(2.24, 0.07, 0.06, CREAM_FABRIC, 0, 0.74, 0)
        .box(2.24, 0.07, 0.06, CREAM_FABRIC, 0, 0.28, 0);
      for (let i = -5; i <= 5; i++) {
        b.box(0.11, 0.96, 0.04, 0xf2ece0, i * 0.2, 0.48, 0.03)
          .cone(0.068, 0.12, 4, 0xf2ece0, i * 0.2, 1.0, 0.03, 0, Math.PI / 4);
      }
      break;

    case 'chain_bollard_fence':
      for (const bx of [-1.06, 0, 1.06]) {
        b.cyl(0.11, 0.14, 0.88, 8, IRON_DARK, bx, 0.44, 0)
          .sphere(0.12, 6, 5, IRON, bx, 0.9, 0);
      }
      for (const seg of [-0.53, 0.53]) {
        b.box(0.98, 0.05, 0.05, IRON, seg, 0.66, 0, 0, 0, 0);
      }
      break;

    case 'stone_flowerbed_round':
      b.cyl(1.18, 1.24, 0.34, 12, STONE, 0, 0.17, 0)
        .cyl(1.04, 1.04, 0.36, 12, 0x4f3b28, 0, 0.2, 0)
        .dodeca(0.46, GREEN_FOLIAGE, 0, 0.54, 0, 1.35, 0.72, 1.35);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const hex = [0xe46b7d, 0xf1c74b, 0xd85549, 0xf4eee2, 0x8772c9, 0xec924b][i];
        b.dodeca(0.22, hex, Math.cos(ang) * 0.68, 0.52, Math.sin(ang) * 0.68, 1.05, 0.72, 1.05);
      }
      break;

    case 'rectangular_flower_planter':
      b.box(1.56, 0.46, 0.68, STONE, 0, 0.23, 0)
        .box(1.42, 0.48, 0.54, 0x4f3b28, 0, 0.26, 0);
      for (let i = -2; i <= 2; i++) {
        b.dodeca(0.22, i % 2 === 0 ? GREEN_FOLIAGE : 0x5c8944, i * 0.3, 0.58, 0, 1.0, 0.8, 1.0)
          .sphere(0.11, 5, 4, [0xe46b7d, 0xf1c74b, 0xf4eee0, 0xd9564b, 0x8d72c9][i + 2], i * 0.28, 0.72, (i % 2) * 0.08);
      }
      break;

    case 'terracotta_potted_shrub':
      b.cyl(0.32, 0.22, 0.46, 8, 0xb15f3d, 0, 0.23, 0)
        .cyl(0.35, 0.35, 0.08, 8, 0xbe6945, 0, 0.48, 0)
        .dodeca(0.36, GREEN_FOLIAGE, 0, 0.82, 0, 0.95, 1.15, 0.95)
        .dodeca(0.22, 0x67944d, 0.08, 1.06, -0.06);
      break;

    // --- SIGNPOSTS, MANHOLES & CLOCKS ---
    case 'wooden_direction_signpost':
      b.box(0.12, 2.75, 0.12, WOOD_DARK, 0, 1.38, 0)
        .box(0.88, 0.2, 0.05, WOOD_LIGHT, 0.38, 2.48, 0.06, 0, 0.18, 0)
        .box(0.84, 0.2, 0.05, WOOD_LIGHT, -0.34, 2.18, -0.05, 0, -0.25, 0)
        .box(0.76, 0.18, 0.05, CREAM_FABRIC, 0.24, 1.88, 0.04, 0, 1.2, 0);
      break;

    case 'iron_street_signpost':
      b.cyl(0.06, 0.12, 2.95, 8, IRON_DARK, 0, 1.48, 0)
        .sphere(0.1, 6, 5, BRASS, 0, 3.02, 0)
        .box(0.86, 0.2, 0.05, BLUE_FABRIC, 0.38, 2.72, 0)
        .box(0.78, 0.18, 0.05, BLUE_FABRIC, 0, 2.44, 0.34, 0, Math.PI / 2, 0);
      break;

    case 'railway_milepost':
      b.box(0.38, 1.24, 0.28, STONE, 0, 0.62, 0)
        .box(0.42, 0.26, 0.32, CREAM_FABRIC, 0, 1.08, 0)
        .box(0.4, 0.08, 0.3, IRON_DARK, 0, 1.25, 0);
      break;

    case 'cast_iron_manhole':
      b.cyl(0.48, 0.5, 0.04, 12, IRON_DARK, 0, 0.02, 0)
        .torus(0.44, 0.022, 5, 12, IRON, 0, 0.042, 0, Math.PI / 2);
      break;

    case 'storm_drain_grate':
      b.box(0.78, 0.035, 0.52, IRON_DARK, 0, 0.018, 0);
      for (let i = -3; i <= 3; i++) {
        b.box(0.05, 0.045, 0.44, IRON, i * 0.1, 0.022, 0);
      }
      break;

    case 'street_pillar_clock':
      b.cyl(0.26, 0.34, 0.38, 8, IRON_DARK, 0, 0.19, 0)
        .cyl(0.11, 0.18, 2.42, 8, IRON, 0, 1.54, 0)
        .cyl(0.42, 0.42, 0.28, 12, IRON_DARK, 0, 3.06, 0, Math.PI / 2)
        .cyl(0.34, 0.34, 0.31, 12, WARM_GLOW, 0, 3.06, 0, Math.PI / 2, 0, 0, true)
        .cone(0.24, 0.32, 8, BRASS, 0, 3.56, 0);
      break;

    // --- UTILITIES, POLES, WELLS & RURAL DOMESTIC ---
    case 'telegraph_pole':
      b.cyl(0.11, 0.18, 6.45, 7, WOOD_DARK, 0, 3.22, 0)
        .box(1.56, 0.1, 0.1, WOOD, 0, 6.08, 0)
        .box(1.22, 0.09, 0.09, WOOD, 0, 5.56, 0);
      for (const ix of [-0.64, -0.24, 0.24, 0.64]) {
        b.cyl(0.055, 0.06, 0.12, 6, CREAM_FABRIC, ix, 6.18, 0);
      }
      for (const ix of [-0.48, 0.48]) {
        b.cyl(0.05, 0.055, 0.11, 6, CREAM_FABRIC, ix, 5.65, 0);
      }
      break;

    case 'tram_catenary_pole':
      b.cyl(0.22, 0.28, 0.72, 8, IRON_DARK, 0, 0.36, 0)
        .cyl(0.1, 0.15, 5.65, 8, 0x2c4741, 0, 3.5, 0)
        .box(1.95, 0.09, 0.09, IRON, 0.92, 5.88, 0)
        .box(0.06, 0.92, 0.06, IRON, 0.48, 5.48, 0, 0, 0, -0.78)
        .cone(0.14, 0.26, 6, BRASS, 0, 6.42, 0);
      break;

    case 'fire_hydrant':
      b.cyl(0.16, 0.2, 0.66, 8, 0xa83329, 0, 0.33, 0)
        .sphere(0.17, 7, 5, 0xa83329, 0, 0.7, 0)
        .cyl(0.065, 0.065, 0.42, 6, BRASS, 0, 0.5, 0, 0, 0, Math.PI / 2)
        .cyl(0.06, 0.06, 0.12, 6, BRASS, 0, 0.85, 0);
      break;

    case 'stone_village_well':
      b.cyl(0.84, 0.9, 0.86, 10, STONE, 0, 0.43, 0)
        .cyl(0.66, 0.66, 0.78, 10, 0x274252, 0, 0.44, 0)
        .box(0.12, 1.65, 0.12, WOOD_DARK, -0.76, 1.48, 0)
        .box(0.12, 1.65, 0.12, WOOD_DARK, 0.76, 1.48, 0)
        .cyl(0.08, 0.08, 1.48, 6, WOOD_LIGHT, 0, 1.42, 0, 0, 0, Math.PI / 2)
        .box(1.98, 0.12, 1.05, 0x9b4b38, 0, 2.38, 0.38, 0.55, 0, 0)
        .box(1.98, 0.12, 1.05, 0x9b4b38, 0, 2.38, -0.38, -0.55, 0, 0)
        .cyl(0.16, 0.13, 0.26, 7, WOOD, 0.18, 1.04, 0);
      break;

    case 'cast_iron_water_pump':
      b.box(0.68, 0.16, 0.76, STONE_DARK, 0, 0.08, 0.14)
        .cyl(0.12, 0.16, 1.08, 8, 0x2d4842, 0, 0.66, -0.06)
        .cyl(0.045, 0.045, 0.34, 6, IRON_DARK, 0, 0.86, 0.18, Math.PI / 2.4)
        .box(0.05, 0.58, 0.05, IRON_DARK, 0, 0.98, -0.24, 0.55, 0, 0)
        .cyl(0.19, 0.16, 0.26, 8, WOOD, 0, 0.3, 0.28);
      break;

    case 'clothesline_post_rig':
      b.cyl(0.06, 0.075, 2.25, 6, WOOD_DARK, -1.45, 1.12, 0)
        .cyl(0.06, 0.075, 2.25, 6, WOOD_DARK, 1.45, 1.12, 0)
        .box(0.06, 0.06, 0.68, WOOD_DARK, -1.45, 2.15, 0)
        .box(0.06, 0.06, 0.68, WOOD_DARK, 1.45, 2.15, 0)
        .box(2.92, 0.025, 0.025, CREAM_FABRIC, 0, 2.08, 0)
        // Hanging laundry garments fluttering along the line
        .box(0.48, 0.62, 0.05, 0xf4efe4, -0.82, 1.74, 0.02, 0.08, 0, 0)
        .box(0.42, 0.54, 0.05, 0x6d93b5, -0.22, 1.78, -0.02, -0.06, 0, 0)
        .box(0.52, 0.68, 0.05, 0xc7645c, 0.42, 1.71, 0.03, 0.1, 0, 0)
        .box(0.36, 0.46, 0.05, 0xe7d6a7, 0.96, 1.82, -0.02, -0.07, 0, 0);
      break;

    case 'hay_bale_stack':
      b.box(0.96, 0.56, 0.66, 0xcfae5c, -0.44, 0.28, 0)
        .box(0.96, 0.56, 0.66, 0xc29e4d, 0.52, 0.28, 0.08, 0, 0.16, 0)
        .box(0.92, 0.54, 0.64, 0xd8ba69, 0.02, 0.82, 0.02, 0, -0.1, 0);
      break;

    case 'grain_sack_pile':
      b.sphere(0.32, 7, 6, 0xb99d73, -0.24, 0.28, 0, 0.88, 1.15, 0.82)
        .sphere(0.32, 7, 6, 0xaa8e66, 0.26, 0.26, 0.1, 0.95, 1.05, 0.82)
        .sphere(0.3, 7, 6, 0xc7ac82, 0.02, 0.58, -0.08, 1.1, 0.72, 0.85);
      break;

    // --- INDUSTRIAL, MARITIME, AIRSHIP & RUINS ---
    case 'timber_log_stack':
      for (const lz of [-0.36, 0, 0.36]) {
        b.cyl(0.18, 0.18, 1.95, 7, WOOD, 0, 0.18, lz, 0, 0, Math.PI / 2);
      }
      for (const lz of [-0.18, 0.18]) {
        b.cyl(0.17, 0.17, 1.9, 7, WOOD_LIGHT, 0, 0.48, lz, 0, 0, Math.PI / 2);
      }
      b.cyl(0.16, 0.16, 1.85, 7, WOOD_DARK, 0, 0.76, 0, 0, 0, Math.PI / 2);
      break;

    case 'coal_hopper_pile':
      b.dodeca(0.76, 0x2a2d32, 0, 0.36, 0, 1.32, 0.72, 1.18)
        .dodeca(0.46, 0x383c42, 0.42, 0.24, 0.28, 1.1, 0.62, 1.0)
        .box(1.88, 0.46, 0.1, WOOD_DARK, 0, 0.23, -0.82)
        .box(0.1, 0.46, 1.64, WOOD_DARK, -0.92, 0.23, 0);
      break;

    case 'factory_steam_valve':
      b.cyl(0.14, 0.18, 1.15, 8, IRON, 0, 0.58, 0)
        .cyl(0.12, 0.12, 0.74, 8, IRON_DARK, 0.28, 0.94, 0, 0, 0, Math.PI / 2)
        .torus(0.24, 0.032, 5, 10, 0xab382b, 0, 1.24, 0, Math.PI / 2)
        .cyl(0.08, 0.08, 0.24, 6, BRASS, -0.18, 0.96, 0);
      break;

    case 'dock_mooring_bollard':
      b.box(0.66, 0.12, 0.66, IRON_DARK, 0, 0.06, 0)
        .cyl(0.18, 0.22, 0.58, 8, IRON, 0, 0.38, 0)
        .cyl(0.25, 0.22, 0.14, 8, IRON_DARK, 0, 0.72, 0)
        .torus(0.22, 0.045, 5, 10, 0xb89c6c, 0, 0.34, 0, Math.PI / 2);
      break;

    case 'coiled_hawser_rope':
      b.torus(0.38, 0.085, 6, 12, 0xb99d6e, 0, 0.09, 0, Math.PI / 2)
        .torus(0.24, 0.08, 6, 10, 0xc7ac7c, 0, 0.16, 0, Math.PI / 2)
        .torus(0.3, 0.075, 6, 10, 0xaa8e60, 0, 0.24, 0, Math.PI / 2);
      break;

    case 'maritime_lifebuoy_post':
      b.box(0.12, 1.48, 0.12, CREAM_FABRIC, 0, 0.74, 0)
        .box(0.46, 0.12, 0.16, BLUE_FABRIC, 0, 1.38, 0)
        .torus(0.32, 0.085, 6, 12, 0xd44634, 0, 0.98, 0.14)
        .box(0.16, 0.12, 0.18, CREAM_FABRIC, 0, 1.3, 0.14)
        .box(0.16, 0.12, 0.18, CREAM_FABRIC, 0, 0.66, 0.14);
      break;

    case 'naval_vent_cowl':
      b.cyl(0.24, 0.3, 1.18, 10, 0x6c7985, 0, 0.59, 0)
        .sphere(0.34, 8, 6, 0x7c8a96, 0.12, 1.36, 0)
        .cyl(0.38, 0.28, 0.36, 10, 0x9b362b, 0.38, 1.38, 0, 0, 0, Math.PI / 2);
      break;

    case 'aether_brass_canister':
      b.cyl(0.28, 0.32, 0.16, 8, BRASS, 0, 0.08, 0)
        .cyl(0.22, 0.22, 0.92, 10, AETHER_GLOW, 0, 0.62, 0, 0, 0, 0, true)
        .cyl(0.28, 0.28, 0.14, 8, BRASS, 0, 1.14, 0)
        .cone(0.16, 0.22, 8, COPPER, 0, 1.32, 0);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        b.cyl(0.028, 0.028, 1.0, 5, BRASS, Math.cos(a) * 0.25, 0.62, Math.sin(a) * 0.25);
      }
      break;

    case 'brass_conduit_pylon':
      b.cyl(0.32, 0.38, 0.34, 8, IRON_DARK, 0, 0.17, 0)
        .cyl(0.14, 0.22, 2.18, 8, BRASS, 0, 1.4, 0)
        .torus(0.28, 0.04, 5, 10, COPPER, 0, 1.95, 0, Math.PI / 2)
        .torus(0.24, 0.036, 5, 10, COPPER, 0, 2.38, 0, Math.PI / 2)
        .sphere(0.22, 8, 6, AETHER_GLOW, 0, 2.84, 0, 1, 1.1, 1, true);
      break;

    case 'ancient_stone_brazier':
      b.cyl(0.42, 0.56, 0.32, 8, STONE_DARK, 0, 0.16, 0)
        .cyl(0.26, 0.36, 0.78, 8, STONE, 0, 0.7, 0)
        .cyl(0.56, 0.3, 0.34, 8, STONE_DARK, 0, 1.24, 0)
        .dodeca(0.26, AETHER_GLOW, 0, 1.5, 0, 1.0, 1.25, 1.0);
      // Add glowing flame core on glow layer
      b.sphere(0.22, 7, 5, AETHER_GLOW, 0, 1.52, 0, 0.9, 1.3, 0.9, true);
      break;

    default:
      b.box(0.5, 0.5, 0.5, WOOD, 0, 0.25, 0);
      break;
  }

  return b.build();
}

// ---------------------------------------------------------------------------
// Geometry & Clearance Helpers for Logical Non-Blocking Placement
// ---------------------------------------------------------------------------
interface ClearanceContext {
  width: number;
  height: number;
  obstacles: MapObstacle[];
  spawns: { x: number; y: number }[];
  camps: { x: number; y: number; radius: number }[];
  secrets: { x: number; y: number }[];
  doorways: { x: number; y: number; r: number }[];
  roadSegments: { ax: number; ay: number; bx: number; by: number; halfW: number }[];
  placed: { x: number; y: number; rPx: number }[];
}

function pointToSegDistSq(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const len2 = vx * vx + vy * vy;
  if (len2 <= 1e-6) return wx * wx + wy * wy;
  const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / len2));
  const cx = ax + vx * t;
  const cy = ay + vy * t;
  return (px - cx) * (px - cx) + (py - cy) * (py - cy);
}

function buildClearanceContext(
  mission: Pick<
    BattleState | MissionConfig,
    'width' | 'height' | 'obstacles' | 'camps' | 'roads'
  > & {
    playerSpawns?: { x: number; y: number }[];
    enemies?: { x: number; y: number }[];
    units?: { x: number; y: number }[];
    secrets?: { x: number; y: number }[];
  },
): ClearanceContext {
  const spawns: { x: number; y: number }[] = [];
  if (mission.playerSpawns) {
    for (const s of mission.playerSpawns) spawns.push({ x: s.x, y: s.y });
  }
  if (mission.enemies) {
    for (const e of mission.enemies) spawns.push({ x: e.x, y: e.y });
  }
  if (mission.units) {
    for (const u of mission.units) spawns.push({ x: u.x, y: u.y });
  }

  const doorways: { x: number; y: number; r: number }[] = [];
  for (const obs of mission.obstacles) {
    if (obs.enterable) {
      const side = obs.doorSide ?? 'south';
      let dx = obs.x + obs.w * 0.5;
      let dy = obs.y + obs.h * 0.5;
      if (side === 'north') dy = obs.y - 16;
      else if (side === 'south') dy = obs.y + obs.h + 16;
      else if (side === 'west') dx = obs.x - 16;
      else dx = obs.x + obs.w + 16;
      doorways.push({ x: dx, y: dy, r: 46 });
    }
    if (obs.kind === 'ramp' || obs.kind === 'bridge') {
      doorways.push({
        x: obs.x + obs.w * 0.5,
        y: obs.y + obs.h * 0.5,
        r: Math.max(obs.w, obs.h) * 0.65 + 26,
      });
    }
  }

  const roadSegments: ClearanceContext['roadSegments'] = [];
  for (const r of mission.roads ?? []) {
    // Allow manholes on road shoulders separately, keep regular props strictly outside road lane!
    const halfW = r.width * 0.5 + 8;
    for (let i = 0; i < r.points.length - 1; i++) {
      roadSegments.push({
        ax: r.points[i].x,
        ay: r.points[i].y,
        bx: r.points[i + 1].x,
        by: r.points[i + 1].y,
        halfW,
      });
    }
  }

  return {
    width: mission.width,
    height: mission.height,
    obstacles: mission.obstacles,
    spawns,
    camps: mission.camps.map((c) => ({ x: c.x, y: c.y, radius: c.radius })),
    secrets: (mission.secrets ?? []).map((s) => ({ x: s.x, y: s.y })),
    doorways,
    roadSegments,
    placed: [],
  };
}

export function isMapPointClearForDecor(
  ctx: ClearanceContext,
  px: number,
  py: number,
  radiusM: number,
  options?: {
    allowOnRoad?: boolean;
    allowNearBuildingMarginPx?: number;
    allowOutsideMap?: boolean;
    minPropSpacingMul?: number;
  },
): boolean {
  const rPx = Math.max(8, radiusM / BATTLE_SCALE);
  if (!options?.allowOutsideMap) {
    const edge = 22 + rPx;
    if (px < edge || px > ctx.width - edge || py < edge || py > ctx.height - edge) {
      return false;
    }
  }

  // Never block spawns
  for (const sp of ctx.spawns) {
    const minD = 38 + rPx;
    const dx = px - sp.x;
    const dy = py - sp.y;
    if (dx * dx + dy * dy < minD * minD) return false;
  }

  // Never block camps / objective capture zones
  for (const c of ctx.camps) {
    const minD = c.radius + 20 + rPx;
    const dx = px - c.x;
    const dy = py - c.y;
    if (dx * dx + dy * dy < minD * minD) return false;
  }

  // Never obscure secret caches
  for (const s of ctx.secrets) {
    const minD = 28 + rPx;
    const dx = px - s.x;
    const dy = py - s.y;
    if (dx * dx + dy * dy < minD * minD) return false;
  }

  // Never block doorways, ladders, ramps, or bridges
  for (const d of ctx.doorways) {
    const minD = d.r + rPx;
    const dx = px - d.x;
    const dy = py - d.y;
    if (dx * dx + dy * dy < minD * minD) return false;
  }

  // Keep clear of all obstacle bounding boxes (tighter margin for building-hugging sidewalk props)
  const bldgPad = options?.allowNearBuildingMarginPx ?? 10;
  for (const obs of ctx.obstacles) {
    if (obs.destroyed) continue;
    const pad =
      obs.kind === 'building'
        ? bldgPad + rPx * 0.55
        : obs.kind === 'water' || obs.kind === 'chasm'
          ? 28 + rPx
          : obs.kind === 'plateau'
            ? 14 + rPx
            : 14 + rPx;
    if (
      px >= obs.x - pad &&
      px <= obs.x + obs.w + pad &&
      py >= obs.y - pad &&
      py <= obs.y + obs.h + pad
    ) {
      return false;
    }
  }

  // Keep drivable road lanes unobstructed (except flush road-surface props like manholes)
  if (!options?.allowOnRoad) {
    for (const seg of ctx.roadSegments) {
      const minD = seg.halfW + rPx * 0.45;
      if (pointToSegDistSq(px, py, seg.ax, seg.ay, seg.bx, seg.by) < minD * minD) {
        return false;
      }
    }
  }

  // Prevent prop-on-prop clipping
  const spacingMul = options?.minPropSpacingMul ?? 1.0;
  for (const p of ctx.placed) {
    const minD = (p.rPx + rPx) * spacingMul + 4;
    const dx = px - p.x;
    const dy = py - p.y;
    if (dx * dx + dy * dy < minD * minD) return false;
  }

  return true;
}

// ---------------------------------------------------------------------------
// Context-Aware Building-Family Prop Selection
// ---------------------------------------------------------------------------
function getContextualPropsForFamily(
  family: UrbanFacadeFamily | undefined,
  theme: MissionTheme,
): string[] {
  switch (family) {
    case 'cafe':
      return ['cafe_table_umbrella', 'cafe_bistro_table', 'patio_chair_pair', 'cafe_chalkboard_menu', 'cafe_bentwood_chair', 'striped_shop_canopy', 'terracotta_potted_shrub'];
    case 'bakery':
      return ['bakery_bread_rack', 'bread_wicker_basket', 'wicker_produce_basket', 'cafe_chalkboard_menu', 'striped_shop_canopy', 'vintage_bicycle'];
    case 'bookshop':
      return ['bookshop_bookstall', 'sidewalk_book_box', 'park_bench_wood', 'vintage_bicycle', 'wall_bracket_lantern'];
    case 'market_pavilion':
      return ['market_produce_tent', 'market_pushcart', 'flower_vendor_stall', 'wicker_produce_basket', 'wooden_handcart', 'oak_barrel_single'];
    case 'post_office':
      return ['ardenna_postbox', 'wall_letterbox', 'bicycle_rack_pair', 'newspaper_kiosk', 'telegraph_pole', 'cast_iron_trash_bin'];
    case 'railway_station':
      return ['station_luggage_trolley', 'leather_suitcase_stack', 'vintage_steamer_trunk', 'station_waiting_bench', 'street_pillar_clock', 'newspaper_kiosk', 'railway_milepost'];
    case 'grand_hotel':
    case 'inn':
      return ['leather_suitcase_stack', 'vintage_steamer_trunk', 'terracotta_potted_shrub', 'cafe_bistro_table', 'wall_bracket_lantern', 'ornate_stone_bench'];
    case 'civic_hall':
    case 'bank':
    case 'cathedral':
    case 'clock_tower':
      return ['marble_civic_statue', 'plaza_bronze_bust', 'stone_balustrade', 'ornate_stone_bench', 'rectangular_flower_planter', 'double_boulevard_lamp', 'wrought_iron_fence'];
    case 'mansion':
    case 'school':
    case 'hospital':
      return ['wrought_iron_fence', 'rectangular_flower_planter', 'park_bench_wood', 'ardenna_postbox', 'terracotta_potted_shrub', 'wall_lion_fountain'];
    case 'pharmacy':
      return ['terracotta_potted_shrub', 'wall_bracket_lantern', 'cast_iron_trash_bin', 'vintage_bicycle', 'rectangular_flower_planter'];
    case 'factory_hall':
    case 'workshop':
      return ['wooden_supply_crate_stack', 'steel_oil_drum', 'oak_barrel_cluster', 'wooden_handcart', 'coal_hopper_pile', 'factory_steam_valve', 'timber_log_stack'];
    case 'windmill':
      return ['grain_sack_pile', 'hay_bale_stack', 'wooden_handcart', 'oak_barrel_single', 'wooden_paddock_fence', 'garden_wheelbarrow'];
    case 'country_cottage':
    case 'half_timbered_house':
      return ['stone_village_well', 'white_picket_fence', 'clothesline_post_rig', 'laundry_basket', 'garden_wheelbarrow', 'milk_churn_cans', 'wood_pergola_awning', 'cast_iron_water_pump'];
    default:
      if (theme === 'harbor_coast') {
        return ['dock_mooring_bollard', 'coiled_hawser_rope', 'maritime_lifebuoy_post', 'oak_barrel_cluster', 'wooden_supply_crate_stack', 'dock_harbor_lamp'];
      }
      if (theme === 'foundry_dusk') {
        return ['steel_oil_drum', 'coal_hopper_pile', 'factory_steam_valve', 'wooden_supply_crate_stack', 'wooden_handcart', 'fire_hydrant'];
      }
      if (theme === 'alpine_snow' || theme === 'valley_bridge') {
        return ['timber_log_stack', 'hay_bale_stack', 'wooden_paddock_fence', 'stone_village_well', 'garden_wheelbarrow', 'oak_barrel_single'];
      }
      return ['park_bench_wood', 'cast_iron_trash_bin', 'vintage_bicycle', 'rectangular_flower_planter', 'ardenna_postbox', 'oak_barrel_single', 'wine_cask_stand'];
  }
}

// ---------------------------------------------------------------------------
// Deterministic World Props Layout Planner (All 13 Maps)
// ---------------------------------------------------------------------------
export function planWorldPropsForMap(
  mission: Pick<
    BattleState | MissionConfig,
    'width' | 'height' | 'theme' | 'obstacles' | 'camps' | 'roads' | 'districts'
  > & {
    id?: string;
    missionId?: string;
    playerSpawns?: { x: number; y: number }[];
    enemies?: { x: number; y: number }[];
    units?: { x: number; y: number }[];
    secrets?: { x: number; y: number }[];
  },
  buildingPlan: ReadonlyMap<string, BuildingDesignSpec>,
  sampleGroundY: (vx: number, vz: number) => number,
  quality: GraphicsQuality = 'high',
): WorldPropsLayoutPlan {
  const missionId = mission.id ?? mission.missionId ?? mission.theme;
  const rng = makeRng(hashString32(`props55_${missionId}_${mission.theme}`));
  const ctx = buildClearanceContext(mission);
  const placements: WorldPropPlacement[] = [];
  const wireSpans: OverheadWireSpan[] = [];
  const densityMul = quality === 'low' ? 0.58 : quality === 'medium' ? 0.82 : 1.0;

  const tryPlace = (
    propId: string,
    px: number,
    py: number,
    rotY: number,
    context: string,
    options?: {
      scaleJitter?: number;
      allowOnRoad?: boolean;
      allowNearBuildingMarginPx?: number;
      minPropSpacingMul?: number;
    },
  ): WorldPropPlacement | null => {
    const def = WORLD_PROP_BY_ID.get(propId);
    if (!def) return null;
    if (quality === 'low' && def.tier === 'clutter' && rng() > 0.45) return null;
    if (!isMapPointClearForDecor(ctx, px, py, def.radiusM, options)) return null;

    const p3 = worldToThree(px, py, mission.width, mission.height);
    const gy = sampleGroundY(p3.x, p3.z);
    const jitter = options?.scaleJitter ?? 0.08;
    const urbanBoost =
      mission.theme === 'brul_city' ||
      mission.theme === 'osthaven_urban' ||
      mission.theme === 'eisengrad_capital' ||
      mission.theme === 'verden_night'
        ? 1.12
        : 1.06;
    const scale = urbanBoost * (1 + (rng() * 2 - 1) * jitter);
    const placement: WorldPropPlacement = {
      propId,
      x: p3.x,
      y: gy,
      z: p3.z,
      rotY,
      scale,
      mapX: px,
      mapY: py,
      context,
    };
    placements.push(placement);
    ctx.placed.push({ x: px, y: py, rPx: Math.max(8, def.radiusM / BATTLE_SCALE) });
    return placement;
  };

  const theme = mission.theme;
  const isUrban =
    theme === 'brul_city' ||
    theme === 'osthaven_urban' ||
    theme === 'eisengrad_capital' ||
    theme === 'verden_night';
  const isIndustrial = theme === 'foundry_dusk' || theme === 'iron_bastion';
  const isHarbor = theme === 'harbor_coast';
  const isRural = theme === 'valley_bridge' || theme === 'alpine_snow';
  const isRuins = theme === 'aether_ruins';
  const isNaval = theme === 'naval_dreadnought';
  const isAirship = theme === 'sky_airship';

  // 1. VESSEL MAPS (Battleship Deck & Sky Airship) — authentic maritime & steampunk deck props!
  if (isNaval || isAirship) {
    const deckProps = isNaval
      ? [
          'dock_mooring_bollard',
          'coiled_hawser_rope',
          'maritime_lifebuoy_post',
          'brass_deck_lantern',
          'naval_vent_cowl',
          'steel_oil_drum',
          'wooden_supply_crate_stack',
          'chain_bollard_fence',
        ]
      : [
          'brass_conduit_pylon',
          'aether_brass_canister',
          'brass_deck_lantern',
          'vintage_steamer_trunk',
          'wooden_supply_crate_stack',
          'coiled_hawser_rope',
          'chain_bollard_fence',
          'factory_steam_valve',
        ];
    // Determine actual solid steel/wood deck Y-bounds (strictly clear of visual sea/cloud abyss edges!)
    let deckMinY = 265;
    let deckMaxY = mission.height - 265;
    for (const obs of mission.obstacles) {
      if (obs.kind !== 'water' && obs.kind !== 'chasm') continue;
      if (obs.w > mission.width * 0.45) {
        if (obs.y < mission.height * 0.35) {
          deckMinY = Math.max(deckMinY, obs.y + obs.h + 85);
        } else if (obs.y > mission.height * 0.65) {
          deckMaxY = Math.min(deckMaxY, obs.y - 85);
        }
      }
    }
    const pylonCoords: THREE.Vector3[] = [];
    const stepX = Math.round(92 / densityMul);
    // Rail-hugging deck hardware along true north & south deck gunwales
    for (let px = 86; px <= mission.width - 86; px += stepX) {
      for (const side of [-1, 1]) {
        const py = side < 0 ? deckMinY + rng() * 38 : deckMaxY - rng() * 38;
        const propId = deckProps[Math.floor(rng() * deckProps.length)];
        const placed = tryPlace(
          propId,
          px + (rng() - 0.5) * 24,
          py,
          side < 0 ? 0 : Math.PI,
          isNaval ? 'naval_gunwale' : 'airship_gunwale',
          { allowNearBuildingMarginPx: 6, minPropSpacingMul: 0.85 },
        );
        if (placed && propId === 'brass_conduit_pylon') {
          pylonCoords.push(new THREE.Vector3(placed.x, placed.y + 2.55, placed.z));
        }
      }
    }
    // Interior deck superstructure props near walls/turrets/bulkheads
    for (const obs of mission.obstacles) {
      if (obs.kind !== 'building' && obs.kind !== 'wall' && obs.kind !== 'tower') continue;
      const cx = obs.x + obs.w * 0.5;
      for (const sideY of [obs.y - 20, obs.y + obs.h + 20]) {
        const pid = deckProps[Math.floor(rng() * deckProps.length)];
        tryPlace(pid, cx + (rng() - 0.5) * obs.w * 0.5, sideY, rng() * Math.PI * 2, 'vessel_superstructure', {
          allowNearBuildingMarginPx: 6,
          minPropSpacingMul: 0.85,
        });
      }
    }
    // Fill remaining deck bays along safe flanks if needed
    let deckAttempts = 0;
    const deckGoal = Math.round(28 * densityMul);
    while (placements.length < deckGoal && deckAttempts < 90) {
      deckAttempts++;
      const px = 76 + rng() * (mission.width - 152);
      const py = deckMinY + rng() * Math.max(40, deckMaxY - deckMinY);
      const pid = deckProps[deckAttempts % deckProps.length];
      tryPlace(pid, px, py, rng() * Math.PI * 2, isNaval ? 'naval_deck' : 'airship_deck', {
        allowNearBuildingMarginPx: 6,
        minPropSpacingMul: 0.85,
      });
    }
    // Conduit cables between nearby airship brass pylons
    for (let i = 0; i < pylonCoords.length - 1; i++) {
      const a = pylonCoords[i];
      const b = pylonCoords[i + 1];
      const d = a.distanceTo(b);
      if (d > 4 && d < 26) {
        wireSpans.push({ start: a, end: b, sagM: 0.45, kind: 'tram', seed: i });
      }
    }
    return {
      placements,
      wireSpans,
      distinctPropIds: Array.from(new Set(placements.map((p) => p.propId))).sort(),
    };
  }

  // 2. CONTEXT-AWARE BUILDING-ADJACENT PROPS (Uses Stage 5.4 BuildingDesignSpec families!)
  const buildings = mission.obstacles.filter((o) => o.kind === 'building' && !o.destroyed);
  const poleAnchors: { pos: THREE.Vector3; kind: 'telegraph' | 'tram' }[] = [];

  for (const bldg of buildings) {
    const spec = buildingPlan.get(bldg.id);
    const family = spec?.family;
    const contextPool = getContextualPropsForFamily(family, theme);
    const doorSide = bldg.doorSide ?? 'south';
    const sides: Array<{ name: 'north' | 'south' | 'west' | 'east'; px: number; py: number; rotY: number; span: number; axis: 'x' | 'y' }> = [
      { name: 'south', px: bldg.x + bldg.w * 0.5, py: bldg.y + bldg.h + 18, rotY: 0, span: bldg.w, axis: 'x' },
      { name: 'north', px: bldg.x + bldg.w * 0.5, py: bldg.y - 18, rotY: Math.PI, span: bldg.w, axis: 'x' },
      { name: 'east', px: bldg.x + bldg.w + 18, py: bldg.y + bldg.h * 0.5, rotY: Math.PI / 2, span: bldg.h, axis: 'y' },
      { name: 'west', px: bldg.x - 18, py: bldg.y + bldg.h * 0.5, rotY: -Math.PI / 2, span: bldg.h, axis: 'y' },
    ];

    const slotsPerBuilding = Math.max(1, Math.round((isUrban ? 4 : 2) * densityMul));
    let placedForBuilding = 0;

    for (let sIdx = 0; sIdx < sides.length && placedForBuilding < slotsPerBuilding; sIdx++) {
      const side = sides[(sIdx + Math.floor(rng() * sides.length)) % sides.length];
      // Offset away from center if this is an enterable doorway side
      const offsetFrac =
        bldg.enterable && side.name === doorSide
          ? rng() > 0.5
            ? 0.36
            : -0.36
          : (rng() - 0.5) * 0.65;
      const ox = side.axis === 'x' ? side.px + offsetFrac * side.span : side.px;
      const oy = side.axis === 'y' ? side.py + offsetFrac * side.span : side.py;
      const propId = contextPool[Math.floor(rng() * contextPool.length)];
      const placed = tryPlace(propId, ox, oy, side.rotY + (rng() - 0.5) * 0.16, family ?? theme, {
        allowNearBuildingMarginPx: 6,
      });
      if (placed) {
        placedForBuilding++;
        // Companion pairing! (e.g. café table + chair, bakery rack + basket, station trolley + suitcase)
        if (propId === 'cafe_bistro_table' || propId === 'bakery_bread_rack' || propId === 'bookshop_bookstall') {
          const companion =
            propId === 'cafe_bistro_table'
              ? 'cafe_bentwood_chair'
              : propId === 'bakery_bread_rack'
                ? 'bread_wicker_basket'
                : 'sidewalk_book_box';
          const cOx = side.axis === 'x' ? ox + 16 : ox;
          const cOy = side.axis === 'y' ? oy + 16 : oy;
          tryPlace(companion, cOx, cOy, side.rotY + 0.35, `${family ?? theme}_companion`, {
            allowNearBuildingMarginPx: 6,
            minPropSpacingMul: 0.78,
          });
        }
      }
    }

    // Courtyard clotheslines stretched between close residential buildings on urban/rural maps
    if (
      (isUrban || isRural) &&
      (family === 'townhouse' ||
        family === 'half_timbered_house' ||
        family === 'country_cottage' ||
        family === 'inn' ||
        family === 'mansard_residence') &&
      rng() < 0.32 * densityMul
    ) {
      const pA = worldToThree(bldg.x + bldg.w * 0.5, bldg.y + bldg.h * 0.5, mission.width, mission.height);
      for (const other of buildings) {
        if (other.id === bldg.id) continue;
        const pB = worldToThree(other.x + other.w * 0.5, other.y + other.h * 0.5, mission.width, mission.height);
        const distM = Math.hypot(pB.x - pA.x, pB.z - pA.z);
        if (distM >= 6.5 && distM <= 13.0 && wireSpans.length < 28) {
          const yLine = Math.max(sampleGroundY(pA.x, pA.z), sampleGroundY(pB.x, pB.z)) + 4.4;
          wireSpans.push({
            start: new THREE.Vector3(pA.x, yLine, pA.z),
            end: new THREE.Vector3(pB.x, yLine, pB.z),
            sagM: 0.52,
            kind: 'clothesline',
            seed: hashString32(bldg.id + other.id),
          });
          break;
        }
      }
    }
  }

  // 3. ROADWAY / BOULEVARD / PROMENADE STREET FURNITURE (Lamps, Telegraph/Tram Poles + Wires, Benches, Bins, Postboxes, Manholes, Hydrants, Signposts)
  const roads = mission.roads ?? [];
  const lampId =
    theme === 'eisengrad_capital'
      ? 'double_boulevard_lamp'
      : isHarbor
        ? 'dock_harbor_lamp'
        : 'gas_streetlamp';
  const poleId =
    theme === 'eisengrad_capital' || theme === 'osthaven_urban'
      ? 'tram_catenary_pole'
      : 'telegraph_pole';

  for (const road of roads) {
    if (road.kind === 'canal') continue;
    const isRail = road.kind === 'rail_line';
    const isMajor = road.kind === 'boulevard' || road.kind === 'tram_line' || road.kind === 'promenade';
    const lampSpacingPx = Math.round((isMajor ? 150 : 210) / densityMul);
    const poleSpacingPx = Math.round(240 / densityMul);

    let accumLamp = 55;
    let accumPole = 95;
    let accumManhole = 120;
    let roadPoleChain: THREE.Vector3[] = [];

    for (let i = 0; i < road.points.length - 1; i++) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (segLen < 20) continue;
      const dirX = (b.x - a.x) / segLen;
      const dirY = (b.y - a.y) / segLen;
      const normX = -dirY;
      const normY = dirX;
      const roadAngle = Math.atan2(dirX, dirY);
      const curbOffset = road.width * 0.5 + 16;

      for (let d = 24; d < segLen - 16; d += 34) {
        const cx = a.x + dirX * d;
        const cy = a.y + dirY * d;
        accumLamp += 34;
        accumPole += 34;
        accumManhole += 34;

        // Streetlamps & companion street furniture along sidewalks
        if (accumLamp >= lampSpacingPx && !isRail) {
          accumLamp = 0;
          const side = ((i + Math.round(d)) % 2 === 0 ? 1 : -1);
          const lx = cx + normX * curbOffset * side;
          const ly = cy + normY * curbOffset * side;
          if (!isRuins) {
            tryPlace(lampId, lx, ly, roadAngle + (side > 0 ? Math.PI : 0), 'road_lamp');
          }
          // Secondary sidewalk furniture opposite side
          const ox = cx - normX * (curbOffset + 6) * side;
          const oy = cy - normY * (curbOffset + 6) * side;
          const streetFurn = isUrban
            ? ['park_bench_wood', 'cast_iron_trash_bin', 'ardenna_postbox', 'fire_hydrant', 'iron_street_signpost', 'vintage_bicycle', 'theater_playbill_board', 'morris_poster_column', 'newspaper_kiosk', 'street_pillar_clock']
            : isIndustrial
              ? ['fire_hydrant', 'iron_street_signpost', 'steel_oil_drum', 'wooden_supply_crate_stack']
              : isHarbor
                ? ['dock_mooring_bollard', 'maritime_lifebuoy_post', 'coiled_hawser_rope', 'oak_barrel_single', 'wooden_direction_signpost']
                : ['wooden_direction_signpost', 'wooden_paddock_fence', 'cast_iron_water_pump', 'oak_barrel_single'];
          const pick = streetFurn[Math.floor(rng() * streetFurn.length)];
          tryPlace(pick, ox, oy, roadAngle + (side > 0 ? 0 : Math.PI), 'road_furniture');
        }

        // Telegraph / Tram poles with continuous overhead wires!
        if (accumPole >= poleSpacingPx && (isUrban || isIndustrial || isRural || isHarbor)) {
          accumPole = 0;
          const px = cx + normX * (curbOffset + 4);
          const py = cy + normY * (curbOffset + 4);
          const usePole = isRail ? 'railway_milepost' : poleId;
          const placed = tryPlace(usePole, px, py, roadAngle, 'road_utility');
          if (placed && (usePole === 'telegraph_pole' || usePole === 'tram_catenary_pole')) {
            const topY = placed.y + (usePole === 'telegraph_pole' ? 6.08 : 5.88);
            const anchor = new THREE.Vector3(placed.x, topY, placed.z);
            poleAnchors.push({ pos: anchor, kind: usePole === 'tram_catenary_pole' ? 'tram' : 'telegraph' });
            if (roadPoleChain.length > 0) {
              const prev = roadPoleChain[roadPoleChain.length - 1];
              const spanM = prev.distanceTo(anchor);
              if (spanM >= 5 && spanM <= 36) {
                wireSpans.push({
                  start: prev,
                  end: anchor,
                  sagM: Math.min(1.05, spanM * 0.032),
                  kind: usePole === 'tram_catenary_pole' ? 'tram' : 'telegraph',
                  seed: wireSpans.length + 11,
                });
              }
            }
            roadPoleChain.push(anchor);
          }
        }

        // Flush cast-iron manholes & storm drain grates on urban/industrial streets
        if (accumManhole >= 175 && (isUrban || isIndustrial) && !isRail) {
          accumManhole = 0;
          const mx = cx + normX * (road.width * 0.34);
          const my = cy + normY * (road.width * 0.34);
          const drainId = rng() > 0.45 ? 'cast_iron_manhole' : 'storm_drain_grate';
          tryPlace(drainId, mx, my, roadAngle, 'road_drain', { allowOnRoad: true });
        }
      }
    }
    roadPoleChain = [];
  }

  // Fallback central avenue lamps/poles on maps without authored road polylines
  if (roads.length === 0 && !isRuins) {
    const midY = mission.height * 0.5;
    const stepPx = Math.round(210 / densityMul);
    let prevPole: THREE.Vector3 | null = null;
    for (let px = 110; px < mission.width - 110; px += stepPx) {
      const sideY = midY - 66;
      const oppY = midY + 66;
      if (isUrban || isIndustrial || isHarbor) {
        tryPlace(lampId, px, sideY, 0, 'avenue_lamp');
      }
      const pObj = tryPlace(
        isRural ? 'wooden_direction_signpost' : poleId,
        px + 48,
        oppY,
        0,
        'avenue_pole',
      );
      if (pObj && (pObj.propId === 'telegraph_pole' || pObj.propId === 'tram_catenary_pole')) {
        const cur = new THREE.Vector3(pObj.x, pObj.y + 6.0, pObj.z);
        if (prevPole && prevPole.distanceTo(cur) < 34) {
          wireSpans.push({
            start: prevPole,
            end: cur,
            sagM: 0.65,
            kind: 'telegraph',
            seed: wireSpans.length + 31,
          });
        }
        prevPole = cur;
      }
    }
  }

  // 4. DISTRICTS, PLAZAS & PARKS — Hero Centerpieces (Fountains, Statues, Monuments, Kiosks, Flowerbeds, Market Tents, Benches, Gazebos)
  for (const dist of mission.districts ?? []) {
    if (dist.kind === 'water') continue;
    const w = dist.w ?? 180;
    const h = dist.h ?? 140;
    if (dist.kind === 'plaza') {
      const heroChoices = isUrban
        ? ['tiered_stone_fountain', 'marble_civic_statue', 'obelisk_war_monument', 'newspaper_kiosk', 'morris_poster_column', 'street_pillar_clock']
        : ['stone_village_well', 'plaza_bronze_bust', 'market_produce_tent'];
      // Try near plaza center first, then radial ring
      const heroId = heroChoices[Math.floor(rng() * heroChoices.length)];
      let heroPlaced = tryPlace(heroId, dist.x, dist.y, rng() * Math.PI * 2, `plaza_${dist.id}`);
      if (!heroPlaced) {
        for (let k = 0; k < 6 && !heroPlaced; k++) {
          const ang = (k / 6) * Math.PI * 2;
          heroPlaced = tryPlace(heroId, dist.x + Math.cos(ang) * 44, dist.y + Math.sin(ang) * 44, ang, `plaza_${dist.id}`);
        }
      }
      // Ring of benches, flowerbeds, lamps & kiosks around plaza
      const ringItems = ['ornate_stone_bench', 'stone_flowerbed_round', 'park_bench_wood', 'ornate_park_bin', 'flower_vendor_stall', 'cafe_table_umbrella', 'plaza_bronze_bust', 'morris_poster_column'];
      const count = Math.round(5 * densityMul);
      for (let k = 0; k < count; k++) {
        const ang = (k / count) * Math.PI * 2 + 0.35;
        const rx = dist.x + Math.cos(ang) * Math.min(w * 0.38, 86);
        const ry = dist.y + Math.sin(ang) * Math.min(h * 0.38, 72);
        tryPlace(ringItems[(k + Math.floor(rng() * ringItems.length)) % ringItems.length], rx, ry, ang + Math.PI / 2, `plaza_ring_${dist.id}`);
      }
    } else if (dist.kind === 'park') {
      const parkItems = ['park_bench_wood', 'ornate_park_bin', 'stone_flowerbed_round', 'wood_pergola_awning', 'plaza_bronze_bust', 'wrought_iron_fence', 'wall_lion_fountain', 'rectangular_flower_planter'];
      const count = Math.round(6 * densityMul);
      for (let k = 0; k < count; k++) {
        const rx = dist.x + (rng() - 0.5) * w * 0.78;
        const ry = dist.y + (rng() - 0.5) * h * 0.78;
        tryPlace(parkItems[k % parkItems.length], rx, ry, rng() * Math.PI * 2, `park_${dist.id}`);
      }
    } else if (dist.kind === 'railway') {
      const railItems = ['station_luggage_trolley', 'leather_suitcase_stack', 'vintage_steamer_trunk', 'station_waiting_bench', 'railway_milepost', 'wooden_supply_crate_stack', 'coal_hopper_pile'];
      const count = Math.round(5 * densityMul);
      for (let k = 0; k < count; k++) {
        const rx = dist.x + (rng() - 0.5) * w * 0.75;
        const ry = dist.y + (rng() - 0.5) * h * 0.75;
        tryPlace(railItems[k % railItems.length], rx, ry, rng() * Math.PI * 2, `rail_${dist.id}`);
      }
    }
  }

  // 5. WATERFRONT / CANAL / RUINS / RURAL BIOME ACCENTS
  const waterObs = mission.obstacles.filter((o) => o.kind === 'water');
  for (const wObs of waterObs) {
    const edgeProps = isHarbor
      ? ['dock_mooring_bollard', 'coiled_hawser_rope', 'maritime_lifebuoy_post', 'dock_harbor_lamp', 'oak_barrel_cluster', 'wooden_supply_crate_stack']
      : isUrban
        ? ['stone_balustrade', 'chain_bollard_fence', 'gas_streetlamp', 'park_bench_wood']
        : ['wooden_paddock_fence', 'oak_barrel_single', 'cast_iron_water_pump', 'wooden_direction_signpost'];
    const samples = Math.max(2, Math.round(Math.min(6, (wObs.w + wObs.h) / 140) * densityMul));
    for (let k = 0; k < samples; k++) {
      const onVert = wObs.h > wObs.w;
      const px = onVert
        ? (rng() > 0.5 ? wObs.x - 24 : wObs.x + wObs.w + 24)
        : wObs.x + (k + 0.5) / samples * wObs.w;
      const py = onVert
        ? wObs.y + (k + 0.5) / samples * wObs.h
        : (rng() > 0.5 ? wObs.y - 24 : wObs.y + wObs.h + 24);
      tryPlace(edgeProps[k % edgeProps.length], px, py, onVert ? Math.PI / 2 : 0, 'waterfront');
    }
  }

  // Overgrown ruins & fortress tactical atmosphere accents
  if (isRuins) {
    const ruinProps = ['ancient_stone_brazier', 'obelisk_war_monument', 'stone_balustrade', 'plaza_bronze_bust', 'marble_civic_statue', 'wooden_supply_crate_stack', 'oak_barrel_single'];
    const target = Math.round(18 * densityMul);
    for (let i = 0; i < target * 3 && placements.length < target + 12; i++) {
      const px = 85 + rng() * (mission.width - 170);
      const py = 75 + rng() * (mission.height - 150);
      tryPlace(ruinProps[i % ruinProps.length], px, py, rng() * Math.PI * 2, 'aether_ruins_scatter');
    }
  } else if (isRural || isIndustrial || isHarbor || isUrban) {
    // Rich biome scatter along edges & open courtyards so no sector feels barren
    const scatterPool = isUrban
      ? [
          'morris_poster_column', 'newspaper_kiosk', 'flower_vendor_stall', 'market_pushcart',
          'bookshop_bookstall', 'cafe_table_umbrella', 'tiered_stone_fountain', 'marble_civic_statue',
          'obelisk_war_monument', 'wrought_iron_fence', 'stone_flowerbed_round', 'clothesline_post_rig',
          'bicycle_rack_pair', 'wine_cask_stand', 'theater_playbill_board', 'wall_lion_fountain',
          'street_pillar_clock', 'ornate_park_bin', 'ardenna_postbox', 'wooden_handcart',
        ]
      : isIndustrial
        ? [
            'coal_hopper_pile', 'factory_steam_valve', 'steel_oil_drum', 'timber_log_stack',
            'wooden_supply_crate_stack', 'wooden_handcart', 'railway_milepost', 'chain_bollard_fence',
            'oak_barrel_cluster', 'fire_hydrant', 'iron_street_signpost',
          ]
        : isHarbor
          ? [
              'dock_mooring_bollard', 'coiled_hawser_rope', 'maritime_lifebuoy_post', 'dock_harbor_lamp',
              'market_produce_tent', 'wicker_produce_basket', 'oak_barrel_cluster', 'wooden_supply_crate_stack',
              'wooden_handcart', 'chain_bollard_fence', 'wooden_direction_signpost',
            ]
          : [
              'stone_village_well', 'hay_bale_stack', 'grain_sack_pile', 'timber_log_stack',
              'wooden_paddock_fence', 'white_picket_fence', 'garden_wheelbarrow', 'milk_churn_cans',
              'clothesline_post_rig', 'laundry_basket', 'wooden_direction_signpost', 'cast_iron_water_pump',
              'oak_barrel_cluster', 'wooden_handcart', 'wood_pergola_awning', 'wicker_produce_basket',
            ];

    const scatterGoal = Math.round((isUrban ? 24 : 18) * densityMul);
    let added = 0;
    for (let attempt = 0; attempt < scatterGoal * 4 && added < scatterGoal; attempt++) {
      const px = 70 + rng() * (mission.width - 140);
      const py = 65 + rng() * (mission.height - 130);
      const pid = scatterPool[attempt % scatterPool.length];
      if (tryPlace(pid, px, py, rng() * Math.PI * 2, `${theme}_ambient`)) {
        added++;
      }
    }
  }

  // Suppress unused variable lint if no poles chained
  void poleAnchors;

  return {
    placements,
    wireSpans,
    distinctPropIds: Array.from(new Set(placements.map((p) => p.propId))).sort(),
  };
}

// ---------------------------------------------------------------------------
// Batched Catenary Overhead Wires & Hanging Clothesline Mesh Builder
// ---------------------------------------------------------------------------
function buildOverheadWiresMesh(
  spans: OverheadWireSpan[],
): THREE.Mesh | null {
  if (spans.length === 0) return null;
  const parts: THREE.BufferGeometry[] = [];
  const garmentPalette = [0xf2ece0, 0x6f94b6, 0xc7645c, 0xe7d6a7, 0x5c8462, 0xd9a87e];
  const up = new THREE.Vector3(0, 1, 0);
  const segDir = new THREE.Vector3();
  const quat = new THREE.Quaternion();

  for (const span of spans) {
    const segs = 6;
    const isClothes = span.kind === 'clothesline';
    const wireHex = isClothes ? 0xd8cdb8 : 0x22272e;
    const wireRadius = isClothes ? 0.016 : 0.022;
    const offsets = span.kind === 'telegraph' ? [-0.46, 0.46] : [0];

    // Crossbar perpendicular vector for parallel telegraph wires
    segDir.subVectors(span.end, span.start);
    const perp = new THREE.Vector3(-segDir.z, 0, segDir.x).normalize();

    for (const off of offsets) {
      for (let i = 0; i < segs; i++) {
        const t0 = i / segs;
        const t1 = (i + 1) / segs;
        const p0 = new THREE.Vector3().lerpVectors(span.start, span.end, t0);
        const p1 = new THREE.Vector3().lerpVectors(span.start, span.end, t1);
        p0.y -= 4 * span.sagM * t0 * (1 - t0);
        p1.y -= 4 * span.sagM * t1 * (1 - t1);
        p0.addScaledVector(perp, off);
        p1.addScaledVector(perp, off);

        const len = p0.distanceTo(p1);
        if (len < 0.05) continue;
        const cyl = new THREE.CylinderGeometry(wireRadius, wireRadius, len, 4);
        segDir.subVectors(p1, p0).normalize();
        quat.setFromUnitVectors(up, segDir);
        cyl.applyQuaternion(quat);
        cyl.translate((p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5, (p0.z + p1.z) * 0.5);
        parts.push(paintGeometry(cyl, wireHex, 0.9, 1.0));
      }
    }

    // Hanging laundry pieces along clothesline spans!
    if (isClothes) {
      const clothCount = 5;
      const lineAngle = Math.atan2(span.end.x - span.start.x, span.end.z - span.start.z);
      for (let c = 1; c <= clothCount; c++) {
        const t = c / (clothCount + 1);
        const px = THREE.MathUtils.lerp(span.start.x, span.end.x, t);
        const pz = THREE.MathUtils.lerp(span.start.z, span.end.z, t);
        const py = THREE.MathUtils.lerp(span.start.y, span.end.y, t) - 4 * span.sagM * t * (1 - t);
        const clothW = 0.42 + ((span.seed + c * 7) % 3) * 0.1;
        const clothH = 0.48 + ((span.seed + c * 11) % 3) * 0.12;
        const cloth = new THREE.BoxGeometry(0.04, clothH, clothW);
        cloth.rotateY(lineAngle);
        cloth.rotateZ(((c % 2 === 0 ? 1 : -1) * 0.12));
        cloth.translate(px, py - clothH * 0.5, pz);
        const hex = garmentPalette[(span.seed + c) % garmentPalette.length];
        parts.push(paintGeometry(cloth, hex, 0.88, 1.05));
      }
    }
  }

  if (parts.length === 0) return null;
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) return null;
  merged.computeBoundingSphere();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.15,
  });
  const mesh = new THREE.Mesh(merged, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// Instanced World Props Scene System (Low Draw Calls + Distance Culling)
// ---------------------------------------------------------------------------
interface PropBatchEntry {
  mesh: THREE.InstancedMesh;
  glowMesh: THREE.InstancedMesh | null;
  center: THREE.Vector3;
  radius: number;
  baseCull: number;
  cullDistSq: number;
}

export function createWorldPropsSystem(
  battle: Pick<
    BattleState | MissionConfig,
    'width' | 'height' | 'theme' | 'obstacles' | 'camps' | 'roads' | 'districts'
  > & {
    id?: string;
    missionId?: string;
    playerSpawns?: { x: number; y: number }[];
    enemies?: { x: number; y: number }[];
    units?: { x: number; y: number }[];
    secrets?: { x: number; y: number }[];
  },
  buildingPlan: ReadonlyMap<string, BuildingDesignSpec>,
  sampleGroundY: (vx: number, vz: number) => number,
  isSoftwareGl: boolean,
  quality: GraphicsQuality = 'high',
  drawDistanceScale = 1.0,
): WorldPropsSystemHandle {
  const root = new THREE.Group();
  root.name = 'Stage55_WorldPropsSystem';

  const plan = planWorldPropsForMap(battle, buildingPlan, sampleGroundY, quality);

  const isNight = battle.theme === 'verden_night' || battle.theme === 'foundry_dusk';
  const solidMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.14,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    emissive: new THREE.Color(battle.theme === 'sky_airship' || battle.theme === 'aether_ruins' ? 0x6ce4ff : 0xffcc70),
    emissiveIntensity: isNight ? 1.55 : 0.72,
    roughness: 0.32,
    metalness: 0.05,
  });

  // Group placements by propId
  const grouped = new Map<string, WorldPropPlacement[]>();
  for (const p of plan.placements) {
    let arr = grouped.get(p.propId);
    if (!arr) {
      arr = [];
      grouped.set(p.propId, arr);
    }
    arr.push(p);
  }

  const dummy = new THREE.Object3D();
  const batches: PropBatchEntry[] = [];
  const builtGeometries: THREE.BufferGeometry[] = [];
  let instancedMeshCount = 0;

  // Distance culling thresholds by prop tier & graphics quality
  const baseDistScale = quality === 'low' ? 0.68 : quality === 'medium' ? 0.86 : quality === 'ultra' ? 1.25 : 1.0;
  let activeDistScale = Math.max(0.5, Math.min(1.6, baseDistScale * drawDistanceScale));

  for (const [propId, items] of grouped) {
    const def = WORLD_PROP_BY_ID.get(propId);
    if (!def || items.length === 0) continue;

    const { solid, glow } = buildWorldPropGeometry(propId);
    builtGeometries.push(solid);
    if (glow) builtGeometries.push(glow);

    const mesh = new THREE.InstancedMesh(solid, solidMat, items.length);
    mesh.name = `Prop_${propId}`;
    mesh.castShadow = !isSoftwareGl && (quality === 'high' || quality === 'ultra') && def.tier === 'hero';
    mesh.receiveShadow = !isSoftwareGl;
    mesh.frustumCulled = true;

    let glowMesh: THREE.InstancedMesh | null = null;
    if (glow) {
      glowMesh = new THREE.InstancedMesh(glow, glowMat, items.length);
      glowMesh.name = `PropGlow_${propId}`;
      glowMesh.castShadow = false;
      glowMesh.receiveShadow = false;
      glowMesh.frustumCulled = true;
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.setScalar(it.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (glowMesh) glowMesh.setMatrixAt(i, dummy.matrix);

      if (it.x < minX) minX = it.x;
      if (it.x > maxX) maxX = it.x;
      if (it.y < minY) minY = it.y;
      if (it.y + def.heightM > maxY) maxY = it.y + def.heightM;
      if (it.z < minZ) minZ = it.z;
      if (it.z > maxZ) maxZ = it.z;
    }

    mesh.instanceMatrix.needsUpdate = true;
    const center = new THREE.Vector3((minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5);
    const radius = Math.hypot((maxX - minX) * 0.5, (maxY - minY) * 0.5, (maxZ - minZ) * 0.5) + def.radiusM + 1.5;
    mesh.boundingSphere = new THREE.Sphere(center.clone(), radius);
    root.add(mesh);
    instancedMeshCount++;

    if (glowMesh) {
      glowMesh.instanceMatrix.needsUpdate = true;
      glowMesh.boundingSphere = new THREE.Sphere(center.clone(), radius);
      root.add(glowMesh);
      instancedMeshCount++;
    }

    const baseCull = def.tier === 'hero' ? 240 : def.tier === 'medium' ? 145 : 95;
    const cullDist = baseCull * activeDistScale + radius;
    batches.push({
      mesh,
      glowMesh,
      center,
      radius,
      baseCull,
      cullDistSq: cullDist * cullDist,
    });
  }

  // Batched Overhead Telegraph/Tram Wires & Hanging Clotheslines (1 single draw call!)
  const wiresMesh = buildOverheadWiresMesh(plan.wireSpans);
  if (wiresMesh) {
    wiresMesh.name = 'Prop_OverheadWiresAndClotheslines';
    root.add(wiresMesh);
  }

  const lanternAnchors: Array<{ x: number; y: number; z: number; lampY: number }> = [];
  for (let i = 0; i < plan.placements.length; i++) {
    const p = plan.placements[i];
    const def = WORLD_PROP_BY_ID.get(p.propId);
    if (def?.hasGlow) {
      lanternAnchors.push({
        x: p.x,
        y: p.y,
        z: p.z,
        lampY: p.y + def.heightM * p.scale * 0.86,
      });
    }
  }

  const setGlowIntensity = (intensity: number) => {
    glowMat.emissiveIntensity = Math.max(0.08, intensity);
  };

  let cullTick = 0;
  let lastCamX = Number.NaN;
  let lastCamY = Number.NaN;
  let lastCamZ = Number.NaN;
  let forceCullRefresh = true;

  const setDrawDistanceScale = (scale: number) => {
    const next = Math.max(0.5, Math.min(1.6, baseDistScale * scale));
    if (Math.abs(next - activeDistScale) > 0.005) {
      activeDistScale = next;
      for (let i = 0; i < batches.length; i++) {
        const b = batches[i];
        const cullDist = b.baseCull * activeDistScale + b.radius;
        b.cullDistSq = cullDist * cullDist;
      }
      forceCullRefresh = true;
    }
  };

  const update = (cameraPos: THREE.Vector3) => {
    cullTick += 1;
    const moveSq =
      (cameraPos.x - lastCamX) ** 2 + (cameraPos.y - lastCamY) ** 2 + (cameraPos.z - lastCamZ) ** 2;
    if (!forceCullRefresh && cullTick % 3 !== 0 && moveSq < 2.25) {
      return;
    }
    forceCullRefresh = false;
    lastCamX = cameraPos.x;
    lastCamY = cameraPos.y;
    lastCamZ = cameraPos.z;

    for (let i = 0; i < batches.length; i++) {
      const b = batches[i];
      const dx = cameraPos.x - b.center.x;
      const dy = cameraPos.y - b.center.y;
      const dz = cameraPos.z - b.center.z;
      const visible = dx * dx + dy * dy + dz * dz <= b.cullDistSq;
      if (b.mesh.visible !== visible) {
        b.mesh.visible = visible;
        if (b.glowMesh) b.glowMesh.visible = visible;
      }
    }
  };

  const dispose = () => {
    for (const g of builtGeometries) g.dispose();
    solidMat.dispose();
    glowMat.dispose();
    if (wiresMesh) {
      wiresMesh.geometry.dispose();
      (wiresMesh.material as THREE.Material).dispose();
    }
  };

  return {
    root,
    plan,
    instancedMeshCount,
    totalInstances: plan.placements.length,
    lanternAnchors,
    setGlowIntensity,
    setDrawDistanceScale,
    update,
    dispose,
  };
}
