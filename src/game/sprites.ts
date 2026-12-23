import * as THREE from 'three';

function createTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Helper for crisp crescent slash smear
function drawSlashArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startAngle: number,
  endAngle: number,
  colorA: string,
  colorB: string
): void {
  ctx.save();
  const grad = ctx.createRadialGradient(cx, cy, rInner, cx, cy, rOuter);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.55, colorA);
  grad.addColorStop(0.88, colorB);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter, startAngle, endAngle, false);
  ctx.arc(cx, cy, rInner, endAngle, startAngle, true);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export type HunterPose = 'idle' | 'run1' | 'run2' | 'atk1' | 'atk2' | 'atk3' | 'dodge' | 'skill' | 'hurt';
export type EnemyPose = 'idle' | 'walk' | 'windup' | 'attack' | 'hurt';
export type BossPose = 'idle' | 'walk' | 'windupCleave' | 'cleave' | 'windupSlam' | 'slam' | 'charge' | 'kneel' | 'hurt';
export type EnemyKind = 'goblin' | 'sentinel' | 'acolyte' | 'centipede';

export interface SpriteLibrary {
  hunter: Record<HunterPose, THREE.CanvasTexture>;
  enemies: Record<EnemyKind, Record<EnemyPose, THREE.CanvasTexture>>;
  boss: Record<BossPose, THREE.CanvasTexture>;
  shadows: {
    vaelgor: Record<'idle' | 'attack', THREE.CanvasTexture>;
    vanguard: Record<'idle' | 'attack', THREE.CanvasTexture>;
    arcanist: Record<'idle' | 'attack', THREE.CanvasTexture>;
  };
  dispose: () => void;
}

// =========================================================================
// HUNTER: Kael Vance — sleek dark trenchcoat, dual glowing daggers, icy blue eyes
// =========================================================================
function drawHunter(pose: HunterPose): THREE.CanvasTexture {
  return createTex(256, 256, (ctx) => {
    const lean =
      pose === 'run1' || pose === 'run2'
        ? 0.22
        : pose === 'atk1'
          ? 0.24
          : pose === 'atk2'
            ? -0.08
            : pose === 'atk3'
              ? 0.34
              : pose === 'skill'
                ? 0.44
                : pose === 'dodge'
                  ? 0.52
                  : pose === 'hurt'
                    ? -0.25
                    : 0;

    const bob =
      pose === 'run1'
        ? -6
        : pose === 'run2'
          ? 4
          : pose === 'dodge'
            ? 24
            : pose === 'atk3'
              ? 6
              : 0;

    ctx.save();
    ctx.translate(124, 224 + bob);

    // Shadow aura behind hunter during dodge / skill
    if (pose === 'dodge' || pose === 'skill') {
      const aura = ctx.createRadialGradient(-24, -75, 10, -24, -75, 95);
      aura.addColorStop(0, 'rgba(56, 189, 248, 0.55)');
      aura.addColorStop(0.5, 'rgba(79, 70, 229, 0.32)');
      aura.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(-24, -75, 95, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.rotate(lean);

    // Flowing dark coat tail (behind legs)
    ctx.fillStyle = '#0a0f1d';
    ctx.strokeStyle = pose === 'skill' ? '#38bdf8' : '#1e293b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, -96);
    const tailSwing =
      pose === 'run1' || pose === 'skill' || pose === 'dodge'
        ? -58
        : pose === 'run2' || pose === 'atk1'
          ? -38
          : -24;
    ctx.quadraticCurveTo(tailSwing, -48, tailSwing - 14, -8);
    ctx.lineTo(-4, -18);
    ctx.quadraticCurveTo(-12, -52, 8, -90);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Back leg
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    if (pose === 'run1' || pose === 'atk1' || pose === 'atk3') {
      ctx.moveTo(-10, -72);
      ctx.lineTo(-34, -26);
      ctx.lineTo(-40, 0);
      ctx.lineTo(-22, 0);
      ctx.lineTo(-14, -24);
      ctx.lineTo(4, -68);
    } else if (pose === 'run2') {
      ctx.moveTo(-8, -72);
      ctx.lineTo(14, -26);
      ctx.lineTo(24, -2);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, -28);
      ctx.lineTo(-14, -68);
    } else {
      ctx.moveTo(-14, -72);
      ctx.lineTo(-24, -4);
      ctx.lineTo(-4, -4);
      ctx.lineTo(-2, -68);
    }
    ctx.closePath();
    ctx.fill();

    // Front leg
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    if (pose === 'run1' || pose === 'atk3' || pose === 'skill') {
      ctx.moveTo(4, -72);
      ctx.lineTo(28, -28);
      ctx.lineTo(36, 0);
      ctx.lineTo(18, 0);
      ctx.lineTo(8, -24);
      ctx.lineTo(-6, -68);
    } else if (pose === 'run2') {
      ctx.moveTo(-2, -72);
      ctx.lineTo(-26, -28);
      ctx.lineTo(-34, -2);
      ctx.lineTo(-16, 0);
      ctx.lineTo(-6, -24);
      ctx.lineTo(10, -68);
    } else {
      ctx.moveTo(2, -72);
      ctx.lineTo(16, -2);
      ctx.lineTo(34, -2);
      ctx.lineTo(16, -68);
    }
    ctx.closePath();
    ctx.fill();

    // Torso (slim athletic hunter armor / jacket)
    const torsoGrad = ctx.createLinearGradient(-22, -135, 24, -65);
    torsoGrad.addColorStop(0, '#0f172a');
    torsoGrad.addColorStop(0.6, '#1e293b');
    torsoGrad.addColorStop(1, '#090d16');
    ctx.fillStyle = torsoGrad;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-20, -134);
    ctx.lineTo(22, -132);
    ctx.lineTo(16, -68);
    ctx.lineTo(-16, -68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // High collar + cyan System seam on shoulder
    ctx.fillStyle = '#0c1425';
    ctx.beginPath();
    ctx.moveTo(-22, -130);
    ctx.lineTo(-16, -148);
    ctx.lineTo(18, -144);
    ctx.lineTo(20, -126);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = pose === 'hurt' ? '#ef4444' : '#38bdf8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-12, -128);
    ctx.lineTo(18, -126);
    ctx.stroke();

    // Subtle chest strap
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-14, -130);
    ctx.lineTo(14, -74);
    ctx.stroke();

    // Head
    ctx.fillStyle = '#e8d5c8';
    ctx.beginPath();
    ctx.arc(4, -158, 17, 0, Math.PI * 2);
    ctx.fill();

    // Sharp dark hair silhouette
    ctx.fillStyle = '#080c17';
    ctx.beginPath();
    ctx.moveTo(-16, -154);
    ctx.lineTo(-22, -172);
    ctx.lineTo(-6, -184);
    ctx.lineTo(10, -182);
    ctx.lineTo(26, -170);
    ctx.lineTo(16, -158);
    ctx.lineTo(22, -148);
    ctx.lineTo(12, -158);
    ctx.lineTo(2, -162);
    ctx.lineTo(-8, -148);
    ctx.closePath();
    ctx.fill();

    // Rim highlight on hair
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-16, -172);
    ctx.lineTo(-2, -182);
    ctx.lineTo(14, -178);
    ctx.stroke();

    // Glowing Awakener eyes
    ctx.fillStyle = '#7dd3fc';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.ellipse(12, -157, 4.5, 2.1, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Back dagger arm
    const drawDagger = (ox: number, oy: number, angle: number, glow: string, len = 54) => {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(angle);
      // Grip
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-10, -4, 14, 8);
      // Guard
      ctx.fillStyle = '#64748b';
      ctx.fillRect(2, -9, 5, 18);
      // Curved cyan-edged blade
      ctx.fillStyle = '#e0f2fe';
      ctx.shadowColor = glow;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(7, -5);
      ctx.quadraticCurveTo(len * 0.65, -8, len, 0);
      ctx.quadraticCurveTo(len * 0.62, 7, 7, 5);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();
    };

    if (pose === 'atk1') {
      drawDagger(16, -116, -0.18, '#38bdf8', 62);
      drawDagger(-16, -112, 2.4, '#818cf8', 48);
    } else if (pose === 'atk2') {
      drawDagger(14, -118, -1.15, '#38bdf8', 64);
      drawDagger(-10, -112, 0.25, '#a855f7', 58);
    } else if (pose === 'atk3') {
      drawDagger(22, -116, 0.05, '#38bdf8', 72);
      drawDagger(20, -108, -0.25, '#818cf8', 68);
    } else if (pose === 'skill') {
      drawDagger(26, -120, -0.04, '#38bdf8', 82);
      drawDagger(20, -108, 0.12, '#818cf8', 74);
    } else {
      drawDagger(-12, -108, 2.1, '#38bdf8', 48);
      drawDagger(14, -108, 0.65, '#38bdf8', 52);
    }

    // Front arm
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(10, -126);
    if (pose === 'atk1' || pose === 'atk3' || pose === 'skill') {
      ctx.lineTo(30, -118);
    } else if (pose === 'atk2') {
      ctx.lineTo(22, -138);
    } else {
      ctx.lineTo(18, -106);
    }
    ctx.stroke();

    ctx.restore();

    // High-impact crescent smear overlays in canvas space!
    if (pose === 'atk1') {
      drawSlashArc(ctx, 118, 128, 118, 66, -1.35, 0.72, 'rgba(56,189,248,0.68)', 'rgba(224,242,254,0.95)');
    } else if (pose === 'atk2') {
      drawSlashArc(ctx, 126, 118, 122, 62, -2.3, 0.4, 'rgba(129,140,248,0.72)', 'rgba(224,242,254,0.95)');
    } else if (pose === 'atk3') {
      drawSlashArc(ctx, 116, 126, 132, 58, -1.6, 1.05, 'rgba(56,189,248,0.85)', 'rgba(255,255,255,1)');
      drawSlashArc(ctx, 124, 132, 112, 74, -0.7, 1.3, 'rgba(129,140,248,0.72)', 'rgba(186,230,253,0.92)');
    } else if (pose === 'skill') {
      // Piercing phantom lance streak
      const lg = ctx.createLinearGradient(50, 124, 250, 124);
      lg.addColorStop(0, 'rgba(56,189,248,0)');
      lg.addColorStop(0.35, 'rgba(56,189,248,0.85)');
      lg.addColorStop(0.85, 'rgba(255,255,255,0.98)');
      lg.addColorStop(1, 'rgba(129,140,248,0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(46, 126);
      ctx.lineTo(156, 86);
      ctx.lineTo(254, 120);
      ctx.lineTo(156, 154);
      ctx.closePath();
      ctx.fill();
    }
  });
}

// =========================================================================
// ENEMY 1: Ash Goblin
// =========================================================================
function drawGoblin(pose: EnemyPose): THREE.CanvasTexture {
  return createTex(192, 192, (ctx) => {
    ctx.save();
    ctx.translate(96, 174);
    const lean = pose === 'windup' ? -0.22 : pose === 'attack' ? 0.38 : pose === 'hurt' ? -0.32 : 0.14;
    ctx.rotate(lean);

    // Legs
    ctx.strokeStyle = '#3f4940';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    const step = pose === 'walk' ? 14 : 0;
    ctx.beginPath();
    ctx.moveTo(-10, -40);
    ctx.lineTo(-14 - step, -4);
    ctx.moveTo(10, -40);
    ctx.lineTo(14 + step, -4);
    ctx.stroke();

    // Hunched body + ragged cloth
    ctx.fillStyle = '#48594a';
    ctx.strokeStyle = '#141a15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(2, -62, 24, 28, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Loincloth
    ctx.fillStyle = '#5c4033';
    ctx.beginPath();
    ctx.moveTo(-18, -48);
    ctx.lineTo(22, -48);
    ctx.lineTo(16, -24);
    ctx.lineTo(-2, -32);
    ctx.lineTo(-18, -24);
    ctx.closePath();
    ctx.fill();

    // Pointed-ear head
    ctx.fillStyle = '#596e5b';
    ctx.beginPath();
    ctx.moveTo(-22, -88);
    ctx.lineTo(-42, -104);
    ctx.lineTo(-14, -102);
    ctx.arc(8, -94, 20, Math.PI * 1.1, Math.PI * 2.2);
    ctx.lineTo(-8, -76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing amber eye
    ctx.fillStyle = pose === 'windup' ? '#ef4444' : '#f59e0b';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.ellipse(18, -94, 5, 3, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Jagged bone cleaver
    ctx.save();
    ctx.translate(16, -68);
    ctx.rotate(pose === 'windup' ? -1.45 : pose === 'attack' ? 0.25 : 0.45);
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(42, -9);
    ctx.lineTo(50, 2);
    ctx.lineTo(12, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    if (pose === 'attack') {
      drawSlashArc(ctx, 102, 108, 78, 42, -1.1, 0.7, 'rgba(245,158,11,0.55)', 'rgba(254,243,199,0.88)');
    }
    if (pose === 'windup') {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(112, 62, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

// =========================================================================
// ENEMY 2: Crypt Sentinel (Armored Skeleton Halberdier)
// =========================================================================
function drawSentinel(pose: EnemyPose): THREE.CanvasTexture {
  return createTex(224, 224, (ctx) => {
    ctx.save();
    ctx.translate(110, 206);
    const lean = pose === 'windup' ? -0.18 : pose === 'attack' ? 0.3 : pose === 'hurt' ? -0.24 : 0;
    ctx.rotate(lean);

    // Armored greaves
    const step = pose === 'walk' ? 12 : 0;
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    ctx.fillRect(-20 - step * 0.5, -60, 14, 58);
    ctx.fillRect(6 + step * 0.5, -60, 14, 58);

    // Tattered royal crimson cape
    ctx.fillStyle = '#4c1d24';
    ctx.beginPath();
    ctx.moveTo(-24, -126);
    ctx.lineTo(-48, -28);
    ctx.lineTo(-14, -40);
    ctx.lineTo(0, -118);
    ctx.closePath();
    ctx.fill();

    // Ribbed steel breastplate
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(-26, -128);
    ctx.lineTo(26, -128);
    ctx.lineTo(18, -62);
    ctx.lineTo(-18, -62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pauldrons
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(-24, -120, 15, 0, Math.PI * 2);
    ctx.arc(24, -120, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Skull helm
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(4, -148, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-6, -154, 24, 10);
    // Glowing eye slit
    ctx.fillStyle = pose === 'windup' ? '#ef4444' : '#38bdf8';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 12;
    ctx.fillRect(6, -151, 10, 4);
    ctx.shadowBlur = 0;

    // Halberd
    ctx.save();
    ctx.translate(18, -110);
    ctx.rotate(pose === 'windup' ? -1.25 : pose === 'attack' ? 0.55 : -0.18);
    ctx.fillStyle = '#475569';
    ctx.fillRect(-4, -95, 8, 140);
    // Axe head
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(4, -82);
    ctx.lineTo(36, -98);
    ctx.lineTo(40, -56);
    ctx.lineTo(4, -64);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Spear tip
    ctx.beginPath();
    ctx.moveTo(-5, -92);
    ctx.lineTo(0, -124);
    ctx.lineTo(5, -92);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
    if (pose === 'attack') {
      drawSlashArc(ctx, 118, 118, 98, 52, -1.25, 0.8, 'rgba(239,68,68,0.62)', 'rgba(254,226,226,0.92)');
    }
  });
}

// =========================================================================
// ENEMY 3: Void Acolyte (Floating Hooded Caster)
// =========================================================================
function drawAcolyte(pose: EnemyPose): THREE.CanvasTexture {
  return createTex(192, 224, (ctx) => {
    const hover = pose === 'walk' ? -8 : pose === 'windup' ? -14 : 0;
    ctx.save();
    ctx.translate(96, 200 + hover);

    // Floating robe silhouette
    const rg = ctx.createLinearGradient(0, -145, 0, -12);
    rg.addColorStop(0, '#1e1b4b');
    rg.addColorStop(0.65, '#312e81');
    rg.addColorStop(1, 'rgba(15, 23, 42, 0.2)');
    ctx.fillStyle = rg;
    ctx.strokeStyle = pose === 'windup' ? '#c084fc' : '#6366f1';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-18, -138);
    ctx.lineTo(20, -138);
    ctx.lineTo(34, -22);
    ctx.lineTo(14, -36);
    ctx.lineTo(0, -12);
    ctx.lineTo(-18, -38);
    ctx.lineTo(-34, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pointed hood
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-22, -130);
    ctx.lineTo(-4, -180);
    ctx.lineTo(24, -142);
    ctx.lineTo(16, -126);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Twin void eyes
    ctx.fillStyle = '#e879f9';
    ctx.shadowColor = '#c084fc';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(8, -144, 3.8, 0, Math.PI * 2);
    ctx.arc(17, -144, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Staff + glowing crystal
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(28, -26);
    ctx.lineTo(pose === 'attack' ? 50 : 38, -146);
    ctx.stroke();

    const orbX = pose === 'attack' ? 51 : 39;
    const orbY = -156;
    const orbR = pose === 'windup' ? 17 : pose === 'attack' ? 22 : 11;
    const og = ctx.createRadialGradient(orbX, orbY, 2, orbX, orbY, orbR);
    og.addColorStop(0, '#fae8ff');
    og.addColorStop(0.5, '#c084fc');
    og.addColorStop(1, 'rgba(139,92,246,0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbR, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  });
}

// =========================================================================
// ENEMY 4: Penalty Zone Centipede Horror
// =========================================================================
function drawCentipede(pose: EnemyPose): THREE.CanvasTexture {
  return createTex(224, 192, (ctx) => {
    ctx.save();
    ctx.translate(106, 174);
    const lean = pose === 'windup' ? -0.18 : pose === 'attack' ? 0.34 : 0;
    ctx.rotate(lean);

    // Chitin segments curving upward
    const segs = [
      { x: -58, y: -18, r: 16 },
      { x: -34, y: -24, r: 19 },
      { x: -10, y: -42, r: 21 },
      { x: 6, y: -70, r: 22 },
      { x: 18, y: -102, r: 21 },
    ];
    segs.forEach((s, i) => {
      // Scythe legs
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 4;
      const sway = pose === 'walk' ? Math.sin(i * 1.4) * 8 : 0;
      ctx.beginPath();
      ctx.moveTo(s.x - 4, s.y);
      ctx.lineTo(s.x - 24, s.y + 18 + sway);
      ctx.moveTo(s.x + 12, s.y);
      ctx.lineTo(s.x + 30, s.y + 16 - sway);
      ctx.stroke();

      const cg = ctx.createRadialGradient(s.x - 5, s.y - 6, 4, s.x, s.y, s.r);
      cg.addColorStop(0, '#dc2626');
      cg.addColorStop(0.65, '#7f1d1d');
      cg.addColorStop(1, '#26080b');
      ctx.fillStyle = cg;
      ctx.strokeStyle = '#190507';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Mandibles
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(32, -104);
    ctx.quadraticCurveTo(60, -118, 66, -86);
    ctx.moveTo(30, -92);
    ctx.quadraticCurveTo(56, -82, 60, -68);
    ctx.stroke();

    // Glowing yellow eyes
    ctx.fillStyle = '#fbbf24';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(26, -108, 4.5, 0, Math.PI * 2);
    ctx.arc(16, -114, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();
  });
}

// =========================================================================
// BOSS: Vaelgor, the Ashen Warden (and reusable for Shadow Vaelgor!)
// =========================================================================
function drawVaelgor(pose: BossPose | 'shadowIdle' | 'shadowAttack', isShadow = false): THREE.CanvasTexture {
  return createTex(384, 384, (ctx) => {
    const isKneel = pose === 'kneel';
    const baseColor = isShadow ? '#060814' : '#1e2230';
    const midColor = isShadow ? '#0f172a' : '#334155';
    const rimColor = isShadow ? '#38bdf8' : pose === 'windupCleave' || pose === 'windupSlam' || pose === 'charge' ? '#ef4444' : '#f59e0b';
    const eyeColor = isShadow ? '#38bdf8' : '#ef4444';
    const capeColor = isShadow ? '#1e1b4b' : '#7f1d1d';
    const bladeGlow = isShadow ? '#818cf8' : '#ef4444';

    // Shadow aura behind extracted shadow knight
    if (isShadow) {
      const aura = ctx.createRadialGradient(192, 200, 30, 192, 200, 165);
      aura.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
      aura.addColorStop(0.5, 'rgba(79, 70, 229, 0.34)');
      aura.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(192, 200, 165, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    const drop = isKneel ? 56 : pose === 'slam' ? 28 : 0;
    ctx.translate(186, 356 + drop);

    const lean =
      pose === 'windupCleave'
        ? -0.2
        : pose === 'cleave'
          ? 0.3
          : pose === 'charge'
            ? 0.38
            : pose === 'hurt'
              ? -0.15
              : pose === 'shadowAttack'
                ? 0.28
                : 0;
    ctx.rotate(lean);

    // Sweeping grand crimson / shadow mantle
    ctx.fillStyle = capeColor;
    ctx.strokeStyle = isShadow ? '#38bdf8' : '#450a0a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-42, -238);
    ctx.quadraticCurveTo(-118, -148, -124, -18);
    ctx.lineTo(-42, -32);
    ctx.lineTo(-10, -210);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Heavy armored legs
    ctx.fillStyle = baseColor;
    ctx.strokeStyle = isShadow ? '#6366f1' : '#090d16';
    ctx.lineWidth = 4;
    if (isKneel) {
      ctx.fillRect(-38, -88, 30, 52);
      ctx.fillRect(10, -68, 36, 48);
    } else {
      const st = pose === 'walk' ? 14 : 0;
      ctx.fillRect(-38 - st, -108, 28, 104);
      ctx.fillRect(10 + st, -108, 28, 104);
    }

    // Colossal breastplate
    const bg = ctx.createLinearGradient(-56, -246, 56, -100);
    bg.addColorStop(0, baseColor);
    bg.addColorStop(0.5, midColor);
    bg.addColorStop(1, '#080b14');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(-58, -242);
    ctx.lineTo(58, -242);
    ctx.lineTo(40, -104);
    ctx.lineTo(-40, -104);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Chest emblem / core slit
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-18, -214);
    ctx.lineTo(0, -172);
    ctx.lineTo(18, -214);
    ctx.stroke();

    // Spiked Pauldrons
    [-64, 64].forEach((px, i) => {
      ctx.fillStyle = midColor;
      ctx.beginPath();
      ctx.arc(px, -228, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = rimColor;
      ctx.beginPath();
      ctx.moveTo(px + (i === 0 ? -18 : 18), -252);
      ctx.lineTo(px + (i === 0 ? -42 : 42), -292);
      ctx.lineTo(px, -258);
      ctx.closePath();
      ctx.fill();
    });

    // Horned Crowned Helmet
    ctx.fillStyle = baseColor;
    ctx.beginPath();
    ctx.moveTo(-26, -244);
    ctx.lineTo(-30, -296);
    ctx.lineTo(0, -314);
    ctx.lineTo(30, -296);
    ctx.lineTo(26, -244);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tall Knight Plume (iconic visual read!)
    ctx.fillStyle = isShadow ? '#38bdf8' : '#b91c1c';
    ctx.beginPath();
    ctx.moveTo(0, -312);
    ctx.quadraticCurveTo(-56, -346, -86, -280);
    ctx.quadraticCurveTo(-36, -298, -10, -294);
    ctx.closePath();
    ctx.fill();

    // Visor slit + glowing gaze
    ctx.fillStyle = '#020617';
    ctx.fillRect(-14, -282, 42, 14);
    ctx.fillStyle = eyeColor;
    ctx.shadowColor = eyeColor;
    ctx.shadowBlur = 18;
    ctx.fillRect(4, -278, 22, 6);
    ctx.shadowBlur = 0;

    // Colossal Greatsword
    ctx.save();
    ctx.translate(44, -210);
    const swordAngle =
      pose === 'windupCleave'
        ? -2.15
        : pose === 'cleave' || pose === 'shadowAttack'
          ? 0.65
          : pose === 'windupSlam'
            ? -1.55
            : pose === 'slam'
              ? 1.18
              : pose === 'charge'
                ? 0.1
                : pose === 'kneel'
                  ? 1.38
                  : -0.35;
    ctx.rotate(swordAngle);
    // Guard
    ctx.fillStyle = '#475569';
    ctx.fillRect(-12, -26, 22, 52);
    // Wide obsidian greatsword blade
    ctx.fillStyle = isShadow ? '#0f172a' : '#1e293b';
    ctx.strokeStyle = bladeGlow;
    ctx.lineWidth = 4;
    ctx.shadowColor = bladeGlow;
    ctx.shadowBlur = isShadow ? 18 : 12;
    ctx.beginPath();
    ctx.moveTo(10, -16);
    ctx.lineTo(176, -12);
    ctx.lineTo(206, 0);
    ctx.lineTo(176, 12);
    ctx.lineTo(10, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();

    ctx.restore();

    // Massive slash arc on cleave / shadow attack
    if (pose === 'cleave') {
      drawSlashArc(ctx, 180, 198, 178, 96, -1.5, 0.85, 'rgba(239,68,68,0.75)', 'rgba(254,226,226,0.95)');
    } else if (pose === 'shadowAttack') {
      drawSlashArc(ctx, 180, 198, 174, 96, -1.5, 0.85, 'rgba(56,189,248,0.78)', 'rgba(199,210,254,0.98)');
    }
  });
}

// Shadow Vanguard (extracted D-Rank Sentinel)
function drawShadowVanguard(attack: boolean): THREE.CanvasTexture {
  return createTex(224, 224, (ctx) => {
    const aura = ctx.createRadialGradient(112, 120, 18, 112, 120, 92);
    aura.addColorStop(0, 'rgba(56,189,248,0.36)');
    aura.addColorStop(0.6, 'rgba(99,102,241,0.28)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(112, 120, 92, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(110, 206);
    ctx.rotate(attack ? 0.28 : 0);
    ctx.fillStyle = '#050814';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.6;
    ctx.fillRect(-18, -60, 13, 56);
    ctx.fillRect(6, -60, 13, 56);
    ctx.beginPath();
    ctx.moveTo(-26, -128);
    ctx.lineTo(26, -128);
    ctx.lineTo(18, -62);
    ctx.lineTo(-18, -62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(4, -148, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 14;
    ctx.fillRect(6, -151, 10, 4);
    ctx.shadowBlur = 0;

    ctx.save();
    ctx.translate(16, -110);
    ctx.rotate(attack ? 0.65 : -0.18);
    ctx.fillStyle = '#1e1b4b';
    ctx.strokeStyle = '#818cf8';
    ctx.fillRect(-3, -96, 6, 134);
    ctx.beginPath();
    ctx.moveTo(3, -84);
    ctx.lineTo(38, -98);
    ctx.lineTo(40, -56);
    ctx.lineTo(3, -64);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    if (attack) {
      drawSlashArc(ctx, 118, 118, 96, 54, -1.25, 0.8, 'rgba(56,189,248,0.68)', 'rgba(224,242,254,0.92)');
    }
  });
}

// Shadow Arcanist (extracted C-Rank Caster)
function drawShadowArcanist(attack: boolean): THREE.CanvasTexture {
  return createTex(192, 224, (ctx) => {
    const aura = ctx.createRadialGradient(96, 116, 14, 96, 116, 86);
    aura.addColorStop(0, 'rgba(129,140,248,0.4)');
    aura.addColorStop(0.6, 'rgba(56,189,248,0.2)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(96, 116, 86, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(96, 200);
    ctx.fillStyle = '#050814';
    ctx.strokeStyle = '#818cf8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-18, -138);
    ctx.lineTo(20, -138);
    ctx.lineTo(32, -22);
    ctx.lineTo(0, -12);
    ctx.lineTo(-32, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-22, -130);
    ctx.lineTo(-2, -178);
    ctx.lineTo(22, -142);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(10, -144, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(38, -148, attack ? 18 : 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

export function createSpriteLibrary(): SpriteLibrary {
  const hunter: Record<HunterPose, THREE.CanvasTexture> = {
    idle: drawHunter('idle'),
    run1: drawHunter('run1'),
    run2: drawHunter('run2'),
    atk1: drawHunter('atk1'),
    atk2: drawHunter('atk2'),
    atk3: drawHunter('atk3'),
    dodge: drawHunter('dodge'),
    skill: drawHunter('skill'),
    hurt: drawHunter('hurt'),
  };

  const makeEnemySet = (fn: (p: EnemyPose) => THREE.CanvasTexture): Record<EnemyPose, THREE.CanvasTexture> => ({
    idle: fn('idle'),
    walk: fn('walk'),
    windup: fn('windup'),
    attack: fn('attack'),
    hurt: fn('hurt'),
  });

  const enemies: Record<EnemyKind, Record<EnemyPose, THREE.CanvasTexture>> = {
    goblin: makeEnemySet(drawGoblin),
    sentinel: makeEnemySet(drawSentinel),
    acolyte: makeEnemySet(drawAcolyte),
    centipede: makeEnemySet(drawCentipede),
  };

  const boss: Record<BossPose, THREE.CanvasTexture> = {
    idle: drawVaelgor('idle'),
    walk: drawVaelgor('walk'),
    windupCleave: drawVaelgor('windupCleave'),
    cleave: drawVaelgor('cleave'),
    windupSlam: drawVaelgor('windupSlam'),
    slam: drawVaelgor('slam'),
    charge: drawVaelgor('charge'),
    kneel: drawVaelgor('kneel'),
    hurt: drawVaelgor('hurt'),
  };

  const shadows = {
    vaelgor: {
      idle: drawVaelgor('shadowIdle', true),
      attack: drawVaelgor('shadowAttack', true),
    },
    vanguard: {
      idle: drawShadowVanguard(false),
      attack: drawShadowVanguard(true),
    },
    arcanist: {
      idle: drawShadowArcanist(false),
      attack: drawShadowArcanist(true),
    },
  };

  return {
    hunter,
    enemies,
    boss,
    shadows,
    dispose: () => {
      Object.values(hunter).forEach((t) => t.dispose());
      Object.values(enemies).forEach((set) => Object.values(set).forEach((t) => t.dispose()));
      Object.values(boss).forEach((t) => t.dispose());
      Object.values(shadows).forEach((set) => {
        set.idle.dispose();
        set.attack.dispose();
      });
    },
  };
}
