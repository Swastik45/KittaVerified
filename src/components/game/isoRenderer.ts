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

    // Ground contact shadow
    ctx.fillStyle = 'rgba(12, 26, 16, 0.24)';
    ctx.beginPath();
    ctx.ellipse(cx + 2, cy + 4, isPine ? 20 : 34, isPine ? 9 : 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle wind sway for pine trees
    const sway = isPine ? Math.sin(timeSec * 1.4 + tile.x * 1.1 + tile.y * 0.7) * 2.2 : 0;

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
      drawCastShadow(ctx, cx, cy, 30, 13, 10);
      drawIsoBox(ctx, cx, cy, 56, 28, 7, '#e2e8f0', '#cbd5e1', '#94a3b8');
      drawIsoBox(ctx, cx, cy - 8, 48, 24, 10 + hBoost * 0.3, '#2563eb', '#1e40af', '#1e3a8a', '#93c5fd');
      // Subtle specular reflection gleam across glass
      ctx.strokeStyle = 'rgba(224,242,254,0.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy - 18 - hBoost * 0.3);
      ctx.lineTo(cx + 12, cy - 8 - hBoost * 0.3);
      ctx.moveTo(cx + 12, cy - 18 - hBoost * 0.3);
      ctx.lineTo(cx - 12, cy - 8 - hBoost * 0.3);
      ctx.stroke();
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
    hoverCell,
    selectedCell,
    selectedBuildId,
    floatingTexts,
    nowMs,
  } = params;

  const district = DISTRICT_MAP[districtId];
  const timeSec = nowMs * 0.001;

  // 1) Warm sunlit Himalayan sky (rich atmospheric depth, NOT flat dark box)
  const isTihar = globalSkin === 'tihar';
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  if (isTihar) {
    sky.addColorStop(0, '#101935');
    sky.addColorStop(0.48, '#28345e');
    sky.addColorStop(1, '#5e4352');
  } else {
    sky.addColorStop(0, '#2a5876');
    sky.addColorStop(0.32, '#6ea1ba');
    sky.addColorStop(0.62, '#d8d5c2');
    sky.addColorStop(1, '#31543d');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Soft warm sun / moon glow orb
  const sunX = width * 0.78;
  const sunY = height * 0.16;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 140);
  sunGrad.addColorStop(0, isTihar ? 'rgba(255,244,200,0.9)' : 'rgba(255,246,214,0.85)');
  sunGrad.addColorStop(0.35, isTihar ? 'rgba(245,190,85,0.26)' : 'rgba(255,220,145,0.32)');
  sunGrad.addColorStop(1, 'rgba(255,220,145,0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 140, 0, Math.PI * 2);
  ctx.fill();

  // Gentle drifting stylized clouds
  for (let i = 0; i < 4; i++) {
    const cx = ((timeSec * (8 + i * 2) + i * width * 0.29) % (width + 220)) - 110;
    const cy = height * (0.09 + (i % 3) * 0.065);
    ctx.fillStyle = isTihar ? 'rgba(255,224,180,0.08)' : 'rgba(255,250,238,0.42)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52 + i * 8, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 22, cy + 5, 32, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 26, cy + 4, 34, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3-layer atmospheric Himalayan mountain range
  // Layer 1: snow-capped peaks
  ctx.fillStyle = isTihar ? 'rgba(205,215,240,0.22)' : 'rgba(250,247,238,0.72)';
  ctx.beginPath();
  ctx.moveTo(0, height * 0.44);
  ctx.lineTo(width * 0.14, height * 0.22);
  ctx.lineTo(width * 0.28, height * 0.34);
  ctx.lineTo(width * 0.46, height * 0.18);
  ctx.lineTo(width * 0.62, height * 0.32);
  ctx.lineTo(width * 0.81, height * 0.2);
  ctx.lineTo(width, height * 0.35);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // Layer 2: hazy blue-green mid hills
  ctx.fillStyle = isTihar ? 'rgba(30,42,72,0.55)' : 'rgba(72,118,116,0.45)';
  ctx.beginPath();
  ctx.moveTo(0, height * 0.48);
  ctx.quadraticCurveTo(width * 0.22, height * 0.32, width * 0.48, height * 0.44);
  ctx.quadraticCurveTo(width * 0.76, height * 0.3, width, height * 0.46);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // Layer 3: deep verdant foothills
  ctx.fillStyle = isTihar ? 'rgba(18,32,28,0.75)' : 'rgba(42,84,56,0.55)';
  ctx.beginPath();
  ctx.moveTo(0, height * 0.58);
  ctx.quadraticCurveTo(width * 0.32, height * 0.46, width * 0.65, height * 0.56);
  ctx.quadraticCurveTo(width * 0.88, height * 0.48, width, height * 0.6);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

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

  // 2) Thick terraced earth & stone cliff island beneath the 10x10 plot
  const top = gridToIso(0, 0);
  const right = gridToIso(GRID_SIZE, 0);
  const bottom = gridToIso(GRID_SIZE, GRID_SIZE);
  const left = gridToIso(0, GRID_SIZE);
  const slabH = 44;

  // Ambient shadow floating underneath the entire island
  ctx.fillStyle = 'rgba(8, 22, 14, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, bottom.sy + 38, (GRID_SIZE * TILE_W) * 0.48, (GRID_SIZE * TILE_H) * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Left cliff face (warm sandstone strata)
  ctx.beginPath();
  ctx.moveTo(left.sx, left.sy - TILE_H * 0.5);
  ctx.lineTo(bottom.sx, bottom.sy - TILE_H * 0.5);
  ctx.lineTo(bottom.sx, bottom.sy - TILE_H * 0.5 + slabH);
  ctx.lineTo(left.sx, left.sy - TILE_H * 0.5 + slabH);
  ctx.closePath();
  ctx.fillStyle = '#6c513a';
  ctx.fill();
  ctx.fillStyle = '#563f2c';
  ctx.beginPath();
  ctx.moveTo(left.sx, left.sy - TILE_H * 0.5 + 16);
  ctx.lineTo(bottom.sx, bottom.sy - TILE_H * 0.5 + 16);
  ctx.lineTo(bottom.sx, bottom.sy - TILE_H * 0.5 + slabH);
  ctx.lineTo(left.sx, left.sy - TILE_H * 0.5 + slabH);
  ctx.closePath();
  ctx.fill();

  // Right cliff face (deep shaded strata)
  ctx.beginPath();
  ctx.moveTo(right.sx, right.sy - TILE_H * 0.5);
  ctx.lineTo(bottom.sx, bottom.sy - TILE_H * 0.5);
  ctx.lineTo(bottom.sx, bottom.sy - TILE_H * 0.5 + slabH);
  ctx.lineTo(right.sx, right.sy - TILE_H * 0.5 + slabH);
  ctx.closePath();
  ctx.fillStyle = '#473424';
  ctx.fill();

  // Sparkling animated river ribbon hugging the southeast rim
  ctx.beginPath();
  ctx.moveTo(right.sx + 4, right.sy - TILE_H * 0.5 + 4);
  ctx.lineTo(bottom.sx + 4, bottom.sy - TILE_H * 0.5 + 4);
  ctx.lineTo(bottom.sx + 28, bottom.sy - TILE_H * 0.5 + 18);
  ctx.lineTo(right.sx + 28, right.sy - TILE_H * 0.5 + 18);
  ctx.closePath();
  ctx.fillStyle = district.waterColor;
  ctx.fill();
  // Animated foam streaks
  ctx.strokeStyle = 'rgba(255,255,255,0.52)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    const f = ((timeSec * 0.25 + i * 0.25) % 1);
    const rx1 = right.sx + 14 + (bottom.sx - right.sx) * f;
    const ry1 = right.sy + (bottom.sy - right.sy) * f - 4;
    ctx.beginPath();
    ctx.moveTo(rx1, ry1);
    ctx.lineTo(rx1 - 22, ry1 + 11);
    ctx.stroke();
  }

  // 3) Hand-textured isometric grass tiles
  const tileLookup = new Map<string, PlacedTile>();
  for (const t of tiles) tileLookup.set(`${t.x},${t.y}`, t);

  for (let gx = 0; gx < GRID_SIZE; gx++) {
    for (let gy = 0; gy < GRID_SIZE; gy++) {
      const { sx, sy } = gridToIso(gx, gy);
      const h = hash2D(gx, gy);
      drawDiamond(ctx, sx, sy);
      ctx.fillStyle = (gx + gy) % 2 === 0 ? district.groundA : district.groundB;
      ctx.fill();
      ctx.strokeStyle = 'rgba(18, 48, 26, 0.13)';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Tiny wildflower / grass blade accents on empty ground so plot feels lush
      if (!tileLookup.has(`${gx},${gy}`)) {
        if (h > 0.62) {
          ctx.fillStyle = 'rgba(30, 82, 34, 0.35)';
          ctx.fillRect(sx - 6 + (h - 0.6) * 24, sy - 2, 1.5, 4);
          ctx.fillRect(sx - 3 + (h - 0.6) * 24, sy - 3, 1.5, 5);
        }
        if (h > 0.84) {
          ctx.fillStyle = h > 0.92 ? '#fde68a' : '#fbcfe8';
          ctx.beginPath();
          ctx.arc(sx + 8, sy + 2, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const isSelected = selectedCell && selectedCell.gx === gx && selectedCell.gy === gy;
      const isHover = hoverCell && hoverCell.gx === gx && hoverCell.gy === gy;
      if (isSelected) {
        drawDiamond(ctx, sx, sy, TILE_W - 2, TILE_H - 1);
        ctx.strokeStyle = '#f5cb5c';
        ctx.lineWidth = 2.8;
        ctx.stroke();
      } else if (isHover) {
        const occupied = tileLookup.has(`${gx},${gy}`);
        drawDiamond(ctx, sx, sy, TILE_W - 2, TILE_H - 1);
        ctx.fillStyle =
          selectedBuildId && occupied
            ? 'rgba(239,68,68,0.28)'
            : 'rgba(245,203,92,0.24)';
        ctx.fill();
        ctx.strokeStyle = selectedBuildId && occupied ? '#ef4444' : '#f5cb5c';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  // Subtle brass plaque label at top corner of the island
  ctx.fillStyle = 'rgba(18, 36, 24, 0.68)';
  ctx.fillRect(top.sx - 58, top.sy - 42, 116, 18);
  ctx.strokeStyle = 'rgba(230, 179, 90, 0.6)';
  ctx.lineWidth = 1;
  ctx.strokeRect(top.sx - 58, top.sy - 42, 116, 18);
  ctx.fillStyle = '#f5e6c4';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(district.name.toUpperCase(), top.sx, top.sy - 29.5);

  // 4) Painter-sorted buildings (back-to-front)
  const sorted = [...tiles].sort((a, b) => a.x + a.y - (b.x + b.y) || a.x - b.x);
  for (const tile of sorted) {
    const { sx, sy } = gridToIso(tile.x, tile.y);
    const skin = SKIN_MAP[tile.skinId || globalSkin] || SKIN_MAP.classic;
    drawBuilding(ctx, sx, sy, tile, skin, timeSec);

    const def = BUILDING_MAP[tile.buildingId];
    if (def && def.cycleSeconds > 0) {
      if (isTileReady(tile, nowMs)) {
        const bob = Math.sin(timeSec * 4.2 + tile.x + tile.y) * 3.5;
        const badgeY = sy - 58 - (tile.level - 1) * 7 + bob;
        ctx.fillStyle = '#f5cb5c';
        ctx.strokeStyle = '#3b2416';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(sx, badgeY, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1f1606';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('₹', sx, badgeY + 0.5);
      } else {
        const pct = getTileProgress(tile, nowMs);
        const bw = 30;
        ctx.fillStyle = 'rgba(12, 24, 16, 0.58)';
        ctx.fillRect(sx - bw * 0.5, sy + 16, bw, 4);
        ctx.fillStyle = '#6ee7b7';
        ctx.fillRect(sx - bw * 0.5, sy + 16, bw * pct, 4);
      }
    }
  }

  // Deployed Hero Characters roaming smoothly across the plot
  const roamTiles = tiles.filter((t) => t.buildingId === 'path_stone');
  const fallbackSpots = [
    { x: 4, y: 5 },
    { x: 5, y: 5 },
    { x: 4, y: 6 },
    { x: 5, y: 6 },
    { x: 3, y: 5 },
  ];
  const heroList = activeCharacters.filter((id) => Boolean(CHARACTER_MAP[id]));
  heroList.forEach((heroId, i) => {
    const hero = CHARACTER_MAP[heroId];
    const lv = characterLevels[heroId] || 1;
    const pool = roamTiles.length >= 2 ? roamTiles : fallbackSpots;
    const speed = 0.24 + (i % 3) * 0.04;
    const raw = timeSec * speed + i * 2.1;
    const idxA = Math.floor(raw) % pool.length;
    const idxB = (idxA + 1) % pool.length;
    const frac = raw - Math.floor(raw);
    const smooth = frac * frac * (3 - 2 * frac);
    const a = pool[idxA];
    const b = pool[idxB];
    const gx = a.x + (b.x - a.x) * smooth;
    const gy = a.y + (b.y - a.y) * smooth;
    const pA = gridToIso(a.x, a.y);
    const pB = gridToIso(b.x, b.y);
    const { sx, sy } = gridToIso(gx, gy);
    const facingRight = pB.sx >= pA.sx;
    drawCharacterSprite(ctx, sx, sy + 2, hero, lv, timeSec, i * 1.9, facingRight);
  });

  // 5) Floating coin / XP popups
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
