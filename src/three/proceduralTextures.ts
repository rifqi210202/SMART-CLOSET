import * as THREE from 'three';
import { getDisplayTemperatureText, SEAT_TEMPS_C } from '../logic/smartClosetState';
import type { SmartClosetState, WallRemoteButtonId } from '../types/smartCloset';

export interface LedDisplayCanvasBundle {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  update: (state: SmartClosetState) => void;
}

/**
 * Dynamic Digital LED Display mounted flush under the glossy white rear top deck.
 * Matches the crisp white hidden-until-lit 7-segment display in the reference mockup.
 */
export function createLedDisplayBundle(maxAnisotropy: number): LedDisplayCanvasBundle {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  function drawSevenSegmentDigit(
    x: number,
    y: number,
    w: number,
    h: number,
    char: string,
    color: string,
  ) {
    const t = Math.max(5, w * 0.16);
    const halfH = h / 2;
    const map: Record<string, number[]> = {
      '0': [1, 1, 1, 1, 1, 1, 0],
      '1': [0, 1, 1, 0, 0, 0, 0],
      '2': [1, 1, 0, 1, 1, 0, 1],
      '3': [1, 1, 1, 1, 0, 0, 1],
      '4': [0, 1, 1, 0, 0, 1, 1],
      '5': [1, 0, 1, 1, 0, 1, 1],
      '6': [1, 0, 1, 1, 1, 1, 1],
      '7': [1, 1, 1, 0, 0, 0, 0],
      '8': [1, 1, 1, 1, 1, 1, 1],
      '9': [1, 1, 1, 1, 0, 1, 1],
      F: [1, 0, 0, 0, 1, 1, 1],
      L: [0, 0, 0, 1, 1, 1, 0],
      '-': [0, 0, 0, 0, 0, 0, 1],
    };
    const segs = map[char] ?? [0, 0, 0, 0, 0, 0, 0];

    const drawH = (sx: number, sy: number, active: boolean) => {
      ctx.fillStyle = active ? color : 'rgba(203, 213, 225, 0.22)';
      ctx.beginPath();
      ctx.roundRect(sx + t * 0.6, sy, w - t * 1.2, t, t * 0.45);
      ctx.fill();
    };
    const drawV = (sx: number, sy: number, active: boolean) => {
      ctx.fillStyle = active ? color : 'rgba(203, 213, 225, 0.22)';
      ctx.beginPath();
      ctx.roundRect(sx, sy + t * 0.6, t, halfH - t * 1.1, t * 0.45);
      ctx.fill();
    };

    drawH(x, y, !!segs[0]); // top
    drawV(x + w - t, y, !!segs[1]); // top-right
    drawV(x + w - t, y + halfH, !!segs[2]); // bottom-right
    drawH(x, y + h - t, !!segs[3]); // bottom
    drawV(x, y + halfH, !!segs[4]); // bottom-left
    drawV(x, y, !!segs[5]); // top-left
    drawH(x, y + halfH - t * 0.5, !!segs[6]); // middle
  }

  function update(state: SmartClosetState) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle frosted translucent housing tint matching white porcelain top deck
    ctx.fillStyle = '#f6f7f9';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle recessed LED lens window sheen
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, 'rgba(226, 232, 240, 0.38)');
    grad.addColorStop(0.5, 'rgba(248, 250, 252, 0.12)');
    grad.addColorStop(1, 'rgba(226, 232, 240, 0.28)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(24, 24, 464, 208, 28);
    ctx.fill();

    const { mainValue, unit, subLabel } = getDisplayTemperatureText(state);

    // Determine crisp LED glow tint (white-blue for standard/bidet, warm amber for dryer/high seat heat)
    let digitColor = '#38bdf8';
    let glowColor = 'rgba(56, 189, 248, 0.55)';
    if (state.dryerActive) {
      digitColor = '#f97316';
      glowColor = 'rgba(249, 115, 22, 0.55)';
    } else if (state.flushActive) {
      digitColor = '#06b6d4';
      glowColor = 'rgba(6, 182, 212, 0.6)';
    } else if (state.seatTempLevel === 3) {
      digitColor = '#f59e0b';
      glowColor = 'rgba(245, 158, 11, 0.5)';
    } else {
      digitColor = '#0284c7';
      glowColor = 'rgba(14, 165, 233, 0.45)';
    }

    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 16;

    const padded = mainValue.padStart(2, ' ');
    drawSevenSegmentDigit(156, 62, 68, 124, padded[0], digitColor);
    drawSevenSegmentDigit(242, 62, 68, 124, padded[1], digitColor);

    // Unit (°C) top-right of numerals
    if (unit) {
      ctx.font = '700 32px "JetBrains Mono", monospace';
      ctx.fillStyle = digitColor;
      ctx.fillText(unit, 326, 94);
    }

    // Mode sub-label right side (AUTO / ECO / REAR / LADY / DRYER / FLUSH)
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = digitColor;
    ctx.fillText(subLabel, 326, 178);

    // Left status indicators (ECO, SEAT HEAT, BIDET, DRYER)
    ctx.shadowBlur = 6;
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = state.ecoMode ? '#10b981' : 'rgba(148, 163, 184, 0.45)';
    ctx.fillText('ECO', 56, 94);

    ctx.fillStyle = SEAT_TEMPS_C[state.seatTempLevel] > 0 ? '#f59e0b' : 'rgba(148, 163, 184, 0.45)';
    ctx.fillText('SEAT', 56, 134);

    ctx.fillStyle = state.bidetMode !== 'off' ? '#0284c7' : 'rgba(148, 163, 184, 0.45)';
    ctx.fillText('WASH', 56, 174);

    // Active water pressure / level dots bottom-right
    for (let i = 0; i < 3; i++) {
      const active =
        state.dryerActive
          ? i < state.dryerTempLevel
          : state.bidetMode !== 'off'
            ? i < state.waterPressure
            : i < state.seatTempLevel;
      ctx.fillStyle = active ? digitColor : 'rgba(148, 163, 184, 0.35)';
      ctx.beginPath();
      ctx.arc(334 + i * 22, 132, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    texture.needsUpdate = true;
  }

  return { canvas, texture, update };
}

/**
 * Embossed circular GB monogram logo seen on the lid front-center near the hinge seam.
 */
export function createGbLogoTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);

  // Outer double silver ring
  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(128, 128, 102, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(128, 128, 86, 0, Math.PI * 2);
  ctx.stroke();

  // Stylized geometric G / B monogram
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Vertical spine
  ctx.beginPath();
  ctx.moveTo(128, 56);
  ctx.lineTo(128, 200);
  ctx.stroke();

  // Left G curve
  ctx.beginPath();
  ctx.arc(118, 128, 52, Math.PI * 0.65, Math.PI * 1.45, false);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(92, 134);
  ctx.lineTo(124, 134);
  ctx.stroke();

  // Right B loops
  ctx.beginPath();
  ctx.arc(134, 98, 28, -Math.PI * 0.5, Math.PI * 0.5, false);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(134, 158, 30, -Math.PI * 0.5, Math.PI * 0.5, false);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Radial engraved icon plate around the Side Rotary Dial / Knob matching the close-up photo.
 */
export function createRotaryIconsTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;
  const arcR = 178;

  // Fine thin guide arc segments between icons
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3;
  const arcSegments: Array<[number, number]> = [
    [-2.05, -1.35],
    [-0.95, -0.35],
    [0.25, 0.85],
    [1.25, 1.85],
  ];
  for (const [a0, a1] of arcSegments) {
    ctx.beginPath();
    ctx.arc(cx, cy, arcR, a0 - Math.PI / 2, a1 - Math.PI / 2);
    ctx.stroke();
  }

  ctx.strokeStyle = '#475569';
  ctx.fillStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Helper to place icon at angle (0 = top, negative = left, positive = right)
  const atAngle = (deg: number, r = 188) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + Math.cos(rad) * r, y: cy + Math.sin(rad) * r };
  };

  // 0: Bottom-Left (-128 deg): Flush / Dual Droplet icon
  {
    const p = atAngle(-122, 184);
    ctx.beginPath();
    ctx.ellipse(p.x - 10, p.y, 9, 6, -0.3, 0, Math.PI * 2);
    ctx.ellipse(p.x + 11, p.y + 4, 9, 6, 0.3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 1: Top-Left (-64 deg): Rear Wash / Wave icon
  {
    const p = atAngle(-64, 188);
    ctx.beginPath();
    ctx.moveTo(p.x - 18, p.y - 6);
    ctx.quadraticCurveTo(p.x - 4, p.y + 12, p.x + 18, p.y - 2);
    ctx.moveTo(p.x - 14, p.y + 6);
    ctx.quadraticCurveTo(p.x, p.y + 20, p.x + 16, p.y + 8);
    ctx.stroke();
  }

  // 2: Top (0 deg): Seated Bidet Spray icon
  {
    const p = atAngle(0, 192);
    ctx.beginPath();
    ctx.moveTo(p.x + 4, p.y - 18);
    ctx.lineTo(p.x + 4, p.y + 2);
    ctx.lineTo(p.x - 10, p.y + 2);
    ctx.lineTo(p.x - 10, p.y + 16);
    ctx.stroke();
    // Spray dots
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(p.x + 2, p.y + 10 + i * 6, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3: Top-Right (+64 deg): Thermometer icon
  {
    const p = atAngle(64, 188);
    ctx.beginPath();
    ctx.roundRect(p.x - 6, p.y - 22, 12, 30, 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y + 12, 9, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(p.x + 10, p.y - 16 + i * 8);
      ctx.lineTo(p.x + 18, p.y - 16 + i * 8);
      ctx.stroke();
    }
  }

  // 4: Bottom-Right (+122 deg): Warm Air Dryer waves icon
  {
    const p = atAngle(120, 188);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(p.x - 18, p.y + i * 10);
      ctx.bezierCurveTo(p.x - 4, p.y + i * 10 - 8, p.x + 6, p.y + i * 10 + 8, p.x + 18, p.y + i * 10);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Brushed concentric metallic face texture for the Rotary Knob.
 */
export function createSpunMetalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const cx = 128;
  const cy = 128;

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);

  // Radial anisotropic sheen wedges
  for (let a = 0; a < 360; a += 2) {
    const rad = (a * Math.PI) / 180;
    const val = Math.floor(68 + 38 * Math.sin(rad * 2 + 0.4) + 12 * Math.sin(rad * 6));
    ctx.strokeStyle = `rgb(${val},${val + 4},${val + 10})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(rad) * 140, cy + Math.sin(rad) * 140);
    ctx.stroke();
  }

  // Fine concentric lathe rings
  for (let r = 8; r < 126; r += 3) {
    ctx.strokeStyle = r % 6 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Knurled diamond grip bump texture for the side wall of the Rotary Knob.
 */
export function createKnurledBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 64);

  const step = 8;
  for (let x = -64; x < 320; x += step) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 64, 64);
    ctx.stroke();

    ctx.strokeStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(x + 64, 0);
    ctx.lineTo(x, 64);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 1);
  return texture;
}

/**
 * Braided stainless steel hose weave texture for the Rear View plumbing assembly.
 */
export function createBraidedHoseTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, 0, 128, 128);

  const step = 16;
  for (let i = -128; i < 256; i += step) {
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();

    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(i + 8, 0);
    ctx.lineTo(i + 136, 128);
    ctx.stroke();

    ctx.strokeStyle = '#d1d5db';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(i + 128, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 14);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Individual crisp icon texture for each physical 3D button on the Wall Remote Control.
 */
export function createRemoteButtonTexture(
  buttonId: WallRemoteButtonId,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const isPill = buttonId === 'night_lid' || buttonId === 'temp';
  const canvas = document.createElement('canvas');
  canvas.width = isPill ? 256 : 192;
  canvas.height = isPill ? 96 : 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle recessed border ring
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  if (isPill) {
    ctx.beginPath();
    ctx.roundRect(6, 6, canvas.width - 12, canvas.height - 12, 42);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(96, 96, 86, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = '#334155';
  ctx.fillStyle = '#334155';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';

  if (buttonId === 'flush') {
    // Cyclone water wave icon
    ctx.beginPath();
    ctx.moveTo(58, 72);
    ctx.bezierCurveTo(78, 52, 114, 92, 134, 68);
    ctx.moveTo(64, 94);
    ctx.bezierCurveTo(84, 78, 110, 108, 128, 90);
    ctx.stroke();
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('FLUSH', 96, 144);
  } else if (buttonId === 'bidet') {
    // Seated figure + spray dots
    ctx.beginPath();
    ctx.arc(104, 48, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(104, 58);
    ctx.lineTo(104, 86);
    ctx.lineTo(80, 86);
    ctx.lineTo(80, 108);
    ctx.stroke();
    ctx.fillStyle = '#0284c7';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(98 + i * 6, 100 + i * 4, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#334155';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('BIDET', 96, 144);
  } else if (buttonId === 'massage') {
    // Dual wave + spray oscillation dots
    for (let row = 0; row < 3; row++) {
      const y = 64 + row * 14;
      ctx.beginPath();
      ctx.moveTo(56, y);
      ctx.quadraticCurveTo(72, y - 6, 88, y);
      ctx.stroke();
      for (let col = 0; col < 3; col++) {
        ctx.beginPath();
        ctx.arc(106 + col * 11, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('MASSAGE', 96, 144);
  } else if (buttonId === 'dryer') {
    // Warm air breeze swirls
    for (let row = 0; row < 3; row++) {
      const y = 62 + row * 16;
      ctx.beginPath();
      ctx.moveTo(60, y);
      ctx.bezierCurveTo(80, y - 9, 108, y + 9, 132, y - 2);
      ctx.stroke();
    }
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('DRYER', 96, 144);
  } else if (buttonId === 'stop') {
    // Clean circular stop / cycle icon
    ctx.beginPath();
    ctx.arc(96, 78, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillRect(86, 68, 20, 20);
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('STOP', 96, 144);
  } else if (buttonId === 'night_lid') {
    // Crescent moon + LID label
    ctx.beginPath();
    ctx.arc(54, 48, 14, 0.4, Math.PI * 1.65);
    ctx.stroke();
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('LID / LED', 152, 57);
  } else if (buttonId === 'temp') {
    // Thermometer + TEMP label
    ctx.beginPath();
    ctx.roundRect(46, 26, 12, 34, 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(52, 64, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('TEMP →', 152, 57);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Wall Remote faceplate under-labels (printed directly on the matte white remote body).
 */
export function createRemoteFaceplateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 1024, 384);

  // Subtle recessed inner contour frame matching the mockup
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(18, 18, 988, 348, 44);
  ctx.stroke();

  // Crisp micro-labels under the 5 circular buttons
  const labels = [
    { x: 142, line1: 'FLUSH', line2: 'Auto Cyclone' },
    { x: 326, line1: 'BIDET', line2: 'Rear / Lady' },
    { x: 512, line1: 'MASSAGE', line2: 'Oscillating' },
    { x: 698, line1: 'DRYER', line2: 'Warm Air' },
    { x: 882, line1: 'STOP', line2: 'Standby' },
  ];

  ctx.textAlign = 'center';
  for (const item of labels) {
    ctx.fillStyle = '#475569';
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(item.line1, item.x, 248);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(item.line2, item.x, 268);
  }

  // Subtle brand mark bottom-left of remote
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('GB SMART REMOTE', 72, 326);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Architectural matte porcelain studio tile floor texture.
 */
export function createStudioFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#eceef2';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle natural ceramic micro-grain
  for (let i = 0; i < 2400; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    const v = 228 + (i % 16);
    ctx.fillStyle = `rgba(${v},${v + 1},${v + 3},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Hairline architectural tile grout lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 510, 510);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 8);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Soft radial contact shadow plane placed beneath the ceramic toilet base for crisp grounding.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 122);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.18)');
  grad.addColorStop(0.85, 'rgba(15, 23, 42, 0.04)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Directional CNC brushed stainless-steel cylindrical map for the twin bidet nozzle wands.
 * Encodes subtle circumferential metallic reflection bands + longitudinal micro-hairline grain
 * so the cylinders read as realistic polished brushed steel under both GPU and software WebGL.
 */
export function createBrushedNozzleMetalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Neutral warm-silver brushed stainless steel circumferential sheen (eliminates bluish tint)
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0.0, '#5a5956');
  grad.addColorStop(0.12, '#969590');
  grad.addColorStop(0.24, '#f4f3ef');
  grad.addColorStop(0.35, '#a8a7a2');
  grad.addColorStop(0.5, '#585754');
  grad.addColorStop(0.65, '#9d9c97');
  grad.addColorStop(0.76, '#f7f6f2');
  grad.addColorStop(0.88, '#9b9a95');
  grad.addColorStop(1.0, '#5a5956');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Fine longitudinal hairline brushed stainless grain along tube length (V axis)
  for (let i = 0; i < 480; i++) {
    const x = (i * 37) % 256;
    const alpha = 0.055 + (i % 5) * 0.024;
    ctx.fillStyle = i % 2 === 0 ? `rgba(255,254,250,${alpha})` : `rgba(38,37,35,${alpha * 0.85})`;
    ctx.fillRect(x, 0, 1, 256);
  }

  // Delicate machined radial micro-sheen
  for (let y = 0; y < 256; y += 3) {
    const lum = (y * 19) % 10 < 5 ? 'rgba(255,255,252,0.03)' : 'rgba(28,27,25,0.03)';
    ctx.fillStyle = lum;
    ctx.fillRect(0, y, 256, 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

