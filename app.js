'use strict';

(() => {
  const el = id => document.getElementById(id);
  const LANG_KEY = 'photo-grid-split.language';
  const PREFS_KEY = 'photo-grid-split.prefs';
  const MAX_SOURCE_EDGE = 4096; // Safe under iOS Safari's 16.7 MP canvas ceiling
  const TILE_WIDTH = 1080;

  const RATIOS = {
    '4:5': { w: 4, h: 5, pxW: TILE_WIDTH, pxH: 1350 },
    '3:4': { w: 3, h: 4, pxW: TILE_WIDTH, pxH: 1440 },
    '1:1': { w: 1, h: 1, pxW: TILE_WIDTH, pxH: TILE_WIDTH }
  };

  const LAYOUTS = {
    '3x3': { cols: 3, rows: 3 },
    '3x2': { cols: 3, rows: 2 },
    '3x1': { cols: 3, rows: 1 },
    '2x2': { cols: 2, rows: 2 }
  };

  const DEFAULT_PREFS = {
    mode: 'grid',
    layout: '3x3',
    slides: 3,
    ratio: '4:5',
    fitMode: 'fill',
    mat: 'white',
    format: 'jpg',
    order: 'posting',
    showGuides: true
  };

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return { ...DEFAULT_PREFS };
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_PREFS };
      return {
        mode: parsed.mode === 'carousel' ? 'carousel' : 'grid',
        layout: Object.hasOwn(LAYOUTS, parsed.layout) ? parsed.layout : '3x3',
        slides: Math.min(10, Math.max(2, Math.round(Number(parsed.slides) || 3))),
        ratio: Object.hasOwn(RATIOS, parsed.ratio) ? parsed.ratio : '4:5',
        fitMode: parsed.fitMode === 'fit' ? 'fit' : 'fill',
        mat: parsed.mat === 'dark' ? 'dark' : 'white',
        format: parsed.format === 'png' ? 'png' : 'jpg',
        order: parsed.order === 'reading' ? 'reading' : 'posting',
        showGuides: parsed.showGuides !== false
      };
    } catch {
      return { ...DEFAULT_PREFS };
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(state.prefs));
    } catch { /* Ignore quota or private-mode restriction */ }
  }

  const language = el('language');
  const dialog = document.querySelector('dialog');
  const toast = el('toast');
  const stageFrame = el('stageFrame');
  const stageCanvas = el('stageCanvas');
  const ctx = stageCanvas.getContext('2d');
  const dropOverlay = el('dropOverlay');
  const fileInput = el('fileInput');
  const zoomRange = el('zoomRange');
  const zoomOut = el('zoomOut');
  const tilePreview = el('tilePreview');
  const orderSelect = el('orderSelect');
  const slidesRange = el('slidesRange');
  const slidesOut = el('slidesOut');

  let toastTimer = 0;
  function showToast(message, durationMs = 2000) {
    if (!toast) return;
    clearTimeout(toastTimer);
    toast.textContent = String(message ?? '');
    if (typeof toast.showPopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      try { toast.showPopover(); } catch {}
    }
    toast.classList.add('show');
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      if (typeof toast.hidePopover === 'function') {
        try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      }
    }, durationMs);
  }

  function currentLang() {
    return choice || detectLanguage(navigator.languages, navigator.language);
  }

  function t(key, vars) {
    const dict = messages[currentLang()] || messages.en;
    let str = dict[key] ?? messages.en[key] ?? key;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        str = str.replaceAll('{' + k + '}', String(v));
      }
    }
    return str;
  }

  let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try { choice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}

  const state = {
    prefs: loadPrefs(),
    source: null,          // HTMLCanvasElement | ImageBitmap | HTMLImageElement
    sourceName: 'sample',
    origW: 0,
    origH: 0,
    workW: 0,
    workH: 0,
    sampleIndex: 0,
    hasCustomImage: false,
    rotation: 0,           // 0, 90, 180, 270
    zoom: 1,               // 1..4
    panX: 0,               // normalized offset from center in composition px
    panY: 0,
    isExporting: false,
    stageBox: { x: 0, y: 0, w: 0, h: 0 },
    previewTimer: 0,
    rafId: 0
  };

  window.__gridCanUpdate = () => !state.hasCustomImage && !state.isExporting;

  function gridDims() {
    if (state.prefs.mode === 'carousel') {
      return { cols: state.prefs.slides, rows: 1 };
    }
    return LAYOUTS[state.prefs.layout] || LAYOUTS['3x3'];
  }

  function tileRatio() {
    return RATIOS[state.prefs.ratio] || RATIOS['4:5'];
  }

  function totalAspect() {
    const { cols, rows } = gridDims();
    const r = tileRatio();
    return (cols * r.w) / (rows * r.h);
  }

  function effectiveSourceDims() {
    if (state.rotation % 180 === 90) {
      return { w: state.workH, h: state.workW };
    }
    return { w: state.workW, h: state.workH };
  }

  function matColor() {
    return state.prefs.mat === 'dark' ? '#171a19' : '#ffffff';
  }

  // Compute exact tile numbering sequence (1-based) in visual row-major order.
  // For IG profile grids in 'posting' order, upload bottom-right first (label 01)
  // so after uploading 01 -> 09, tile top-left appears last/first in profile.
  function tileSequenceNumbers() {
    const { cols, rows } = gridDims();
    const total = cols * rows;
    const nums = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const readingIdx = r * cols + c;
        if (state.prefs.mode === 'grid' && state.prefs.order === 'posting') {
          nums.push(total - readingIdx);
        } else {
          nums.push(readingIdx + 1);
        }
      }
    }
    return nums;
  }

  // Compute image drawing rectangle inside a composition frame of size (cw x ch).
  function computeDrawMetrics(cw, ch) {
    const { w: sw, h: sh } = effectiveSourceDims();
    if (!sw || !sh || !cw || !ch) return { drawW: cw, drawH: ch, cx: cw / 2, cy: ch / 2, maxPanX: 0, maxPanY: 0 };
    const coverScale = Math.max(cw / sw, ch / sh);
    const containScale = Math.min(cw / sw, ch / sh);
    const baseScale = state.prefs.fitMode === 'fit' ? containScale : coverScale;
    const scale = baseScale * state.zoom;
    const drawW = sw * scale;
    const drawH = sh * scale;

    const maxPanX = state.prefs.fitMode === 'fit'
      ? Math.max(0, (drawW - cw) / 2) + (drawW < cw ? (cw - drawW) / 2 : 0)
      : Math.max(0, (drawW - cw) / 2);
    const maxPanY = state.prefs.fitMode === 'fit'
      ? Math.max(0, (drawH - ch) / 2) + (drawH < ch ? (ch - drawH) / 2 : 0)
      : Math.max(0, (drawH - ch) / 2);

    const clampedPanX = Math.max(-maxPanX, Math.min(maxPanX, state.panX * (cw / 2)));
    const clampedPanY = Math.max(-maxPanY, Math.min(maxPanY, state.panY * (ch / 2)));

    // Keep state normalized so changing viewport size or output resolution preserves framing cleanly
    state.panX = cw > 0 ? clampedPanX / (cw / 2) : 0;
    state.panY = ch > 0 ? clampedPanY / (ch / 2) : 0;

    return {
      drawW,
      drawH,
      cx: cw / 2 + clampedPanX,
      cy: ch / 2 + clampedPanY,
      maxPanX,
      maxPanY
    };
  }

  function renderComposition(targetCtx, x, y, cw, ch) {
    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.rect(x, y, cw, ch);
    targetCtx.clip();

    targetCtx.fillStyle = matColor();
    targetCtx.fillRect(x, y, cw, ch);

    if (state.source && state.workW > 0 && state.workH > 0) {
      const { drawW, drawH, cx, cy } = computeDrawMetrics(cw, ch);
      const isQuarter = state.rotation % 180 === 90;
      const preW = isQuarter ? drawH : drawW;
      const preH = isQuarter ? drawW : drawH;

      targetCtx.imageSmoothingEnabled = true;
      targetCtx.imageSmoothingQuality = 'high';
      targetCtx.translate(x + cx, y + cy);
      if (state.rotation) targetCtx.rotate((state.rotation * Math.PI) / 180);
      targetCtx.drawImage(state.source, -preW / 2, -preH / 2, preW, preH);
    }
    targetCtx.restore();
  }

  function renderStage() {
    state.rafId = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = stageFrame.getBoundingClientRect();
    const cssW = Math.max(120, Math.floor(rect.width));
    const cssH = Math.max(120, Math.floor(rect.height));

    if (stageCanvas.width !== Math.round(cssW * dpr) || stageCanvas.height !== Math.round(cssH * dpr)) {
      stageCanvas.width = Math.round(cssW * dpr);
      stageCanvas.height = Math.round(cssH * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    // Compute centered frame with subtle studio mat padding
    const pad = 16;
    const availW = Math.max(60, cssW - pad * 2);
    const availH = Math.max(60, cssH - pad * 2);
    const aspect = totalAspect();
    let boxW = availW;
    let boxH = boxW / aspect;
    if (boxH > availH) {
      boxH = availH;
      boxW = boxH * aspect;
    }
    const bx = (cssW - boxW) / 2;
    const by = (cssH - boxH) / 2;
    state.stageBox = { x: bx, y: by, w: boxW, h: boxH };

    // Soft drop shadow around composition crop frame
    ctx.save();
    ctx.shadowColor = 'rgba(22, 28, 25, 0.16)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = matColor();
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.restore();

    renderComposition(ctx, bx, by, boxW, boxH);

    // Crisp outer frame border
    ctx.strokeStyle = 'rgba(34, 41, 38, 0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);

    // Draw hairline cut guides & tile sequence badges
    if (state.prefs.showGuides) {
      const { cols, rows } = gridDims();
      const tileW = boxW / cols;
      const tileH = boxH / rows;

      ctx.save();
      ctx.strokeStyle = 'rgba(255, 254, 249, 0.88)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let c = 1; c < cols; c++) {
        const lx = Math.round(bx + c * tileW) + 0.5;
        ctx.moveTo(lx, by);
        ctx.lineTo(lx, by + boxH);
      }
      for (let r = 1; r < rows; r++) {
        const ly = Math.round(by + r * tileH) + 0.5;
        ctx.moveTo(bx, ly);
        ctx.lineTo(bx + boxW, ly);
      }
      ctx.stroke();

      // Secondary subtle dark dashed shadow line so cut guides remain visible on bright skies
      ctx.strokeStyle = 'rgba(24, 30, 27, 0.42)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      const seq = tileSequenceNumbers();
      const fontSize = Math.max(11, Math.min(14, Math.min(tileW, tileH) * 0.2));
      const badgeR = fontSize * 0.88;
      ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          const label = String(seq[idx]).padStart(2, '0');
          const cx = bx + c * tileW + badgeR + 6;
          const cy = by + r * tileH + badgeR + 6;
          if (tileW > 30 && tileH > 26) {
            ctx.beginPath();
            ctx.arc(cx, cy, badgeR, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(28, 35, 32, 0.72)';
            ctx.fill();
            ctx.fillStyle = '#fffef9';
            ctx.fillText(label, cx, cy + 0.5);
          }
        }
      }
      ctx.restore();
    }
  }

  function scheduleRender(withPreview = true) {
    if (!state.rafId) {
      state.rafId = requestAnimationFrame(renderStage);
    }
    if (withPreview) {
      clearTimeout(state.previewTimer);
      state.previewTimer = setTimeout(renderPreviews, 110);
    }
  }

  // Render crisp numbered thumbnail strip/grid — clicking any tile downloads that single slice
  function renderPreviews() {
    const { cols, rows } = gridDims();
    const ratio = tileRatio();
    const seq = tileSequenceNumbers();
    const total = cols * rows;

    const isCarousel = state.prefs.mode === 'carousel';
    tilePreview.classList.toggle('carousel', isCarousel);
    tilePreview.style.gridTemplateColumns = isCarousel ? '' : `repeat(${cols}, minmax(0, 1fr))`;

    const thumbW = isCarousel ? 168 : (cols === 2 ? 220 : 160);
    const thumbH = Math.round(thumbW * (ratio.h / ratio.w));
    const compW = thumbW * cols;
    const compH = thumbH * rows;

    // Render one shared offscreen preview sheet so thumbnails match exact crop & seams
    const sheet = document.createElement('canvas');
    sheet.width = compW;
    sheet.height = compH;
    const sctx = sheet.getContext('2d');
    renderComposition(sctx, 0, 0, compW, compH);

    // Ensure DOM button count matches
    while (tilePreview.children.length > total) tilePreview.lastElementChild.remove();
    for (let i = 0; i < total; i++) {
      let btn = tilePreview.children[i];
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tile-btn';
        const c = document.createElement('canvas');
        const badge = document.createElement('span');
        badge.className = 'tile-badge';
        btn.append(c, badge);
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.index);
          downloadSingleTile(idx);
        });
        tilePreview.appendChild(btn);
      }
      const r = Math.floor(i / cols);
      const col = i % cols;
      const numStr = String(seq[i]).padStart(2, '0');
      btn.dataset.index = String(i);
      btn.setAttribute('aria-label', `${t('savePast')} ${numStr}`);

      const tc = btn.firstElementChild;
      if (tc.width !== thumbW || tc.height !== thumbH) {
        tc.width = thumbW;
        tc.height = thumbH;
      }
      tc.getContext('2d').drawImage(sheet, col * thumbW, r * thumbH, thumbW, thumbH, 0, 0, thumbW, thumbH);
      btn.lastElementChild.textContent = numStr;
    }

    sheet.width = 0;
    sheet.height = 0;
  }

  // Export single slice by rendering ONLY ONE tile at a time onto a reusable canvas.
  // Keeps peak canvas memory under ~10 MB on iOS Safari even for 10-slide carousels!
  function canvasToBytes(canvas, format) {
    const mime = format === 'png' ? 'image/png' : 'image/jpeg';
    const quality = format === 'png' ? undefined : 0.92;
    return new Promise((resolve, reject) => {
      canvas.toBlob(async blob => {
        if (!blob) { reject(Error('Blob failed')); return; }
        try {
          const buf = await blob.arrayBuffer();
          resolve({ blob, bytes: new Uint8Array(buf) });
        } catch (err) {
          reject(err);
        }
      }, mime, quality);
    });
  }

  function renderSingleTileCanvas(tileCanvas, tileIndex) {
    const { cols, rows } = gridDims();
    const rRatio = tileRatio();
    const tw = rRatio.pxW;
    const th = rRatio.pxH;
    const compW = tw * cols;
    const compH = th * rows;
    const row = Math.floor(tileIndex / cols);
    const col = tileIndex % cols;

    if (tileCanvas.width !== tw || tileCanvas.height !== th) {
      tileCanvas.width = tw;
      tileCanvas.height = th;
    }
    const tctx = tileCanvas.getContext('2d');
    tctx.save();
    tctx.fillStyle = matColor();
    tctx.fillRect(0, 0, tw, th);
    // Translate composition origin so only this tile's slice renders onto tileCanvas
    tctx.translate(-col * tw, -row * th);
    renderComposition(tctx, 0, 0, compW, compH);
    tctx.restore();
  }

  function exportFileStem() {
    const base = String(state.sourceName || 'grid')
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'grid';
    const suffix = state.prefs.mode === 'carousel'
      ? `carousel-${state.prefs.slides}`
      : `grid-${state.prefs.layout}`;
    return `${base}-${suffix}`;
  }

  async function downloadSingleTile(tileIndex) {
    if (state.isExporting || !state.source) return;
    const seq = tileSequenceNumbers();
    const numStr = String(seq[tileIndex] ?? tileIndex + 1).padStart(2, '0');
    const ext = state.prefs.format === 'png' ? 'png' : 'jpg';
    const filename = `${exportFileStem()}-${numStr}.${ext}`;
    const canvas = document.createElement('canvas');
    try {
      renderSingleTileCanvas(canvas, tileIndex);
      const { blob } = await canvasToBytes(canvas, state.prefs.format);
      window.GridZip.triggerBlobDownload(blob, filename);
      showToast(t('tileSaved', { name: filename }));
    } catch {
      showToast(t('exportFailed'));
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  async function downloadZip() {
    if (state.isExporting || !state.source) return;
    state.isExporting = true;
    const btn = el('downloadZipBtn');
    const label = el('downloadZipLabel');
    btn.disabled = true;

    const { cols, rows } = gridDims();
    const total = cols * rows;
    const seq = tileSequenceNumbers();
    const ext = state.prefs.format === 'png' ? 'png' : 'jpg';
    const stem = exportFileStem();
    const entries = [];
    const tileCanvas = document.createElement('canvas');

    try {
      for (let i = 0; i < total; i++) {
        label.textContent = t('exporting', { done: i + 1, total });
        renderSingleTileCanvas(tileCanvas, i);
        const { bytes } = await canvasToBytes(tileCanvas, state.prefs.format);
        const orderNum = seq[i];
        entries.push({
          order: orderNum,
          name: `${String(orderNum).padStart(2, '0')}_${stem}.${ext}`,
          data: bytes
        });
        // Yield briefly to keep UI responsive on mobile Safari
        await new Promise(resolve => setTimeout(resolve, 0));
      }

      entries.sort((a, b) => a.order - b.order);
      const zipBlob = window.GridZip.buildZipBlob(entries);
      const zipName = `${stem}.zip`;
      window.GridZip.triggerBlobDownload(zipBlob, zipName);
      showToast(t('zipSaved', { name: zipName, count: total }));
    } catch {
      showToast(t('exportFailed'));
    } finally {
      tileCanvas.width = 0;
      tileCanvas.height = 0;
      state.isExporting = false;
      btn.disabled = false;
      label.textContent = t('downloadZip');
    }
  }

  function releaseSource() {
    if (state.source && typeof state.source.close === 'function') {
      try { state.source.close(); } catch {}
    } else if (state.source && state.source.tagName === 'CANVAS') {
      state.source.width = 0;
      state.source.height = 0;
    }
    state.source = null;
  }

  function loadSample(index, announce = false) {
    const list = window.GridSamples.samples;
    const safeIdx = ((index % list.length) + list.length) % list.length;
    state.sampleIndex = safeIdx;
    const sample = window.GridSamples.renderSample(list[safeIdx].id);
    releaseSource();
    state.source = sample.canvas;
    state.sourceName = sample.id;
    state.origW = sample.width;
    state.origH = sample.height;
    state.workW = sample.width;
    state.workH = sample.height;
    state.hasCustomImage = false;
    state.rotation = 0;
    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
    syncControls();
    scheduleRender(true);
    if (announce) showToast(t('sampleToast', { name: t(sample.labelKey) }));
  }

  function loadImageFile(file) {
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const ow = img.naturalWidth || img.width;
        const oh = img.naturalHeight || img.height;
        if (!ow || !oh) throw Error('Invalid dimensions');

        // Downscale extreme camera photos (>4096px edge) cleanly into a working canvas
        // to protect iOS Safari from crashing on 24MP–48MP captures while staying crisp for 1080px tiles.
        const maxEdge = Math.max(ow, oh);
        let targetW = ow;
        let targetH = oh;
        let sourceNode = img;
        if (maxEdge > MAX_SOURCE_EDGE) {
          const factor = MAX_SOURCE_EDGE / maxEdge;
          targetW = Math.max(1, Math.round(ow * factor));
          targetH = Math.max(1, Math.round(oh * factor));
          const work = document.createElement('canvas');
          work.width = targetW;
          work.height = targetH;
          const wctx = work.getContext('2d');
          wctx.imageSmoothingEnabled = true;
          wctx.imageSmoothingQuality = 'high';
          wctx.drawImage(img, 0, 0, targetW, targetH);
          sourceNode = work;
        } else {
          const work = document.createElement('canvas');
          work.width = targetW;
          work.height = targetH;
          work.getContext('2d').drawImage(img, 0, 0, targetW, targetH);
          sourceNode = work;
        }

        releaseSource();
        state.source = sourceNode;
        state.sourceName = file.name || 'photo';
        state.origW = ow;
        state.origH = oh;
        state.workW = targetW;
        state.workH = targetH;
        state.hasCustomImage = true;
        state.rotation = 0;
        state.zoom = 1;
        state.panX = 0;
        state.panY = 0;
        syncControls();
        scheduleRender(true);
        showToast(t('photoLoaded', { w: ow, h: oh }));
      } catch {
        showToast(t('loadFailed'));
      } finally {
        URL.revokeObjectURL(objectUrl);
        fileInput.value = '';
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      fileInput.value = '';
      showToast(t('loadFailed'));
    };
    img.setAttribute('src', objectUrl);
  }

  // UI Sync
  function syncControls() {
    const p = state.prefs;
    const isCarousel = p.mode === 'carousel';

    el('modeGridBtn').classList.toggle('active', !isCarousel);
    el('modeGridBtn').setAttribute('aria-pressed', String(!isCarousel));
    el('modeCarouselBtn').classList.toggle('active', isCarousel);
    el('modeCarouselBtn').setAttribute('aria-pressed', String(isCarousel));

    el('gridLayoutRow').hidden = isCarousel;
    el('carouselCountRow').hidden = !isCarousel;
    el('orderRow').hidden = isCarousel;
    el('matRow').hidden = p.fitMode !== 'fit';

    for (const btn of document.querySelectorAll('[data-layout]')) {
      const active = btn.dataset.layout === p.layout;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    for (const btn of document.querySelectorAll('[data-ratio]')) {
      const active = btn.dataset.ratio === p.ratio;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    el('fitFillBtn').classList.toggle('active', p.fitMode === 'fill');
    el('fitFillBtn').setAttribute('aria-pressed', String(p.fitMode === 'fill'));
    el('fitContainBtn').classList.toggle('active', p.fitMode === 'fit');
    el('fitContainBtn').setAttribute('aria-pressed', String(p.fitMode === 'fit'));

    el('matWhiteBtn').classList.toggle('active', p.mat === 'white');
    el('matWhiteBtn').setAttribute('aria-pressed', String(p.mat === 'white'));
    el('matDarkBtn').classList.toggle('active', p.mat === 'dark');
    el('matDarkBtn').setAttribute('aria-pressed', String(p.mat === 'dark'));

    el('fmtJpgBtn').classList.toggle('active', p.format === 'jpg');
    el('fmtJpgBtn').setAttribute('aria-pressed', String(p.format === 'jpg'));
    el('fmtPngBtn').classList.toggle('active', p.format === 'png');
    el('fmtPngBtn').setAttribute('aria-pressed', String(p.format === 'png'));

    el('guidesBtn').classList.toggle('active', p.showGuides);
    el('guidesBtn').setAttribute('aria-pressed', String(p.showGuides));

    slidesRange.value = String(p.slides);
    slidesOut.textContent = String(p.slides);
    el('slidesMinus').disabled = p.slides <= 2;
    el('slidesPlus').disabled = p.slides >= 10;

    orderSelect.value = p.order;
    zoomRange.value = String(Math.round(state.zoom * 100));
    zoomOut.textContent = Math.round(state.zoom * 100) + '%';

    const { cols, rows } = gridDims();
    const total = cols * rows;
    const ratio = tileRatio();
    el('outputMeta').textContent = t('metaSummary', {
      count: total,
      w: ratio.pxW,
      h: ratio.pxH,
      fmt: p.format.toUpperCase()
    });
    el('photoMeta').textContent = state.origW ? `${state.origW}×${state.origH}` : '';
    el('sequenceNote').textContent = isCarousel
      ? t('carouselNote', { n: String(total).padStart(2, '0') })
      : t('postingNote', { n: String(total).padStart(2, '0') });
  }

  // Translation
  el('version').textContent = `${RELEASE} · Beta · by TaiOne`;
  language.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

  function translate() {
    const code = currentLang();
    const dict = messages[code] || messages.en;
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = dict.appTitle || 'Grid Splitter';
    language.options[0].textContent = dict.auto;
    language.value = choice || 'auto';

    for (const id of ['language', 'help', 'close']) el(id).setAttribute('aria-label', dict[id]);
    el('rotateBtn').setAttribute('aria-label', dict.rotate);
    el('rotateBtn').title = dict.rotate;
    el('resetViewBtn').setAttribute('aria-label', dict.resetView);
    el('resetViewBtn').title = dict.resetView;
    el('guidesBtn').setAttribute('aria-label', dict.showGuides);
    el('guidesBtn').title = dict.showGuides;
    stageCanvas.setAttribute('aria-label', dict.canvasLabel);

    for (const node of document.querySelectorAll('[data-text]')) {
      const val = dict[node.dataset.text];
      if (val !== undefined) node.textContent = val;
    }

    const fb = el('feedback');
    if (fb) {
      const ver = typeof RELEASE === 'string' ? RELEASE : '';
      const params = new URLSearchParams({ app: 'photo-grid-split', v: ver, lang: code });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }
    syncControls();
    if (state.source) renderPreviews();
  }

  language.onchange = () => {
    choice = matchLanguage(language.value);
    try {
      if (choice) localStorage.setItem(LANG_KEY, choice);
      else localStorage.removeItem(LANG_KEY);
    } catch {}
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };
  window.addEventListener('languagechange', () => { if (!choice) translate(); });
  el('help').onclick = () => dialog.showModal();

  // Control wiring
  el('uploadBtn').onclick = () => fileInput.click();
  fileInput.onchange = () => {
    if (fileInput.files && fileInput.files[0]) loadImageFile(fileInput.files[0]);
  };

  el('sampleBtn').onclick = () => loadSample(state.sampleIndex + 1, true);

  el('rotateBtn').onclick = () => {
    state.rotation = (state.rotation + 90) % 360;
    state.panX = 0;
    state.panY = 0;
    scheduleRender(true);
  };

  el('resetViewBtn').onclick = () => {
    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
    state.rotation = 0;
    syncControls();
    scheduleRender(true);
  };

  el('guidesBtn').onclick = () => {
    state.prefs.showGuides = !state.prefs.showGuides;
    savePrefs();
    syncControls();
    scheduleRender(false);
  };

  el('modeGridBtn').onclick = () => {
    if (state.prefs.mode === 'grid') return;
    state.prefs.mode = 'grid';
    state.panX = 0;
    state.panY = 0;
    savePrefs();
    syncControls();
    scheduleRender(true);
  };

  el('modeCarouselBtn').onclick = () => {
    if (state.prefs.mode === 'carousel') return;
    state.prefs.mode = 'carousel';
    state.panX = 0;
    state.panY = 0;
    savePrefs();
    syncControls();
    scheduleRender(true);
  };

  for (const btn of document.querySelectorAll('[data-layout]')) {
    btn.onclick = () => {
      state.prefs.layout = btn.dataset.layout;
      state.panX = 0;
      state.panY = 0;
      savePrefs();
      syncControls();
      scheduleRender(true);
    };
  }

  for (const btn of document.querySelectorAll('[data-ratio]')) {
    btn.onclick = () => {
      state.prefs.ratio = btn.dataset.ratio;
      savePrefs();
      syncControls();
      scheduleRender(true);
    };
  }

  function setSlides(n) {
    state.prefs.slides = Math.min(10, Math.max(2, Math.round(n)));
    savePrefs();
    syncControls();
    scheduleRender(true);
  }
  slidesRange.oninput = () => setSlides(Number(slidesRange.value));
  el('slidesMinus').onclick = () => setSlides(state.prefs.slides - 1);
  el('slidesPlus').onclick = () => setSlides(state.prefs.slides + 1);

  el('fitFillBtn').onclick = () => {
    state.prefs.fitMode = 'fill';
    savePrefs();
    syncControls();
    scheduleRender(true);
  };
  el('fitContainBtn').onclick = () => {
    state.prefs.fitMode = 'fit';
    savePrefs();
    syncControls();
    scheduleRender(true);
  };

  el('matWhiteBtn').onclick = () => {
    state.prefs.mat = 'white';
    savePrefs();
    syncControls();
    scheduleRender(true);
  };
  el('matDarkBtn').onclick = () => {
    state.prefs.mat = 'dark';
    savePrefs();
    syncControls();
    scheduleRender(true);
  };

  el('fmtJpgBtn').onclick = () => {
    state.prefs.format = 'jpg';
    savePrefs();
    syncControls();
  };
  el('fmtPngBtn').onclick = () => {
    state.prefs.format = 'png';
    savePrefs();
    syncControls();
  };

  orderSelect.onchange = () => {
    state.prefs.order = orderSelect.value === 'reading' ? 'reading' : 'posting';
    savePrefs();
    syncControls();
    scheduleRender(true);
  };

  function setZoom(z) {
    state.zoom = Math.min(4, Math.max(1, z));
    zoomRange.value = String(Math.round(state.zoom * 100));
    zoomOut.textContent = Math.round(state.zoom * 100) + '%';
    scheduleRender(true);
  }
  zoomRange.oninput = () => setZoom(Number(zoomRange.value) / 100);

  el('downloadZipBtn').onclick = downloadZip;

  // Pointer drag & two-finger pinch zoom on the stage canvas
  const pointers = new Map();
  let lastPinchDist = 0;

  function pinchDistance() {
    const pts = [...pointers.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  }

  stageCanvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    stageCanvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) lastPinchDist = pinchDistance();
  });

  stageCanvas.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return;
    const prev = pointers.get(event.pointerId);
    const next = { x: event.clientX, y: event.clientY };
    pointers.set(event.pointerId, next);

    if (pointers.size === 1 && state.stageBox.w > 0 && state.stageBox.h > 0) {
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      state.panX += dx / (state.stageBox.w / 2);
      state.panY += dy / (state.stageBox.h / 2);
      scheduleRender(true);
    } else if (pointers.size >= 2) {
      const dist = pinchDistance();
      if (lastPinchDist > 8 && dist > 8) {
        setZoom(state.zoom * (dist / lastPinchDist));
      }
      lastPinchDist = dist;
    }
  });

  function endPointer(event) {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) lastPinchDist = 0;
  }
  stageCanvas.addEventListener('pointerup', endPointer);
  stageCanvas.addEventListener('pointercancel', endPointer);

  stageCanvas.addEventListener('wheel', event => {
    event.preventDefault();
    const step = event.deltaY > 0 ? -0.1 : 0.1;
    setZoom(state.zoom + step);
  }, { passive: false });

  // Keyboard panning & zoom when canvas has focus
  stageCanvas.addEventListener('keydown', event => {
    const step = event.shiftKey ? 0.12 : 0.04;
    if (event.key === 'ArrowLeft') { event.preventDefault(); state.panX -= step; scheduleRender(true); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); state.panX += step; scheduleRender(true); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); state.panY -= step; scheduleRender(true); }
    else if (event.key === 'ArrowDown') { event.preventDefault(); state.panY += step; scheduleRender(true); }
    else if (event.key === '+' || event.key === '=') { event.preventDefault(); setZoom(state.zoom + 0.15); }
    else if (event.key === '-') { event.preventDefault(); setZoom(state.zoom - 0.15); }
    else if (event.key === '0') { event.preventDefault(); el('resetViewBtn').click(); }
  });

  // Drag & drop image import on stageFrame
  let dragDepth = 0;
  stageFrame.addEventListener('dragenter', event => {
    event.preventDefault();
    dragDepth++;
    stageFrame.classList.add('drag-over');
    dropOverlay.hidden = false;
  });
  stageFrame.addEventListener('dragover', event => {
    event.preventDefault();
  });
  stageFrame.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      stageFrame.classList.remove('drag-over');
      dropOverlay.hidden = true;
    }
  });
  stageFrame.addEventListener('drop', event => {
    event.preventDefault();
    dragDepth = 0;
    stageFrame.classList.remove('drag-over');
    dropOverlay.hidden = true;
    const file = event.dataTransfer?.files?.[0];
    if (file) loadImageFile(file);
  });

  // Resize observer & lifecycle cleanup
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => scheduleRender(false));
    ro.observe(stageFrame);
  }
  window.addEventListener('resize', () => scheduleRender(false));
  window.addEventListener('pagehide', () => {
    clearTimeout(state.previewTimer);
    clearTimeout(toastTimer);
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    } else if (!document.hidden && state.source) {
      scheduleRender(false);
    }
  });

  // Initial load
  translate();
  loadSample(0, false);
})();
