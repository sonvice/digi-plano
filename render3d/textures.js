import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

function finalizeTexture(canvas, { isColor = false, repeat = [1, 1], anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createNoiseBump(size, strength, seed, baseVal = 128) {
  const { canvas, ctx } = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const rng = mulberry32(seed);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.max(0, Math.min(255, Math.round(baseVal + (rng() - 0.5) * strength)));
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function createWoodFloorMaps(anisotropy = 8) {
  // Rectified matte wood-look porcelain plank ("porcelanato tipo madera")
  // Warm Minimalist neutral white-oak palette (#C8B59B family)
  const size = 1024;
  const rows = 8;
  const rowH = size / rows;
  const rng = mulberry32(4109);

  const albedo = makeCanvas(size, size);
  const rough = makeCanvas(size, size);
  const bump = makeCanvas(size, size);

  albedo.ctx.fillStyle = '#c4b197';
  albedo.ctx.fillRect(0, 0, size, size);
  rough.ctx.fillStyle = '#a8a8a8';
  rough.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = '#cecece';
  bump.ctx.fillRect(0, 0, size, size);

  const basePalette = [
    [203, 185, 160],
    [198, 179, 153],
    [209, 192, 168],
    [192, 173, 148],
    [200, 182, 157],
  ];

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const cols = 2;
    const offset = ((r * 371) % size);
    for (let c = -1; c <= cols; c++) {
      const plankW = size / cols;
      const x = c * plankW + offset;
      const base = basePalette[Math.floor(rng() * basePalette.length)];
      const delta = (rng() - 0.5) * 11;
      const cr = Math.min(230, Math.max(150, Math.round(base[0] + delta)));
      const cg = Math.min(216, Math.max(135, Math.round(base[1] + delta * 0.92)));
      const cb = Math.min(198, Math.max(115, Math.round(base[2] + delta * 0.85)));

      albedo.ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      albedo.ctx.fillRect(x, y, plankW, rowH);

      // Matte porcelain satin roughness variation (very subtle)
      const rVal = Math.round(154 + (rng() - 0.5) * 20);
      rough.ctx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rough.ctx.fillRect(x, y, plankW, rowH);

      bump.ctx.fillStyle = 'rgb(208,208,208)';
      bump.ctx.fillRect(x, y, plankW, rowH);

      // Fine, calm natural oak porcelain grain (less busy/striped)
      const grainLines = 22;
      for (let g = 0; g < grainLines; g++) {
        const gy = y + rng() * rowH;
        const alpha = 0.03 + rng() * 0.055;
        const dark = rng() > 0.38;
        albedo.ctx.strokeStyle = dark
          ? `rgba(${Math.max(95, cr - 28)},${Math.max(82, cg - 25)},${Math.max(66, cb - 22)},${alpha})`
          : `rgba(${Math.min(240, cr + 16)},${Math.min(230, cg + 15)},${Math.min(214, cb + 13)},${alpha * 0.7})`;
        albedo.ctx.lineWidth = 0.7 + rng() * 1.4;
        albedo.ctx.beginPath();
        albedo.ctx.moveTo(x, gy);
        const wave = (rng() - 0.5) * 3.5;
        albedo.ctx.bezierCurveTo(
          x + plankW * 0.33, gy + wave,
          x + plankW * 0.66, gy - wave,
          x + plankW, gy + (rng() - 0.5) * 2
        );
        albedo.ctx.stroke();

        bump.ctx.strokeStyle = `rgba(170,170,170,${alpha * 1.2})`;
        bump.ctx.lineWidth = 0.9;
        bump.ctx.beginPath();
        bump.ctx.moveTo(x, gy);
        bump.ctx.lineTo(x + plankW, gy + (rng() - 0.5) * 1.5);
        bump.ctx.stroke();
      }

      // Ultra-fine rectified porcelain joint (matching warm greige grout)
      albedo.ctx.fillStyle = 'rgba(130,115,96,0.42)';
      albedo.ctx.fillRect(x, y, 1.5, rowH);
      bump.ctx.fillStyle = 'rgb(112,112,112)';
      bump.ctx.fillRect(x, y, 1.5, rowH);
      rough.ctx.fillStyle = 'rgb(220,220,220)';
      rough.ctx.fillRect(x, y, 1.5, rowH);
    }

    albedo.ctx.fillStyle = 'rgba(128,113,94,0.40)';
    albedo.ctx.fillRect(0, y, size, 1.5);
    bump.ctx.fillStyle = 'rgb(112,112,112)';
    bump.ctx.fillRect(0, y, size, 1.5);
    rough.ctx.fillStyle = 'rgb(222,222,222)';
    rough.ctx.fillRect(0, y, size, 1.5);
  }

  return {
    map: finalizeTexture(albedo.canvas, { isColor: true, anisotropy }),
    roughnessMap: finalizeTexture(rough.canvas, { anisotropy }),
    bumpMap: finalizeTexture(bump.canvas, { anisotropy }),
  };
}

export function createTileFloorMaps({
  grid = 2,
  baseRGB = [214, 209, 200],
  groutRGB = [166, 160, 150],
  variation = 10,
  roughBase = 98,
  seed = 7201,
  anisotropy = 8,
} = {}) {
  const size = 512;
  const cell = size / grid;
  const rng = mulberry32(seed);

  const albedo = makeCanvas(size, size);
  const rough = makeCanvas(size, size);
  const bump = makeCanvas(size, size);

  albedo.ctx.fillStyle = `rgb(${groutRGB[0]},${groutRGB[1]},${groutRGB[2]})`;
  albedo.ctx.fillRect(0, 0, size, size);
  rough.ctx.fillStyle = 'rgb(218,218,218)';
  rough.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = 'rgb(95,95,95)';
  bump.ctx.fillRect(0, 0, size, size);

  const grout = 3;
  for (let gx = 0; gx < grid; gx++) {
    for (let gy = 0; gy < grid; gy++) {
      const d = (rng() - 0.5) * variation;
      const r = Math.min(248, Math.max(80, Math.round(baseRGB[0] + d)));
      const g = Math.min(246, Math.max(80, Math.round(baseRGB[1] + d)));
      const b = Math.min(242, Math.max(80, Math.round(baseRGB[2] + d)));

      const x = gx * cell + grout * 0.5;
      const y = gy * cell + grout * 0.5;
      const w = cell - grout;
      const h = cell - grout;

      albedo.ctx.fillStyle = `rgb(${r},${g},${b})`;
      albedo.ctx.fillRect(x, y, w, h);

      // Subtle limestone/ceramic mottling
      for (let m = 0; m < 18; m++) {
        const mx = x + rng() * w;
        const my = y + rng() * h;
        const rad = 14 + rng() * 44;
        const grad = albedo.ctx.createRadialGradient(mx, my, 2, mx, my, rad);
        const shade = rng() > 0.5 ? 245 : 145;
        grad.addColorStop(0, `rgba(${shade},${shade - 3},${shade - 6},0.06)`);
        grad.addColorStop(1, `rgba(${shade},${shade - 3},${shade - 6},0)`);
        albedo.ctx.fillStyle = grad;
        albedo.ctx.fillRect(x, y, w, h);
      }

      const rv = Math.max(55, Math.min(185, Math.round(roughBase + (rng() - 0.5) * 20)));
      rough.ctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rough.ctx.fillRect(x, y, w, h);

      bump.ctx.fillStyle = 'rgb(205,205,205)';
      bump.ctx.fillRect(x, y, w, h);
    }
  }

  return {
    map: finalizeTexture(albedo.canvas, { isColor: true, anisotropy }),
    roughnessMap: finalizeTexture(rough.canvas, { anisotropy }),
    bumpMap: finalizeTexture(bump.canvas, { anisotropy }),
  };
}

export function createPlasterMaps(anisotropy = 8) {
  // Soft architectural warm white (#F4F1EA) with subtle matte lime-plaster variation
  const size = 512;
  const rng = mulberry32(9912);
  const albedo = makeCanvas(size, size);
  albedo.ctx.fillStyle = '#f2efe8';
  albedo.ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 80; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 28 + rng() * 92;
    const g = albedo.ctx.createRadialGradient(x, y, 2, x, y, rad);
    const light = rng() > 0.5 ? '252,250,246' : '226,221,212';
    g.addColorStop(0, `rgba(${light},0.10)`);
    g.addColorStop(1, `rgba(${light},0)`);
    albedo.ctx.fillStyle = g;
    albedo.ctx.fillRect(0, 0, size, size);
  }
  const bumpCanvas = createNoiseBump(256, 28, 9913, 128);
  return {
    map: finalizeTexture(albedo.canvas, { isColor: true, repeat: [2, 2], anisotropy }),
    bumpMap: finalizeTexture(bumpCanvas, { repeat: [3, 3], anisotropy }),
  };
}

export function createConcreteMaps(base = '#c4beb3', anisotropy = 8) {
  const size = 512;
  const rng = mulberry32(3105);
  const albedo = makeCanvas(size, size);
  albedo.ctx.fillStyle = base;
  albedo.ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 120; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 16 + rng() * 68;
    const g = albedo.ctx.createRadialGradient(x, y, 2, x, y, rad);
    const v = rng() > 0.48 ? '220,214,205' : '150,144,135';
    g.addColorStop(0, `rgba(${v},0.09)`);
    g.addColorStop(1, `rgba(${v},0)`);
    albedo.ctx.fillStyle = g;
    albedo.ctx.fillRect(0, 0, size, size);
  }
  for (let i = 0; i < 2400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const s = 1 + rng() * 2;
    albedo.ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(60,56,50,0.07)';
    albedo.ctx.fillRect(x, y, s, s);
  }
  const bumpCanvas = createNoiseBump(256, 48, 3106, 128);
  return {
    map: finalizeTexture(albedo.canvas, { isColor: true, repeat: [2, 2], anisotropy }),
    bumpMap: finalizeTexture(bumpCanvas, { repeat: [4, 4], anisotropy }),
  };
}

export function createCabinetWoodMaps(baseRGB = [174, 134, 92], anisotropy = 8) {
  const size = 512;
  const rng = mulberry32(5521);
  const albedo = makeCanvas(size, size);
  albedo.ctx.fillStyle = `rgb(${baseRGB[0]},${baseRGB[1]},${baseRGB[2]})`;
  albedo.ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 2) {
    const shade = (rng() - 0.5) * 18;
    const r = Math.min(245, Math.max(40, Math.round(baseRGB[0] + shade)));
    const g = Math.min(235, Math.max(30, Math.round(baseRGB[1] + shade * 0.85)));
    const b = Math.min(220, Math.max(20, Math.round(baseRGB[2] + shade * 0.72)));
    albedo.ctx.fillStyle = `rgba(${r},${g},${b},0.35)`;
    albedo.ctx.fillRect(0, y, size, 2 + rng() * 2);
  }
  const bumpCanvas = createNoiseBump(256, 22, 5522, 128);
  return {
    map: finalizeTexture(albedo.canvas, { isColor: true, anisotropy }),
    bumpMap: finalizeTexture(bumpCanvas, { anisotropy }),
  };
}

export function createFabricMaps(baseHex = '#ddd6ca', seed = 6611, anisotropy = 8) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = '#808080';
  bump.ctx.fillRect(0, 0, size, size);
  const rng = mulberry32(seed);
  for (let y = 0; y < size; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(60,54,48,0.05)';
    ctx.fillRect(0, y, size, 1.5);
    bump.ctx.fillStyle = y % 6 === 0 ? '#a8a8a8' : '#646464';
    bump.ctx.fillRect(0, y, size, 1.5);
  }
  for (let x = 0; x < size; x += 3) {
    ctx.fillStyle = x % 6 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(60,54,48,0.045)';
    ctx.fillRect(x, 0, 1.5, size);
    if (rng() > 0.4) {
      bump.ctx.fillStyle = 'rgba(185,185,185,0.4)';
      bump.ctx.fillRect(x, 0, 1.5, size);
    }
  }
  return {
    map: finalizeTexture(canvas, { isColor: true, repeat: [2, 2], anisotropy }),
    bumpMap: finalizeTexture(bump.canvas, { repeat: [2, 2], anisotropy }),
  };
}

export function createBrushedMetalMaps(anisotropy = 8) {
  const size = 256;
  const rng = mulberry32(8842);
  const albedo = makeCanvas(size, size);
  albedo.ctx.fillStyle = '#c8ccce';
  albedo.ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    const v = Math.round(188 + (rng() - 0.5) * 26);
    albedo.ctx.fillStyle = `rgb(${v},${v + 2},${v + 3})`;
    albedo.ctx.fillRect(0, y, size, 1);
  }
  const bumpCanvas = createNoiseBump(256, 20, 8843, 128);
  return {
    map: finalizeTexture(albedo.canvas, { isColor: true, anisotropy }),
    bumpMap: finalizeTexture(bumpCanvas, { anisotropy }),
  };
}

export function createGrassMaps(anisotropy = 8) {
  const size = 512;
  const rng = mulberry32(2029);
  const albedo = makeCanvas(size, size);
  albedo.ctx.fillStyle = '#334a20';
  albedo.ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 140; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 20 + rng() * 72;
    const g = albedo.ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rng() > 0.45 ? 'rgba(72,98,38,0.28)' : 'rgba(34,52,20,0.32)');
    g.addColorStop(1, 'rgba(51,74,32,0)');
    albedo.ctx.fillStyle = g;
    albedo.ctx.fillRect(0, 0, size, size);
  }
  for (let i = 0; i < 7000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    albedo.ctx.fillStyle = rng() > 0.42 ? 'rgba(98,126,48,0.30)' : 'rgba(24,38,14,0.34)';
    albedo.ctx.fillRect(x, y, 1.5, 3.8);
  }
  const bumpCanvas = createNoiseBump(256, 110, 2030, 128);
  return {
    map: finalizeTexture(albedo.canvas, { isColor: true, repeat: [16, 16], anisotropy }),
    bumpMap: finalizeTexture(bumpCanvas, { repeat: [20, 20], anisotropy }),
  };
}

export function createAsphaltMaps(anisotropy = 8) {
  const size = 512;
  const rng = mulberry32(1907);
  const albedo = makeCanvas(size, size);
  albedo.ctx.fillStyle = '#45484d';
  albedo.ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 5000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const v = 54 + Math.floor(rng() * 38);
    albedo.ctx.fillStyle = `rgba(${v},${v + 1},${v + 3},0.38)`;
    albedo.ctx.fillRect(x, y, 2, 2);
  }
  const bumpCanvas = createNoiseBump(256, 80, 1908, 128);
  return {
    map: finalizeTexture(albedo.canvas, { isColor: true, repeat: [6, 3], anisotropy }),
    bumpMap: finalizeTexture(bumpCanvas, { repeat: [8, 4], anisotropy }),
  };
}

export function createContactShadowTexture() {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(30,24,18,0.28)');
  g.addColorStop(0.55, 'rgba(30,24,18,0.12)');
  g.addColorStop(1, 'rgba(30,24,18,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLabelSprite(text, subtext = '') {
  const padX = 16;
  const { canvas, ctx } = makeCanvas(512, 80);
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  const w1 = ctx.measureText(text).width;
  let w2 = 0;
  if (subtext) {
    ctx.font = '500 16px system-ui, -apple-system, sans-serif';
    w2 = ctx.measureText(subtext).width;
  }
  const cw = Math.min(512, Math.max(w1, w2) + padX * 2);
  const ch = subtext ? 62 : 40;
  canvas.width = Math.ceil(cw);
  canvas.height = ch;

  const c2 = canvas.getContext('2d');
  c2.fillStyle = 'rgba(22, 24, 28, 0.86)';
  c2.beginPath();
  c2.roundRect(0, 0, canvas.width, canvas.height, 8);
  c2.fill();
  c2.strokeStyle = 'rgba(255,255,255,0.22)';
  c2.lineWidth = 2;
  c2.stroke();

  c2.textAlign = 'center';
  c2.textBaseline = 'middle';
  c2.fillStyle = '#f6f3ee';
  c2.font = '600 22px system-ui, -apple-system, sans-serif';
  c2.fillText(text, canvas.width / 2, subtext ? 22 : ch * 0.52);

  if (subtext) {
    c2.fillStyle = '#cbd2da';
    c2.font = '500 16px system-ui, -apple-system, sans-serif';
    c2.fillText(subtext, canvas.width / 2, 46);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    depthTest: false,
    transparent: true,
    sizeAttenuation: true,
  });
  const sprite = new THREE.Sprite(mat);
  const worldH = subtext ? 0.52 : 0.36;
  sprite.scale.set((canvas.width / canvas.height) * worldH, worldH, 1);
  sprite.renderOrder = 20;
  return sprite;
}
