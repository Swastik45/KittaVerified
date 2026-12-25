import * as THREE from 'three';

export interface SignboardItem {
  label: string;
  detail: string;
}

export interface SignboardDef {
  step: string;
  kicker: string;
  title: string;
  shortTitle: string;
  summary: string;
  items: SignboardItem[];
  footnote?: string;
  accent?: string;
  icon: 'docs' | 'map' | 'shield' | 'flow';
}

export const VALLEY_SIGNBOARDS: SignboardDef[] = [
  {
    step: '01',
    kicker: 'PLATFORM SCOPE',
    title: 'What KittaVerified is — and is not.',
    shortTitle: 'Platform Scope',
    summary:
      'KittaVerified is an account-gated pre-transfer verification and inquiry platform for Nepal land parcels. It is not a government land registry, brokerage, or title insurance provider.',
    items: [
      { label: 'No anonymous access', detail: 'All parcel data, documents, and negotiations require an authenticated account.' },
      { label: 'Pre-transfer review only', detail: 'The platform checks submitted documents before inquiries open; it does not hold funds or transfer deeds.' },
      { label: 'Official authority', detail: 'Legal title, tax status, and final ownership transfer are governed exclusively by Malpot and Napi records.' },
      { label: 'Supported units', detail: 'Ropani–Aana–Paisa–Daam (Hill), Bigha–Kattha–Dhur (Terai), square metres, and hectares.' },
    ],
    footnote:
      'By creating an account or submitting a parcel, you agree to the KittaVerified Privacy Policy, Listing Rules, and Acceptable Use Guidelines.',
    accent: '#6ee7b7',
    icon: 'shield',
  },
  {
    step: '02',
    kicker: 'PRIVACY POLICY',
    title: 'How your land & identity data is protected.',
    shortTitle: 'Privacy Policy',
    summary:
      'Sensitive land and identity records are collected strictly for verification and dispute integrity — never sold, indexed publicly, or exposed via public storage URLs.',
    items: [
      { label: 'Data collected', detail: 'Account details, Lalpurja, Citizenship ID, Naksha map, tax receipt, plot coordinates, and inquiry messages.' },
      { label: 'Private storage only', detail: 'Uploaded files live in private buckets accessed solely through authenticated, server-verified routes.' },
      { label: 'Session & secret hygiene', detail: 'HttpOnly signed HS256 JWT cookies, rate-limited endpoints, CSRF Origin checks, and zero password/OTP leaks.' },
      { label: 'Retention & removal', detail: 'Records tied to active disputes or verified decisions are preserved for audit integrity; account removal requests are reviewed by admins.' },
    ],
    footnote:
      'Data is visible only to the submitting owner, authorized reviewing admins, and signed-in buyers within their permitted listing/thread scope.',
    accent: '#6ee7b7',
    icon: 'docs',
  },
  {
    step: '03',
    kicker: 'LISTING GUIDELINES',
    title: 'Submission rules & spatial checks.',
    shortTitle: 'Listing Rules',
    summary:
      'Every parcel submitted by an owner must pass automated geographic and document-integrity checks before entering admin review.',
    items: [
      { label: 'Four mandatory documents', detail: 'Current Lalpurja, Citizenship ID matching the account holder, Naksha map, and land tax clearance receipt.' },
      { label: 'Nepal bounds & district match', detail: 'Coordinates must fall inside Nepal and match the declared district; centroids are computed server-side.' },
      { label: 'Duplicate hash blocking', detail: 'Reused Lalpurja files are automatically rejected using SHA-256 content hashes (HTTP 409).' },
      { label: 'Polygon overlap prevention', detail: 'New boundaries that overlap existing active or pending parcels are blocked pending resolution.' },
    ],
    footnote:
      'Submitting altered, cropped, or third-party land documents without authorization may result in permanent account suspension.',
    accent: '#fcd34d',
    icon: 'map',
  },
  {
    step: '04',
    kicker: 'VERIFICATION POLICY',
    title: 'Accountable review & clear limits.',
    shortTitle: 'Review Policy',
    summary:
      'Every verification outcome is tied to a specific administrator and timestamp so decisions remain traceable and disputable if an error occurs.',
    items: [
      { label: 'Named reviewer record', detail: 'Both approvals and rejections preserve the reviewing admin user ID, timestamp, and status history.' },
      { label: 'Mandatory rejection reason', detail: 'Rejections record an explicit reason so owners know which document or boundary issue to fix.' },
      { label: 'Honest labels', detail: 'Boundaries are labelled “owner-declared” and papers “admin-checked” — never advertised as government-certified.' },
      { label: 'No warranty of title', detail: 'Admin review reduces fraud risk but does not replace in-person due diligence at Malpot or Napi.' },
    ],
    footnote:
      'KittaVerified assumes no liability for undisclosed encumbrances, rokkas, family claims, or discrepancies discovered during official registration.',
    accent: '#6ee7b7',
    icon: 'shield',
  },
  {
    step: '05',
    kicker: 'USER GUIDELINES',
    title: 'Rules for owners, buyers & conduct.',
    shortTitle: 'User Guidelines',
    summary:
      'All participants must act truthfully and keep parcel communications inside the recorded inquiry thread so both sides remain protected.',
    items: [
      { label: 'True ownership & authority', detail: 'Owners warrant they are the rightful holder or legally authorized representative for the submitted kitta.' },
      { label: 'One kitta, one active listing', detail: 'Do not create duplicate accounts or re-upload modified files to bypass review or list the same land twice.' },
      { label: 'Recorded negotiations', detail: 'Keep photos, price discussions, and commitments inside the thread so the evidence trail stays intact.' },
      { label: 'Prohibited conduct', detail: 'Fraud, impersonation, harassment, scraping, automated abuse, or bypassing authentication are strictly prohibited.' },
    ],
    footnote:
      'Violations may result in listing removal, thread freeze, account suspension, and preservation of records for lawful authorities.',
    accent: '#93c5fd',
    icon: 'flow',
  },
  {
    step: '06',
    kicker: 'LEGAL TRANSFER',
    title: 'Malpot handoff & governing terms.',
    shortTitle: 'Malpot & Terms',
    summary:
      'Once both parties agree inside the verified parcel record, all legal execution, identity verification, fee payment, and deed registration happen strictly offline at Malpot.',
    items: [
      { label: 'Original documents required', detail: 'Verify original Lalpurja, latest tax receipts, and seller IDs physically before signing or paying.' },
      { label: 'Official Malpot check', detail: 'Confirm absence of bank mortgages, court stays, or rokkas directly in the Land Revenue Office ledger.' },
      { label: 'No online payments held', detail: 'KittaVerified does not collect escrow, earnest money, or land purchase funds.' },
      { label: 'Full policy document', detail: 'Open the complete Privacy Policy, Terms of Use & Guidelines page before signing in.' },
    ],
    footnote:
      'Governing jurisdiction: laws of Nepal. Use KittaVerified only for lawful verification and inquiry of real property within Nepal.',
    accent: '#fcd34d',
    icon: 'flow',
  },
];

function drawSignpostIcon(
  ctx: CanvasRenderingContext2D,
  icon: SignboardDef['icon'],
  x: number,
  y: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Glowing emblem circle
  ctx.globalAlpha = 0.2;
  ctx.beginPath();
  ctx.arc(0, 0, 88, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.96;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, 88, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 10;
  if (icon === 'docs') {
    ctx.strokeRect(-36, -42, 58, 78);
    ctx.beginPath();
    ctx.moveTo(-20, -14); ctx.lineTo(10, -14);
    ctx.moveTo(-20, 4); ctx.lineTo(10, 4);
    ctx.moveTo(-20, 22); ctx.lineTo(-2, 22);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-16, -42); ctx.lineTo(-16, -54); ctx.lineTo(38, -54); ctx.lineTo(38, 20); ctx.lineTo(22, 20);
    ctx.stroke();
  } else if (icon === 'map') {
    ctx.beginPath();
    ctx.moveTo(-44, -8);
    ctx.lineTo(-12, -40);
    ctx.lineTo(36, -24);
    ctx.lineTo(44, 28);
    ctx.lineTo(-20, 40);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -2, 13, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'shield') {
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(40, -28);
    ctx.lineTo(36, 12);
    ctx.quadraticCurveTo(28, 36, 0, 52);
    ctx.quadraticCurveTo(-28, 36, -36, 12);
    ctx.lineTo(-40, -28);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-16, 2); ctx.lineTo(-4, 16); ctx.lineTo(20, -14);
    ctx.stroke();
  } else {
    for (const [nx, ny] of [[-36, 24], [0, -28], [36, 24]]) {
      ctx.beginPath();
      ctx.arc(nx, ny, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(-26, 12); ctx.lineTo(-10, -16);
    ctx.moveTo(10, -16); ctx.lineTo(26, 12);
    ctx.moveTo(-22, 24); ctx.lineTo(22, 24);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Clean, game-oriented minimal trail signpost canvas:
 * Big icon badge + STOP number + short bold title + brass frame rivets.
 */
function paintGameSignpost(def: SignboardDef): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 480;
  const ctx = c.getContext('2d')!;
  ctx.scale(0.75, 0.75);
  const VW = 1024;
  const VH = 640;

  // Rich Himalayan forest-green painted wood planks
  const bg = ctx.createLinearGradient(0, 0, 0, VH);
  bg.addColorStop(0, '#195436');
  bg.addColorStop(0.5, '#123e27');
  bg.addColorStop(1, '#0b2819');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VW, VH);

  // Subtle horizontal plank seams & grain
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 4;
  for (const py of [160, 320, 480]) {
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(VW, py);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let i = 0; i < 48; i++) {
    const gy = (i * 13 + (i % 3) * 3) % VH;
    ctx.fillRect(0, gy, VW, 2 + (i % 2));
  }

  // Carved brass outer frame + subtle cream inner frame
  ctx.strokeStyle = 'rgba(220,180,96,0.9)';
  ctx.lineWidth = 12;
  ctx.strokeRect(24, 24, VW - 48, VH - 48);
  ctx.strokeStyle = 'rgba(255,255,255,0.26)';
  ctx.lineWidth = 3;
  ctx.strokeRect(46, 46, VW - 92, VH - 92);

  // Corner brass rivets
  ctx.fillStyle = 'rgba(235,200,120,0.95)';
  for (const [rx, ry] of [
    [68, 68],
    [VW - 68, 68],
    [68, VH - 68],
    [VW - 68, VH - 68],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  const accent = def.accent ?? '#6ee7b7';

  // Big centered glowing game icon
  drawSignpostIcon(ctx, def.icon, VW * 0.5, 224, accent);

  // Step kicker label
  ctx.textAlign = 'center';
  ctx.font = 'bold 38px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = accent;
  ctx.fillText(`${def.step}  ·  ${def.kicker}`, VW * 0.5, 392);

  // Huge bold crisp white landmark title
  ctx.font = '800 84px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.fillText(def.shortTitle, VW * 0.5 + 4, 502);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(def.shortTitle, VW * 0.5, 496);
  ctx.textAlign = 'left';

  return c;
}

/**
 * Miniature 3D emblem sculpture crowning the signboard roof ridge.
 */
function buildRoofEmblem(
  icon: SignboardDef['icon'],
  accentHex: string,
  disposables: { dispose: () => void }[]
): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 0.3,
    roughness: 0.32,
    metalness: 0.52,
  });
  const baseGeo = new THREE.CylinderGeometry(0.42, 0.5, 0.16, 10);
  disposables.push(mat, baseGeo);
  const base = new THREE.Mesh(baseGeo, mat);
  g.add(base);

  if (icon === 'docs') {
    const sheetGeo = new THREE.BoxGeometry(0.55, 0.08, 0.7);
    disposables.push(sheetGeo);
    for (let i = 0; i < 3; i++) {
      const sheet = new THREE.Mesh(sheetGeo, mat);
      sheet.position.set(i * 0.05 - 0.05, 0.14 + i * 0.12, 0);
      sheet.rotation.y = i * 0.14 - 0.1;
      g.add(sheet);
    }
  } else if (icon === 'map') {
    const pinGeo = new THREE.OctahedronGeometry(0.38, 0);
    disposables.push(pinGeo);
    const pin = new THREE.Mesh(pinGeo, mat);
    pin.position.y = 0.52;
    g.add(pin);
  } else if (icon === 'shield') {
    const badgeGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 6);
    disposables.push(badgeGeo);
    const badge = new THREE.Mesh(badgeGeo, mat);
    badge.rotation.x = Math.PI / 2;
    badge.position.y = 0.48;
    g.add(badge);
  } else {
    const orbGeo = new THREE.SphereGeometry(0.18, 10, 8);
    disposables.push(orbGeo);
    for (const [ox, oy] of [[-0.4, 0.32], [0, 0.62], [0.4, 0.32]]) {
      const orb = new THREE.Mesh(orbGeo, mat);
      orb.position.set(ox, oy, 0);
      g.add(orb);
    }
  }
  return g;
}

/**
 * Builds a clickable, game-oriented green wooden trailhead signpost with a double-slope
 * Jhingati gable roof, rooftop 3D emblem sculpture, and tagged interactive meshes.
 */
export function buildValleySignboard(
  def: SignboardDef,
  mats: {
    woodMat: THREE.MeshStandardMaterial;
    roofMat: THREE.MeshStandardMaterial;
    stoneMat: THREE.MeshStandardMaterial;
  },
  scale = 1.0,
  signboardIndex = 0
): {
  group: THREE.Group;
  faceMat: THREE.MeshBasicMaterial;
  texture: THREE.CanvasTexture;
  hitMeshes: THREE.Object3D[];
  disposables: { dispose: () => void }[];
} {
  const g = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const canvas = paintGameSignpost(def);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const faceMat = new THREE.MeshBasicMaterial({
    map: tex,
    fog: false,
    toneMapped: false,
  });
  disposables.push(tex, faceMat);

  const boardW = 7.4;
  const boardH = 4.6;
  const boardY = 4.4;

  // Twin thick timber posts strictly anchored into stone collars
  const postGeo = new THREE.BoxGeometry(0.32, 6.2, 0.28);
  const collarGeo = new THREE.BoxGeometry(0.78, 0.56, 0.74);
  const backingGeo = new THREE.BoxGeometry(boardW + 0.44, boardH + 0.4, 0.26);
  const plaqueGeo = new THREE.PlaneGeometry(boardW, boardH);
  const roofSlopeGeo = new THREE.BoxGeometry(boardW + 1.24, 0.16, 0.92);
  const ridgeGeo = new THREE.BoxGeometry(boardW + 1.32, 0.2, 0.24);
  disposables.push(postGeo, collarGeo, backingGeo, plaqueGeo, roofSlopeGeo, ridgeGeo);

  for (const px of [-2.85, 2.85]) {
    const post = new THREE.Mesh(postGeo, mats.woodMat);
    post.position.set(px, 3.1, 0);
    g.add(post);
    const collar = new THREE.Mesh(collarGeo, mats.stoneMat);
    collar.position.set(px, 0.14, 0);
    g.add(collar);
  }

  const backing = new THREE.Mesh(backingGeo, mats.woodMat);
  backing.position.set(0, boardY, 0);
  backing.userData.signboardIndex = signboardIndex;
  g.add(backing);

  // Flush against backing (±0.13 backing half-depth + 0.015 clearance)
  const frontPlaque = new THREE.Mesh(plaqueGeo, faceMat);
  frontPlaque.position.set(0, boardY, 0.145);
  frontPlaque.userData.signboardIndex = signboardIndex;
  g.add(frontPlaque);

  const backPlaque = new THREE.Mesh(plaqueGeo, faceMat);
  backPlaque.rotation.y = Math.PI;
  backPlaque.position.set(0, boardY, -0.145);
  backPlaque.userData.signboardIndex = signboardIndex;
  g.add(backPlaque);

  // Symmetric double-slope gable roof so both front & back views read cleanly
  const roofY = boardY + boardH * 0.5 + 0.46;
  const frontSlope = new THREE.Mesh(roofSlopeGeo, mats.roofMat);
  frontSlope.position.set(0, roofY - 0.1, 0.36);
  frontSlope.rotation.x = 0.34;
  g.add(frontSlope);

  const backSlope = new THREE.Mesh(roofSlopeGeo, mats.roofMat);
  backSlope.position.set(0, roofY - 0.1, -0.36);
  backSlope.rotation.x = -0.34;
  g.add(backSlope);

  const ridge = new THREE.Mesh(ridgeGeo, mats.woodMat);
  ridge.position.set(0, roofY + 0.1, 0);
  g.add(ridge);

  const emblem = buildRoofEmblem(def.icon, def.accent ?? '#6ee7b7', disposables);
  emblem.position.set(0, roofY + 0.28, 0);
  g.add(emblem);

  g.scale.setScalar(scale);
  return {
    group: g,
    faceMat,
    texture: tex,
    hitMeshes: [backing, frontPlaque, backPlaque],
    disposables,
  };
}