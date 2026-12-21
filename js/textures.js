import * as THREE from 'three';

const TAU = Math.PI * 2;

function canvasTexture(width, height, paint, { repeatX = 1, repeatY = 1, anisotropy = 8, colorSpace = THREE.SRGBColorSpace } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: true });
  paint(ctx, canvas);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = colorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = anisotropy;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function rng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function cssColor(value, fallback) {
  if (value == null) return fallback;
  if (typeof value === 'string') return value;
  return `#${Number(value).toString(16).padStart(6, '0')}`;
}

function flecks(ctx, width, height, count, colors, seed, maxSize = 3) {
  const random = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = random() * width;
    const y = random() * height;
    const r = 0.35 + random() * maxSize;
    ctx.globalAlpha = 0.08 + random() * 0.24;
    ctx.fillStyle = colors[Math.floor(random() * colors.length)];
    ctx.beginPath();
    ctx.ellipse(x, y, r * (0.6 + random()), r * (0.45 + random() * 0.5), random() * TAU, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Dark, aggregate-rich road surface with fine grain, broad repaired patches, and scuffs. */
export function createAsphaltTexture(rx = 4, ry = 4) {
  return canvasTexture(1024, 1024, (ctx, c) => {
    ctx.fillStyle = '#3a3b3e';
    ctx.fillRect(0, 0, c.width, c.height);
    const wash = ctx.createLinearGradient(0, 0, c.width, c.height);
    wash.addColorStop(0, 'rgba(125,124,117,.12)');
    wash.addColorStop(0.45, 'rgba(15,17,19,.12)');
    wash.addColorStop(1, 'rgba(100,98,93,.10)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, c.width, c.height);
    const random = rng(73191);
    for (let i = 0; i < 38; i++) {
      const x = random() * c.width;
      const y = random() * c.height;
      const w = 55 + random() * 180;
      const h = 24 + random() * 100;
      ctx.fillStyle = random() > 0.48 ? 'rgba(17,18,19,.13)' : 'rgba(153,147,132,.07)';
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, random() * Math.PI, 0, TAU);
      ctx.fill();
    }
    flecks(ctx, c.width, c.height, 18500, ['#151719', '#8e8a7f', '#b0aaa0', '#24272a', '#65635d'], 91, 2.4);
    ctx.lineCap = 'round';
    for (let i = 0; i < 115; i++) {
      const x = random() * c.width;
      const y = random() * c.height;
      const length = 8 + random() * 72;
      ctx.strokeStyle = random() > 0.5 ? 'rgba(190,185,173,.12)' : 'rgba(13,15,16,.22)';
      ctx.lineWidth = 0.5 + random() * 2.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + length * (random() - 0.45), y + length * (random() - 0.5));
      ctx.stroke();
    }
    // Fine, low-contrast aggregate pits prevent the surface reading as a flat grey fill.
    for (let i = 0; i < 200; i++) {
      const x = random() * c.width;
      const y = random() * c.height;
      ctx.fillStyle = 'rgba(8,9,10,.16)';
      ctx.fillRect(x, y, 1 + random() * 2, 1 + random() * 2);
    }
  }, { repeatX: rx, repeatY: ry });
}

/** Cast concrete, with porous aggregate, form seams, grime streaking and worn corners. */
export function createConcreteTexture(rx = 2, ry = 2) {
  return canvasTexture(1024, 1024, (ctx, c) => {
    ctx.fillStyle = '#9b988e';
    ctx.fillRect(0, 0, c.width, c.height);
    const grad = ctx.createLinearGradient(0, 0, c.width, c.height);
    grad.addColorStop(0, 'rgba(244,239,222,.18)');
    grad.addColorStop(0.5, 'rgba(117,113,102,.02)');
    grad.addColorStop(1, 'rgba(58,57,51,.18)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, c.width, c.height);
    const random = rng(18240);
    for (let i = 0; i < 34; i++) {
      const x = random() * c.width;
      const y = random() * c.height;
      const h = 100 + random() * 360;
      const w = 8 + random() * 90;
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, 'rgba(59,55,47,0)');
      g.addColorStop(0.5, `rgba(59,55,47,${0.025 + random() * 0.07})`);
      g.addColorStop(1, 'rgba(59,55,47,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
    }
    flecks(ctx, c.width, c.height, 10500, ['#5b5952', '#ddd8c9', '#716d64', '#b8b2a4', '#eee9db'], 221, 2.8);
    ctx.strokeStyle = 'rgba(69,66,59,.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 512);
    ctx.lineTo(1024, 512);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(242,237,224,.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 516);
    ctx.lineTo(1024, 516);
    ctx.stroke();
    // Pinholes and aggregate chips.
    for (let i = 0; i < 260; i++) {
      const x = random() * c.width;
      const y = random() * c.height;
      ctx.fillStyle = random() > 0.55 ? 'rgba(49,47,42,.24)' : 'rgba(240,235,222,.3)';
      ctx.beginPath();
      ctx.arc(x, y, 0.6 + random() * 2.2, 0, TAU);
      ctx.fill();
    }
  }, { repeatX: rx, repeatY: ry });
}

/** Scuffed black/yellow concrete barrier paint, diagonal-striped and seamlessly tiled. */
export function createHazardBarrierTexture(rx = 1, ry = 1) {
  return canvasTexture(1024, 512, (ctx, c) => {
    ctx.fillStyle = '#d4a620';
    ctx.fillRect(0, 0, c.width, c.height);
    // 4 exact black/yellow chevron pairs across 1024px (period = 256px) for seamless tiling
    const stripe = 128;
    const shear = 256; // exact multiple of 256 so top/bottom & left/right wrap cleanly
    ctx.fillStyle = '#191a1c';
    for (let x = -512; x < 1536; x += stripe * 2) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + stripe, 0);
      ctx.lineTo(x - shear + stripe, c.height);
      ctx.lineTo(x - shear, c.height);
      ctx.closePath();
      ctx.fill();
    }
    // Paint fade at the top crown and dirty concrete grime at the lower toe.
    const edge = ctx.createLinearGradient(0, 0, 0, c.height);
    edge.addColorStop(0, 'rgba(182,175,154,.45)');
    edge.addColorStop(0.16, 'rgba(33,31,26,.04)');
    edge.addColorStop(0.80, 'rgba(34,31,25,.05)');
    edge.addColorStop(1, 'rgba(72,66,54,.42)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, c.width, c.height);
    const random = rng(4011);
    for (let i = 0; i < 1250; i++) {
      const x = random() * c.width;
      const y = random() * c.height;
      const r = 1 + random() * 14;
      ctx.globalAlpha = 0.06 + random() * 0.24;
      ctx.fillStyle = random() > 0.53 ? '#d8cfb6' : '#171819';
      ctx.beginPath();
      ctx.ellipse(x, y, r * (0.5 + random()), 0.7 + random() * 3.2, random(), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Long chipped scratches and worn ochre/concrete patches along stripe edges.
    for (let i = 0; i < 90; i++) {
      const x = random() * c.width;
      const y = 16 + random() * (c.height - 32);
      ctx.strokeStyle = random() > 0.5 ? 'rgba(220,210,185,.45)' : 'rgba(18,19,19,.36)';
      ctx.lineWidth = 1 + random() * 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 10 + random() * 64, y + (random() - 0.5) * 12);
      ctx.stroke();
    }
  }, { repeatX: rx, repeatY: ry });
}

/** Repeating urban facade sheet: varied windows, balcony slabs/rails, grime and colored banding. */
export function createFacadeTexture({ baseColor = 0xd8cdc4, bandColor = 0xa82e2a, rows = 5, cols = 5, balcony = true, grime = 0.5 } = {}) {
  const w = 1024;
  const h = 1024;
  return canvasTexture(w, h, (ctx) => {
    const random = rng(5566 + rows * 37 + cols * 19);
    const base = cssColor(baseColor, '#d8cdc4');
    const band = cssColor(bandColor, '#a82e2a');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    const baseGrad = ctx.createLinearGradient(0, 0, w, 0);
    baseGrad.addColorStop(0, 'rgba(26,24,22,.12)');
    baseGrad.addColorStop(0.08, 'rgba(255,255,255,.07)');
    baseGrad.addColorStop(0.88, 'rgba(255,255,255,.03)');
    baseGrad.addColorStop(1, 'rgba(21,20,19,.15)');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);
    const rowH = h / Math.max(1, rows);
    const colW = w / Math.max(1, cols);
    for (let r = 0; r < rows; r++) {
      const top = r * rowH;
      if (r === 0 || (r % 2 === 0 && random() > 0.34)) {
        ctx.fillStyle = band;
        ctx.globalAlpha = r === 0 ? 0.94 : 0.72;
        ctx.fillRect(0, top, w, Math.max(8, rowH * 0.09));
        ctx.globalAlpha = 1;
      }
      for (let col = 0; col < cols; col++) {
        const x = col * colW;
        const marginX = colW * (0.15 + random() * 0.08);
        const winW = colW - marginX * 2;
        const winH = rowH * (balcony ? 0.43 : 0.52);
        const winY = top + rowH * (0.18 + random() * 0.07);
        ctx.fillStyle = '#353a3c';
        ctx.fillRect(x + marginX - 3, winY - 3, winW + 6, winH + 6);
        ctx.fillStyle = random() > 0.55 ? '#6d7f83' : '#35464c';
        ctx.fillRect(x + marginX, winY, winW, winH);
        ctx.fillStyle = 'rgba(182,207,207,.20)';
        ctx.fillRect(x + marginX + 2, winY + 2, winW * 0.38, winH - 4);
        ctx.fillStyle = 'rgba(21,25,27,.56)';
        ctx.fillRect(x + marginX + winW * 0.47, winY, 2, winH);
        ctx.fillRect(x + marginX, winY + winH * 0.48, winW, 2);
        if (balcony) {
          const slabY = winY + winH + 4;
          ctx.fillStyle = '#beb7aa';
          ctx.fillRect(x + marginX - 7, slabY, winW + 14, 8);
          ctx.fillStyle = '#565957';
          ctx.fillRect(x + marginX - 5, slabY + 8, winW + 10, 3);
          ctx.strokeStyle = 'rgba(42,44,43,.86)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let k = 0; k <= 5; k++) {
            const bx = x + marginX - 4 + (winW + 8) * k / 5;
            ctx.moveTo(bx, slabY + 9);
            ctx.lineTo(bx, slabY + rowH * 0.11);
          }
          ctx.moveTo(x + marginX - 4, slabY + rowH * 0.11);
          ctx.lineTo(x + marginX + winW + 4, slabY + rowH * 0.11);
          ctx.stroke();
        }
      }
      // Floor slab and subtle dirty drip marks beneath parapets.
      ctx.fillStyle = 'rgba(62,57,49,.20)';
      ctx.fillRect(0, top + rowH - 9, w, 9);
    }
    if (grime > 0) {
      const stains = Math.round(100 * grime);
      for (let i = 0; i < stains; i++) {
        const x = random() * w;
        const y = random() * h;
        const gh = 8 + random() * 110;
        const alpha = (0.025 + random() * 0.09) * Math.min(1, grime);
        ctx.fillStyle = `rgba(46,39,31,${alpha})`;
        ctx.fillRect(x, y, 1 + random() * 7, gh);
      }
    }
    flecks(ctx, w, h, 1200, ['#352f29', '#f0e9db', '#766d60'], 899, 1.8);
  }, { repeatX: 1, repeatY: 1 });
}

/** Legible, print-ready billboard face with layout scaled to its world-space aspect. */
export function createBillboardTexture({ w = 1024, h = 512, bg = '#202226', lines = [], accentBoxes = [], logo = '' } = {}) {
  const cw = 1024;
  const ch = 512;
  return canvasTexture(cw, ch, (ctx) => {
    ctx.fillStyle = cssColor(bg, '#202226');
    ctx.fillRect(0, 0, cw, ch);
    const side = Math.min(cw, ch) * 0.035;
    ctx.strokeStyle = 'rgba(255,255,255,.32)';
    ctx.lineWidth = 5;
    ctx.strokeRect(side, side, cw - side * 2, ch - side * 2);
    accentBoxes.forEach((box, index) => {
      const x = box.x ?? side + index * 6;
      const y = box.y ?? ch * 0.61;
      const bw = box.w ?? cw * 0.32;
      const bh = box.h ?? ch * 0.24;
      ctx.fillStyle = cssColor(box.color ?? box.bg, '#a82e2a');
      ctx.fillRect(x, y, bw, bh);
      if (box.text) {
        ctx.fillStyle = cssColor(box.textColor, '#fff');
        ctx.font = `700 ${Math.floor(bh * 0.42)}px Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(box.text, x + bw / 2, y + bh / 2, bw * 0.94);
      }
    });
    const normalized = lines.map((line) => typeof line === 'string' ? { text: line } : line);
    const usable = ch - side * 2;
    const count = Math.max(1, normalized.length);
    normalized.forEach((line, i) => {
      const text = line.text ?? '';
      const size = line.size ?? Math.min(100, usable / (count + 0.15));
      ctx.font = `${line.weight ?? 800} ${size}px ${line.font ?? 'Arial, sans-serif'}`;
      ctx.textAlign = line.align ?? 'center';
      ctx.textBaseline = 'middle';
      const x = line.x ?? (line.align === 'left' ? cw * 0.08 : cw * 0.5);
      const y = line.y ?? (side + usable * ((i + 0.5) / count));
      if (line.shadow !== false) {
        ctx.shadowColor = 'rgba(0,0,0,.58)';
        ctx.shadowBlur = 7;
        ctx.shadowOffsetY = 3;
      }
      ctx.fillStyle = cssColor(line.color, '#f4f1e8');
      ctx.fillText(text, x, y, line.maxWidth ?? cw * 0.86);
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
    });
    if (logo) {
      ctx.save();
      ctx.font = `900 ${Math.floor(ch * 0.15)}px Arial, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(0,0,0,.65)';
      ctx.strokeText(logo, cw * 0.07, ch * 0.075, cw * 0.55);
      ctx.fillStyle = '#fff';
      ctx.fillText(logo, cw * 0.07, ch * 0.075, cw * 0.55);
      ctx.restore();
    }
    // Light paper/ink grain, subtle enough to preserve typography.
    flecks(ctx, cw, ch, 1800, ['#fff', '#111'], 4322, 1.1);
  }, { repeatX: 1, repeatY: 1 });
}

/** Transparent white diagonal road-gore markings, seamlessly tiled for explicit UV mapping. */
export function createRoadHatchTexture(rx = 1, ry = 1) {
  return canvasTexture(1024, 512, (ctx, c) => {
    ctx.clearRect(0, 0, c.width, c.height);
    const random = rng(721);
    // Seamless diagonal bars: period = 128px (8 per tile), shear = 256px across height 512px
    const spacing = 128;
    const barW = 34;
    const shear = 256;
    for (let x = -512; x < 1536; x += spacing) {
      const grad = ctx.createLinearGradient(x, 0, x + barW, 0);
      grad.addColorStop(0, 'rgba(236,236,225,.66)');
      grad.addColorStop(0.5, 'rgba(250,249,239,.92)');
      grad.addColorStop(1, 'rgba(222,222,210,.64)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + barW, 0);
      ctx.lineTo(x + shear + barW, c.height);
      ctx.lineTo(x + shear, c.height);
      ctx.closePath();
      ctx.fill();
    }
    // Faded top/bottom edges and tyre smears make the painted bars read as worn road markings.
    for (let i = 0; i < 160; i++) {
      const x = random() * c.width;
      const y = random() * c.height;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = 0.14 + random() * 0.52;
      ctx.fillStyle = '#000';
      ctx.fillRect(x, y, 6 + random() * 26, 3 + random() * 14);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }, { repeatX: rx, repeatY: ry });
}

/** Continuous orange/white wrap graphic for a traffic drum cylinder. */
export function createTrafficDrumTexture() {
  return canvasTexture(512, 1024, (ctx, c) => {
    ctx.fillStyle = '#d9561e';
    ctx.fillRect(0, 0, c.width, c.height);
    const bandH = 190;
    for (let y = 115; y < 900; y += 360) {
      ctx.fillStyle = '#e8e5d9';
      ctx.fillRect(0, y, c.width, bandH);
      ctx.fillStyle = 'rgba(75,67,55,.16)';
      ctx.fillRect(0, y + bandH - 10, c.width, 10);
      // Chevron slashes on the reflective tape.
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, y, c.width, bandH);
      ctx.clip();
      ctx.strokeStyle = 'rgba(132,128,117,.46)';
      ctx.lineWidth = 4;
      for (let x = -300; x < 700; x += 74) {
        ctx.beginPath();
        ctx.moveTo(x, y + bandH);
        ctx.lineTo(x + 148, y);
        ctx.stroke();
      }
      ctx.restore();
    }
    const random = rng(879);
    flecks(ctx, c.width, c.height, 1350, ['#321e16', '#f9a36c', '#fff0d6'], 984, 2.8);
    for (let i = 0; i < 45; i++) {
      ctx.strokeStyle = 'rgba(58,37,28,.26)';
      ctx.lineWidth = 1 + random() * 2;
      const x = random() * c.width;
      const y = random() * c.height;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (random() - 0.5) * 30, y + 6 + random() * 48);
      ctx.stroke();
    }
  }, { repeatX: 1, repeatY: 1 });
}

/** Soft photographic sun bloom core with a warm luminous halo and faint lens rings. */
export function createSunGlareTexture() {
  return canvasTexture(512, 512, (ctx, c) => {
    ctx.clearRect(0, 0, c.width, c.height);
    const center = c.width / 2;
    const g = ctx.createRadialGradient(center, center, 2, center, center, center);
    g.addColorStop(0, 'rgba(255,255,247,1)');
    g.addColorStop(0.075, 'rgba(255,255,240,.98)');
    g.addColorStop(0.19, 'rgba(255,250,224,.72)');
    g.addColorStop(0.38, 'rgba(255,244,215,.31)');
    g.addColorStop(0.64, 'rgba(255,239,217,.10)');
    g.addColorStop(1, 'rgba(255,238,218,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    const ring = ctx.createRadialGradient(center, center, center * 0.4, center, center, center * 0.95);
    ring.addColorStop(0, 'rgba(255,255,255,0)');
    ring.addColorStop(0.62, 'rgba(255,255,255,0)');
    ring.addColorStop(0.78, 'rgba(255,247,228,.07)');
    ring.addColorStop(1, 'rgba(255,247,228,0)');
    ctx.fillStyle = ring;
    ctx.fillRect(0, 0, c.width, c.height);
  }, { repeatX: 1, repeatY: 1 });
}
