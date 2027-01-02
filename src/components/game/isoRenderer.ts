import {
  BUILDING_MAP,
  DISTRICT_MAP,
  GRID_SIZE,
  SKIN_MAP,
  getTileProgress,
  isTileReady,
} from '@/lib/game/catalog';
import { CHARACTER_MAP } from '@/lib/game/characters';
import type {
  DistrictId,
  FloatingText,
  GameParticle,
  PlacedTile,
  SkinDef,
  SkinId,
} from '@/lib/game/types';
import { drawCharacterSprite } from './characterSprite';
import { getBuildingSprite, preloadAllBuildingSprites } from './spriteCache';

export const TILE_W = 86;
export const TILE_H = 43;

export function gridToIso(gx: number, gy: number): { sx: number; sy: number } {
  return {
    sx: (gx - gy) * (TILE_W * 0.5),
    sy: (gx + gy) * (TILE_H * 0.5),
  };
}

export function isoToGrid(sx: number, sy: number): { gx: number; gy: number } {
  const halfW = TILE_W * 0.5;
  const halfH = TILE_H * 0.5;
  const gx = (sx / halfW + sy / halfH) * 0.5;
  const gy = (sy / halfH - sx / halfW) * 0.5;
  return { gx: Math.floor(gx), gy: Math.floor(gy) };
}

function hash2D(x: number, y: number): number {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w = TILE_W,
  h = TILE_H
) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h * 0.5);
  ctx.lineTo(cx + w * 0.5, cy);
  ctx.lineTo(cx, cy + h * 0.5);
  ctx.lineTo(cx - w * 0.5, cy);
  ctx.closePath();
}

function drawCastShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  skewX = 10
) {
  ctx.save();
  ctx.translate(cx + skewX, cy + 3);
  ctx.fillStyle = 'rgba(18, 34, 22, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, -0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  d: number,
  height: number,
  topCol: string,
  leftCol: string,
  rightCol: string,
  outline = 'rgba(28, 18, 12, 0.26)'
) {
  const hw = w * 0.5;
  const hd = d * 0.5;

  // Left face (sunlit side)
  ctx.beginPath();
  ctx.moveTo(cx - hw, cy - height);
  ctx.lineTo(cx, cy - height + hd);
  ctx.lineTo(cx, cy + hd);
  ctx.lineTo(cx - hw, cy);
  ctx.closePath();
  ctx.fillStyle = leftCol;
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // Right face (shaded side)
  ctx.beginPath();
  ctx.moveTo(cx + hw, cy - height);
  ctx.lineTo(cx, cy - height + hd);
  ctx.lineTo(cx, cy + hd);
  ctx.lineTo(cx + hw, cy);
  ctx.closePath();
  ctx.fillStyle = rightCol;
  ctx.fill();
  ctx.stroke();

  // Top face
  ctx.beginPath();
  ctx.moveTo(cx, cy - height - hd);
  ctx.lineTo(cx + hw, cy - height);
  ctx.lineTo(cx, cy - height + hd);
  ctx.lineTo(cx - hw, cy - height);
  ctx.closePath();
  ctx.fillStyle = topCol;
  ctx.fill();
  ctx.stroke();
}

/** Subtle horizontal brick/masonry courses on isometric faces */
function drawWallTexture(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  d: number,
  height: number,
  rows: number
) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  ctx.strokeStyle = 'rgba(30, 14, 8, 0.14)';
  ctx.lineWidth = 0.8;
  for (let i = 1; i < rows; i++) {
    const ry = cy - (height * i) / rows;
    ctx.beginPath();
    ctx.moveTo(cx - hw + 1, ry);
    ctx.lineTo(cx, ry + hd);
    ctx.lineTo(cx + hw - 1, ry);
    ctx.stroke();
  }
}

function drawNewariWindow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  skin: SkinDef,
  side: 'left' | 'right'
) {
  const skew = side === 'left' ? 0.35 : -0.35;
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(1, skew, 0, 1, 0, 0);
  // Outer carved frame
  ctx.fillStyle = skin.trimColor;
  ctx.fillRect(-w * 0.5 - 1.5, -h * 0.5 - 1.5, w + 3, h + 3);
  // Warm interior glow
  ctx.fillStyle = skin.glowColor;
  ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
  // Lattice mullion
  ctx.strokeStyle = skin.trimColor;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.5);
  ctx.lineTo(0, h * 0.5);
  ctx.moveTo(-w * 0.5, 0);
  ctx.lineTo(w * 0.5, 0);
  ctx.stroke();
  // Window sill
  ctx.fillStyle = '#2d1a0f';
  ctx.fillRect(-w * 0.5 - 2, h * 0.5, w + 4, 2);
  ctx.restore();
}

function drawPagodaRoof(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  w: number,
  d: number,
  peakH: number,
  skin: SkinDef,
  withEaves = true
) {
  const hw = w * 0.5;
  const hd = d * 0.5;

  // Under-eave shadow band
  if (withEaves) {
    ctx.fillStyle = 'rgba(20, 12, 8, 0.32)';
    ctx.beginPath();
    ctx.moveTo(cx - hw + 2, baseY + 2);
    ctx.lineTo(cx, baseY + hd + 4);
    ctx.lineTo(cx + hw - 2, baseY + 2);
    ctx.lineTo(cx + hw - 4, baseY);
    ctx.lineTo(cx, baseY + hd);
    ctx.lineTo(cx - hw + 4, baseY);
    ctx.closePath();
    ctx.fill();
  }

  // Left sunlit slope
  ctx.beginPath();
  ctx.moveTo(cx, baseY - peakH);
  ctx.lineTo(cx - hw - 2, baseY + 1);
  ctx.quadraticCurveTo(cx - hw * 0.45, baseY + hd * 0.65, cx, baseY + hd + 2);
  ctx.closePath();
  ctx.fillStyle = skin.roofColor;
  ctx.fill();

  // Right shaded slope
  ctx.beginPath();
  ctx.moveTo(cx, baseY - peakH);
  ctx.lineTo(cx + hw + 2, baseY + 1);
  ctx.quadraticCurveTo(cx + hw * 0.45, baseY + hd * 0.65, cx, baseY + hd + 2);
  ctx.closePath();
  ctx.fillStyle = skin.roofShade;
  ctx.fill();

  // Individual shingle rib lines
  ctx.strokeStyle = 'rgba(255, 240, 210, 0.14)';
  ctx.lineWidth = 0.85;
  for (let i = 1; i <= 4; i++) {
    const f = i / 5;
    ctx.beginPath();
    ctx.moveTo(cx, baseY - peakH);
    ctx.lineTo(cx - hw * f, baseY + hd * (1 - f * 0.6));
    ctx.moveTo(cx, baseY - peakH);
    ctx.lineTo(cx + hw * f, baseY + hd * (1 - f * 0.6));
    ctx.stroke();
  }

  // Crisp roof outline & ridge
  ctx.strokeStyle = skin.trimColor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - hw - 2, baseY + 1);
  ctx.lineTo(cx, baseY - peakH);
  ctx.lineTo(cx + hw + 2, baseY + 1);
  ctx.moveTo(cx, baseY - peakH);
  ctx.lineTo(cx, baseY + hd + 2);
  ctx.stroke();

  // Gilded brass gajur finial
  ctx.fillStyle = '#d49a35';
  ctx.beginPath();
  ctx.moveTo(cx, baseY - peakH - 8);
  ctx.lineTo(cx - 3.5, baseY - peakH + 1);
  ctx.lineTo(cx + 3.5, baseY - peakH + 1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe599';
  ctx.beginPath();
  ctx.arc(cx, baseY - peakH - 8, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawTiharLights(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  span: number,
  timeSec: number
) {
  ctx.strokeStyle = 'rgba(25, 18, 12, 0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - span * 0.5, y);
  ctx.quadraticCurveTo(cx, y + 10, cx + span * 0.5, y);
  ctx.stroke();

  const dots = 7;
  for (let i = 0; i <= dots; i++) {
    const u = i / dots;
    const t = u * 2 - 1;
    const lx = cx + t * span * 0.5;
    const ly = y + (1 - t * t) * 5 + 1;
    const pulse = 0.72 + 0.28 * Math.sin(timeSec * 4.5 + i * 1.2);
    ctx.fillStyle = i % 2 === 0 ? `rgba(255,195,40,${pulse})` : `rgba(255,105,50,${pulse})`;
    ctx.beginPath();
    ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,250,210,${pulse})`;
    ctx.beginPath();
    ctx.arc(lx, ly, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPrayerFlags(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  timeSec: number
) {
  const colors = ['#2563eb', '#f8fafc', '#dc2626', '#16a34a', '#eab308'];
  const count = 6;
  ctx.strokeStyle = 'rgba(40,30,20,0.45)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) * 0.5, (y1 + y2) * 0.5 + 9, x2, y2);
  ctx.stroke();

  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const fx = x1 + (x2 - x1) * t;
    const sag = Math.sin(t * Math.PI) * 5;
    const wave = Math.sin(timeSec * 3.5 + i * 0.9) * 1.8;
    const fy = y1 + (y2 - y1) * t + sag;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(fx - 2, fy);
    ctx.lineTo(fx + 2, fy);
    ctx.lineTo(fx + wave, fy + 6);
    ctx.closePath();
    ctx.fill();
  }
}

function drawScallopedAwning(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  w: number,
  colorA: string,
  colorB = '#faf3e0'
) {
  const stripes = 6;
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    const sx = cx - w * 0.5 + i * sw;
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.beginPath();
    ctx.moveTo(sx, y - 5);
    ctx.lineTo(sx + sw, y - 5);
    ctx.lineTo(sx + sw + 2, y + 3);
    ctx.arc(sx + sw * 0.5 + 1, y + 3, sw * 0.5 + 0.5, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();
  }
}

function drawTreeCluster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  timeSec: number,
  seed: number
) {
  const sway = Math.sin(timeSec * 1.4 + seed) * 1.8 * scale;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Soft shadow
  ctx.fillStyle = 'rgba(14, 30, 18, 0.25)';
  ctx.beginPath();
  ctx.ellipse(5, 2, 18, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tapered bark trunk
  ctx.fillStyle = '#5a3a26';
  ctx.beginPath();
  ctx.moveTo(-4, 1);
  ctx.lineTo(4, 1);
  ctx.lineTo(2, -18);
  ctx.lineTo(-2, -18);
  ctx.closePath();
  ctx.fill();

  // Layered shaded + sunlit Himalayan conifer tiers
  const tiers = [
    { y: -12, w: 36, h: 20, dark: '#1a4f2d', light: '#287242' },
    { y: -25, w: 28, h: 19, dark: '#1f5e35', light: '#31884f' },
    { y: -37, w: 19, h: 17, dark: '#277040', light: '#43a161' },
  ];
  tiers.forEach((t, idx) => {
    const ox = sway * (idx + 1) * 0.45;
    // Shaded right half
    ctx.fillStyle = t.dark;
    ctx.beginPath();
    ctx.moveTo(ox, t.y - t.h);
    ctx.lineTo(ox + t.w * 0.5, t.y);
    ctx.lineTo(ox, t.y + 3);
    ctx.closePath();
    ctx.fill();
    // Sunlit left half
    ctx.fillStyle = t.light;
    ctx.beginPath();
    ctx.moveTo(ox, t.y - t.h);
    ctx.lineTo(ox - t.w * 0.5, t.y);
    ctx.lineTo(ox, t.y + 3);
    ctx.closePath();
    ctx.fill();
  });

  ctx.restore();
}

function drawBuilding(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  tile: PlacedTile,
  skin: SkinDef,
  timeSec: number
) {
  const level = tile.level;
  const hBoost = (level - 1) * 9;

  // Use real hand-painted transparent PNG sprite when available!
  const sprite = getBuildingSprite(tile.buildingId);
  if (sprite) {
    const levelScale = 1 + (level - 1) * 0.06;
    const isPine = tile.buildingId === 'pine_tree';
    const isOrchard = tile.buildingId === 'orchard';
    const baseW = isPine ? 78 : isOrchard ? 104 : tile.buildingId === 'stupa' ? 118 : 112;
    const drawW = baseW * levelScale;
    const aspect = sprite.naturalHeight / Math.max(1, sprite.naturalWidth);
    const drawH = drawW * aspect;

    // Directional bottom-right ambient occlusion + cast shadow (top-left warm sun!)
    ctx.fillStyle = 'rgba(18, 36, 18, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx + (isPine ? 8 : 13), cy + 7, isPine ? 22 : 38, isPine ? 10 : 16, 0.14, 0, Math.PI * 2);
    ctx.fill();

    // Subtle worn dirt/stone grounding halo directly under building footprints
    if (!isPine && !isOrchard) {
      drawDiamond(ctx, cx, cy + 2, TILE_W + 6, TILE_H + 3);
      ctx.fillStyle = 'rgba(128, 102, 68, 0.16)';
      ctx.fill();
    }

    // Subtle wind sway for pine trees
    const sway = isPine ? Math.sin(timeSec * 1.4 + tile.x * 1.1 + tile.y * 0.7) * 2.4 : 0;

    // Tihar festival glow halo
    if (skin.id === 'tihar' && !isPine && !isOrchard) {
      const g = ctx.createRadialGradient(cx, cy - drawH * 0.38, 6, cx, cy - drawH * 0.38, 52);
      g.addColorStop(0, 'rgba(255, 195, 45, 0.38)');
      g.addColorStop(1, 'rgba(255, 195, 45, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy - drawH * 0.38, 52, 0, Math.PI * 2);
      ctx.fill();
    }

    const offsetY = isOrchard ? 18 : 24;
    ctx.save();
    ctx.drawImage(sprite, cx - drawW * 0.5 + sway, cy - drawH + offsetY, drawW, drawH);
    ctx.restore();

    // Living chimney / tea steam wisps on Chiya Passal & Momo Corner
    if (tile.buildingId === 'chiya_stall' || tile.buildingId === 'momo_shop') {
      const originX = tile.buildingId === 'chiya_stall' ? cx - 18 : cx + 8;
      const originY = tile.buildingId === 'chiya_stall' ? cy - 34 : cy - 42;
      for (let i = 0; i < 3; i++) {
        const p = (timeSec * 0.7 + i * 0.33 + tile.x * 0.17) % 1;
        const px = originX + Math.sin(timeSec * 2.2 + i * 1.7) * (3 + p * 5);
        const py = originY - p * 26;
        ctx.fillStyle = `rgba(255, 250, 240, ${(1 - p) * 0.45})`;
        ctx.beginPath();
        ctx.arc(px, py, 2.5 + p * 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Subtle fluttering prayer flags accent on Peace Stupa
    if (tile.buildingId === 'stupa') {
      drawPrayerFlags(ctx, cx, cy - drawH * 0.62, cx - 32, cy - 10, timeSec);
      drawPrayerFlags(ctx, cx, cy - drawH * 0.62, cx + 32, cy - 10, timeSec);
    }

    if (skin.id === 'tihar' && !isPine && !isOrchard) {
      drawTiharLights(ctx, cx, cy - drawH * 0.45, 50, timeSec);
    }

    // Upgrade star pips beneath sprite
    if (level > 1) {
      for (let i = 0; i < level; i++) {
        const px = cx - (level - 1) * 4.5 + i * 9;
        ctx.fillStyle = '#f5cb5c';
        ctx.strokeStyle = '#2a1a0d';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(px, cy + 16, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    return;
  }

  switch (tile.buildingId) {
    case 'path_stone': {
      drawDiamond(ctx, cx, cy, TILE_W - 6, TILE_H - 3);
      ctx.fillStyle = '#bfb39e';
      ctx.fill();
      ctx.strokeStyle = 'rgba(72, 58, 42, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Hand-laid irregular flagstones with highlight edges
      const stones = [
        [-18, -1, 10, 4.5, '#d9cfc0'],
        [-2, -8, 11, 4.5, '#e3dacb'],
        [15, -1, 10, 4.5, '#cec3b1'],
        [-1, 5, 12, 4.8, '#dfd6c7'],
        [-16, 7, 8, 3.6, '#cec3b1'],
        [14, 7, 8, 3.6, '#d9cfc0'],
      ] as const;
      for (const [ox, oy, rw, rh, col] of stones) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(cx + ox, cy + oy, rw, rh, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(70, 56, 42, 0.25)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
      return;
    }

    case 'pine_tree': {
      drawTreeCluster(ctx, cx, cy + 2, 1.04, timeSec, tile.x * 1.1 + tile.y * 0.7);
      // Little mossy companion shrub
      ctx.fillStyle = '#2d7a42';
      ctx.beginPath();
      ctx.ellipse(cx + 14, cy + 6, 7, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    case 'chiya_stall': {
      drawCastShadow(ctx, cx, cy, 30, 12, 10);
      const wallH = 22 + hBoost * 0.5;
      // Stone foundation plinth
      drawIsoBox(ctx, cx, cy, 52, 26, 4, '#d9d1c2', '#b0a695', '#8a8070');
      drawIsoBox(ctx, cx, cy - 4, 46, 23, wallH, skin.trimColor, skin.wallColor, skin.wallShade);
      drawWallTexture(ctx, cx, cy - 4, 46, 23, wallH, 3);
      // Cozy wooden serving counter
      drawIsoBox(ctx, cx - 10, cy + 3, 18, 9, 8, '#7c5333', '#5c3b24', '#3f2616');
      // Brass kettle
      ctx.fillStyle = '#e6b35a';
      ctx.beginPath();
      ctx.arc(cx - 10, cy - 8, 3.2, 0, Math.PI * 2);
      ctx.fill();
      // Striped scalloped awning
      drawScallopedAwning(ctx, cx, cy - wallH - 3, 50, skin.awningColor);
      drawNewariWindow(ctx, cx + 11, cy - 15, 8, 7, skin, 'right');
      // Soft rising tea steam curls
      for (let i = 0; i < 2; i++) {
        const sy = (timeSec * 16 + i * 9 + tile.x * 5) % 18;
        ctx.fillStyle = `rgba(255,250,240,${0.55 - sy / 32})`;
        ctx.beginPath();
        ctx.arc(cx - 10 + Math.sin(timeSec * 3 + i) * 3, cy - 14 - sy, 2.6 + sy * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
      if (skin.id === 'tihar') drawTiharLights(ctx, cx, cy - wallH - 2, 48, timeSec);
      break;
    }

    case 'momo_shop': {
      drawCastShadow(ctx, cx, cy, 34, 14, 12);
      const wallH = 29 + hBoost;
      drawIsoBox(ctx, cx, cy, 60, 30, 5, '#d9d1c2', '#b0a695', '#8a8070');
      drawIsoBox(ctx, cx, cy - 5, 54, 27, wallH, skin.trimColor, skin.wallColor, skin.wallShade);
      drawWallTexture(ctx, cx, cy - 5, 54, 27, wallH, 4);
      // Warm storefront band + awning
      drawNewariWindow(ctx, cx - 12, cy - 17, 10, 9, skin, 'left');
      drawNewariWindow(ctx, cx + 12, cy - 17, 10, 9, skin, 'right');
      drawScallopedAwning(ctx, cx, cy - 24, 52, '#b91c1c', '#fef3c7');
      drawPagodaRoof(ctx, cx, cy - wallH - 5, 66, 33, 17, skin);
      if (skin.id === 'tihar') drawTiharLights(ctx, cx, cy - wallH - 4, 56, timeSec);
      break;
    }

    case 'newari_home': {
      drawCastShadow(ctx, cx, cy, 34, 14, 12);
      const wallH = 35 + hBoost;
      drawIsoBox(ctx, cx, cy, 58, 29, 5, '#d9d1c2', '#b0a695', '#8a8070');
      drawIsoBox(ctx, cx, cy - 5, 52, 26, wallH, skin.trimColor, skin.wallColor, skin.wallShade);
      drawWallTexture(ctx, cx, cy - 5, 52, 26, wallH, 5);
      // Carved arched timber doorway on left face
      ctx.fillStyle = skin.trimColor;
      ctx.fillRect(cx - 17, cy - 18, 9, 13);
      ctx.fillStyle = '#24140b';
      ctx.fillRect(cx - 15.5, cy - 16, 6, 11);
      // Carved Newari windows on upper floor
      for (const fy of [25, 37]) {
        if (fy < wallH + 2) {
          drawNewariWindow(ctx, cx - 12, cy - fy, 8, 7, skin, 'left');
          drawNewariWindow(ctx, cx + 12, cy - fy, 8, 7, skin, 'right');
        }
      }
      drawPagodaRoof(ctx, cx, cy - wallH - 5, 66, 33, 19, skin);
      if (skin.id === 'tihar') drawTiharLights(ctx, cx, cy - wallH - 4, 58, timeSec);
      break;
    }

    case 'homestay': {
      drawCastShadow(ctx, cx, cy, 38, 16, 14);
      const wallH = 44 + hBoost;
      drawIsoBox(ctx, cx, cy, 66, 33, 6, '#d9d1c2', '#b0a695', '#8a8070');
      drawIsoBox(ctx, cx, cy - 6, 60, 30, wallH, skin.trimColor, skin.wallColor, skin.wallShade);
      drawWallTexture(ctx, cx, cy - 6, 60, 30, wallH, 6);
      // Timber wrap-around balcony
      drawIsoBox(ctx, cx, cy - 26, 66, 33, 3.5, '#6b4428', '#54331d', '#3a2212');
      for (const fy of [16, 34, 48]) {
        if (fy > wallH + 1) continue;
        drawNewariWindow(ctx, cx - 15, cy - fy, 7, 6, skin, 'left');
        drawNewariWindow(ctx, cx + 15, cy - fy, 7, 6, skin, 'right');
      }
      drawPagodaRoof(ctx, cx, cy - wallH - 6, 74, 37, 21, skin);
      if (skin.id === 'tihar') drawTiharLights(ctx, cx, cy - wallH - 5, 62, timeSec);
      break;
    }

    case 'orchard': {
      drawDiamond(ctx, cx, cy, TILE_W - 8, TILE_H - 4);
      ctx.fillStyle = '#5c4128';
      ctx.fill();
      ctx.strokeStyle = '#3f2c1b';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Furrowed terrace soil rows + sunlit fruit shrubs
      for (const [ox, oy] of [[-17, -1], [0, -9], [17, -1], [0, 7]]) {
        ctx.fillStyle = 'rgba(20, 32, 16, 0.22)';
        ctx.beginPath();
        ctx.ellipse(cx + ox + 2, cy + oy + 1, 11, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2e7d32';
        ctx.beginPath();
        ctx.ellipse(cx + ox, cy + oy - 5, 11, 7.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4caf50';
        ctx.beginPath();
        ctx.ellipse(cx + ox - 2.5, cy + oy - 7.5, 7, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        // Ripe golden mandarin oranges
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(cx + ox - 4, cy + oy - 6, 2.2, 0, Math.PI * 2);
        ctx.arc(cx + ox + 4, cy + oy - 4, 2, 0, Math.PI * 2);
        ctx.arc(cx + ox + 1, cy + oy - 10, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'stupa': {
      drawCastShadow(ctx, cx, cy, 38, 16, 12);
      // Stepped whitewashed kora plinths
      drawIsoBox(ctx, cx, cy, 66, 33, 7, '#faf7f0', '#e5decb', '#cbc1aa');
      drawIsoBox(ctx, cx, cy - 7, 52, 26, 7, '#fffdf9', '#e8e0cf', '#ccc2aa');
      // Dome with subtle shaded crescent
      const domeR = 17 + (level - 1) * 1.4;
      ctx.fillStyle = '#f8f4ea';
      ctx.beginPath();
      ctx.arc(cx, cy - 19, domeR, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(130, 120, 100, 0.22)';
      ctx.beginPath();
      ctx.arc(cx, cy - 19, domeR, -Math.PI * 0.45, 0, false);
      ctx.lineTo(cx, cy - 19);
      ctx.closePath();
      ctx.fill();
      // Golden harmika & all-seeing Buddha eyes
      const hY = cy - 30 - hBoost * 0.25;
      ctx.fillStyle = '#dfa940';
      ctx.fillRect(cx - 7, hY, 14, 8);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(cx - 4.5, hY + 2.5, 2.8, 1.8);
      ctx.fillRect(cx + 1.7, hY + 2.5, 2.8, 1.8);
      // Stepped spire
      const tipY = cy - 54 - hBoost * 0.4;
      ctx.fillStyle = '#d49a35';
      ctx.beginPath();
      ctx.moveTo(cx, tipY);
      ctx.lineTo(cx - 6, hY);
      ctx.lineTo(cx + 6, hY);
      ctx.closePath();
      ctx.fill();
      // Fluttering prayer flag garlands from spire to corners!
      drawPrayerFlags(ctx, cx, tipY + 6, cx - 26, cy - 6, timeSec);
      drawPrayerFlags(ctx, cx, tipY + 6, cx + 26, cy - 6, timeSec);
      break;
    }

    case 'solar_grid': {
      // Handcrafted Nepali Solar Pavilion (matching warm stone/timber/brass palette)
      ctx.fillStyle = 'rgba(18, 36, 18, 0.28)';
      ctx.beginPath();
      ctx.ellipse(cx + 12, cy + 7, 36, 15, 0.14, 0, Math.PI * 2);
      ctx.fill();

      drawDiamond(ctx, cx, cy + 2, TILE_W + 4, TILE_H + 2);
      ctx.fillStyle = 'rgba(128, 102, 68, 0.16)';
      ctx.fill();

      // Warm dressed-stone foundation plinth
      drawIsoBox(ctx, cx, cy, 62, 31, 6, '#e5dcc8', '#c2b69e', '#968a73');
      // Timber pergola posts
      ctx.fillStyle = '#5c3b24';
      for (const [px, py] of [[-20, -6], [20, -6], [-12, -16], [12, -16]]) {
        ctx.fillRect(cx + px - 2, cy + py - 18, 4, 20);
      }
      // Small brass inverter box
      drawIsoBox(ctx, cx - 16, cy - 6, 12, 8, 10, '#e6b35a', '#c48f2e', '#8c6218');
      // Angled glossy photovoltaic panel array with brass frame
      drawIsoBox(ctx, cx, cy - 22 - hBoost * 0.25, 56, 28, 6, '#1e4b8a', '#163563', '#0f2547', '#d4a038');
      // Cell grid lines + top-left warm sun glint
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.55)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy - 28 - hBoost * 0.25);
      ctx.lineTo(cx + 14, cy - 16 - hBoost * 0.25);
      ctx.moveTo(cx + 14, cy - 28 - hBoost * 0.25);
      ctx.lineTo(cx - 14, cy - 16 - hBoost * 0.25);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 248, 210, 0.35)';
      ctx.beginPath();
      ctx.moveTo(cx - 22, cy - 26 - hBoost * 0.25);
      ctx.lineTo(cx - 4, cy - 34 - hBoost * 0.25);
      ctx.lineTo(cx + 2, cy - 31 - hBoost * 0.25);
      ctx.lineTo(cx - 16, cy - 23 - hBoost * 0.25);
      ctx.closePath();
      ctx.fill();
      // Terracotta marigold planter corner
      ctx.fillStyle = '#b4532a';
      ctx.fillRect(cx + 15, cy - 10, 6, 5);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(cx + 18, cy - 12, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    default:
      drawIsoBox(ctx, cx, cy, 46, 23, 24, skin.trimColor, skin.wallColor, skin.wallShade);
  }

  // Upgrade star badge
  if (level > 1) {
    for (let i = 0; i < level; i++) {
      const px = cx - (level - 1) * 4.5 + i * 9;
      ctx.fillStyle = '#f5cb5c';
      ctx.strokeStyle = '#2a1a0d';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, cy + 12, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}

export interface HeroWalkerState {
  heroId: string;
  cx: number; // current tile x
  cy: number; // current tile y
  tx: number; // target tile x
  ty: number; // target tile y
  px: number; // previous tile x
  py: number; // previous tile y
  progress: number; // 0..1 interpolation
  pauseSec: number; // brief idle look-around time
  facingRight: boolean;
}

export interface RenderParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  cameraX: number;
  cameraY: number;
  zoom: number;
  districtId: DistrictId;
  globalSkin: SkinId;
  tiles: PlacedTile[];
  activeCharacters: string[];
  characterLevels: Record<string, number>;
  heroWalkers: HeroWalkerState[];
  placeAnims: Map<string, number>;
  particles: GameParticle[];
  hoverCell: { gx: number; gy: number } | null;
  selectedCell: { gx: number; gy: number } | null;
  selectedBuildId: string | null;
  floatingTexts: FloatingText[];
  nowMs: number;
}

export function renderKittaTown(params: RenderParams): void {
  const {
    ctx,
    width,
    height,
    cameraX,
    cameraY,
    zoom,
    districtId,
    globalSkin,
    tiles,
    activeCharacters,
    characterLevels,
    heroWalkers,
    placeAnims,
    particles,
    hoverCell,
    selectedCell,
    selectedBuildId,
    floatingTexts,
    nowMs,
  } = params;

  const district = DISTRICT_MAP[districtId];
  const timeSec = nowMs * 0.001;

  // 1) Rich atmospheric Himalayan morning sky
  const isTihar = globalSkin === 'tihar';
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  if (isTihar) {
    sky.addColorStop(0, '#0c142c');
    sky.addColorStop(0.45, '#1e2c54');
    sky.addColorStop(0.82, '#47364c');
    sky.addColorStop(1, '#261e2e');
  } else {
    sky.addColorStop(0, '#1f4f6e');
    sky.addColorStop(0.28, '#4e8ea8');
    sky.addColorStop(0.56, '#9ec0c7');
    sky.addColorStop(0.82, '#e3d9c3');
    sky.addColorStop(1, '#c8bfa6');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Warm diffused sun / moon glow
  const sunX = width * 0.8;
  const sunY = height * 0.15;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 220);
  sunGrad.addColorStop(0, isTihar ? 'rgba(255,244,200,0.85)' : 'rgba(255,248,224,0.85)');
  sunGrad.addColorStop(0.25, isTihar ? 'rgba(245,190,85,0.28)' : 'rgba(255,222,150,0.34)');
  sunGrad.addColorStop(1, 'rgba(255,222,150,0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 220, 0, Math.PI * 2);
  ctx.fill();

  // Layered feathered clouds (warm sunlit tops, cool soft undersides)
  for (let i = 0; i < 4; i++) {
    const cx = ((timeSec * (5 + i * 1.4) + i * width * 0.31) % (width + 320)) - 160;
    const cy = height * (0.09 + (i % 3) * 0.06);
    const s = 0.85 + (i % 2) * 0.35;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.fillStyle = isTihar ? 'rgba(195,205,235,0.08)' : 'rgba(255,252,244,0.38)';
    for (const [ox, oy, rx, ry] of [
      [-34, 6, 34, 11],
      [-10, -2, 30, 15],
      [18, -4, 34, 16],
      [42, 6, 30, 11],
      [6, 10, 56, 10],
    ]) {
      ctx.beginPath();
      ctx.ellipse(ox, oy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Soft organic Himalayan ridge helper (faceted sunlit + shaded alpine slopes)
  const drawRidge = (
    baseY: number,
    amp: number,
    freq: number,
    phase: number,
    fillLeft: string,
    mistAlpha: number
  ) => {
    ctx.beginPath();
    ctx.moveTo(0, height);
    const steps = 42;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = u * width;
      const n =
        Math.sin(u * freq + phase) * 0.52 +
        Math.sin(u * freq * 2.13 + phase * 1.7) * 0.28 +
        Math.sin(u * freq * 4.3 + phase * 0.6) * 0.14;
      const y = baseY - (n * 0.5 + 0.5) * amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = fillLeft;
    ctx.fill();

    // Aerial haze blending base into valley mist
    const mist = ctx.createLinearGradient(0, baseY - amp * 0.4, 0, baseY + height * 0.22);
    mist.addColorStop(0, 'rgba(227,217,195,0)');
    mist.addColorStop(1, isTihar ? `rgba(38,30,52,${mistAlpha})` : `rgba(227,217,195,${mistAlpha})`);
    ctx.fillStyle = mist;
    ctx.fillRect(0, baseY - amp * 0.4, width, height * 0.35);
  };

  drawRidge(height * 0.36, height * 0.17, 9.5, 0.8, isTihar ? '#334268' : '#b7ccd4', 0.52);
  drawRidge(height * 0.43, height * 0.13, 7.2, 2.4, isTihar ? '#263452' : '#6c929c', 0.48);
  drawRidge(height * 0.52, height * 0.11, 5.8, 4.1, isTihar ? '#1c2938' : '#4a7060', 0.4);
  drawRidge(height * 0.63, height * 0.1, 4.6, 1.3, isTihar ? '#152420' : '#355740', 0.25);

  // Subtle soaring mountain birds
  ctx.strokeStyle = isTihar ? 'rgba(255,235,190,0.45)' : 'rgba(30,48,38,0.45)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i++) {
    const bx = ((timeSec * 24 + i * 190) % (width + 120)) - 60;
    const by = height * (0.16 + i * 0.04) + Math.sin(timeSec * 2 + i) * 5;
    const flap = Math.sin(timeSec * 6 + i * 1.4) * 3;
    ctx.beginPath();
    ctx.moveTo(bx - 7, by + flap);
    ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 3, bx + 7, by + flap);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(width * 0.5 + cameraX, height * 0.25 + cameraY);
  ctx.scale(zoom, zoom);

  // 2) Continuous edge-to-edge Kathmandu Valley meadow (NO floating square board!)
  const top = gridToIso(0, 0);
  const right = gridToIso(GRID_SIZE, 0);
  const bottom = gridToIso(GRID_SIZE, GRID_SIZE);
  const left = gridToIso(0, GRID_SIZE);
  const pad = 7;
  const oTop = gridToIso(-pad, -pad);
  const oRight = gridToIso(GRID_SIZE + pad, -pad);
  const oBottom = gridToIso(GRID_SIZE + pad, GRID_SIZE + pad);
  const oLeft = gridToIso(-pad, GRID_SIZE + pad);

  // Expansive outer valley floor extending seamlessly past the viewport
  ctx.beginPath();
  ctx.moveTo(oTop.sx, oTop.sy);
  ctx.lineTo(oRight.sx, oRight.sy);
  ctx.lineTo(oBottom.sx, oBottom.sy);
  ctx.lineTo(oLeft.sx, oLeft.sy);
  ctx.closePath();
  const outerGrad = ctx.createRadialGradient(0, bottom.sy * 0.48, 120, 0, bottom.sy * 0.48, 1200);
  outerGrad.addColorStop(0, isTihar ? '#324f35' : '#6ca84c');
  outerGrad.addColorStop(0.55, isTihar ? '#223828' : '#4e843c');
  outerGrad.addColorStop(1, isTihar ? '#16261d' : '#3a6630');
  ctx.fillStyle = outerGrad;
  ctx.fill();

  // Gentle meandering outer Bagmati river beyond the southeast edge
  const rA = gridToIso(GRID_SIZE + 2.1, -3);
  const rB = gridToIso(GRID_SIZE + 2.6, GRID_SIZE * 0.5);
  const rC = gridToIso(GRID_SIZE + 1.8, GRID_SIZE + 3.5);
  ctx.save();
  ctx.strokeStyle = isTihar ? '#265c78' : district.waterColor;
  ctx.lineWidth = 46;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rA.sx, rA.sy);
  ctx.quadraticCurveTo(rB.sx + 28, rB.sy, rC.sx, rC.sy);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.32)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([18, 28]);
  ctx.lineDashOffset = -(timeSec * 24);
  ctx.beginPath();
  ctx.moveTo(rA.sx, rA.sy);
  ctx.quadraticCurveTo(rB.sx + 28, rB.sy, rC.sx, rC.sy);
  ctx.stroke();
  ctx.restore();

  // Subtle low wooden & stone village boundary (defines the buildable zone naturally)
  ctx.beginPath();
  ctx.moveTo(top.sx, top.sy - TILE_H * 0.5);
  ctx.lineTo(right.sx, right.sy - TILE_H * 0.5);
  ctx.lineTo(bottom.sx, bottom.sy - TILE_H * 0.5);
  ctx.lineTo(left.sx, left.sy - TILE_H * 0.5);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(72, 50, 28, 0.36)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(232, 212, 168, 0.38)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([10, 8]);
  ctx.stroke();
  ctx.setLineDash([]);

  // 3) Seamless sunlit meadow ground (grid hidden unless actively placing/selecting!)
  const tileLookup = new Map<string, PlacedTile>();
  for (const t of tiles) tileLookup.set(`${t.x},${t.y}`, t);

  // Unified lush olive-meadow base diamond
  ctx.beginPath();
  ctx.moveTo(top.sx, top.sy - TILE_H * 0.5);
  ctx.lineTo(right.sx, right.sy - TILE_H * 0.5);
  ctx.lineTo(bottom.sx, bottom.sy - TILE_H * 0.5);
  ctx.lineTo(left.sx, left.sy - TILE_H * 0.5);
  ctx.closePath();
  const meadowGrad = ctx.createLinearGradient(top.sx, top.sy, bottom.sx, bottom.sy);
  meadowGrad.addColorStop(0, district.groundA);
  meadowGrad.addColorStop(0.55, district.groundB);
  meadowGrad.addColorStop(1, '#5e9644');
  ctx.fillStyle = meadowGrad;
  ctx.fill();

  const showGrid = Boolean(selectedBuildId);

  for (let gx = 0; gx < GRID_SIZE; gx++) {
    for (let gy = 0; gy < GRID_SIZE; gy++) {
      const { sx, sy } = gridToIso(gx, gy);
      const h = hash2D(gx, gy);

      // Subtle organic grass patches instead of a stark checkerboard
      if (h > 0.35 && h < 0.72) {
        drawDiamond(ctx, sx, sy, TILE_W * 0.9, TILE_H * 0.9);
        ctx.fillStyle = h > 0.52 ? 'rgba(255, 245, 190, 0.065)' : 'rgba(22, 62, 24, 0.055)';
        ctx.fill();
      }

      // Crisp placement grid ONLY when actively placing a building
      if (showGrid) {
        drawDiamond(ctx, sx, sy);
        ctx.strokeStyle = 'rgba(255, 246, 200, 0.34)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      // Tiny wildflower / grass blade accents on empty ground
      if (!tileLookup.has(`${gx},${gy}`)) {
        if (h > 0.62) {
          ctx.fillStyle = 'rgba(28, 76, 30, 0.38)';
          ctx.fillRect(sx - 6 + (h - 0.6) * 24, sy - 2, 1.5, 4);
          ctx.fillRect(sx - 3 + (h - 0.6) * 24, sy - 3, 1.5, 5);
        }
        if (h > 0.85) {
          ctx.fillStyle = h > 0.92 ? '#fde68a' : '#fbcfe8';
          ctx.beginPath();
          ctx.arc(sx + 8, sy + 2, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const isSelected = selectedCell && selectedCell.gx === gx && selectedCell.gy === gy;
      const isHover = hoverCell && hoverCell.gx === gx && hoverCell.gy === gy;
      if (isSelected) {
        drawDiamond(ctx, sx, sy, TILE_W - 2, TILE_H - 1);
        ctx.strokeStyle = '#ffe27a';
        ctx.lineWidth = 2.8;
        ctx.stroke();
      } else if (isHover && (showGrid || tileLookup.has(`${gx},${gy}`))) {
        const occupied = tileLookup.has(`${gx},${gy}`);
        drawDiamond(ctx, sx, sy, TILE_W - 2, TILE_H - 1);
        ctx.fillStyle =
          selectedBuildId && occupied
            ? 'rgba(239,68,68,0.3)'
            : 'rgba(255,226,122,0.24)';
        ctx.fill();
        ctx.strokeStyle = selectedBuildId && occupied ? '#ef4444' : '#ffe27a';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  // Drifting soft cloud shadows across the meadow (gives huge life & depth!)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(top.sx, top.sy - TILE_H * 0.5);
  ctx.lineTo(right.sx, right.sy - TILE_H * 0.5);
  ctx.lineTo(bottom.sx, bottom.sy - TILE_H * 0.5);
  ctx.lineTo(left.sx, left.sy - TILE_H * 0.5);
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i < 3; i++) {
    const u = ((timeSec * 0.035 + i * 0.37) % 1.4) - 0.2;
    const cx = left.sx + (right.sx - left.sx) * u;
    const cy = top.sy + (bottom.sy - top.sy) * (0.25 + i * 0.26);
    ctx.fillStyle = 'rgba(18, 42, 24, 0.09)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 130 + i * 25, 42, -0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 3b) Seamless connected cobblestone road pass (fuses adjacent stone paths with zero gaps!)
  const pathSet = new Set<string>();
  for (const t of tiles) {
    if (t.buildingId === 'path_stone') pathSet.add(`${t.x},${t.y}`);
  }
  for (const key of pathSet) {
    const [gx, gy] = key.split(',').map(Number);
    const { sx, sy } = gridToIso(gx, gy);
    // Slightly oversized stone slab base so neighbors fuse seamlessly
    drawDiamond(ctx, sx, sy, TILE_W + 2, TILE_H + 1);
    ctx.fillStyle = '#c5b8a2';
    ctx.fill();
    // Draw connector bridges to right (+x) and down (+y) neighbor path tiles
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      if (pathSet.has(`${gx + dx},${gy + dy}`)) {
        const n = gridToIso(gx + dx, gy + dy);
        ctx.strokeStyle = '#c5b8a2';
        ctx.lineWidth = 28;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(n.sx, n.sy);
        ctx.stroke();
      }
    }
  }
  // Subtle flagstone cobble highlights on top of fused road network
  for (const key of pathSet) {
    const [gx, gy] = key.split(',').map(Number);
    const { sx, sy } = gridToIso(gx, gy);
    for (const [ox, oy, rw, rh, col] of [
      [-16, -2, 10, 4.4, '#ddd3c2'],
      [0, -9, 11, 4.4, '#e5dccb'],
      [15, 0, 9.5, 4.2, '#d2c7b4'],
      [-2, 5, 11.5, 4.6, '#e0d6c6'],
      [-16, 7, 8, 3.6, '#cfc3b0'],
      [14, 7, 8, 3.6, '#d9cfc0'],
    ] as const) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(sx + ox, sy + oy, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(72, 56, 40, 0.22)';
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
  }

  // Surrounding lush valley pine groves (using real pine_tree.png sprite!)
  const borderPine = getBuildingSprite('pine_tree');
  if (borderPine) {
    const forestSpots: [number, number, number][] = [
      [-2, 1, 0.92], [-2, 4, 1.05], [-2, 8, 0.98], [-2, 11, 0.88],
      [1, -2, 0.95], [5, -2, 1.08], [9, -2, 0.96], [12, -1.6, 0.9],
      [-1.5, 15, 1.0], [3, 15.6, 0.95], [8, 15.4, 1.08], [12, 15.2, 0.92],
      [15.4, 1.5, 0.94], [15.8, 6.2, 1.02], [15.2, 11, 0.9],
    ];
    for (const [fx, fy, sc] of forestSpots) {
      const { sx, sy } = gridToIso(fx, fy);
      const w = 86 * sc;
      const h = w * (borderPine.naturalHeight / Math.max(1, borderPine.naturalWidth));
      ctx.fillStyle = 'rgba(14, 30, 14, 0.24)';
      ctx.beginPath();
      ctx.ellipse(sx + 8, sy + 4, 22 * sc, 9 * sc, 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(borderPine, sx - w * 0.5, sy - h + 22, w, h);
    }
  }

  // Subtle brass plaque label at top corner of the town
  ctx.fillStyle = 'rgba(38, 22, 12, 0.78)';
  ctx.fillRect(top.sx - 58, top.sy - 42, 116, 18);
  ctx.strokeStyle = 'rgba(245, 195, 75, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(top.sx - 58, top.sy - 42, 116, 18);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(district.name.toUpperCase(), top.sx, top.sy - 29.5);

  // 4) Painter-sorted buildings (skip path_stone since already rendered seamlessly above!)
  const sorted = [...tiles]
    .filter((t) => t.buildingId !== 'path_stone')
    .sort((a, b) => a.x + a.y - (b.x + b.y) || a.x - b.x);
  for (const tile of sorted) {
    const { sx, sy } = gridToIso(tile.x, tile.y);
    const skin = SKIN_MAP[tile.skinId || globalSkin] || SKIN_MAP.classic;

    const animStart = placeAnims.get(`${tile.x},${tile.y}`);
    let scaleX = 1;
    let scaleY = 1;
    if (animStart !== undefined) {
      const elapsed = nowMs - animStart;
      if (elapsed >= 0 && elapsed < 360) {
        const t = elapsed / 360;
        const bounce = Math.sin(t * Math.PI * 2.5) * Math.exp(-t * 4.5) * 0.22;
        scaleX = 1 - bounce * 0.8;
        scaleY = 1 + bounce;
      }
    }

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(scaleX, scaleY);
    drawBuilding(ctx, 0, 0, tile, skin, timeSec);
    ctx.restore();

    const def = BUILDING_MAP[tile.buildingId];
    if (def && def.cycleSeconds > 0) {
      if (isTileReady(tile, nowMs)) {
        // Compact, glossy, bouncy CoC-style collect bubble with रू coin
        const bob = Math.sin(timeSec * 4.4 + tile.x + tile.y) * 3;
        const pulse = 1 + Math.sin(timeSec * 5 + tile.x) * 0.06;
        const badgeY = sy - 58 - (tile.level - 1) * 7 + bob;
        ctx.save();
        ctx.translate(sx, badgeY);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = 'rgba(28, 16, 6, 0.35)';
        ctx.beginPath();
        ctx.arc(0, 2.5, 10.5, 0, Math.PI * 2);
        ctx.fill();
        const bgGrad = ctx.createLinearGradient(0, -10, 0, 10);
        bgGrad.addColorStop(0, '#fff2a6');
        bgGrad.addColorStop(0.6, '#f5b935');
        bgGrad.addColorStop(1, '#c97e10');
        ctx.fillStyle = bgGrad;
        ctx.strokeStyle = '#3c2208';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#3c2208';
        ctx.font = 'bold 10.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('रू', 0, 0.8);
        ctx.restore();
      } else {
        const pct = getTileProgress(tile, nowMs);
        const bw = 28;
        ctx.fillStyle = 'rgba(24, 16, 10, 0.72)';
        ctx.fillRect(sx - bw * 0.5 - 1, sy + 15, bw + 2, 5.5);
        ctx.fillStyle = '#6ad84c';
        ctx.fillRect(sx - bw * 0.5, sy + 16, bw * pct, 3.5);
      }
    }
  }

  // Deployed Hero Characters walking smoothly tile-to-tile along connected stone paths
  if (heroWalkers.length > 0) {
    heroWalkers.forEach((w, i) => {
      const hero = CHARACTER_MAP[w.heroId];
      if (!hero) return;
      const lv = characterLevels[w.heroId] || 1;
      const gx = w.cx + (w.tx - w.cx) * w.progress;
      const gy = w.cy + (w.ty - w.cy) * w.progress;
      const { sx, sy } = gridToIso(gx, gy);
      const isWalking = w.pauseSec <= 0 && (w.tx !== w.cx || w.ty !== w.cy);
      drawCharacterSprite(ctx, sx, sy + 2, hero, lv, timeSec, i * 1.9, w.facingRight, isWalking);
    });
  } else {
    void activeCharacters;
  }

  // 5) Placement dust & gold sparkle particles
  for (const pt of particles) {
    const age = nowMs - pt.createdAt;
    if (age < 0 || age > pt.durationMs) continue;
    const t = age / pt.durationMs;
    const px = pt.x + pt.vx * (age * 0.001);
    const py = pt.y + pt.vy * (age * 0.001) + (pt.kind === 'dust' ? -12 * t : 28 * t * t);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(px, py, pt.size * (pt.kind === 'dust' ? 1 + t * 0.9 : 1 - t * 0.4), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 6) Floating coin / XP popups
  for (const ft of floatingTexts) {
    const age = nowMs - ft.createdAt;
    if (age < 0 || age > ft.durationMs) continue;
    const t = age / ft.durationMs;
    const { sx, sy } = gridToIso(ft.x, ft.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0c1c12';
    ctx.fillText(ft.text, sx + 1, sy - 64 - t * 36 + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, sx, sy - 64 - t * 36);
    ctx.restore();
  }

  ctx.restore();
}
