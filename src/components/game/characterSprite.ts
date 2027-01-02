import { RARITY_STYLE, type CharacterDef } from '@/lib/game/characters';
import { getHeroSprite } from './spriteCache';

/**
 * Draws the real full-body hand-painted hero sprite patrolling the island,
 * alternating cleanly between its idle & walk frames with directional facing,
 * bottom-right contact shadow, and subtle Rare/Epic ground aura.
 */
export function drawCharacterSprite(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  hero: CharacterDef,
  level: number,
  timeSec: number,
  phase: number,
  facingRight: boolean,
  isWalking = true
): void {
  const frame: 'idle' | 'walk' =
    isWalking && Math.sin(timeSec * 7.2 + phase) >= 0 ? 'walk' : 'idle';
  const sprite = getHeroSprite(hero.id, frame) || getHeroSprite(hero.id, 'idle');
  const bob = isWalking ? Math.abs(Math.sin(timeSec * 7.2 + phase)) * 2.4 : Math.sin(timeSec * 2.4 + phase) * 0.7;
  const rarity = RARITY_STYLE[hero.rarity];

  ctx.save();
  ctx.translate(sx, sy);

  // Subtle rarity ground ring beneath Rare / Epic heroes
  if (hero.rarity !== 'common') {
    const pulse = 0.65 + 0.3 * Math.sin(timeSec * 3.2 + phase);
    ctx.strokeStyle = rarity.ring;
    ctx.lineWidth = hero.rarity === 'epic' ? 2.1 : 1.5;
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.ellipse(2, 2, 16, 7, 0.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Directional bottom-right contact shadow (matches top-left sun!)
  ctx.fillStyle = 'rgba(14, 28, 16, 0.34)';
  ctx.beginPath();
  ctx.ellipse(4, 2, 14, 6, 0.14, 0, Math.PI * 2);
  ctx.fill();

  if (sprite) {
    const drawH = 58 + (level - 1) * 1.8;
    const aspect = sprite.naturalWidth / Math.max(1, sprite.naturalHeight);
    const drawW = drawH * aspect;
    ctx.save();
    ctx.translate(0, -bob);
    ctx.scale(facingRight ? 1 : -1, 1);
    ctx.drawImage(sprite, -drawW * 0.5, -drawH + 4, drawW, drawH);
    ctx.restore();
  }

  ctx.restore();
}
