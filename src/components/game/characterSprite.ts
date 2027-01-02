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
    ctx.lineWidth = hero.rarity === 'epic' ? 1.8 : 1.3;
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.ellipse(1.5, 1.5, 12, 5.2, 0.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Tight directional bottom-right contact shadow (matches top-left sun & door scale!)
  ctx.fillStyle = 'rgba(14, 28, 16, 0.38)';
  ctx.beginPath();
  ctx.ellipse(3, 1.5, 9.5, 4, 0.14, 0, Math.PI * 2);
  ctx.fill();

  if (sprite) {
    // Scaled down to match building doors cleanly
    const drawH = 40 + (level - 1) * 1.2;
    const aspect = sprite.naturalWidth / Math.max(1, sprite.naturalHeight);
    const drawW = drawH * aspect;
    ctx.save();
    ctx.translate(0, -bob * 0.8);
    ctx.scale(facingRight ? 1 : -1, 1);
    ctx.drawImage(sprite, -drawW * 0.5, -drawH + 3, drawW, drawH);
    ctx.restore();
  }

  ctx.restore();
}
