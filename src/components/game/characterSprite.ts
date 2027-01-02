import { RARITY_STYLE, type CharacterDef } from '@/lib/game/characters';

/**
 * Draws a charming, expressive 2.5D isometric character sprite on canvas.
 * Shared across all deployed heroes roaming the KittaTown island.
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
  const walkCycle = Math.sin(timeSec * 8.5 + phase);
  const bob = Math.abs(Math.sin(timeSec * 8.5 + phase)) * 2.4;
  const legSwing = walkCycle * 3.5;
  const armSwing = -walkCycle * 2.8;
  const rarity = RARITY_STYLE[hero.rarity];

  ctx.save();
  ctx.translate(sx, sy);

  // Subtle rarity glow ring beneath Rare / Epic heroes
  if (hero.rarity !== 'common') {
    const pulse = 0.72 + 0.28 * Math.sin(timeSec * 3.2 + phase);
    ctx.strokeStyle = rarity.ring;
    ctx.lineWidth = hero.rarity === 'epic' ? 2.2 : 1.5;
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.ellipse(0, 1, 12, 5.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Ground contact shadow
  ctx.fillStyle = 'rgba(12, 26, 16, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 9, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flip horizontally based on walk direction
  ctx.scale(facingRight ? 1 : -1, 1);
  ctx.translate(0, -bob);

  // Backpack (behind torso for Sita)
  if (hero.prop === 'backpack') {
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 0.9;
    ctx.fillRect(-10.5, -20, 7, 11);
    ctx.strokeRect(-10.5, -20, 7, 11);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-9.5, -18, 5, 2.5);
  }

  // Back leg + boot
  ctx.strokeStyle = hero.outfitSecondary;
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2.5, -9);
  ctx.lineTo(-2.5 - legSwing, -2);
  ctx.stroke();
  ctx.fillStyle = '#241710';
  ctx.fillRect(-4.6 - legSwing, -3, 5, 2.8);

  // Front leg + boot
  ctx.strokeStyle = '#1f2937';
  ctx.beginPath();
  ctx.moveTo(2.5, -9);
  ctx.lineTo(2.5 + legSwing, -2);
  ctx.stroke();
  ctx.fillStyle = '#1c120d';
  ctx.fillRect(0.5 + legSwing, -3, 5, 2.8);

  // Torso tunic / daura suruwal / parka
  ctx.fillStyle = hero.outfitPrimary;
  ctx.strokeStyle = 'rgba(18, 12, 8, 0.45)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.roundRect(-6.5, -21, 13, 13.5, 3);
  ctx.fill();
  ctx.stroke();

  // Traditional patuka sash / belt
  ctx.fillStyle = hero.sashColor;
  ctx.fillRect(-6.6, -12.5, 13.2, 3.2);

  // Collar trim
  ctx.fillStyle = hero.outfitSecondary;
  ctx.beginPath();
  ctx.moveTo(-3.5, -21);
  ctx.lineTo(0, -17.5);
  ctx.lineTo(3.5, -21);
  ctx.closePath();
  ctx.fill();

  // Khukuri curved blade tucked into belt (Captain Veer)
  if (hero.prop === 'khukuri') {
    ctx.fillStyle = '#3b2416';
    ctx.fillRect(-7.5, -12.5, 4, 2.2);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-5, -11);
    ctx.quadraticCurveTo(-11, -8, -9, -3);
    ctx.stroke();
  }

  // Head
  ctx.fillStyle = hero.skinTone;
  ctx.strokeStyle = 'rgba(28, 18, 12, 0.35)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(0, -26.5, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair base
  ctx.fillStyle = hero.hairColor;
  ctx.beginPath();
  ctx.arc(0, -27.5, 6.1, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();

  // Expressive eyes + occasional blink + warm smile
  const blinking = Math.sin(timeSec * 0.9 + phase * 3.1) > 0.96;
  ctx.fillStyle = '#1f1610';
  if (blinking) {
    ctx.fillRect(0.6, -26.8, 2.2, 0.9);
    ctx.fillRect(3.6, -26.8, 2.0, 0.9);
  } else {
    ctx.beginPath();
    ctx.arc(1.7, -26.6, 1.1, 0, Math.PI * 2);
    ctx.arc(4.5, -26.6, 1.0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#7c3f2c';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(3.0, -24.5, 1.7, 0.15, Math.PI - 0.15);
  ctx.stroke();

  // Signature Nepali Headgear
  if (hero.hat === 'topi') {
    // Classic Dhaka Topi
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.moveTo(-6, -30.5);
    ctx.lineTo(6.2, -30.5);
    ctx.lineTo(5, -36.5);
    ctx.lineTo(-4.8, -35.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f3cb68';
    ctx.fillRect(-5.2, -33.2, 10.6, 1.6);
    ctx.fillStyle = '#1d4e89';
    ctx.fillRect(-4.6, -35.4, 9.4, 1.2);
  } else if (hero.hat === 'shawl') {
    // Flowing crimson shawl drape
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.arc(0, -28.5, 6.8, Math.PI * 0.85, Math.PI * 1.9);
    ctx.fill();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-5, -22);
    ctx.lineTo(-9, -15);
    ctx.stroke();
  } else if (hero.hat === 'mason_cap') {
    ctx.fillStyle = '#1e3a5f';
    ctx.beginPath();
    ctx.arc(0, -30, 6.4, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-6.4, -30.5, 14.5, 2.2);
  } else if (hero.hat === 'trek_hood') {
    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.arc(0, -29.5, 6.8, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
    ctx.fillStyle = '#5eead4';
    ctx.beginPath();
    ctx.arc(0, -36.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (hero.hat === 'gurkha') {
    // Iconic broad-brimmed Gurkha hat with brass badge
    ctx.fillStyle = '#2d3b26';
    ctx.beginPath();
    ctx.ellipse(0, -30.5, 9.8, 2.4, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-5.2, -31);
    ctx.lineTo(5.2, -31);
    ctx.lineTo(3.8, -37.5);
    ctx.lineTo(-3.8, -37.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f3cb68';
    ctx.beginPath();
    ctx.arc(2.5, -33.6, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Front arm + signature prop
  ctx.strokeStyle = hero.outfitPrimary;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(4.5, -18.5);
  ctx.lineTo(7.5 + armSwing * 0.5, -11.5);
  ctx.stroke();

  const hx = 7.8 + armSwing * 0.5;
  const hy = -11.5;
  if (hero.prop === 'survey_pole') {
    // Red-and-white surveyor ranging pole
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(hx, hy + 10);
    ctx.lineTo(hx + 1.5, hy - 18);
    ctx.stroke();
    ctx.strokeStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(hx + 0.5, hy - 1);
    ctx.lineTo(hx + 1.0, hy - 8);
    ctx.moveTo(hx + 1.2, hy - 13);
    ctx.lineTo(hx + 1.5, hy - 18);
    ctx.stroke();
  } else if (hero.prop === 'kettle') {
    ctx.fillStyle = '#e6b35a';
    ctx.beginPath();
    ctx.arc(hx + 2, hy + 1, 3.6, 0, Math.PI * 2);
    ctx.fill();
    const sy = (timeSec * 12 + phase * 4) % 10;
    ctx.fillStyle = `rgba(255,255,255,${0.6 - sy / 16})`;
    ctx.beginPath();
    ctx.arc(hx + 2, hy - 3 - sy, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (hero.prop === 'mallet') {
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hx, hy + 1);
    ctx.lineTo(hx + 3, hy - 8);
    ctx.stroke();
    ctx.fillStyle = '#d4a038';
    ctx.fillRect(hx + 0.5, hy - 10, 6.2, 3.6);
  }

  ctx.restore();

  // Compact hero name / level tag for upgraded heroes (always unflipped!)
  if (level >= 2 || hero.rarity === 'epic') {
    ctx.save();
    ctx.font = 'bold 8.5px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10, 22, 14, 0.72)';
    ctx.fillRect(sx - 18, sy - 49 - bob, 36, 11);
    ctx.fillStyle = hero.accent;
    ctx.fillText(`LV ${level}`, sx, sy - 40.8 - bob);
    ctx.restore();
  }
}
