import * as THREE from 'three';

export interface SignboardDef {
  step: string;
  kicker: string;
  title: string;
  lines: string[];
  accent?: string;
  icon: 'docs' | 'map' | 'shield' | 'flow';
}

export const VALLEY_SIGNBOARDS: SignboardDef[] = [
  {
    step: '01',
    kicker: 'NEPAL LAND MARKETPLACE',
    title: 'Papers Checked First',
    lines: [
      'Every parcel admin-verified live',
      'Four official docs checked first',
      'Trace real boundaries on map',
      'Scroll to explore each stop',
    ],
    accent: '#6ee7b7',
    icon: 'shield',
  },
  {
    step: '02',
    kicker: 'VERIFICATION',
    title: '4 Papers · 1 Checklist',
    lines: [
      'Lalpurja — title chain & kitta',
      'Citizenship — owner ID matched',
      'Naksha map — plot shape checked',
      'Tax receipt — clearance verified',
    ],
    accent: '#6ee7b7',
    icon: 'docs',
  },
  {
    step: '03',
    kicker: 'SPATIAL CHECK',
    title: 'Boundary Meets Record',
    lines: [
      'Live district match on submit',
      'Blocks overlapping polygons',
      'Blocks reused Lalpurja hashes',
      'Ropani–Aana & Bigha–Kattha units',
    ],
    accent: '#fcd34d',
    icon: 'map',
  },
  {
    step: '04',
    kicker: 'TRUST STRUCTURE',
    title: 'Provable, Not Promised',
    lines: [
      'Named admin signs every check',
      'Timestamped audit record kept',
      'One kitta, one live listing',
      'Docs & chats stay locked unedited',
    ],
    accent: '#6ee7b7',
    icon: 'shield',
  },
  {
    step: '05',
    kicker: 'FIELD TO DEED',
    title: 'One Record · All Aligned',
    lines: [
      'Owner uploads docs & boundary',
      'Admin verifies side-by-side',
      'Buyer deals inside parcel trail',
      'Final legal deed at Malpot',
    ],
    accent: '#93c5fd',
    icon: 'flow',
  },
  {
    step: '06',
    kicker: 'DEAL & HANDOFF',
    title: 'Inside The Record',
    lines: [
      'Inquiries on verified parcels only',
      'Chats & photos tied to kitta',
      'Full signed audit trail kept',
      'Final deed transfer at Malpot',
    ],
    accent: '#fcd34d',
    icon: 'flow',
  },
];

function drawHeaderIcon(ctx: CanvasRenderingContext2D, icon: SignboardDef['icon'], x: number, y: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Soft badge circle
  ctx.globalAlpha = 0.16;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.lineWidth = 4.5;
  if (icon === 'docs') {
    ctx.strokeRect(-18, -22, 30, 40);
    ctx.beginPath();
    ctx.moveTo(-10, -8); ctx.lineTo(6, -8);
    ctx.moveTo(-10, 2); ctx.lineTo(6, 2);
    ctx.moveTo(-10, 12); ctx.lineTo(2, 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, -22); ctx.lineTo(-8, -28); ctx.lineTo(20, -28); ctx.lineTo(20, 10); ctx.lineTo(12, 10);
    ctx.stroke();
  } else if (icon === 'map') {
    // Polygon plot pin icon
    ctx.beginPath();
    ctx.moveTo(-22, -4);
    ctx.lineTo(-6, -20);
    ctx.lineTo(18, -12);
    ctx.lineTo(22, 14);
    ctx.lineTo(-10, 20);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -1, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'shield') {
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(20, -14);
    ctx.lineTo(18, 6);
    ctx.quadraticCurveTo(14, 18, 0, 26);
    ctx.quadraticCurveTo(-14, 18, -18, 6);
    ctx.lineTo(-20, -14);
    ctx.closePath();
    ctx.stroke();
    // Checkmark
    ctx.beginPath();
    ctx.moveTo(-8, 1); ctx.lineTo(-2, 8); ctx.lineTo(10, -7);
    ctx.stroke();
  } else {
    // 3 connected nodes (Owner -> Admin -> Malpot)
    for (const [nx, ny] of [[-18, 12], [0, -14], [18, 12]]) {
      ctx.beginPath();
      ctx.arc(nx, ny, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(-13, 6); ctx.lineTo(-5, -8);
    ctx.moveTo(5, -8); ctx.lineTo(13, 6);
    ctx.moveTo(-11, 12); ctx.lineTo(11, 12);
    ctx.stroke();
  }
  ctx.restore();
}

function paintGreenWoodPoster(def: SignboardDef): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 640;
  const ctx = c.getContext('2d')!;

  // Cohesive deep Himalayan forest-green painted wooden plank background
  const bg = ctx.createLinearGradient(0, 0, 0, c.height);
  bg.addColorStop(0, '#184e32');
  bg.addColorStop(0.5, '#123b26');
  bg.addColorStop(1, '#0c291a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle horizontal wooden plank seams & grain streaks
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 4;
  for (const py of [160, 320, 480]) {
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(c.width, py);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let i = 0; i < 65; i++) {
    const gy = (i * 10 + (i % 3) * 3) % c.height;
    ctx.fillRect(0, gy, c.width, 2 + (i % 2));
  }

  // Crisp double white border
  ctx.strokeStyle = 'rgba(255,255,255,0.78)';
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, c.width - 48, c.height - 48);
  ctx.strokeStyle = 'rgba(255,255,255,0.26)';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, c.width - 84, c.height - 84);

  const accent = def.accent ?? '#6ee7b7';

  // Badge icon on top-right
  drawHeaderIcon(ctx, def.icon, c.width - 118, 128, accent);

  // Accent bar & step kicker
  ctx.fillStyle = accent;
  ctx.fillRect(68, 72, 16, 56);
  ctx.font = 'bold 32px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = accent;
  ctx.fillText(`STOP ${def.step}  ·  ${def.kicker}`, 102, 112);

  // Bold crisp white title
  ctx.font = '800 60px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillText(def.title, 70, 212);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(def.title, 66, 208);

  // Divider rule
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.fillRect(66, 238, c.width - 132, 4);

  // Numbered/iconed white poster bullets (extra clean left margin — zero edge clipping)
  const startY = 318;
  const lineGap = 72;
  def.lines.forEach((line, i) => {
    const y = startY + i * lineGap;
    // Crisp circular checkmark / number pill
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(88, y - 13, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0c291a';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(def.icon === 'docs' || def.icon === 'flow' ? String(i + 1) : '✓', 88, y - 5);
    ctx.textAlign = 'left';

    ctx.font = '600 38px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.fillText(line, 126, y + 3);
    ctx.fillStyle = '#f8faf8';
    ctx.fillText(line, 122, y);
  });

  // Footer mark
  ctx.font = '600 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.fillText('KITTAVERIFIED  ·  NEPAL LAND TRAIL', 68, c.height - 54);

  return c;
}

/**
 * Adds a matching miniature 3D emblem sculpture on top of the signboard's roof ridge.
 */
function buildRoofEmblem(icon: SignboardDef['icon'], accentHex: string): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 0.25,
    roughness: 0.35,
    metalness: 0.5,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.16, 10), mat);
  g.add(base);

  if (icon === 'docs') {
    for (let i = 0; i < 3; i++) {
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.7), mat);
      sheet.position.set(i * 0.05 - 0.05, 0.14 + i * 0.12, 0);
      sheet.rotation.y = i * 0.14 - 0.1;
      g.add(sheet);
    }
  } else if (icon === 'map') {
    const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), mat);
    pin.position.y = 0.52;
    g.add(pin);
  } else if (icon === 'shield') {
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 6), mat);
    badge.rotation.x = Math.PI / 2;
    badge.position.y = 0.48;
    g.add(badge);
  } else {
    for (const [ox, oy] of [[-0.4, 0.32], [0, 0.62], [0.4, 0.32]]) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), mat);
      orb.position.set(ox, oy, 0);
      g.add(orb);
    }
  }
  return g;
}

/**
 * Builds a cohesive deep-green wooden trailhead poster signboard with clean white typography,
 * embedded vector icon, rooftop 3D emblem sculpture, and posts tucked BEHIND the plaque so
 * wood NEVER clips across the text from any angle.
 */
export function buildValleySignboard(
  def: SignboardDef,
  mats: {
    woodMat: THREE.MeshStandardMaterial;
    roofMat: THREE.MeshStandardMaterial;
    stoneMat: THREE.MeshStandardMaterial;
  },
  scale = 1.0
): { group: THREE.Group; faceMat: THREE.MeshBasicMaterial; texture: THREE.CanvasTexture } {
  const g = new THREE.Group();

  const canvas = paintGreenWoodPoster(def);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  // MeshBasicMaterial with fog: false keeps white poster text crystal sharp day & night
  const faceMat = new THREE.MeshBasicMaterial({
    map: tex,
    fog: false,
    toneMapped: false,
  });

  const boardW = 7.4;
  const boardH = 4.6;
  const boardY = 4.4;

  // Twin thick timber posts tucked strictly INSIDE z=[-0.16..+0.16] behind the plaque planes!
  const postGeo = new THREE.BoxGeometry(0.32, 6.2, 0.28);
  const collarGeo = new THREE.BoxGeometry(0.76, 0.55, 0.72);
  for (const px of [-2.85, 2.85]) {
    const post = new THREE.Mesh(postGeo, mats.woodMat);
    post.position.set(px, 3.1, 0);
    g.add(post);
    const collar = new THREE.Mesh(collarGeo, mats.stoneMat);
    collar.position.set(px, 0.14, 0);
    g.add(collar);
  }

  // Timber backing frame (front/back faces at z = ±0.13)
  const backing = new THREE.Mesh(new THREE.BoxGeometry(boardW + 0.42, boardH + 0.38, 0.26), mats.woodMat);
  backing.position.set(0, boardY, 0);
  g.add(backing);

  // Front & back plaques cleanly at z = ±0.28 (zero clipping against posts or backing!)
  const plaqueGeo = new THREE.PlaneGeometry(boardW, boardH);
  const frontPlaque = new THREE.Mesh(plaqueGeo, faceMat);
  frontPlaque.position.set(0, boardY, 0.28);
  g.add(frontPlaque);

  const backPlaque = new THREE.Mesh(plaqueGeo, faceMat);
  backPlaque.rotation.y = Math.PI;
  backPlaque.position.set(0, boardY, -0.28);
  g.add(backPlaque);

  // Protective slanted mini clay shingle roof cap
  const cap = new THREE.Mesh(new THREE.BoxGeometry(boardW + 1.15, 0.26, 1.3), mats.roofMat);
  cap.position.set(0, boardY + boardH * 0.5 + 0.44, 0);
  cap.rotation.x = 0.18;
  g.add(cap);

  // Matching miniature 3D emblem sculpture crowning the signboard roof!
  const emblem = buildRoofEmblem(def.icon, def.accent ?? '#6ee7b7');
  emblem.position.set(0, boardY + boardH * 0.5 + 0.64, 0);
  g.add(emblem);

  g.scale.setScalar(scale);
  return { group: g, faceMat, texture: tex };
}
