import { RARITY_STYLE, type CharacterDef } from '@/lib/game/characters';
import { getHeroPortrait } from './spriteCache';

/**
 * Draws a polished Clash-of-Clans–style moving Hero Medallion on the map
 * using the hero's real 3D-painted portrait (no flat Canvas stick figures!).
 */
export function drawCharacterSprite(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  hero: CharacterDef,
  level: number,
  timeSec: number,
  phase: number,
  facingRight: boolean
): void {
  const bob = Math.abs(Math.sin(timeSec * 6.4 + phase)) * 2.8;
  const tilt = Math.sin(timeSec * 6.4 + phase) * 0.045 * (facingRight ? 1 : -1);
  const rarity = RARITY_STYLE[hero.rarity];
  const portrait = getHeroPortrait(hero.id);

  ctx.save();
  ctx.translate(sx, sy);

  // Subtle rarity aura ring beneath Rare / Epic heroes
  if (hero.rarity !== 'common') {
    const pulse = 0.7 + 0.3 * Math.sin(timeSec * 3.4 + phase);
    ctx.strokeStyle = rarity.ring;
    ctx.lineWidth = hero.rarity === 'epic' ? 2.4 : 1.7;
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.ellipse(2, 2, 16, 7.2, 0.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Directional bottom-right contact shadow
  ctx.fillStyle = 'rgba(14, 28, 16, 0.38)';
  ctx.beginPath();
  ctx.ellipse(5, 2, 14, 6, 0.12, 0, Math.PI * 2);
  ctx.fill();

  const r = 16.5;
  const cy = -r - 3 - bob;

  ctx.save();
  ctx.translate(0, cy);
  ctx.rotate(tilt);

  // Pointer tail anchoring medallion to ground tile
  ctx.fillStyle = hero.rarity === 'epic' ? '#3c2208' : '#1b140d';
  ctx.beginPath();
  ctx.moveTo(-6, r - 4);
  ctx.lineTo(6, r - 4);
  ctx.lineTo(0, r + 5.5);
  ctx.closePath();
  ctx.fill();

  // Outer thick beveled rarity rim
  const rimGrad = ctx.createLinearGradient(-r, -r, r, r);
  if (hero.rarity === 'epic') {
    rimGrad.addColorStop(0, '#fff2a6');
    rimGrad.addColorStop(0.5, '#f5b935');
    rimGrad.addColorStop(1, '#9e6208');
  } else if (hero.rarity === 'rare') {
    rimGrad.addColorStop(0, '#bae6fd');
    rimGrad.addColorStop(0.5, '#38bdf8');
    rimGrad.addColorStop(1, '#0369a1');
  } else {
    rimGrad.addColorStop(0, '#d1fae5');
    rimGrad.addColorStop(0.5, '#34d399');
    rimGrad.addColorStop(1, '#065f46');
  }

  ctx.fillStyle = rimGrad;
  ctx.strokeStyle = '#241409';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, r + 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Clipped real 3D-painted portrait inside the medallion
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
  ctx.clip();
  if (portrait) {
    ctx.drawImage(portrait, -r, -r, r * 2, r * 2);
  } else {
    ctx.fillStyle = hero.outfitPrimary;
    ctx.fillRect(-r, -r, r * 2, r * 2);
  }
  // Subtle top-left warm sunlight glass sheen
  const sheen = ctx.createLinearGradient(-r, -r, r * 0.4, r * 0.4);
  sheen.addColorStop(0, 'rgba(255,250,225,0.28)');
  sheen.addColorStop(0.45, 'rgba(255,250,225,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();

  // Crisp inner rim outline
  ctx.strokeStyle = 'rgba(28, 16, 8, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();

  // Compact chunky LV pill anchored cleanly under the medallion
  ctx.font = 'bold 8.5px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const badgeY = cy + r + 1.5;
  ctx.fillStyle = '#26150a';
  ctx.beginPath();
  ctx.roundRect(-13, badgeY - 5, 26, 10, 4);
  ctx.fill();
  ctx.fillStyle = hero.accent;
  ctx.fillText(`LV${level}`, 0, badgeY + 0.5);

  ctx.restore();
}
