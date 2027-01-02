import {
  BUILDING_MAP,
  DISTRICT_MAP,
  GRID_SIZE,
  SKIN_MAP,
  getTileProgress,
  getTileSynergy,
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
    const isOrchard = tile.buildingId === 'orchard';
    const baseW = isOrchard ? 104 : tile.buildingId === 'stupa' ? 118 : 112;
    const drawW = baseW * levelScale;
    const aspect = sprite.naturalHeight / Math.max(1, sprite.naturalWidth);
    const drawH = drawW * aspect;

    // Directional bottom-right ambient occlusion + cast shadow (top-left warm sun!)
    ctx.fillStyle = 'rgba(18, 36, 18, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx + 13, cy + 7, 38, 16, 0.14, 0, Math.PI * 2);
    ctx.fill();

    // Subtle worn dirt/stone grounding halo directly under building footprints
    if (!isOrchard) {
      drawDiamond(ctx, cx, cy + 2, TILE_W + 6, TILE_H + 3);
      ctx.fillStyle = 'rgba(128, 102, 68, 0.16)';
      ctx.fill();
    }

    // Distinct visual aura & base trim per premium skin!
    if (skin.id === 'tihar' && !isOrchard) {
      const g = ctx.createRadialGradient(cx, cy - drawH * 0.38, 6, cx, cy - drawH * 0.38, 52);
      g.addColorStop(0, 'rgba(255, 195, 45, 0.38)');
      g.addColorStop(1, 'rgba(255, 195, 45, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy - drawH * 0.38, 52, 0, Math.PI * 2);
      ctx.fill();
    } else if (skin.id === 'golden') {
      const g = ctx.createRadialGradient(cx, cy - drawH * 0.42, 6, cx, cy - drawH * 0.42, 54);
      g.addColorStop(0, 'rgba(255, 224, 110, 0.42)');
      g.addColorStop(0.55, 'rgba(232, 172, 42, 0.16)');
      g.addColorStop(1, 'rgba(232, 172, 42, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy - drawH * 0.42, 54, 0, Math.PI * 2);
      ctx.fill();
      // Burnished gold base plinth trim
      drawDiamond(ctx, cx, cy + 2, TILE_W + 4, TILE_H + 2);
      ctx.strokeStyle = 'rgba(255, 218, 102, 0.72)';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (skin.id === 'slate') {
      const g = ctx.createRadialGradient(cx, cy - drawH * 0.42, 6, cx, cy - drawH * 0.42, 52);
      g.addColorStop(0, 'rgba(186, 230, 253, 0.36)');
      g.addColorStop(0.55, 'rgba(56, 128, 152, 0.16)');
      g.addColorStop(1, 'rgba(56, 128, 152, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy - drawH * 0.42, 52, 0, Math.PI * 2);
      ctx.fill();
      // Frosted silver-teal stone plinth trim
      drawDiamond(ctx, cx, cy + 2, TILE_W + 4, TILE_H + 2);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.75)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    const offsetY = isOrchard ? 18 : 24;
    ctx.save();
    if (skin.id === 'golden') {
      ctx.filter = 'sepia(0.32) saturate(1.48) brightness(1.08)';
    } else if (skin.id === 'slate') {
      ctx.filter = 'saturate(0.72) hue-rotate(148deg) contrast(1.06) brightness(1.04)';
    }
    ctx.drawImage(sprite, cx - drawW * 0.5, cy - drawH + offsetY, drawW, drawH);
    ctx.restore();

    // Animated signature particles for premium skins
    if (skin.id === 'golden') {
      for (let i = 0; i < 4; i++) {
        const p = (timeSec * 0.55 + i * 0.25 + tile.x * 0.19 + tile.y * 0.11) % 1;
        const sx = cx + Math.sin(timeSec * 1.6 + i * 2.1 + tile.x) * 26;
        const sy = cy - 12 - p * (drawH * 0.85);
        const r = (1 - Math.abs(p - 0.5) * 2) * 3.1;
        ctx.fillStyle = `rgba(255, 240, 150, ${(1 - p) * 0.9})`;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(0.8, r), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (skin.id === 'slate') {
      for (let i = 0; i < 4; i++) {
        const p = (timeSec * 0.42 + i * 0.27 + tile.x * 0.13) % 1;
        const sx = cx + Math.cos(timeSec * 1.3 + i * 1.9 + tile.y) * 28;
        const sy = cy - drawH * 0.92 + p * (drawH * 0.88);
        ctx.fillStyle = `rgba(224, 247, 255, ${(1 - p) * 0.85})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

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

    if (skin.id === 'tihar' && !isOrchard) {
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
  emote?: string;
  emoteUntilMs?: number;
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
  draggingTile?: { gx: number; gy: number } | null;
  dragWorldPos?: { x: number; y: number } | null;
  floatingTexts: FloatingText[];
  nowMs: number;
}

/** Soft organic rolling hill & terraced farmland contours around the village */
function drawValleySurroundings(
  ctx: CanvasRenderingContext2D,
  isTihar: boolean
): void {
  // Warm curved terraced hill mounds placed organically around the outer meadow
  const terraces: { gx: number; gy: number; rx: number; ry: number; rot: number; steps: number; side: 'nw' | 'ne' | 'sw' }[] = [
    { gx: -4.2, gy: 3.5, rx: 190, ry: 95, rot: -0.46, steps: 3, side: 'nw' },
    { gx: 2.2, gy: -4.6, rx: 220, ry: 100, rot: 0.44, steps: 3, side: 'ne' },
    { gx: 10.5, gy: -3.8, rx: 175, ry: 82, rot: 0.42, steps: 2, side: 'ne' },
    { gx: -3.6, gy: 11.8, rx: 205, ry: 96, rot: -0.42, steps: 3, side: 'sw' },
    { gx: 5.0, gy: 18.2, rx: 240, ry: 105, rot: 0.35, steps: 3, side: 'sw' },
    { gx: 13.5, gy: 17.6, rx: 180, ry: 86, rot: -0.35, steps: 2, side: 'sw' },
  ];

  for (const h of terraces) {
    const { sx, sy } = gridToIso(h.gx, h.gy);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(h.rot);
    for (let s = 0; s < h.steps; s++) {
      const k = 1 - s * 0.24;
      // Soft shadow lip under each terrace band
      ctx.fillStyle = isTihar ? 'rgba(10, 22, 14, 0.32)' : 'rgba(34, 62, 26, 0.26)';
      ctx.beginPath();
      ctx.ellipse(2, 5 - s * 9, h.rx * k, h.ry * k, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sunlit terraced field top
      const fill = isTihar
        ? s % 2 === 0 ? 'rgba(38, 66, 44, 0.72)' : 'rgba(48, 78, 52, 0.7)'
        : s % 2 === 0 ? 'rgba(96, 152, 66, 0.55)' : 'rgba(118, 168, 76, 0.48)';
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(0, -s * 9, h.rx * k, h.ry * k, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle warm contour rim (top-left sunlight)
      ctx.strokeStyle = isTihar ? 'rgba(120, 155, 110, 0.16)' : 'rgba(220, 236, 155, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, -s * 9, h.rx * k - 1, h.ry * k - 1, 0, Math.PI, Math.PI * 1.9);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Scattered low rounded bushes & meadow flower tufts outside the diamond
  const shrubs: [number, number, number][] = [
    [-1.8, 1.8, 1.0], [-2.2, 5.2, 0.85], [-1.9, 8.6, 1.1], [-1.4, 12.6, 0.9],
    [1.6, -1.7, 0.95], [5.4, -2.0, 1.05], [8.8, -1.6, 0.88], [12.4, -1.4, 0.96],
    [0.8, 15.2, 1.0], [4.6, 15.6, 0.92], [8.4, 15.1, 1.05], [12.0, 15.4, 0.86],
    [15.1, 1.8, 0.9], [15.4, 6.0, 0.95], [15.0, 10.6, 0.88],
  ];
  for (const [gx, gy, sc] of shrubs) {
    const { sx, sy } = gridToIso(gx, gy);
    ctx.fillStyle = isTihar ? 'rgba(10, 22, 14, 0.34)' : 'rgba(28, 56, 22, 0.28)';
    ctx.beginPath();
    ctx.ellipse(sx + 4 * sc, sy + 3 * sc, 15 * sc, 7 * sc, 0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isTihar ? '#284a31' : '#3d7a36';
    ctx.beginPath();
    ctx.arc(sx - 6 * sc, sy - 2 * sc, 7.5 * sc, 0, Math.PI * 2);
    ctx.arc(sx + 6 * sc, sy - 1 * sc, 6.5 * sc, 0, Math.PI * 2);
    ctx.arc(sx, sy - 6 * sc, 8.5 * sc, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isTihar ? '#3e6a46' : '#65ad4c';
    ctx.beginPath();
    ctx.arc(sx - 2 * sc, sy - 8 * sc, 5 * sc, 0, Math.PI * 2);
    ctx.arc(sx - 7 * sc, sy - 4 * sc, 3.8 * sc, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Brass-and-wood Kathmandu street lamp with optional warm lantern glow */
function drawStreetLamp(ctx: CanvasRenderingContext2D, sx: number, sy: number, isTihar: boolean, timeSec: number): void {
  // Ground shadow
  ctx.fillStyle = 'rgba(20, 32, 18, 0.3)';
  ctx.beginPath();
  ctx.ellipse(sx + 4, sy + 2, 6, 2.8, 0.2, 0, Math.PI * 2);
  ctx.fill();
  // Stone plinth + dark carved post
  ctx.fillStyle = '#8b8070';
  ctx.fillRect(sx - 2.5, sy - 3, 5, 4);
  ctx.fillStyle = '#3b2414';
  ctx.fillRect(sx - 1.2, sy - 23, 2.4, 21);
  // Warm cross arm + hanging brass lantern
  ctx.fillRect(sx - 3.5, sy - 22, 7, 2);
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(sx - 2.6, sy - 27, 5.2, 5.2);
  ctx.fillStyle = '#2d1a0d';
  ctx.beginPath();
  ctx.moveTo(sx - 4, sy - 27);
  ctx.lineTo(sx, sy - 31);
  ctx.lineTo(sx + 4, sy - 27);
  ctx.closePath();
  ctx.fill();
  // Lantern glow
  const flicker = 0.85 + Math.sin(timeSec * 5 + sx * 0.1) * 0.12;
  const glowR = isTihar ? 26 : 11;
  const g = ctx.createRadialGradient(sx, sy - 24, 1, sx, sy - 24, glowR);
  g.addColorStop(0, `rgba(255, 224, 128, ${(isTihar ? 0.58 : 0.32) * flicker})`);
  g.addColorStop(1, 'rgba(255, 200, 90, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy - 24, glowR, 0, Math.PI * 2);
  ctx.fill();
}

/** Cozy carved wooden bench facing the path */
function drawWoodenBench(ctx: CanvasRenderingContext2D, sx: number, sy: number): void {
  ctx.fillStyle = 'rgba(20, 32, 18, 0.28)';
  ctx.beginPath();
  ctx.ellipse(sx + 3, sy + 2.5, 11, 4.5, 0.12, 0, Math.PI * 2);
  ctx.fill();
  // Bench legs
  ctx.fillStyle = '#3f2616';
  ctx.fillRect(sx - 7, sy - 3, 2, 5);
  ctx.fillRect(sx + 5, sy - 3, 2, 5);
  // Seat plank (isometric tilt)
  ctx.fillStyle = '#8b5b34';
  ctx.strokeStyle = '#3a2212';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(sx - 9, sy - 2);
  ctx.lineTo(sx + 3, sy - 7);
  ctx.lineTo(sx + 9, sy - 4);
  ctx.lineTo(sx - 3, sy + 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Backrest slat
  ctx.fillStyle = '#6f4524';
  ctx.beginPath();
  ctx.moveTo(sx - 9, sy - 7);
  ctx.lineTo(sx + 3, sy - 12);
  ctx.lineTo(sx + 4, sy - 9);
  ctx.lineTo(sx - 8, sy - 4);
  ctx.closePath();
  ctx.fill();
}

/** Terracotta potted marigold/plant for shop entrances */
function drawPottedPlant(ctx: CanvasRenderingContext2D, sx: number, sy: number): void {
  ctx.fillStyle = 'rgba(20, 32, 18, 0.26)';
  ctx.beginPath();
  ctx.ellipse(sx + 2, sy + 1.5, 5, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Terracotta pot
  ctx.fillStyle = '#b95a36';
  ctx.strokeStyle = '#4a2114';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(sx - 3.6, sy - 4.5);
  ctx.lineTo(sx + 3.6, sy - 4.5);
  ctx.lineTo(sx + 2.4, sy + 1);
  ctx.lineTo(sx - 2.4, sy + 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Leafy crown
  ctx.fillStyle = '#3d8b37';
  ctx.beginPath();
  ctx.arc(sx - 2, sy - 7, 3.2, 0, Math.PI * 2);
  ctx.arc(sx + 2, sy - 6.8, 3, 0, Math.PI * 2);
  ctx.arc(sx, sy - 9.2, 3.4, 0, Math.PI * 2);
  ctx.fill();
  // Tiny marigold blooms
  ctx.fillStyle = '#f5a623';
  ctx.beginPath();
  ctx.arc(sx - 1.5, sy - 8.5, 1.4, 0, Math.PI * 2);
  ctx.arc(sx + 2.2, sy - 7.4, 1.2, 0, Math.PI * 2);
  ctx.fill();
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
    draggingTile = null,
    dragWorldPos = null,
    floatingTexts,
    nowMs,
  } = params;

  const district = DISTRICT_MAP[districtId];
  const timeSec = nowMs * 0.001;

  // 1) Pure edge-to-edge Clash-of-Clans sunlit valley meadow filling 100% of viewport
  // (No floating green pyramid, no flat sky cut behind a top-down village!)
  const isTihar = globalSkin === 'tihar';
  const meadowBg = ctx.createRadialGradient(
    width * 0.5,
    height * 0.42,
    Math.min(width, height) * 0.1,
    width * 0.5,
    height * 0.48,
    Math.max(width, height) * 0.85
  );
  if (isTihar) {
    meadowBg.addColorStop(0, '#36563b');
    meadowBg.addColorStop(0.55, '#233b29');
    meadowBg.addColorStop(1, '#142419');
  } else if (globalSkin === 'golden') {
    meadowBg.addColorStop(0, '#96b84b');
    meadowBg.addColorStop(0.55, '#768d34');
    meadowBg.addColorStop(1, '#4b5a1e');
  } else if (globalSkin === 'slate') {
    meadowBg.addColorStop(0, '#5a948b');
    meadowBg.addColorStop(0.55, '#3e6e6e');
    meadowBg.addColorStop(1, '#244248');
  } else {
    meadowBg.addColorStop(0, '#72ad4f');
    meadowBg.addColorStop(0.55, '#548c3e');
    meadowBg.addColorStop(1, '#39642c');
  }
  ctx.fillStyle = meadowBg;
  ctx.fillRect(0, 0, width, height);

  // Subtle top-left warm golden daylight wash across the whole valley
  const sunWash = ctx.createRadialGradient(0, 0, 20, width * 0.15, height * 0.1, width * 0.75);
  sunWash.addColorStop(0, isTihar ? 'rgba(255,200,90,0.08)' : 'rgba(255,244,185,0.22)');
  sunWash.addColorStop(1, 'rgba(255,244,185,0)');
  ctx.fillStyle = sunWash;
  ctx.fillRect(0, 0, width, height);

  // Mathematically center the 14x14 village plaza right in the middle of the screen!
  const centerIso = gridToIso((GRID_SIZE - 1) * 0.5, (GRID_SIZE - 1) * 0.5);
  ctx.save();
  ctx.translate(width * 0.5 + cameraX, height * 0.43 + cameraY);
  ctx.scale(zoom, zoom);
  ctx.translate(-centerIso.sx, -centerIso.sy);

  // 2) Rolling terraced hills, bushes & meandering Bagmati river framing the village
  drawValleySurroundings(ctx, isTihar);

  const top = gridToIso(0, 0);
  const right = gridToIso(GRID_SIZE, 0);
  const bottom = gridToIso(GRID_SIZE, GRID_SIZE);
  const left = gridToIso(0, GRID_SIZE);

  // Organic S-curved Bagmati river with rocky/grassy banks and shimmering ripples
  const rA = gridToIso(GRID_SIZE + 4.4, -4.0);
  const rC1 = gridToIso(GRID_SIZE + 0.4, 2.0);
  const rC2 = gridToIso(GRID_SIZE + 6.2, 9.8);
  const rB = gridToIso(GRID_SIZE + 1.6, GRID_SIZE + 4.5);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Soft grassy embankment blend (dissolves river edge into surrounding meadow)
  ctx.strokeStyle = isTihar ? 'rgba(18, 36, 22, 0.55)' : 'rgba(62, 102, 42, 0.45)';
  ctx.lineWidth = 96;
  ctx.beginPath();
  ctx.moveTo(rA.sx, rA.sy);
  ctx.bezierCurveTo(rC1.sx, rC1.sy, rC2.sx, rC2.sy, rB.sx, rB.sy);
  ctx.stroke();
  // Warm sandy pebble bank
  ctx.strokeStyle = isTihar ? '#5a503f' : '#cbb88f';
  ctx.lineWidth = 66;
  ctx.beginPath();
  ctx.moveTo(rA.sx, rA.sy);
  ctx.bezierCurveTo(rC1.sx, rC1.sy, rC2.sx, rC2.sy, rB.sx, rB.sy);
  ctx.stroke();
  // Shallow turquoise river edge
  ctx.strokeStyle = isTihar ? '#2f6d88' : '#58b3bf';
  ctx.lineWidth = 48;
  ctx.beginPath();
  ctx.moveTo(rA.sx, rA.sy);
  ctx.bezierCurveTo(rC1.sx, rC1.sy, rC2.sx, rC2.sy, rB.sx, rB.sy);
  ctx.stroke();
  // Deep center channel
  ctx.strokeStyle = isTihar ? '#1d4c66' : district.waterColor;
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.moveTo(rA.sx, rA.sy);
  ctx.bezierCurveTo(rC1.sx, rC1.sy, rC2.sx, rC2.sy, rB.sx, rB.sy);
  ctx.stroke();
  // Animated surface ripples
  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 2;
  ctx.setLineDash([16, 26]);
  ctx.lineDashOffset = -(timeSec * 20);
  ctx.beginPath();
  ctx.moveTo(rA.sx, rA.sy);
  ctx.bezierCurveTo(rC1.sx, rC1.sy, rC2.sx, rC2.sy, rB.sx, rB.sy);
  ctx.stroke();
  ctx.setLineDash([]);

  // Scattered smooth boulders, pebbles & mossy grass tufts along both riverbanks
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const mt = 1 - t;
    const rx = mt * mt * mt * rA.sx + 3 * mt * mt * t * rC1.sx + 3 * mt * t * t * rC2.sx + t * t * t * rB.sx;
    const ry = mt * mt * mt * rA.sy + 3 * mt * mt * t * rC1.sy + 3 * mt * t * t * rC2.sy + t * t * t * rB.sy;
    const seed = hash2D(i * 3 + 7, 19);
    const side = i % 2 === 0 ? -1 : 1;
    const offset = side * (26 + seed * 14);
    const bx = rx + offset;
    const by = ry + (seed - 0.5) * 14;
    // Grassy bank tuft
    ctx.fillStyle = isTihar ? '#26452d' : '#4a8536';
    ctx.beginPath();
    ctx.ellipse(bx + side * 6, by + 2, 11 + seed * 7, 5.5 + seed * 3, seed * 0.6, 0, Math.PI * 2);
    ctx.fill();
    // Smooth river stone
    ctx.fillStyle = isTihar ? '#68655e' : seed > 0.5 ? '#9e9788' : '#b8af9e';
    ctx.beginPath();
    ctx.ellipse(bx, by, 5.5 + seed * 4.5, 3.2 + seed * 2.4, seed * 0.8 - 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,250,235,0.22)';
    ctx.beginPath();
    ctx.ellipse(bx - 1.5, by - 1, 2.5 + seed * 1.5, 1.4, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }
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
  // Organic, hand-laid flagstone cobble variations (no repetitive stamped grid!)
  const stonePalette = ['#ddd3c2', '#e5dccb', '#d2c7b4', '#dfd5c4', '#cfc3b0', '#d9cfc0', '#c9bc9f'];
  for (const key of pathSet) {
    const [gx, gy] = key.split(',').map(Number);
    const { sx, sy } = gridToIso(gx, gy);
    const tileSeed = hash2D(gx, gy);
    const bases: [number, number, number, number][] = [
      [-16, -2, 10, 4.4],
      [0, -9, 11, 4.4],
      [15, 0, 9.5, 4.2],
      [-2, 5, 11.5, 4.6],
      [-16, 7, 8, 3.6],
      [14, 7, 8, 3.6],
    ];
    for (let i = 0; i < bases.length; i++) {
      const s = hash2D(gx * 7 + i * 13, gy * 11 + i * 5);
      // Occasionally skip an outer stone for a weathered, lived-in look
      if (i >= 4 && s < 0.22) continue;
      const [ox, oy, rw, rh] = bases[i];
      const jx = (s - 0.5) * 4.5;
      const jy = (hash2D(gy + i * 19, gx + i * 3) - 0.5) * 2.8;
      const scale = 0.88 + s * 0.28;
      const col = stonePalette[Math.floor((tileSeed * 13 + s * 7 + i) % stonePalette.length)];
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(sx + ox + jx, sy + oy + jy, rw * scale, rh * scale, (s - 0.5) * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(72, 56, 40, 0.2)';
      ctx.lineWidth = 0.65;
      ctx.stroke();
    }
    // Tiny mossy grass tuft peeking between stones on some tiles
    if (tileSeed > 0.68) {
      ctx.fillStyle = 'rgba(78, 128, 52, 0.52)';
      ctx.beginPath();
      ctx.ellipse(sx + (tileSeed - 0.8) * 24, sy + (tileSeed - 0.72) * 14, 4, 2, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Connecting dirt/stone walkway aprons linking stalls & houses into nearby roads
  for (const tile of tiles) {
    if (tile.buildingId === 'path_stone') continue;
    const { sx, sy } = gridToIso(tile.x, tile.y);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      if (pathSet.has(`${tile.x + dx},${tile.y + dy}`)) {
        const n = gridToIso(tile.x + dx, tile.y + dy);
        ctx.strokeStyle = 'rgba(138, 118, 86, 0.52)';
        ctx.lineWidth = 18;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy + 2);
        ctx.lineTo((sx + n.sx) * 0.5, (sy + n.sy) * 0.5 + 1);
        ctx.stroke();
        ctx.strokeStyle = '#d6cab4';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(sx, sy + 2);
        ctx.lineTo((sx + n.sx) * 0.5, (sy + n.sy) * 0.5 + 1);
        ctx.stroke();
      }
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

  // 4) Unified 2.5D painter's-algorithm draw queue (buildings + props + heroes sorted by gx + gy!)
  // So heroes naturally walk IN FRONT of buildings/props ahead of them and BEHIND ones behind them!
  type PropKind = 'lamp' | 'bench' | 'pot';
  type DrawItem =
    | { kind: 'building'; depth: number; tie: number; tile: PlacedTile }
    | { kind: 'hero'; depth: number; tie: number; walker: HeroWalkerState; index: number }
    | { kind: 'prop'; depth: number; tie: number; prop: PropKind; gx: number; gy: number };

  const drawQueue: DrawItem[] = [];
  for (const tile of tiles) {
    if (tile.buildingId === 'path_stone') continue;
    const isBeingDragged = Boolean(draggingTile && draggingTile.gx === tile.x && draggingTile.gy === tile.y);
    drawQueue.push({
      kind: 'building',
      depth: tile.x + tile.y,
      tie: tile.x,
      tile,
    });

    // Add lived-in potted marigold next to shop/house front corners (skip while lifted/dragged!)
    if (
      !isBeingDragged &&
      (tile.buildingId === 'chiya_stall' || tile.buildingId === 'momo_shop' || tile.buildingId === 'newari_home' || tile.buildingId === 'homestay')
    ) {
      const px = tile.x + 0.36;
      const py = tile.y + 0.38;
      drawQueue.push({ kind: 'prop', depth: px + py, tie: px, prop: 'pot', gx: px, gy: py });
    }
  }

  // Soft feathered ambient occlusion shadows right beneath every building footprint (skip while lifted!)
  for (const tile of tiles) {
    if (tile.buildingId === 'path_stone') continue;
    if (draggingTile && draggingTile.gx === tile.x && draggingTile.gy === tile.y) continue;
    const { sx, sy } = gridToIso(tile.x, tile.y);
    const ao = ctx.createRadialGradient(sx + 6, sy + 5, 6, sx + 6, sy + 5, 52);
    ao.addColorStop(0, 'rgba(18, 34, 16, 0.34)');
    ao.addColorStop(0.55, 'rgba(18, 34, 16, 0.14)');
    ao.addColorStop(1, 'rgba(18, 34, 16, 0)');
    ctx.fillStyle = ao;
    ctx.beginPath();
    ctx.ellipse(sx + 6, sy + 5, 50, 24, 0.08, 0, Math.PI * 2);
    ctx.fill();
  }

  // Place warm street lamps & cozy wooden benches organically (skip crowded building corners)
  const placedProps = new Set<string>();
  for (const key of pathSet) {
    const [gx, gy] = key.split(',').map(Number);
    const hasNorth = pathSet.has(`${gx},${gy - 1}`);
    const hasWest = pathSet.has(`${gx - 1},${gy}`);
    const hasSouth = pathSet.has(`${gx},${gy + 1}`);
    const hasEast = pathSet.has(`${gx + 1},${gy}`);
    const deg = Number(hasNorth) + Number(hasWest) + Number(hasSouth) + Number(hasEast);

    const adjBuildings = [
      `${gx - 1},${gy}`,
      `${gx + 1},${gy}`,
      `${gx},${gy - 1}`,
      `${gx},${gy + 1}`,
    ].filter((k) => {
      const t = tileLookup.get(k);
      return t && t.buildingId !== 'path_stone';
    }).length;

    const lampHash = hash2D(gx + 17, gy + 31);
    if (deg >= 2 && adjBuildings <= 1 && lampHash > 0.56) {
      const lpKey = `lamp:${gx},${gy}`;
      if (!placedProps.has(lpKey)) {
        placedProps.add(lpKey);
        const lx = gx - 0.36 + (lampHash - 0.7) * 0.18;
        const ly = gy - 0.34;
        drawQueue.push({ kind: 'prop', depth: lx + ly, tie: lx, prop: 'lamp', gx: lx, gy: ly });
      }
    } else if (deg === 2 && !hasNorth && !hasSouth && hash2D(gx + 41, gy + 11) > 0.58) {
      const bnKey = `bench:${gx},${gy}`;
      if (!placedProps.has(bnKey) && !tileLookup.has(`${gx},${gy + 1}`)) {
        placedProps.add(bnKey);
        const bx = gx + 0.1;
        const by = gy + 0.56;
        drawQueue.push({ kind: 'prop', depth: bx + by, tie: bx, prop: 'bench', gx: bx, gy: by });
      }
    }
  }

  heroWalkers.forEach((walker, index) => {
    const gx = walker.cx + (walker.tx - walker.cx) * walker.progress;
    const gy = walker.cy + (walker.ty - walker.cy) * walker.progress;
    drawQueue.push({
      kind: 'hero',
      // Small +0.25 bias keeps heroes cleanly in front of ground tiles they stand on
      depth: gx + gy + 0.25,
      tie: gx,
      walker,
      index,
    });
  });
  drawQueue.sort((a, b) => a.depth - b.depth || a.tie - b.tie);

  const readyBubbles: { tile: PlacedTile; sx: number; sy: number }[] = [];
  const progressBars: { tile: PlacedTile; sx: number; sy: number; pct: number }[] = [];

  for (const item of drawQueue) {
    if (item.kind === 'prop') {
      const { sx, sy } = gridToIso(item.gx, item.gy);
      if (item.prop === 'lamp') drawStreetLamp(ctx, sx, sy, isTihar, timeSec);
      else if (item.prop === 'bench') drawWoodenBench(ctx, sx, sy);
      else drawPottedPlant(ctx, sx, sy);
      continue;
    }

    if (item.kind === 'hero') {
      const w = item.walker;
      const hero = CHARACTER_MAP[w.heroId];
      if (!hero) continue;
      const lv = characterLevels[w.heroId] || 1;
      const gx = w.cx + (w.tx - w.cx) * w.progress;
      const gy = w.cy + (w.ty - w.cy) * w.progress;
      const { sx, sy } = gridToIso(gx, gy);
      const isWalking = w.pauseSec <= 0 && (w.tx !== w.cx || w.ty !== w.cy);
      drawCharacterSprite(ctx, sx, sy + 2, hero, lv, timeSec, item.index * 1.9, w.facingRight, isWalking);
      if (w.emote && w.emoteUntilMs && nowMs < w.emoteUntilMs) {
        const rem = (w.emoteUntilMs - nowMs) / 2200;
        const alpha = Math.min(1, rem * 3);
        const bobY = Math.sin(timeSec * 5 + item.index) * 1.5;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(sx, sy - 48 + bobY);
        ctx.fillStyle = 'rgba(255, 249, 232, 0.96)';
        ctx.strokeStyle = '#3c2208';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(w.emote, 0, 1);
        ctx.restore();
      }
      continue;
    }

    const tile = item.tile;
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

    const isLifted = Boolean(draggingTile && draggingTile.gx === tile.x && draggingTile.gy === tile.y);
    if (isLifted) {
      // Clean dashed empty footprint on the origin tile — zero double-vision ghost sprite!
      drawDiamond(ctx, sx, sy, TILE_W - 3, TILE_H - 2);
      ctx.fillStyle = 'rgba(255, 240, 190, 0.14)';
      ctx.fill();
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = 'rgba(255, 232, 150, 0.75)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(scaleX, scaleY);
      drawBuilding(ctx, 0, 0, tile, skin, timeSec);
      ctx.restore();
    }

    const def = BUILDING_MAP[tile.buildingId];
    if (def && def.cycleSeconds > 0 && !isLifted) {
      if (isTileReady(tile, nowMs)) {
        readyBubbles.push({ tile, sx, sy });
      } else {
        progressBars.push({ tile, sx, sy, pct: getTileProgress(tile, nowMs) });
      }
    }
  }

  // 4b) Lifted building floating under cursor/finger during live drag-and-drop!
  if (draggingTile && hoverCell) {
    const liftedTile = tiles.find((t) => t.x === draggingTile.gx && t.y === draggingTile.gy);
    if (liftedTile) {
      const { sx, sy } = gridToIso(hoverCell.gx, hoverCell.gy);
      const isSame = hoverCell.gx === draggingTile.gx && hoverCell.gy === draggingTile.gy;
      const blocked = !isSame && tileLookup.has(`${hoverCell.gx},${hoverCell.gy}`);
      const skin = SKIN_MAP[liftedTile.skinId || globalSkin] || SKIN_MAP.classic;

      // Glowing green/red snap footprint diamond
      drawDiamond(ctx, sx, sy, TILE_W - 1, TILE_H - 1);
      ctx.fillStyle = blocked ? 'rgba(220, 62, 48, 0.36)' : 'rgba(98, 224, 92, 0.36)';
      ctx.fill();
      ctx.strokeStyle = blocked ? '#ff6f61' : '#86f073';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Smoothly follow pointer/finger in world coords while the green/red diamond snaps to grid!
      const fx = dragWorldPos ? dragWorldPos.x : sx;
      const fy = dragWorldPos ? dragWorldPos.y : sy;

      // Soft lifted drop shadow under the floating building
      ctx.fillStyle = 'rgba(12, 24, 12, 0.34)';
      ctx.beginPath();
      ctx.ellipse(fx + 4, fy + 4, 34, 14, 0.08, 0, Math.PI * 2);
      ctx.fill();

      // Floating sprite lifted cleanly off the ground at 1.07x scale
      ctx.save();
      ctx.translate(fx, fy - 16);
      ctx.scale(1.07, 1.07);
      ctx.globalAlpha = blocked ? 0.72 : 1;
      drawBuilding(ctx, 0, 0, liftedTile, skin, timeSec);
      ctx.restore();

      // Live spatial synergy preview pill while dragging (so every placement decision matters!)
      if (!blocked) {
        const simulated = tiles
          .filter((t) => !(t.x === liftedTile.x && t.y === liftedTile.y))
          .concat([{ ...liftedTile, x: hoverCell.gx, y: hoverCell.gy }]);
        const syn = getTileSynergy({ ...liftedTile, x: hoverCell.gx, y: hoverCell.gy }, simulated);
        const label = syn.mult > 1 ? `${syn.mult.toFixed(2).replace(/\.00$/, '')}× BOOST` : syn.roadConnected ? '1× OK' : 'NO ROAD (0.65×)';
        ctx.save();
        ctx.font = 'bold 10px monospace';
        const tw = ctx.measureText(label).width + 14;
        ctx.fillStyle = syn.mult > 1 ? '#1e5b1e' : syn.roadConnected ? '#3b2b18' : '#7f1d1d';
        ctx.strokeStyle = syn.mult > 1 ? '#86f073' : syn.roadConnected ? '#ffe27a' : '#fca5a5';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(sx - tw * 0.5, sy - 66, tw, 18, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff9e6';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, sx, sy - 56.5);
        ctx.restore();
      }
    }
  }

  // Always render progress bars cleanly above potted plants & ground props
  for (const { sx, sy, pct } of progressBars) {
    const bw = 28;
    ctx.fillStyle = 'rgba(24, 16, 10, 0.78)';
    ctx.fillRect(sx - bw * 0.5 - 1, sy + 19, bw + 2, 5.5);
    ctx.fillStyle = '#6ad84c';
    ctx.fillRect(sx - bw * 0.5, sy + 20, bw * pct, 3.5);
  }

  // Always render ready collect bubbles cleanly above roofs & characters
  for (const { tile, sx, sy } of readyBubbles) {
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
  }
  void activeCharacters;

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

  // 7) Soft atmospheric valley mist & edge vignette framing the town naturally
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.44,
    Math.min(width, height) * 0.34,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.78
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(0.72, isTihar ? 'rgba(10, 18, 22, 0.16)' : 'rgba(224, 236, 198, 0.08)');
  vig.addColorStop(1, isTihar ? 'rgba(8, 14, 18, 0.52)' : 'rgba(28, 52, 24, 0.32)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}
