import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface DungeonTextureSet {
  floorAlbedo: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
  floorRoughness: THREE.CanvasTexture;
  wallAlbedo: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  pillarAlbedo: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  portalTexture: THREE.CanvasTexture;
  sigilTexture: THREE.CanvasTexture;
  penaltyFloorAlbedo: THREE.CanvasTexture;
  emberTexture: THREE.CanvasTexture;
  dispose: () => void;
}

export function createDungeonTextures(maxAnisotropy: number): DungeonTextureSet {
  const all: THREE.Texture[] = [];
  const finish = (tex: THREE.CanvasTexture, srgb: boolean, repeatX = 1, repeatY = 1) => {
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.needsUpdate = true;
    all.push(tex);
    return tex;
  };

  // --- Cracked Slate Flagstone Floor (Albedo + Bump + Roughness) ---
  const [fAlb, fa] = makeCanvas(512, 512);
  const [fBmp, fb] = makeCanvas(512, 512);
  const [fRgh, fr] = makeCanvas(512, 512);
  const rand = seededRand(42);

  fa.fillStyle = '#0c1018';
  fa.fillRect(0, 0, 512, 512);
  fb.fillStyle = '#202020';
  fb.fillRect(0, 0, 512, 512);
  fr.fillStyle = '#dcdcdc';
  fr.fillRect(0, 0, 512, 512);

  const rows = 4;
  const cols = 4;
  const tileW = 512 / cols;
  const tileH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : tileW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * tileW + offset + 3;
      const y = r * tileH + 3;
      const w = tileW - 6;
      const h = tileH - 6;
      const shade = 38 + Math.floor(rand() * 20);
      const blueBias = Math.floor(rand() * 14);
      fa.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 12 + blueBias})`;
      fa.fillRect(x, y, w, h);

      // Subtle bevel edge highlight
      fa.strokeStyle = `rgba(148, 163, 184, ${0.12 + rand() * 0.1})`;
      fa.lineWidth = 2;
      fa.strokeRect(x + 1, y + 1, w - 2, h - 2);

      // Bump height
      const bv = 155 + Math.floor(rand() * 65);
      fb.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
      fb.fillRect(x + 1, y + 1, w - 2, h - 2);

      // Roughness variation (some slick stone patches catch point lights!)
      const rv = 115 + Math.floor(rand() * 85);
      fr.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
      fr.fillRect(x, y, w, h);

      // Surface speckles
      for (let i = 0; i < 36; i++) {
        const sx = x + rand() * w;
        const sy = y + rand() * h;
        const rad = 1 + rand() * 3.5;
        const dark = rand() > 0.45;
        fa.fillStyle = dark ? 'rgba(8,10,16,0.22)' : 'rgba(200,215,235,0.08)';
        fa.beginPath();
        fa.arc(sx, sy, rad, 0, Math.PI * 2);
        fa.fill();
        fr.fillStyle = dark ? 'rgba(220,220,220,0.25)' : 'rgba(90,90,90,0.25)';
        fr.beginPath();
        fr.arc(sx, sy, rad, 0, Math.PI * 2);
        fr.fill();
      }

      // Hairline cracks
      if (rand() > 0.4) {
        let cx = x + rand() * w;
        let cy = y + rand() * h;
        fa.strokeStyle = 'rgba(6,8,14,0.68)';
        fa.lineWidth = 1.4;
        fb.strokeStyle = '#181818';
        fb.lineWidth = 2;
        fa.beginPath();
        fb.beginPath();
        fa.moveTo(cx, cy);
        fb.moveTo(cx, cy);
        for (let k = 0; k < 4; k++) {
          cx += (rand() - 0.5) * 38;
          cy += (rand() - 0.5) * 38;
          fa.lineTo(Math.max(x, Math.min(x + w, cx)), Math.max(y, Math.min(y + h, cy)));
          fb.lineTo(Math.max(x, Math.min(x + w, cx)), Math.max(y, Math.min(y + h, cy)));
        }
        fa.stroke();
        fb.stroke();
      }
    }
  }

  const floorAlbedo = finish(new THREE.CanvasTexture(fAlb), true, 7, 3.2);
  const floorBump = finish(new THREE.CanvasTexture(fBmp), false, 7, 3.2);
  const floorRoughness = finish(new THREE.CanvasTexture(fRgh), false, 7, 3.2);

  // --- Ashlar Dungeon Wall ---
  const [wAlb, wa] = makeCanvas(512, 256);
  const [wBmp, wb] = makeCanvas(512, 256);
  wa.fillStyle = '#090c14';
  wa.fillRect(0, 0, 512, 256);
  wb.fillStyle = '#181818';
  wb.fillRect(0, 0, 512, 256);

  const wRows = 6;
  const wRowH = 256 / wRows;
  for (let r = 0; r < wRows; r++) {
    let x = r % 2 === 0 ? 0 : -40;
    while (x < 512) {
      const bw = 64 + Math.floor(rand() * 48);
      const v = 30 + Math.floor(rand() * 20);
      wa.fillStyle = `rgb(${v}, ${v + 5}, ${v + 15})`;
      wa.fillRect(x + 2, r * wRowH + 2, bw - 4, wRowH - 4);
      wa.fillStyle = 'rgba(180,200,230,0.06)';
      wa.fillRect(x + 2, r * wRowH + 2, bw - 4, 4);

      const bv = 150 + Math.floor(rand() * 75);
      wb.fillStyle = `rgb(${bv},${bv},${bv})`;
      wb.fillRect(x + 2, r * wRowH + 2, bw - 4, wRowH - 4);
      x += bw;
    }
  }
  // Vertical soot gradient bottom-up
  const wGrad = wa.createLinearGradient(0, 256, 0, 0);
  wGrad.addColorStop(0, 'rgba(4, 6, 12, 0.55)');
  wGrad.addColorStop(0.5, 'rgba(4, 6, 12, 0.08)');
  wGrad.addColorStop(1, 'rgba(4, 6, 12, 0.45)');
  wa.fillStyle = wGrad;
  wa.fillRect(0, 0, 512, 256);

  const wallAlbedo = finish(new THREE.CanvasTexture(wAlb), true, 4, 1);
  const wallBump = finish(new THREE.CanvasTexture(wBmp), false, 4, 1);

  // --- Obsidian Rune Pillar ---
  const [pAlb, pa] = makeCanvas(256, 512);
  const pGrad = pa.createLinearGradient(0, 0, 256, 0);
  pGrad.addColorStop(0, '#171e2d');
  pGrad.addColorStop(0.5, '#2b364d');
  pGrad.addColorStop(1, '#151b29');
  pa.fillStyle = pGrad;
  pa.fillRect(0, 0, 256, 512);
  // Fluted vertical grooves
  for (let i = 0; i < 8; i++) {
    const gx = 16 + i * 30;
    pa.fillStyle = 'rgba(6,9,16,0.45)';
    pa.fillRect(gx, 0, 8, 512);
    pa.fillStyle = 'rgba(180,210,255,0.08)';
    pa.fillRect(gx + 8, 0, 3, 512);
  }
  // Horizontal carved rune band
  pa.fillStyle = 'rgba(56, 189, 248, 0.14)';
  pa.fillRect(0, 210, 256, 36);
  pa.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  pa.lineWidth = 2.5;
  for (let i = 0; i < 6; i++) {
    const rx = 20 + i * 40;
    pa.beginPath();
    pa.moveTo(rx, 218);
    pa.lineTo(rx + 12, 228);
    pa.lineTo(rx, 238);
    pa.moveTo(rx + 6, 218);
    pa.lineTo(rx + 6, 238);
    pa.stroke();
  }
  const pillarAlbedo = finish(new THREE.CanvasTexture(pAlb), true, 1, 1);

  // --- Penalty Crimson Ash Sand ---
  const [penC, pen] = makeCanvas(512, 512);
  pen.fillStyle = '#381316';
  pen.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 36; i++) {
    const y = (i / 36) * 512;
    const g = pen.createLinearGradient(0, y, 0, y + 18);
    g.addColorStop(0, 'rgba(92, 26, 28, 0.35)');
    g.addColorStop(0.5, 'rgba(130, 38, 32, 0.18)');
    g.addColorStop(1, 'rgba(28, 8, 10, 0.35)');
    pen.fillStyle = g;
    pen.beginPath();
    pen.moveTo(0, y);
    pen.bezierCurveTo(170, y + Math.sin(i) * 14, 340, y - Math.cos(i) * 14, 512, y);
    pen.lineTo(512, y + 18);
    pen.lineTo(0, y + 18);
    pen.closePath();
    pen.fill();
  }
  for (let i = 0; i < 900; i++) {
    pen.fillStyle = rand() > 0.5 ? 'rgba(220,90,70,0.12)' : 'rgba(20,4,6,0.22)';
    pen.fillRect(rand() * 512, rand() * 512, 2 + rand() * 3, 2);
  }
  const penaltyFloorAlbedo = finish(new THREE.CanvasTexture(penC), true, 10, 10);

  // --- Soft Contact Shadow ---
  const [csC, cs] = makeCanvas(128, 128);
  const csg = cs.createRadialGradient(64, 64, 8, 64, 64, 58);
  csg.addColorStop(0, 'rgba(2, 4, 10, 0.72)');
  csg.addColorStop(0.55, 'rgba(2, 4, 10, 0.34)');
  csg.addColorStop(1, 'rgba(2, 4, 10, 0)');
  cs.fillStyle = csg;
  cs.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(csC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  all.push(contactShadow);

  // --- Portal Vortex ---
  const [ptC, pt] = makeCanvas(256, 256);
  const ptg = pt.createRadialGradient(128, 128, 8, 128, 128, 122);
  ptg.addColorStop(0, 'rgba(224, 242, 254, 0.98)');
  ptg.addColorStop(0.28, 'rgba(56, 189, 248, 0.9)');
  ptg.addColorStop(0.62, 'rgba(30, 64, 175, 0.55)');
  ptg.addColorStop(0.88, 'rgba(15, 23, 42, 0.15)');
  ptg.addColorStop(1, 'rgba(15, 23, 42, 0)');
  pt.fillStyle = ptg;
  pt.fillRect(0, 0, 256, 256);
  pt.strokeStyle = 'rgba(186, 230, 253, 0.65)';
  pt.lineWidth = 3;
  for (let arm = 0; arm < 5; arm++) {
    pt.beginPath();
    const startA = (arm / 5) * Math.PI * 2;
    for (let t = 0; t < 40; t++) {
      const r = 10 + t * 2.5;
      const a = startA + t * 0.14;
      const px = 128 + Math.cos(a) * r;
      const py = 128 + Math.sin(a) * r;
      if (t === 0) pt.moveTo(px, py);
      else pt.lineTo(px, py);
    }
    pt.stroke();
  }
  const portalTexture = new THREE.CanvasTexture(ptC);
  portalTexture.colorSpace = THREE.SRGBColorSpace;
  all.push(portalTexture);

  // --- Floor Ritual Sigil (Boss Arena) ---
  const [sgC, sg] = makeCanvas(512, 512);
  sg.clearRect(0, 0, 512, 512);
  sg.translate(256, 256);
  sg.strokeStyle = 'rgba(56, 189, 248, 0.42)';
  sg.lineWidth = 4;
  sg.beginPath();
  sg.arc(0, 0, 226, 0, Math.PI * 2);
  sg.stroke();
  sg.lineWidth = 2;
  sg.beginPath();
  sg.arc(0, 0, 194, 0, Math.PI * 2);
  sg.stroke();
  sg.beginPath();
  sg.arc(0, 0, 108, 0, Math.PI * 2);
  sg.stroke();
  // 8-point star
  sg.strokeStyle = 'rgba(129, 140, 248, 0.35)';
  for (let k = 0; k < 2; k++) {
    sg.beginPath();
    for (let i = 0; i <= 4; i++) {
      const a = k * (Math.PI / 4) + i * (Math.PI / 2);
      const px = Math.cos(a) * 194;
      const py = Math.sin(a) * 194;
      if (i === 0) sg.moveTo(px, py);
      else sg.lineTo(px, py);
    }
    sg.stroke();
  }
  // Tick marks
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    sg.beginPath();
    sg.moveTo(Math.cos(a) * 198, Math.sin(a) * 198);
    sg.lineTo(Math.cos(a) * 222, Math.sin(a) * 222);
    sg.stroke();
  }
  const sigilTexture = new THREE.CanvasTexture(sgC);
  sigilTexture.colorSpace = THREE.SRGBColorSpace;
  all.push(sigilTexture);

  // --- Ember / Particle Sprite ---
  const [emC, em] = makeCanvas(64, 64);
  const emg = em.createRadialGradient(32, 32, 2, 32, 32, 30);
  emg.addColorStop(0, 'rgba(255, 255, 255, 1)');
  emg.addColorStop(0.4, 'rgba(255, 255, 255, 0.65)');
  emg.addColorStop(1, 'rgba(255, 255, 255, 0)');
  em.fillStyle = emg;
  em.fillRect(0, 0, 64, 64);
  const emberTexture = new THREE.CanvasTexture(emC);
  emberTexture.colorSpace = THREE.SRGBColorSpace;
  all.push(emberTexture);

  return {
    floorAlbedo,
    floorBump,
    floorRoughness,
    wallAlbedo,
    wallBump,
    pillarAlbedo,
    contactShadow,
    portalTexture,
    sigilTexture,
    penaltyFloorAlbedo,
    emberTexture,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
