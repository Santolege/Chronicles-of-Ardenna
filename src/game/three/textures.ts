import * as THREE from 'three';
import type { MissionConfig } from '../types';

export interface ProceduralTexturePack {
  terrainMap: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
  terrainNormal: THREE.CanvasTexture;
  terrainRoughness: THREE.CanvasTexture;
  stoneMap: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  stoneNormal: THREE.CanvasTexture;
  brickMap: THREE.CanvasTexture;
  brickNormal: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  sandbagMap: THREE.CanvasTexture;
  sandbagNormal: THREE.CanvasTexture;
  steelArdenna: THREE.CanvasTexture;
  steelImperial: THREE.CanvasTexture;
  steelNormal: THREE.CanvasTexture;
  roofTileMap: THREE.CanvasTexture;
  oceanMap: THREE.CanvasTexture;
  oceanNormal: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  faceArdenna: THREE.CanvasTexture;
  faceImperial: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Fast Sobel tangent-space normal map generator from any grayscale height canvas.
 * Runs directly on Uint8ClampedArray for instantaneous startup (<20ms even at 1024px).
 */
function buildNormalMapCanvas(heightCanvas: HTMLCanvasElement, strength = 2.4): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const [outCanvas, outCtx] = makeCanvas(w, h);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    const ym1 = y === 0 ? h - 1 : y - 1;
    const yp1 = y === h - 1 ? 0 : y + 1;
    for (let x = 0; x < w; x++) {
      const xm1 = x === 0 ? w - 1 : x - 1;
      const xp1 = x === w - 1 ? 0 : x + 1;

      const tl = sample(xm1, ym1);
      const t = sample(x, ym1);
      const tr = sample(xp1, ym1);
      const l = sample(xm1, y);
      const r = sample(xp1, y);
      const bl = sample(xm1, yp1);
      const b = sample(x, yp1);
      const br = sample(xp1, yp1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dZ = 1.0;
      const invLen = 1 / Math.sqrt(dX * dX + dY * dY + dZ * dZ);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dZ * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

/**
 * Generates high-definition procedural PBR textures (albedo, tangent-space normal, roughness, bump)
 * inspired by Valkyria Chronicles CANVAS watercolor-gouache shading + tactile high-res detail.
 * Zero external network texture assets — zero 404 risk.
 */
export function createProceduralTexturePack(
  theme: MissionConfig['theme'],
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): ProceduralTexturePack {
  const maxAniso = isSoftwareGl ? 1 : Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const terrainSize = isSoftwareGl ? 512 : 1024;
  const detailSize = isSoftwareGl ? 256 : 512;

  const themeSeeds: Record<MissionConfig['theme'], number> = {
    valley_bridge: 101,
    brul_city: 151,
    foundry_dusk: 202,
    harbor_coast: 252,
    verden_night: 303,
    alpine_snow: 353,
    osthaven_urban: 404,
    aether_ruins: 454,
    iron_bastion: 505,
    eisengrad_capital: 606,
    naval_dreadnought: 707,
    sky_airship: 808,
  };
  const rand = seededRand(themeSeeds[theme]);

  // 1. HD Terrain Albedo + Height/Bump + Roughness + Normal Map (1024x1024 on GPU, 512x512 on SW)
  const [tCanvas, tCtx] = makeCanvas(terrainSize, terrainSize);
  const [bCanvas, bCtx] = makeCanvas(terrainSize, terrainSize);
  const [rCanvas, rCtx] = makeCanvas(terrainSize, terrainSize);

  const palettes: Record<MissionConfig['theme'], { base: string; washes: string[]; strokes: string; roughBase: string }> = {
    valley_bridge: {
      base: '#7a8a55',
      washes: ['#8d9c61', '#6b7b48', '#989e64', '#b8a97e', '#5d6e3f'],
      strokes: 'rgba(54, 68, 36, 0.22)',
      roughBase: '#e4e4e4',
    },
    brul_city: {
      base: '#938b7d',
      washes: ['#a89f8e', '#7e7668', '#b5aa95', '#888074', '#6d665b'],
      strokes: 'rgba(58, 50, 42, 0.24)',
      roughBase: '#dcdcdc',
    },
    foundry_dusk: {
      base: '#7a6650',
      washes: ['#8f755a', '#635342', '#9b7d59', '#50473f', '#a68b67'],
      strokes: 'rgba(46, 36, 28, 0.24)',
      roughBase: '#d4d4d4',
    },
    harbor_coast: {
      base: '#848477',
      washes: ['#979586', '#72746a', '#a9a28d', '#686e6c', '#8b8676'],
      strokes: 'rgba(48, 52, 54, 0.22)',
      roughBase: '#c8c8c8',
    },
    verden_night: {
      base: '#445258',
      washes: ['#51626a', '#38444b', '#5e6b6b', '#2f3a42', '#64706e'],
      strokes: 'rgba(20, 28, 36, 0.28)',
      roughBase: '#d0d0d0',
    },
    alpine_snow: {
      base: '#cbd7e2',
      washes: ['#dde7f0', '#b5c5d4', '#eef5fa', '#9eb0c2', '#c2d0dc'],
      strokes: 'rgba(92, 112, 134, 0.18)',
      roughBase: '#b8b8b8',
    },
    osthaven_urban: {
      base: '#6e6a64',
      washes: ['#807b73', '#5c5853', '#8f887d', '#504e4b', '#77736d'],
      strokes: 'rgba(34, 34, 36, 0.25)',
      roughBase: '#d2d2d2',
    },
    aether_ruins: {
      base: '#6b7876',
      washes: ['#7c8b88', '#566464', '#8b9994', '#4d6065', '#76867e'],
      strokes: 'rgba(44, 78, 86, 0.22)',
      roughBase: '#cfcfcf',
    },
    iron_bastion: {
      base: '#7c7568',
      washes: ['#8d8678', '#686257', '#9b9180', '#58534a', '#a39784'],
      strokes: 'rgba(44, 40, 34, 0.24)',
      roughBase: '#dadada',
    },
    eisengrad_capital: {
      base: '#636062',
      washes: ['#767172', '#524f52', '#87807e', '#464449', '#6e696a'],
      strokes: 'rgba(30, 28, 34, 0.26)',
      roughBase: '#c6c6c6',
    },
    naval_dreadnought: {
      base: '#4d5863',
      washes: ['#5b6874', '#3f4953', '#687480', '#38414a', '#535f6b'],
      strokes: 'rgba(22, 28, 36, 0.34)',
      roughBase: '#8a8a8a',
    },
    sky_airship: {
      base: '#4b4744',
      washes: ['#5b5550', '#3e3a38', '#6a6054', '#343232', '#524c46'],
      strokes: 'rgba(28, 22, 18, 0.32)',
      roughBase: '#848484',
    },
  };
  const pal = palettes[theme];

  tCtx.fillStyle = pal.base;
  tCtx.fillRect(0, 0, terrainSize, terrainSize);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, terrainSize, terrainSize);
  rCtx.fillStyle = pal.roughBase;
  rCtx.fillRect(0, 0, terrainSize, terrainSize);

  const scaleF = terrainSize / 512;

  if (theme === 'naval_dreadnought') {
    // High-Definition Battleship Teak-and-Steel Riveted Deck Planking
    const plankH = Math.round(16 * scaleF);
    for (let y = 0; y < terrainSize; y += plankH) {
      const isSteelBand = Math.floor(y / plankH) % 8 === 0;
      tCtx.fillStyle = isSteelBand
        ? '#45515d'
        : rand() > 0.5
          ? '#7c6952'
          : '#6f5d47';
      tCtx.fillRect(0, y, terrainSize, plankH - 1);

      // Subtle wood/steel grain streaks
      for (let g = 0; g < 10; g++) {
        const gy = y + rand() * (plankH - 2);
        tCtx.strokeStyle = isSteelBand ? 'rgba(200, 220, 238, 0.08)' : 'rgba(42, 30, 18, 0.14)';
        tCtx.lineWidth = Math.max(1, scaleF * 0.7);
        tCtx.beginPath();
        tCtx.moveTo(0, gy);
        tCtx.lineTo(terrainSize, gy);
        tCtx.stroke();
      }

      // Deck caulking tar seam
      tCtx.fillStyle = 'rgba(20, 24, 28, 0.65)';
      tCtx.fillRect(0, y + plankH - Math.max(1, Math.round(scaleF)), terrainSize, Math.max(1, Math.round(scaleF)));
      bCtx.fillStyle = '#383838';
      bCtx.fillRect(0, y + plankH - Math.max(1, Math.round(scaleF)), terrainSize, Math.max(1, Math.round(scaleF)));

      // Roughness: steel bands shinier, teak slightly satin-damp from ocean spray
      rCtx.fillStyle = isSteelBand ? '#707070' : '#a8a8a8';
      rCtx.fillRect(0, y, terrainSize, plankH - 1);

      // Butt joints & brass rivets along steel bands
      const stepX = Math.round((isSteelBand ? 48 : 96) * scaleF);
      const offsetX = Math.round(((y / plankH) % 3) * 32 * scaleF);
      for (let x = offsetX; x < terrainSize; x += stepX) {
        tCtx.fillStyle = 'rgba(18, 22, 26, 0.55)';
        tCtx.fillRect(x, y, Math.max(1, Math.round(scaleF)), plankH);
        bCtx.fillStyle = '#404040';
        bCtx.fillRect(x, y, Math.max(1, Math.round(scaleF)), plankH);
        if (isSteelBand) {
          tCtx.fillStyle = '#8b99a6';
          tCtx.beginPath();
          tCtx.arc(x + 6 * scaleF, y + plankH * 0.5, 2.1 * scaleF, 0, Math.PI * 2);
          tCtx.fill();
          bCtx.fillStyle = '#ececec';
          bCtx.beginPath();
          bCtx.arc(x + 6 * scaleF, y + plankH * 0.5, 2.2 * scaleF, 0, Math.PI * 2);
          bCtx.fill();
        }
      }
    }
    // Salt spray & wet sheen blotches
    for (let i = 0; i < 60; i++) {
      const x = rand() * terrainSize;
      const y = rand() * terrainSize;
      const rad = (18 + rand() * 44) * scaleF;
      const gr = tCtx.createRadialGradient(x, y, 2, x, y, rad);
      gr.addColorStop(0, 'rgba(180, 205, 224, 0.12)');
      gr.addColorStop(1, 'rgba(180, 205, 224, 0)');
      tCtx.fillStyle = gr;
      tCtx.beginPath();
      tCtx.arc(x, y, rad, 0, Math.PI * 2);
      tCtx.fill();

      rCtx.fillStyle = 'rgba(70, 70, 70, 0.25)';
      rCtx.beginPath();
      rCtx.arc(x, y, rad * 0.8, 0, Math.PI * 2);
      rCtx.fill();
    }
  } else if (theme === 'sky_airship') {
    // High-Definition Zeppelin Riveted Gunmetal & Brass Grating Deck
    const tile = Math.round(64 * scaleF);
    for (let y = 0; y < terrainSize; y += tile) {
      for (let x = 0; x < terrainSize; x += tile) {
        const shade = 68 + Math.floor(rand() * 20);
        tCtx.fillStyle = `rgb(${shade}, ${shade - 3}, ${shade - 6})`;
        tCtx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
        rCtx.fillStyle = rand() > 0.5 ? '#767676' : '#8c8c8c';
        rCtx.fillRect(x + 1, y + 1, tile - 2, tile - 2);

        // Recessed plate seam
        tCtx.strokeStyle = 'rgba(20, 18, 16, 0.72)';
        tCtx.lineWidth = Math.max(1.5, 1.8 * scaleF);
        tCtx.strokeRect(x, y, tile, tile);
        bCtx.strokeStyle = '#303030';
        bCtx.lineWidth = Math.max(1.5, 2.0 * scaleF);
        bCtx.strokeRect(x, y, tile, tile);

        // Diamond-tread anti-slip metal hatching
        tCtx.strokeStyle = 'rgba(180, 168, 145, 0.14)';
        bCtx.strokeStyle = '#a4a4a4';
        tCtx.lineWidth = Math.max(1, scaleF * 0.9);
        bCtx.lineWidth = Math.max(1, scaleF * 0.9);
        const step = Math.round(12 * scaleF);
        for (let d = step; d < tile; d += step) {
          tCtx.beginPath();
          tCtx.moveTo(x + d, y + 4 * scaleF);
          tCtx.lineTo(x + 4 * scaleF, y + d);
          tCtx.stroke();
          bCtx.beginPath();
          bCtx.moveTo(x + d, y + 4 * scaleF);
          bCtx.lineTo(x + 4 * scaleF, y + d);
          bCtx.stroke();
        }

        // Brass corner rivets
        const pad = 6 * scaleF;
        for (const [rx, ry] of [
          [x + pad, y + pad],
          [x + tile - pad, y + pad],
          [x + pad, y + tile - pad],
          [x + tile - pad, y + tile - pad],
        ]) {
          tCtx.fillStyle = '#c9a356';
          tCtx.beginPath();
          tCtx.arc(rx, ry, 2.3 * scaleF, 0, Math.PI * 2);
          tCtx.fill();
          bCtx.fillStyle = '#f2f2f2';
          bCtx.beginPath();
          bCtx.arc(rx, ry, 2.4 * scaleF, 0, Math.PI * 2);
          bCtx.fill();
          rCtx.fillStyle = '#4a4a4a';
          rCtx.beginPath();
          rCtx.arc(rx, ry, 2.6 * scaleF, 0, Math.PI * 2);
          rCtx.fill();
        }
      }
    }
    // Glowing brass & Aetherite conduit strips along center of tile
    const stripY = Math.round(terrainSize * 0.5);
    tCtx.fillStyle = '#a8843f';
    tCtx.fillRect(0, stripY - 6 * scaleF, terrainSize, 12 * scaleF);
    tCtx.fillStyle = '#4ad2f5';
    tCtx.fillRect(0, stripY - 2 * scaleF, terrainSize, 4 * scaleF);
    bCtx.fillStyle = '#d4d4d4';
    bCtx.fillRect(0, stripY - 6 * scaleF, terrainSize, 12 * scaleF);
  } else {
    // Soft gouache & watercolor pigment washes (high density for 1024px crispness)
    for (let i = 0; i < 240; i++) {
      const x = rand() * terrainSize;
      const y = rand() * terrainSize;
      const r = (18 + rand() * 58) * scaleF;
      const color = pal.washes[Math.floor(rand() * pal.washes.length)];
      const grad = tCtx.createRadialGradient(x, y, r * 0.1, x, y, r);
      grad.addColorStop(0, color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      tCtx.globalAlpha = 0.24 + rand() * 0.22;
      tCtx.fillStyle = grad;
      tCtx.beginPath();
      tCtx.arc(x, y, r, 0, Math.PI * 2);
      tCtx.fill();

      const lum = Math.floor(96 + rand() * 72);
      bCtx.globalAlpha = 0.24;
      bCtx.fillStyle = `rgb(${lum},${lum},${lum})`;
      bCtx.beginPath();
      bCtx.arc(x, y, r * 0.72, 0, Math.PI * 2);
      bCtx.fill();

      const rLum = Math.floor(175 + rand() * 65);
      rCtx.globalAlpha = 0.2;
      rCtx.fillStyle = `rgb(${rLum},${rLum},${rLum})`;
      rCtx.beginPath();
      rCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
      rCtx.fill();
    }
    tCtx.globalAlpha = 1;
    bCtx.globalAlpha = 1;
    rCtx.globalAlpha = 1;

    // Fine pebble / soil / grass micro-grain for HD close-up clarity
    for (let i = 0; i < 1600; i++) {
      const gx = rand() * terrainSize;
      const gy = rand() * terrainSize;
      const gr = (0.7 + rand() * 2.1) * scaleF;
      tCtx.fillStyle = rand() > 0.5 ? 'rgba(255,250,235,0.12)' : 'rgba(24,20,14,0.16)';
      tCtx.fillRect(gx, gy, gr, gr);
      bCtx.fillStyle = rand() > 0.5 ? 'rgba(220,220,220,0.22)' : 'rgba(60,60,60,0.22)';
      bCtx.fillRect(gx, gy, gr, gr);
    }

    // Crisp hand-drawn watercolor cross-hatching & grass/pebble strokes
    tCtx.strokeStyle = pal.strokes;
    tCtx.lineWidth = Math.max(1, 1.15 * scaleF);
    for (let i = 0; i < 920; i++) {
      const x = rand() * terrainSize;
      const y = rand() * terrainSize;
      const len = (5 + rand() * 14) * scaleF;
      const ang = -0.75 + rand() * 0.48;
      tCtx.beginPath();
      tCtx.moveTo(x, y);
      tCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      tCtx.stroke();
    }

    // Biome-specific HD ground details
    if (theme === 'brul_city' || theme === 'osthaven_urban' || theme === 'eisengrad_capital') {
      const cw = Math.round((theme === 'eisengrad_capital' ? 28 : 22) * scaleF);
      const ch = Math.round(14 * scaleF);
      for (let row = 0; row < terrainSize / ch; row++) {
        const offset = row % 2 === 0 ? 0 : cw * 0.5;
        for (let col = -1; col < terrainSize / cw + 1; col++) {
          const sx = col * cw + offset;
          const sy = row * ch;
          tCtx.strokeStyle = 'rgba(36, 32, 28, 0.3)';
          tCtx.lineWidth = Math.max(1, 1.1 * scaleF);
          tCtx.strokeRect(sx + 1, sy + 1, cw - 2, ch - 2);
          bCtx.fillStyle = `rgb(${135 + Math.floor(rand() * 35)},${135 + Math.floor(rand() * 35)},${135 + Math.floor(rand() * 35)})`;
          bCtx.fillRect(sx + 2, sy + 2, cw - 4, ch - 4);
          bCtx.strokeStyle = '#3c3c3c';
          bCtx.lineWidth = Math.max(1, 1.2 * scaleF);
          bCtx.strokeRect(sx + 1, sy + 1, cw - 2, ch - 2);
        }
      }
    } else if (theme === 'aether_ruins') {
      // Glowing crystalline Aetherite veins across ancient stone
      tCtx.strokeStyle = 'rgba(78, 224, 245, 0.34)';
      tCtx.lineWidth = 2.4 * scaleF;
      bCtx.strokeStyle = '#404040';
      bCtx.lineWidth = 2.8 * scaleF;
      for (let i = 0; i < 20; i++) {
        let vx = rand() * terrainSize;
        let vy = rand() * terrainSize;
        tCtx.beginPath();
        bCtx.beginPath();
        tCtx.moveTo(vx, vy);
        bCtx.moveTo(vx, vy);
        for (let s = 0; s < 5; s++) {
          vx += (rand() - 0.5) * 48 * scaleF;
          vy += (rand() - 0.5) * 48 * scaleF;
          tCtx.lineTo(vx, vy);
          bCtx.lineTo(vx, vy);
        }
        tCtx.stroke();
        bCtx.stroke();
      }
    } else if (theme === 'alpine_snow') {
      tCtx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      tCtx.lineWidth = 2.6 * scaleF;
      for (let i = 0; i < 85; i++) {
        const sx = rand() * terrainSize;
        const sy = rand() * terrainSize;
        tCtx.beginPath();
        tCtx.moveTo(sx, sy);
        tCtx.quadraticCurveTo(sx + 28 * scaleF, sy - 7 * scaleF, sx + 56 * scaleF, sy + 4 * scaleF);
        tCtx.stroke();
      }
    } else if (theme === 'harbor_coast') {
      const tile = Math.round(32 * scaleF);
      tCtx.strokeStyle = 'rgba(42, 46, 48, 0.25)';
      bCtx.strokeStyle = '#4a4a4a';
      tCtx.lineWidth = 1.2 * scaleF;
      for (let x = 0; x < terrainSize; x += tile) {
        tCtx.beginPath();
        tCtx.moveTo(x, 0);
        tCtx.lineTo(x, terrainSize);
        tCtx.stroke();
        bCtx.beginPath();
        bCtx.moveTo(x, 0);
        bCtx.lineTo(x, terrainSize);
        bCtx.stroke();
      }
      for (let y = 0; y < terrainSize; y += tile) {
        tCtx.beginPath();
        tCtx.moveTo(0, y);
        tCtx.lineTo(terrainSize, y);
        tCtx.stroke();
        bCtx.beginPath();
        bCtx.moveTo(0, y);
        bCtx.lineTo(terrainSize, y);
        bCtx.stroke();
      }
    }

    // Subtle canvas paper weave
    tCtx.strokeStyle = 'rgba(255, 248, 232, 0.05)';
    tCtx.lineWidth = 1;
    for (let k = 0; k < terrainSize; k += Math.round(8 * scaleF)) {
      tCtx.beginPath();
      tCtx.moveTo(k, 0);
      tCtx.lineTo(k, terrainSize);
      tCtx.stroke();
    }
  }

  const tNormalCanvas = buildNormalMapCanvas(
    bCanvas,
    theme === 'naval_dreadnought' || theme === 'sky_airship' ? 3.2 : 2.1,
  );
  const tRepeat = theme === 'naval_dreadnought' || theme === 'sky_airship' ? 14 : 18;
  const terrainMap = configureTexture(tCanvas, tRepeat, tRepeat, maxAniso, true);
  const terrainBump = configureTexture(bCanvas, tRepeat, tRepeat, maxAniso, false);
  const terrainNormal = configureTexture(tNormalCanvas, tRepeat, tRepeat, maxAniso, false);
  const terrainRoughness = configureTexture(rCanvas, tRepeat, tRepeat, maxAniso, false);

  // 2. HD Stone Masonry Texture + Sobel Normal Map (512x512 on GPU)
  const [stCanvas, stCtx] = makeCanvas(detailSize, detailSize);
  const [stHCanvas, stHCtx] = makeCanvas(detailSize, detailSize);
  const ds = detailSize / 256;
  stCtx.fillStyle = '#a39988';
  stCtx.fillRect(0, 0, detailSize, detailSize);
  stHCtx.fillStyle = '#323232';
  stHCtx.fillRect(0, 0, detailSize, detailSize);
  const rowH = Math.round(32 * ds);
  for (let row = 0; row < 8; row++) {
    const y = row * rowH;
    const offset = row % 2 === 0 ? 0 : Math.round(28 * ds);
    for (let col = -1; col < 6; col++) {
      const w = Math.round((56 + (rand() - 0.5) * 8) * ds);
      const x = col * Math.round(56 * ds) + offset;
      const shade = 148 + Math.floor(rand() * 38);
      stCtx.fillStyle = `rgb(${shade}, ${shade - 7}, ${shade - 18})`;
      stCtx.fillRect(x + 2 * ds, y + 2 * ds, w - 4 * ds, rowH - 4 * ds);
      // Bevel highlight & lower shadow on each ashlar block
      stCtx.fillStyle = 'rgba(255, 250, 238, 0.22)';
      stCtx.fillRect(x + 2 * ds, y + 2 * ds, w - 4 * ds, 2.5 * ds);
      stCtx.fillStyle = 'rgba(40, 34, 26, 0.22)';
      stCtx.fillRect(x + 2 * ds, y + rowH - 4.5 * ds, w - 4 * ds, 2.5 * ds);

      const hShade = 175 + Math.floor(rand() * 48);
      stHCtx.fillStyle = `rgb(${hShade},${hShade},${hShade})`;
      stHCtx.fillRect(x + 3 * ds, y + 3 * ds, w - 6 * ds, rowH - 6 * ds);
    }
  }
  for (let i = 0; i < 650; i++) {
    stCtx.fillStyle = rand() > 0.5 ? 'rgba(42,36,28,0.12)' : 'rgba(255,248,236,0.12)';
    stCtx.fillRect(rand() * detailSize, rand() * detailSize, 2.2 * ds, 2.2 * ds);
  }
  const stNormalCanvas = buildNormalMapCanvas(stHCanvas, 2.8);
  const stoneMap = configureTexture(stCanvas, 2, 2, maxAniso, true);
  const stoneBump = configureTexture(stHCanvas, 2, 2, maxAniso, false);
  const stoneNormal = configureTexture(stNormalCanvas, 2, 2, maxAniso, false);

  // 3. HD European Red/Terracotta Brick Texture + Sobel Normal Map
  const [brCanvas, brCtx] = makeCanvas(detailSize, detailSize);
  const [brHCanvas, brHCtx] = makeCanvas(detailSize, detailSize);
  brCtx.fillStyle = '#c5baaa';
  brCtx.fillRect(0, 0, detailSize, detailSize);
  brHCtx.fillStyle = '#282828';
  brHCtx.fillRect(0, 0, detailSize, detailSize);
  const bRowH = Math.round(16 * ds);
  const bColW = Math.round(32 * ds);
  for (let row = 0; row < 16; row++) {
    const y = row * bRowH;
    const offset = row % 2 === 0 ? 0 : Math.round(16 * ds);
    for (let col = -1; col < 10; col++) {
      const x = col * bColW + offset;
      const r = 148 + Math.floor(rand() * 34);
      const g = 74 + Math.floor(rand() * 24);
      const b = 52 + Math.floor(rand() * 18);
      brCtx.fillStyle = `rgb(${r},${g},${b})`;
      brCtx.fillRect(x + 1.5 * ds, y + 1.5 * ds, bColW - 3 * ds, bRowH - 3 * ds);
      const hs = 180 + Math.floor(rand() * 44);
      brHCtx.fillStyle = `rgb(${hs},${hs},${hs})`;
      brHCtx.fillRect(x + 2 * ds, y + 2 * ds, bColW - 4 * ds, bRowH - 4 * ds);
    }
  }
  const brNormalCanvas = buildNormalMapCanvas(brHCanvas, 3.0);
  const brickMap = configureTexture(brCanvas, 2, 2, maxAniso, true);
  const brickNormal = configureTexture(brNormalCanvas, 2, 2, maxAniso, false);

  // 4. HD Reinforced Concrete (Bunkers, Piers, Roads)
  const [cnCanvas, cnCtx] = makeCanvas(detailSize, detailSize);
  cnCtx.fillStyle = '#8b8a84';
  cnCtx.fillRect(0, 0, detailSize, detailSize);
  for (let i = 0; i < 420; i++) {
    const v = 104 + Math.floor(rand() * 48);
    cnCtx.fillStyle = `rgba(${v},${v - 1},${v - 4},0.22)`;
    cnCtx.fillRect(rand() * detailSize, rand() * detailSize, (5 + rand() * 18) * ds, (4 + rand() * 14) * ds);
  }
  cnCtx.strokeStyle = 'rgba(44, 42, 38, 0.34)';
  cnCtx.lineWidth = Math.max(1.5, 2 * ds);
  for (let y = Math.round(64 * ds); y < detailSize; y += Math.round(64 * ds)) {
    cnCtx.beginPath();
    cnCtx.moveTo(0, y);
    cnCtx.lineTo(detailSize, y);
    cnCtx.stroke();
  }
  // Formwork tie-rod pits + subtle rust streaks
  for (let y = Math.round(32 * ds); y < detailSize; y += Math.round(64 * ds)) {
    for (let x = Math.round(32 * ds); x < detailSize; x += Math.round(64 * ds)) {
      cnCtx.fillStyle = 'rgba(35, 34, 32, 0.55)';
      cnCtx.beginPath();
      cnCtx.arc(x, y, 2.5 * ds, 0, Math.PI * 2);
      cnCtx.fill();
      cnCtx.fillStyle = 'rgba(116, 68, 38, 0.18)';
      cnCtx.fillRect(x - 1.5 * ds, y, 3 * ds, 18 * ds);
    }
  }
  const concreteMap = configureTexture(cnCanvas, 2, 2, maxAniso, true);

  // 5. HD Woven Sandbag Burlap Texture + Normal Map
  const [sbCanvas, sbCtx] = makeCanvas(detailSize, detailSize);
  const [sbHCanvas, sbHCtx] = makeCanvas(detailSize, detailSize);
  sbCtx.fillStyle = '#c4b189';
  sbCtx.fillRect(0, 0, detailSize, detailSize);
  sbHCtx.fillStyle = '#909090';
  sbHCtx.fillRect(0, 0, detailSize, detailSize);
  sbCtx.strokeStyle = 'rgba(92, 74, 46, 0.24)';
  sbHCtx.strokeStyle = '#606060';
  sbCtx.lineWidth = Math.max(1, ds);
  const weaveStep = Math.max(3, Math.round(4 * ds));
  for (let i = 0; i < detailSize; i += weaveStep) {
    sbCtx.beginPath();
    sbCtx.moveTo(i, 0);
    sbCtx.lineTo(i, detailSize);
    sbCtx.stroke();
    sbCtx.beginPath();
    sbCtx.moveTo(0, i);
    sbCtx.lineTo(detailSize, i);
    sbCtx.stroke();

    sbHCtx.beginPath();
    sbHCtx.moveTo(i, 0);
    sbHCtx.lineTo(i, detailSize);
    sbHCtx.stroke();
  }
  for (let i = 0; i < 90; i++) {
    sbCtx.fillStyle = rand() > 0.5 ? 'rgba(72,56,34,0.14)' : 'rgba(244,232,202,0.16)';
    sbCtx.beginPath();
    sbCtx.arc(rand() * detailSize, rand() * detailSize, (6 + rand() * 14) * ds, 0, Math.PI * 2);
    sbCtx.fill();
  }
  const sbNormalCanvas = buildNormalMapCanvas(sbHCanvas, 1.9);
  const sandbagMap = configureTexture(sbCanvas, 1, 1, maxAniso, true);
  const sandbagNormal = configureTexture(sbNormalCanvas, 1, 1, maxAniso, false);

  // 6. HD Riveted Steel Armor Plates (Ardenna Cobalt-Steel & Imperial Gunmetal + Shared Normal Map)
  const [steelHCanvas, steelHCtx] = makeCanvas(detailSize, detailSize);
  steelHCtx.fillStyle = '#808080';
  steelHCtx.fillRect(0, 0, detailSize, detailSize);

  const buildSteel = (base: string, light: string, dark: string, writeHeight: boolean): THREE.CanvasTexture => {
    const [sc, sctx] = makeCanvas(detailSize, detailSize);
    sctx.fillStyle = base;
    sctx.fillRect(0, 0, detailSize, detailSize);
    for (let i = 0; i < 360; i++) {
      sctx.strokeStyle = rand() > 0.5 ? light : dark;
      sctx.globalAlpha = 0.14;
      sctx.lineWidth = Math.max(1, ds);
      const y = rand() * detailSize;
      sctx.beginPath();
      sctx.moveTo(rand() * detailSize, y);
      sctx.lineTo(rand() * detailSize, y + (rand() - 0.5) * 4 * ds);
      sctx.stroke();
    }
    sctx.globalAlpha = 1;
    // Welded armor seam grid
    const half = detailSize / 2;
    sctx.strokeStyle = dark;
    sctx.lineWidth = 3 * ds;
    sctx.strokeRect(4 * ds, 4 * ds, detailSize - 8 * ds, detailSize - 8 * ds);
    sctx.beginPath();
    sctx.moveTo(half, 0);
    sctx.lineTo(half, detailSize);
    sctx.moveTo(0, half);
    sctx.lineTo(detailSize, half);
    sctx.stroke();
    if (writeHeight) {
      steelHCtx.strokeStyle = '#323232';
      steelHCtx.lineWidth = 3.5 * ds;
      steelHCtx.strokeRect(4 * ds, 4 * ds, detailSize - 8 * ds, detailSize - 8 * ds);
      steelHCtx.beginPath();
      steelHCtx.moveTo(half, 0);
      steelHCtx.lineTo(half, detailSize);
      steelHCtx.moveTo(0, half);
      steelHCtx.lineTo(detailSize, half);
      steelHCtx.stroke();
    }
    // Raised armor rivets along plate perimeter
    const rStep = Math.round(28 * ds);
    for (let p = Math.round(16 * ds); p < detailSize; p += rStep) {
      for (const [rx, ry] of [
        [p, 12 * ds],
        [p, detailSize - 12 * ds],
        [12 * ds, p],
        [detailSize - 12 * ds, p],
        [p, half - 10 * ds],
        [p, half + 10 * ds],
      ]) {
        sctx.fillStyle = dark;
        sctx.beginPath();
        sctx.arc(rx + ds, ry + ds, 2.8 * ds, 0, Math.PI * 2);
        sctx.fill();
        sctx.fillStyle = light;
        sctx.beginPath();
        sctx.arc(rx, ry, 2.6 * ds, 0, Math.PI * 2);
        sctx.fill();
        if (writeHeight) {
          steelHCtx.fillStyle = '#f2f2f2';
          steelHCtx.beginPath();
          steelHCtx.arc(rx, ry, 2.8 * ds, 0, Math.PI * 2);
          steelHCtx.fill();
        }
      }
    }
    return configureTexture(sc, 1, 1, maxAniso, true);
  };
  const steelArdenna = buildSteel('#335880', '#638db8', '#1c344f', true);
  const steelImperial = buildSteel('#3b3f47', '#666c78', '#1e2126', false);
  const steelNormalCanvas = buildNormalMapCanvas(steelHCanvas, 2.6);
  const steelNormal = configureTexture(steelNormalCanvas, 1, 1, maxAniso, false);

  // 7. HD European Terracotta / Slate Roof Shingles
  const [rfCanvas, rfCtx] = makeCanvas(detailSize, detailSize);
  rfCtx.fillStyle = '#8b4531';
  rfCtx.fillRect(0, 0, detailSize, detailSize);
  const rStepY = Math.round(18 * ds);
  const rStepX = Math.round(22 * ds);
  for (let row = 0; row < 15; row++) {
    const y = row * rStepY;
    const offset = row % 2 === 0 ? 0 : Math.round(11 * ds);
    for (let col = -1; col < 13; col++) {
      const x = col * rStepX + offset;
      const shade = 118 + Math.floor(rand() * 34);
      rfCtx.fillStyle = `rgb(${shade + 22}, ${Math.floor(shade * 0.5)}, ${Math.floor(shade * 0.36)})`;
      rfCtx.beginPath();
      rfCtx.arc(x + 11 * ds, y + 6 * ds, 11 * ds, 0, Math.PI);
      rfCtx.fill();
      rfCtx.strokeStyle = 'rgba(42, 18, 12, 0.38)';
      rfCtx.lineWidth = Math.max(1, 1.2 * ds);
      rfCtx.stroke();
    }
  }
  const roofTileMap = configureTexture(rfCanvas, 2, 2, maxAniso, true);

  // 8. HD Deep Ocean Water Albedo & Wave Normal Map (Naval Dreadnought Sea)
  const [ocCanvas, ocCtx] = makeCanvas(detailSize, detailSize);
  const [ocHCanvas, ocHCtx] = makeCanvas(detailSize, detailSize);
  ocCtx.fillStyle = '#183f5e';
  ocCtx.fillRect(0, 0, detailSize, detailSize);
  ocHCtx.fillStyle = '#808080';
  ocHCtx.fillRect(0, 0, detailSize, detailSize);
  for (let i = 0; i < 160; i++) {
    const wx = rand() * detailSize;
    const wy = rand() * detailSize;
    const rw = (22 + rand() * 58) * ds;
    const rh = (6 + rand() * 14) * ds;
    const isFoam = rand() > 0.72;
    ocCtx.fillStyle = isFoam
      ? 'rgba(218, 238, 248, 0.24)'
      : rand() > 0.5
        ? 'rgba(34, 92, 130, 0.36)'
        : 'rgba(12, 42, 66, 0.36)';
    ocCtx.beginPath();
    ocCtx.ellipse(wx, wy, rw, rh, (rand() - 0.5) * 0.3, 0, Math.PI * 2);
    ocCtx.fill();

    const hl = isFoam ? 225 : rand() > 0.5 ? 168 : 74;
    ocHCtx.fillStyle = `rgba(${hl},${hl},${hl},0.42)`;
    ocHCtx.beginPath();
    ocHCtx.ellipse(wx, wy, rw * 0.85, rh * 0.9, 0, 0, Math.PI * 2);
    ocHCtx.fill();
  }
  const ocNormalCanvas = buildNormalMapCanvas(ocHCanvas, 2.5);
  const oceanMap = configureTexture(ocCanvas, 16, 16, maxAniso, true);
  const oceanNormal = configureTexture(ocNormalCanvas, 16, 16, maxAniso, false);

  // 9. Soft radial contact shadow decal
  const [csCanvas, csCtx] = makeCanvas(128, 128);
  const csGrad = csCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  csGrad.addColorStop(0, 'rgba(14, 12, 10, 0.58)');
  csGrad.addColorStop(0.6, 'rgba(14, 12, 10, 0.24)');
  csGrad.addColorStop(1, 'rgba(14, 12, 10, 0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(csCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // 10. Default HD 256x256 Anime Faces (Ardenna & Imperial)
  const faceArdenna = createAnimeFaceTexture({
    skin: '#f6d5bc',
    eyeColor: '#2d6ea8',
    browColor: '#5c4132',
    blush: true,
    stern: false,
  });
  faceArdenna.userData.ownedByMaterial = false;
  const faceImperial = createAnimeFaceTexture({
    skin: '#ecd0b9',
    eyeColor: '#8f2524',
    browColor: '#2e2b2b',
    blush: false,
    stern: true,
  });
  faceImperial.userData.ownedByMaterial = false;

  return {
    terrainMap,
    terrainBump,
    terrainNormal,
    terrainRoughness,
    stoneMap,
    stoneBump,
    stoneNormal,
    brickMap,
    brickNormal,
    concreteMap,
    sandbagMap,
    sandbagNormal,
    steelArdenna,
    steelImperial,
    steelNormal,
    roofTileMap,
    oceanMap,
    oceanNormal,
    contactShadow,
    faceArdenna,
    faceImperial,
    dispose: () => {
      terrainMap.dispose();
      terrainBump.dispose();
      terrainNormal.dispose();
      terrainRoughness.dispose();
      stoneMap.dispose();
      stoneBump.dispose();
      stoneNormal.dispose();
      brickMap.dispose();
      brickNormal.dispose();
      concreteMap.dispose();
      sandbagMap.dispose();
      sandbagNormal.dispose();
      steelArdenna.dispose();
      steelImperial.dispose();
      steelNormal.dispose();
      roofTileMap.dispose();
      oceanMap.dispose();
      oceanNormal.dispose();
      contactShadow.dispose();
      faceArdenna.dispose();
      faceImperial.dispose();
    },
  };
}

/**
 * Generates a high-definition 256x256 stylized anime character face texture (clear eyes with
 * multi-stop irises, double catchlights, brows, nose shadow, and warm anime skin shading).
 */
export function createAnimeFaceTexture(options: {
  skin: string;
  eyeColor: string;
  browColor: string;
  blush?: boolean;
  stern?: boolean;
}): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const s = 2; // 2x HD coordinate scale relative to 128px template
  ctx.fillStyle = options.skin;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle forehead hair-cast shadow & warm chin shading
  const shadowGrad = ctx.createLinearGradient(0, 0, 0, 256);
  shadowGrad.addColorStop(0, 'rgba(62, 34, 24, 0.16)');
  shadowGrad.addColorStop(0.24, 'rgba(0, 0, 0, 0)');
  shadowGrad.addColorStop(0.84, 'rgba(0, 0, 0, 0)');
  shadowGrad.addColorStop(1, 'rgba(130, 74, 52, 0.16)');
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Warm rosy anime cheeks
  if (options.blush) {
    for (const cx of [38 * s, 90 * s]) {
      const g = ctx.createRadialGradient(cx, 80 * s, 2 * s, cx, 80 * s, 14 * s);
      g.addColorStop(0, 'rgba(232, 126, 126, 0.36)');
      g.addColorStop(1, 'rgba(232, 126, 126, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, 80 * s, 14 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Expressive anime eyes (white sclera + graded iris + deep pupil + double sparkle)
  for (const [ex, dir] of [
    [45 * s, -1],
    [83 * s, 1],
  ] as [number, number][]) {
    // Sclera
    ctx.fillStyle = '#fcfaf6';
    ctx.beginPath();
    ctx.ellipse(ex, 66 * s, 11.2 * s, 11.6 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rich gradient iris
    const irisGrad = ctx.createLinearGradient(ex, 57 * s, ex, 77 * s);
    irisGrad.addColorStop(0, '#111622');
    irisGrad.addColorStop(0.35, options.eyeColor);
    irisGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(ex, 67.5 * s, 7.2 * s, 8.8 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Deep pupil
    ctx.fillStyle = '#12151f';
    ctx.beginPath();
    ctx.ellipse(ex, 67.5 * s, 3.6 * s, 4.8 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dual crisp anime specular catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 2.6 * s, 63.5 * s, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + 2.6 * s, 71.5 * s, 1.3 * s, 0, Math.PI * 2);
    ctx.fill();

    // Bold upper eyelash arc + subtle lower lash
    ctx.strokeStyle = '#1d1715';
    ctx.lineWidth = 3.4 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(ex, 68 * s, 11.5 * s, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    ctx.lineWidth = 1.1 * s;
    ctx.strokeStyle = 'rgba(42, 30, 26, 0.45)';
    ctx.beginPath();
    ctx.arc(ex, 67 * s, 10.2 * s, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();

    // Expressive eyebrow
    ctx.strokeStyle = options.browColor;
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    const innerY = options.stern ? 52 * s : 49 * s;
    const outerY = options.stern ? 47 * s : 50 * s;
    ctx.moveTo(ex - dir * 10 * s, innerY);
    ctx.lineTo(ex + dir * 10 * s, outerY);
    ctx.stroke();
  }

  // Subtle nose bridge shadow & crisp anime mouth
  ctx.fillStyle = 'rgba(130, 82, 62, 0.34)';
  ctx.beginPath();
  ctx.moveTo(64 * s, 74 * s);
  ctx.lineTo(62.5 * s, 80 * s);
  ctx.lineTo(65.5 * s, 80 * s);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#7c453c';
  ctx.lineWidth = 2.1 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (options.stern) {
    ctx.moveTo(57 * s, 95 * s);
    ctx.lineTo(71 * s, 95 * s);
  } else {
    ctx.arc(64 * s, 91 * s, 6.8 * s, Math.PI * 0.2, Math.PI * 0.8);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.ownedByMaterial = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a high-definition Valkyria-inspired heraldic faction crest texture for 3D base flags & banners.
 */
export function createFactionCrestTexture(faction: 'ardenna' | 'imperial'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 320);
  const s = 2;
  if (faction === 'ardenna') {
    const grad = ctx.createLinearGradient(0, 0, 512, 320);
    grad.addColorStop(0, '#183c63');
    grad.addColorStop(0.5, '#25568a');
    grad.addColorStop(1, '#143152');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 320);

    ctx.fillStyle = '#e5be6a';
    ctx.fillRect(0, 12 * s, 256 * s, 7 * s);
    ctx.fillRect(0, 141 * s, 256 * s, 7 * s);

    ctx.fillStyle = '#f5edd8';
    ctx.strokeStyle = '#e5be6a';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(96 * s, 32 * s);
    ctx.lineTo(160 * s, 32 * s);
    ctx.lineTo(160 * s, 86 * s);
    ctx.quadraticCurveTo(160 * s, 120 * s, 128 * s, 134 * s);
    ctx.quadraticCurveTo(96 * s, 120 * s, 96 * s, 86 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1f4e82';
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3 - Math.PI / 6;
      ctx.beginPath();
      ctx.ellipse(
        (128 + Math.cos(ang) * 14) * s,
        (78 + Math.sin(ang) * 14) * s,
        5.5 * s,
        11.5 * s,
        ang + Math.PI / 2,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.fillStyle = '#e5be6a';
    ctx.beginPath();
    ctx.arc(128 * s, 78 * s, 6.5 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d9a43d';
    ctx.beginPath();
    ctx.moveTo(106 * s, 48 * s);
    ctx.lineTo(114 * s, 37 * s);
    ctx.lineTo(128 * s, 45 * s);
    ctx.lineTo(142 * s, 37 * s);
    ctx.lineTo(150 * s, 48 * s);
    ctx.closePath();
    ctx.fill();
  } else {
    const grad = ctx.createLinearGradient(0, 0, 512, 320);
    grad.addColorStop(0, '#5c1215');
    grad.addColorStop(0.5, '#8a1e22');
    grad.addColorStop(1, '#470d10');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 320);

    ctx.fillStyle = '#1d2026';
    ctx.fillRect(0, 10 * s, 256 * s, 12 * s);
    ctx.fillRect(0, 138 * s, 256 * s, 12 * s);
    ctx.fillStyle = '#d49d42';
    ctx.fillRect(0, 22 * s, 256 * s, 4 * s);
    ctx.fillRect(0, 134 * s, 256 * s, 4 * s);

    ctx.fillStyle = '#1b1f26';
    ctx.strokeStyle = '#d49d42';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(96 * s, 32 * s);
    ctx.lineTo(160 * s, 32 * s);
    ctx.lineTo(160 * s, 88 * s);
    ctx.lineTo(128 * s, 132 * s);
    ctx.lineTo(96 * s, 88 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e0a947';
    ctx.beginPath();
    ctx.moveTo(128 * s, 46 * s);
    ctx.lineTo(152 * s, 68 * s);
    ctx.lineTo(140 * s, 74 * s);
    ctx.lineTo(148 * s, 96 * s);
    ctx.lineTo(128 * s, 84 * s);
    ctx.lineTo(108 * s, 96 * s);
    ctx.lineTo(116 * s, 74 * s);
    ctx.lineTo(104 * s, 68 * s);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#cc2929';
    ctx.beginPath();
    ctx.arc(128 * s, 72 * s, 6.5 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.ownedByMaterial = true;
  tex.needsUpdate = true;
  return tex;
}
