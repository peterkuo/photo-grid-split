'use strict';

// Curated procedural photographic-style sample scenes drawn locally on Canvas.
// Zero network assets, zero external copyrights, crisp enough for 1080px slicing.
(() => {
  function seededRandom(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function addSubtleGrain(ctx, w, h, alpha = 0.032) {
    const step = 2;
    const gw = Math.ceil(w / step);
    const gh = Math.ceil(h / step);
    const tile = document.createElement('canvas');
    tile.width = 160;
    tile.height = 160;
    const tctx = tile.getContext('2d');
    const img = tctx.createImageData(160, 160);
    const rand = seededRandom(4219);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(rand() * 255);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = Math.round(alpha * 255);
    }
    tctx.putImageData(img, 0, 0);
    const pattern = ctx.createPattern(tile, 'repeat');
    if (pattern && gw > 0 && gh > 0) {
      ctx.save();
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  function drawRidge(ctx, w, h, baseY, amp, colorTop, colorBottom, seed, fogColor) {
    const rand = seededRandom(seed);
    const pts = [];
    const segs = 12;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const ridge =
        Math.sin(t * Math.PI * 2.4 + seed) * amp * 0.45 +
        Math.cos(t * Math.PI * 5.2 + seed * 0.7) * amp * 0.25 +
        (rand() - 0.5) * amp * 0.55;
      pts.push([t * w, baseY + ridge]);
    }
    const grad = ctx.createLinearGradient(0, baseY - amp, 0, h);
    grad.addColorStop(0, colorTop);
    grad.addColorStop(1, colorBottom);
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const cur = pts[i];
      const mx = (prev[0] + cur[0]) / 2;
      const my = (prev[1] + cur[1]) / 2;
      ctx.quadraticCurveTo(prev[0], prev[1], mx, my);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last[0], last[1]);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    if (fogColor) {
      const fog = ctx.createLinearGradient(0, baseY - amp * 0.2, 0, baseY + amp * 1.6);
      fog.addColorStop(0, 'rgba(255,244,228,0)');
      fog.addColorStop(0.55, fogColor);
      fog.addColorStop(1, 'rgba(255,244,228,0)');
      ctx.fillStyle = fog;
      ctx.fillRect(0, baseY - amp * 0.2, w, amp * 1.8);
    }
  }

  function drawAlpine(canvas) {
    const w = 2400;
    const h = 1920;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    // Warm golden-dusk mountain sky
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
    sky.addColorStop(0, '#2a3f54');
    sky.addColorStop(0.28, '#536f82');
    sky.addColorStop(0.58, '#b59d8d');
    sky.addColorStop(0.82, '#e3be9a');
    sky.addColorStop(1, '#f3dcc0');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Subtle soft sun halo
    const sx = w * 0.62;
    const sy = h * 0.42;
    const halo = ctx.createRadialGradient(sx, sy, w * 0.01, sx, sy, w * 0.34);
    halo.addColorStop(0, 'rgba(255, 246, 224, 0.92)');
    halo.addColorStop(0.14, 'rgba(255, 232, 194, 0.55)');
    halo.addColorStop(0.5, 'rgba(235, 186, 145, 0.16)');
    halo.addColorStop(1, 'rgba(235, 186, 145, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h * 0.72);

    // Crisp sun disc
    ctx.beginPath();
    ctx.arc(sx, sy, w * 0.045, 0, Math.PI * 2);
    ctx.fillStyle = '#fff5df';
    ctx.fill();

    // Soft wispy stratus clouds
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const cy = h * (0.14 + i * 0.055);
      const cx = w * (0.15 + ((i * 0.29) % 0.72));
      const cw = w * (0.28 + (i % 3) * 0.09);
      const ch = h * (0.014 + (i % 2) * 0.008);
      const cg = ctx.createRadialGradient(cx, cy, ch * 0.2, cx, cy, cw * 0.5);
      cg.addColorStop(0, 'rgba(255,244,230,0.22)');
      cg.addColorStop(1, 'rgba(255,244,230,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw, ch * 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Layered atmospheric ridges (Alishan / Hehuan inspired dusk layers)
    drawRidge(ctx, w, h, h * 0.49, 130, '#8a7f8a', '#646273', 101, 'rgba(246, 224, 198, 0.24)');
    drawRidge(ctx, w, h, h * 0.58, 165, '#66707c', '#45505b', 207, 'rgba(242, 217, 190, 0.20)');
    drawRidge(ctx, w, h, h * 0.67, 145, '#41555c', '#2b3c41', 313, 'rgba(218, 209, 196, 0.16)');
    drawRidge(ctx, w, h, h * 0.76, 120, '#2a413e', '#1c2b29', 419, null);

    // Calm alpine lake foreground reflecting sunset sky
    const lakeY = h * 0.79;
    const lake = ctx.createLinearGradient(0, lakeY, 0, h);
    lake.addColorStop(0, '#c8ae96');
    lake.addColorStop(0.2, '#626f76');
    lake.addColorStop(0.6, '#2d3f44');
    lake.addColorStop(1, '#1a2526');
    ctx.fillStyle = lake;
    ctx.fillRect(0, lakeY, w, h - lakeY);

    // Sun shimmer reflection ripples
    const rand = seededRandom(888);
    for (let i = 0; i < 42; i++) {
      const t = i / 42;
      const ry = lakeY + t * (h - lakeY) * 0.92;
      const rw = w * (0.04 + t * 0.16) * (0.65 + rand() * 0.7);
      const rx = sx - rw / 2 + (rand() - 0.5) * w * 0.03;
      ctx.fillStyle = `rgba(255, 236, 204, ${(0.28 * (1 - t * 0.72)).toFixed(3)})`;
      ctx.fillRect(rx, ry, rw, 2 + t * 4);
    }

    // Minimalist foreground pine silhouette on bottom left for dramatic grid contrast
    ctx.fillStyle = '#141e1d';
    const trees = [
      [0.05, 0.93, 95], [0.09, 0.95, 130], [0.14, 0.96, 82],
      [0.90, 0.94, 110], [0.95, 0.92, 145]
    ];
    for (const [tx, ty, th] of trees) {
      const x = tx * w;
      const y = ty * h;
      for (let tier = 0; tier < 3; tier++) {
        const tw = th * (0.48 - tier * 0.09);
        const top = y - th * (0.7 + tier * 0.48);
        const bot = y - th * (tier * 0.34);
        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.lineTo(x - tw, bot);
        ctx.lineTo(x + tw, bot);
        ctx.closePath();
        ctx.fill();
      }
    }

    addSubtleGrain(ctx, w, h, 0.03);
    return { width: w, height: h, labelKey: 'sampleAlpine' };
  }

  function drawCoastal(canvas) {
    // Wide panoramic horizon crafted for seamless carousel swiping
    const w = 3240;
    const h = 1350;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    sky.addColorStop(0, '#3a5768');
    sky.addColorStop(0.36, '#6d93a1');
    sky.addColorStop(0.68, '#d9cfc2');
    sky.addColorStop(0.88, '#e8baa0');
    sky.addColorStop(1, '#f3d8bc');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Horizon sun
    const sx = w * 0.49;
    const sy = h * 0.56;
    const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, h * 0.58);
    glow.addColorStop(0, 'rgba(255,248,230,0.9)');
    glow.addColorStop(0.22, 'rgba(246,214,180,0.45)');
    glow.addColorStop(1, 'rgba(246,214,180,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h * 0.68);

    ctx.beginPath();
    ctx.arc(sx, sy, 74, 0, Math.PI * 2);
    ctx.fillStyle = '#fff6e3';
    ctx.fill();

    // Distant coastal headland on left & island on right
    drawRidge(ctx, w, h * 0.68, h * 0.56, 75, '#596b75', '#3d4c55', 77, 'rgba(244,225,205,0.28)');

    // Ocean gradient
    const sea = ctx.createLinearGradient(0, h * 0.61, 0, h);
    sea.addColorStop(0, '#c8afa1');
    sea.addColorStop(0.14, '#608594');
    sea.addColorStop(0.45, '#2f5a6d');
    sea.addColorStop(1, '#183340');
    ctx.fillStyle = sea;
    ctx.fillRect(0, h * 0.61, w, h * 0.39);

    // Soft wave glints spanning across slide seams seamlessly
    const rand = seededRandom(2026);
    for (let i = 0; i < 160; i++) {
      const y = h * (0.625 + rand() * 0.36);
      const t = (y - h * 0.62) / (h * 0.38);
      const nearSun = Math.exp(-Math.pow((rand() - 0.49) * 3.8, 2));
      const x = rand() * w;
      const rw = 28 + rand() * (95 + t * 140);
      ctx.fillStyle = nearSun > 0.45 && Math.abs(x - sx) < w * 0.2
        ? `rgba(255,238,208,${(0.18 + rand() * 0.22).toFixed(3)})`
        : `rgba(215,230,235,${(0.05 + rand() * 0.08).toFixed(3)})`;
      ctx.fillRect(x, y, rw, 2 + t * 3.5);
    }

    // Minimal sailboat positioned precisely on a slide boundary third
    const bx = w * 0.685;
    const by = h * 0.645;
    ctx.fillStyle = '#1b2b34';
    ctx.beginPath();
    ctx.moveTo(bx - 42, by);
    ctx.lineTo(bx + 44, by);
    ctx.lineTo(bx + 28, by + 16);
    ctx.lineTo(bx - 28, by + 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f8f2e7';
    ctx.beginPath();
    ctx.moveTo(bx + 2, by - 4);
    ctx.lineTo(bx + 2, by - 118);
    ctx.lineTo(bx + 36, by - 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e7dfd3';
    ctx.beginPath();
    ctx.moveTo(bx - 4, by - 4);
    ctx.lineTo(bx - 4, by - 92);
    ctx.lineTo(bx - 30, by - 10);
    ctx.closePath();
    ctx.fill();

    // Gentle sandy foreground curve on bottom edge
    ctx.fillStyle = '#c8b69f';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.91);
    ctx.quadraticCurveTo(w * 0.35, h * 0.97, w * 0.72, h * 0.93);
    ctx.quadraticCurveTo(w * 0.9, h * 0.90, w, h * 0.94);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Foam ribbon
    ctx.strokeStyle = 'rgba(255,250,242,0.58)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.91);
    ctx.quadraticCurveTo(w * 0.35, h * 0.97, w * 0.72, h * 0.93);
    ctx.quadraticCurveTo(w * 0.9, h * 0.90, w, h * 0.94);
    ctx.stroke();

    addSubtleGrain(ctx, w, h, 0.026);
    return { width: w, height: h, labelKey: 'sampleCoastal' };
  }

  function drawArchitecture(canvas) {
    // Minimalist architectural warm concrete & diagonal sunbeam shadow study
    const w = 2160;
    const h = 2160;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    const wall = ctx.createLinearGradient(0, 0, w, h);
    wall.addColorStop(0, '#ebe5da');
    wall.addColorStop(0.55, '#d8cfc0');
    wall.addColorStop(1, '#bdb2a1');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, w, h);

    // Architectural concrete shadow block
    ctx.fillStyle = 'rgba(56, 62, 58, 0.24)';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.26);
    ctx.lineTo(w * 0.62, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h * 0.56);
    ctx.lineTo(w * 0.38, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Warm sunlit geometric window aperture projection
    const light = ctx.createLinearGradient(w * 0.16, h * 0.18, w * 0.85, h * 0.84);
    light.addColorStop(0, '#f8f0e1');
    light.addColorStop(1, '#e8d7bc');
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(w * 0.18, h * 0.32);
    ctx.lineTo(w * 0.68, h * 0.12);
    ctx.lineTo(w * 0.84, h * 0.62);
    ctx.lineTo(w * 0.34, h * 0.84);
    ctx.closePath();
    ctx.fill();

    // Recessed circular arch shadow
    ctx.save();
    ctx.fillStyle = '#2d463e';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.52, w * 0.2, Math.PI, 0, false);
    ctx.lineTo(w * 0.7, h * 0.82);
    ctx.lineTo(w * 0.3, h * 0.82);
    ctx.closePath();
    ctx.fill();

    // Soft sky visible inside arch
    const archSky = ctx.createLinearGradient(w * 0.3, h * 0.3, w * 0.7, h * 0.82);
    archSky.addColorStop(0, '#6a8e9c');
    archSky.addColorStop(0.55, '#c9d7d9');
    archSky.addColorStop(1, '#ebe4d6');
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.54, w * 0.145, Math.PI, 0, false);
    ctx.lineTo(w * 0.645, h * 0.82);
    ctx.lineTo(w * 0.355, h * 0.82);
    ctx.closePath();
    ctx.fillStyle = archSky;
    ctx.fill();

    // Subtle olive branch silhouette inside the sunlit wall
    ctx.strokeStyle = 'rgba(38, 46, 40, 0.52)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.36, h * 0.82);
    ctx.quadraticCurveTo(w * 0.44, h * 0.64, w * 0.57, h * 0.48);
    ctx.stroke();

    ctx.fillStyle = 'rgba(38, 46, 40, 0.46)';
    const leaves = [
      [0.44, 0.68, -0.8], [0.47, 0.62, 0.6], [0.50, 0.58, -0.7],
      [0.53, 0.53, 0.7], [0.57, 0.48, -0.4], [0.41, 0.72, 0.5]
    ];
    for (const [lx, ly, rot] of leaves) {
      ctx.save();
      ctx.translate(lx * w, ly * h);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 42, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Subtle horizontal board-form concrete joints
    ctx.strokeStyle = 'rgba(42, 40, 36, 0.11)';
    ctx.lineWidth = 3;
    for (let y = 0.25; y < 1; y += 0.25) {
      ctx.beginPath();
      ctx.moveTo(0, h * y);
      ctx.lineTo(w, h * y);
      ctx.stroke();
    }

    addSubtleGrain(ctx, w, h, 0.042);
    return { width: w, height: h, labelKey: 'sampleArch' };
  }

  const samples = [
    { id: 'alpine', labelKey: 'sampleAlpine', preferredMode: 'grid', render: drawAlpine },
    { id: 'coastal', labelKey: 'sampleCoastal', preferredMode: 'carousel', render: drawCoastal },
    { id: 'arch', labelKey: 'sampleArch', preferredMode: 'grid', render: drawArchitecture }
  ];

  function renderSample(id) {
    const entry = samples.find(s => s.id === id) || samples[0];
    const canvas = document.createElement('canvas');
    const meta = entry.render(canvas);
    return { canvas, id: entry.id, width: meta.width, height: meta.height, labelKey: meta.labelKey };
  }

  window.GridSamples = Object.freeze({ samples, renderSample });
})();
