/* DragonFly: sprites pixel art (procedural, cache offscreen, sem Math.random na renderizacao). */
(() => {
  const DF = window.DF = window.DF || {};
  const K = '#1b1238';
  const PI = Math.PI;
  DF.sprites = DF.sprites || {};

  // ---------- utilitarios ----------
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').imageSmoothingEnabled = false;
    return c;
  }
  function mod(n, m) { return ((n % m) + m) % m; }
  function maskOf(w, h, fn) {
    const m = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (fn(x + 0.5, y + 0.5)) m[y * w + x] = 1;
    return m;
  }
  const ell = (cx, cy, rx, ry) => (px, py) => {
    const a = (px - cx) / rx, b = (py - cy) / ry;
    return a * a + b * b <= 1;
  };
  const seg = (x0, y0, x1, y1, r) => (px, py) => {
    const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy;
    let s = ((px - x0) * dx + (py - y0) * dy) / L;
    s = s < 0 ? 0 : s > 1 ? 1 : s;
    const qx = x0 + dx * s - px, qy = y0 + dy * s - py;
    return qx * qx + qy * qy <= r * r;
  };
  // folha: base em (bx,by), ponta em (tx,ty), largura maxima hw
  const leaf = (bx, by, tx, ty, hw) => (px, py) => {
    const dx = tx - bx, dy = ty - by, L = Math.sqrt(dx * dx + dy * dy);
    const s = ((px - bx) * dx + (py - by) * dy) / (L * L);
    if (s < 0 || s > 1) return false;
    const d = Math.abs((px - bx) * dy - (py - by) * dx) / L;
    return d <= hw * Math.sin(PI * s);
  };

  /*
   * compose: camadas em ordem (de tras para frente).
   *  {m, fill:[sombra, meio, luz]}  -> material com luz vinda do alto-esquerda (bisel automatico)
   *  {m, color}                     -> cor chapada (detalhes); conta como solido
   *  {m, wing:[preenchimento, borda]} -> asa translucida; nao gera contorno
   * O contorno escuro e gerado automaticamente nas celulas vazias vizinhas ao solido.
   */
  function compose(w, h, layers) {
    const n = w * h;
    const g = new Array(n).fill(null);
    const solid = new Uint8Array(n);
    for (const L of layers) {
      const m = L.m;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!m[i]) continue;
        if (L.wing) {
          const inner = y > 0 && m[i - w] && x > 0 && m[i - 1] && x < w - 1 && m[i + 1] && y < h - 1 && m[i + w];
          g[i] = inner ? L.wing[0] : L.wing[1];
          continue;
        }
        if (L.color) { g[i] = L.color; solid[i] = 1; continue; }
        const hi = !(y > 0 && m[i - w]) || !(x > 0 && m[i - 1]);
        const sh = !(x < w - 1 && m[i + 1]) || !(y < h - 1 && m[i + w]);
        g[i] = (hi && !sh) ? L.fill[2] : (sh && !hi) ? L.fill[0] : L.fill[1];
        solid[i] = 1;
      }
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (g[i] || solid[i]) continue;
      if ((x > 0 && solid[i - 1]) || (x < w - 1 && solid[i + 1]) ||
          (y > 0 && solid[i - w]) || (y < h - 1 && solid[i + w])) g[i] = K;
    }
    return g;
  }
  function toCanvas(w, h, g) {
    const c = canvas(w, h), x = c.getContext('2d');
    for (let i = 0; i < w * h; i++) {
      if (!g[i]) continue;
      x.fillStyle = g[i];
      x.fillRect(i % w, (i / w) | 0, 1, 1);
    }
    return c;
  }
  function memo(store, key, fn) {
    let v = store[key];
    if (!v) v = store[key] = fn();
    return v;
  }

  // =========================================================
  // CANOS: cano classico liso (estilo plataforma), sem aneis. Tile 40x32, corpo nas colunas 2..37.
  // Faixas verticais de brilho, boca larga com contorno e sombra logo abaixo da boca.
  // =========================================================
  const PIPE_PAL = [
    { hi: '#a6f06a', l: '#7fdc62', m: '#3fbf3a', d: '#2a9a30', dd: '#1c7a2c' },   // mundo 0: verde vivo
    { hi: '#ffc08a', l: '#f08a52', m: '#d0633a', d: '#a94a2c', dd: '#74301f' },   // mundo 1: terracota
    { hi: '#9ae0ec', l: '#55aabd', m: '#2e7d92', d: '#226274', dd: '#163f4f' },   // mundo 2: azul-petroleo
    { hi: '#c4fff0', l: '#5fe3c9', m: '#2bb39c', d: '#1f8a7d', dd: '#14605a' },   // mundo 3: noturno, destaca do fundo
  ];
  const PIPE_SHADE = 'rgba(27,18,56,0.35)';

  // cor da coluna q (2..37) do corpo do cano
  function pipeCol(P, q) {
    if (q <= 3) return P.l;
    if (q <= 5) return P.hi;      // faixa de brilho principal
    if (q <= 8) return P.m;
    if (q === 9) return P.l;      // filete de brilho
    if (q <= 25) return P.m;
    if (q === 26) return P.l;     // segundo filete, mais fraco
    if (q <= 30) return P.m;
    if (q <= 32) return P.d;
    return P.dd;                  // sombra a direita
  }

  function pipeTile(P) {
    const c = canvas(40, 32), x = c.getContext('2d');
    for (let r = 0; r < 32; r++) for (let q = 2; q <= 37; q++) {
      x.fillStyle = (q === 2 || q === 37) ? K : pipeCol(P, q);
      x.fillRect(q, r, 1, 1);
    }
    return c;
  }

  function mouthCanvas(P) {
    const W = 40, H = 14, c = canvas(W, H), x = c.getContext('2d');
    for (let r = 0; r < H; r++) for (let q = 0; q < W; q++) {
      let v;
      const edge = q === 1 || q === 38;
      if (r === 0 || r === H - 1 || q === 0 || q === W - 1) v = K;
      else if (r === 1) v = edge ? P.l : P.hi;     // luz no topo do aro
      else if (r === 2) v = edge ? P.m : P.l;
      else if (r <= 9) v = edge ? P.m : pipeCol(P, q);
      else if (r === 10) v = P.d;                   // sombra sob o aro
      else v = P.dd;
      x.fillStyle = v; x.fillRect(q, r, 1, 1);
    }
    return c;
  }

  const pipeStore = {};
  function pipeAssets(w) {
    return memo(pipeStore, w, () => ({ tile: pipeTile(PIPE_PAL[w]), mouth: mouthCanvas(PIPE_PAL[w]) }));
  }
  function tiled(ctx, img, dx, y0, y1) {
    let y = y0;
    while (y < y1) {
      const h = Math.min(32, y1 - y);
      ctx.drawImage(img, 0, 0, img.width, h, dx, y, img.width, h);
      y += h;
    }
  }
  DF.sprites.pipe = function (ctx, x, gapTop, gapBottom, world) {
    let w = Math.floor(+world || 0);
    w = w < 0 ? 0 : w > 3 ? 3 : w;
    const P = pipeAssets(w);
    x = Math.round(x); gapTop = Math.round(gapTop); gapBottom = Math.round(gapBottom);
    const G = DF.GROUND_Y || 208;
    const topMouth = gapTop - 14, botMouth = gapBottom;
    tiled(ctx, P.tile, x - 2, 0, topMouth);
    tiled(ctx, P.tile, x - 2, botMouth + 14, G);
    // sombra logo abaixo de cada boca
    ctx.fillStyle = PIPE_SHADE;
    ctx.fillRect(x, topMouth + 14, 36, 3);
    ctx.fillRect(x, botMouth + 14, 36, 3);
    ctx.drawImage(P.mouth, x - 2, topMouth);
    ctx.drawImage(P.mouth, x - 2, botMouth);
  };

  // =========================================================
  // MOEDA: dourada redonda 12x14, girando em 6 quadros (borda escura, face, brilho).
  // =========================================================
  const COIN_RX = [5.0, 4.3, 2.8, 1.3, 2.8, 4.3];
  const GOLD = ['#c46a10', '#ffb21c', '#fff0a0'];   // sombra, meio, luz
  const coinStore = {};
  function coinBase(f) {
    const W = 12, H = 14, rx = COIN_RX[f];
    const outer = ell(6, 7, rx, 5.9);
    const innerF = ell(6, 7, Math.max(0.5, rx - 1.6), 4.3);
    const body = maskOf(W, H, outer);
    const face = maskOf(W, H, innerF);
    const layers = [{ m: body, color: GOLD[0] }, { m: face, fill: GOLD }];
    if (rx > 2.5) {
      const sx = 6 - rx * 0.55;
      layers.push({ m: maskOf(W, H, seg(sx, 3.5, sx, 6.5, 0.45)), color: '#fffbe6' });
    }
    return toCanvas(W, H, compose(W, H, layers));
  }
  DF.sprites.coin = function (ctx, x, y, t) {
    const f = mod(Math.floor(t * 12), 6);
    ctx.drawImage(memo(coinStore, f, () => coinBase(f)), Math.round(x) - 6, Math.round(y) - 7);
  };

  // =========================================================
  // FLOR: 5 petalas vermelhas/laranja redondas, miolo creme, caule e duas folhas verdes (18x18).
  // Pulsa em 4 quadros. Sem rosto.
  // =========================================================
  const FL_PET = ['#a8201e', '#e8402e', '#ffa07a'];
  const FL_CEN = ['#d9b26a', '#fff1c0', '#ffffff'];
  const FL_STEM = ['#1e6b2a', '#3fae3f', '#8ee06a'];
  const PULSE = [1.0, 1.04, 1.08, 1.04];
  const PET_ANG = [-90, -18, 54, 126, 198].map((d) => d * PI / 180);
  const flowerStore = {};
  function flowerBase(f) {
    const W = 18, H = 18, s = PULSE[f], cx = 9, cy = 8;
    const centers = PET_ANG.map((a) => [cx + Math.cos(a) * 3.4, cy + Math.sin(a) * 3.4]);
    const petals = maskOf(W, H, (px, py) =>
      centers.some(([ex, ey]) => Math.hypot(px - ex, py - ey) <= 2.6 * s));
    const center = maskOf(W, H, ell(cx, cy, 2.2, 2.2));
    const stem = maskOf(W, H, seg(9, 11.5, 9, 17.0, 0.6));
    const leaves = maskOf(W, H, (px, py) =>
      leaf(9, 16, 3, 12, 2.0)(px, py) || leaf(9, 14, 15, 10, 2.0)(px, py));
    return toCanvas(W, H, compose(W, H, [
      { m: stem, fill: FL_STEM },
      { m: leaves, fill: FL_STEM },
      { m: petals, fill: FL_PET },
      { m: center, fill: FL_CEN },
    ]));
  }
  DF.sprites.flower = function (ctx, x, y, t) {
    const f = mod(Math.floor(t * 6), 4);
    ctx.drawImage(memo(flowerStore, f, () => flowerBase(f)), Math.round(x) - 9, Math.round(y) - 9);
  };

  // =========================================================
  // ESCUDO: bolha pixelada raio 18 (canvas 42x42), brilho girando em 8 fases.
  // =========================================================
  const shieldStore = {};
  function shieldBase(ph) {
    const N = 42, c = canvas(N, N), x = c.getContext('2d');
    const hc = ph * PI / 4 - PI;
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
      const dx = px + 0.5 - 21, dy = py + 0.5 - 21, d = Math.sqrt(dx * dx + dy * dy);
      let col = null;
      if (d < 16.2) { if ((px + py) % 2 === 0) col = 'rgba(170,235,255,0.35)'; }
      else if (d < 18.2) {
        let da = Math.atan2(dy, dx) - hc;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        col = Math.abs(da) < 0.6 ? '#ffffff' : '#7fdcff';
      } else if (d < 19.4) col = 'rgba(27,18,56,0.55)';
      if (col) { x.fillStyle = col; x.fillRect(px, py, 1, 1); }
    }
    return c;
  }
  DF.sprites.shield = function (ctx, x, y, t, left) {
    if (left !== undefined && left < 1.5 && mod(Math.floor(t * 8), 2) === 1) return; // pisca
    const ph = mod(Math.floor(t * 4), 8);
    ctx.drawImage(memo(shieldStore, ph, () => shieldBase(ph)), Math.round(x) - 21, Math.round(y) - 21);
  };

  // =========================================================
  // BESOURO inimigo, 22x18, virado para a esquerda, asas batendo em 4 quadros.
  // =========================================================
  const SHELL = ['#8e1734', '#e0363f', '#ff8a6b'];
  const BHEAD = ['#2e1a52', '#4b2f7d', '#7d5ac0'];
  const BWING_RY = [2.6, 1.5, 0.7, 1.5];
  const beetleStore = {};
  function beetleBase(f) {
    const W = 22, H = 18;
    const shell = maskOf(W, H, ell(12.5, 9.6, 7.0, 5.0));
    const head = maskOf(W, H, ell(4.6, 9.0, 3.2, 3.0));
    const wing = maskOf(W, H, ell(12.2, 3.0, 6.4, BWING_RY[f]));
    const spot1 = maskOf(W, H, ell(15.8, 8.6, 1.6, 1.4));
    const spot2 = maskOf(W, H, ell(10.2, 11.6, 1.5, 1.3));
    const spot3 = maskOf(W, H, ell(15.6, 12.6, 1.0, 0.9));
    const horns = maskOf(W, H, (px, py) => seg(3.0, 6.5, 1.0, 2.5, 0.5)(px, py) || seg(5.5, 6.2, 6.0, 2.2, 0.5)(px, py));
    const legs = maskOf(W, H, (px, py) =>
      seg(9.5, 14.8, 7.5, 16.8, 0.5)(px, py) || seg(12.5, 15.0, 12.0, 17.0, 0.5)(px, py) || seg(15.5, 14.8, 17.5, 16.8, 0.5)(px, py));
    const eyeW = maskOf(W, H, ell(4.2, 8.9, 1.7, 1.6));
    const pupil = maskOf(W, H, ell(3.0, 9.1, 0.8, 0.8));
    const brow = maskOf(W, H, seg(2.0, 6.9, 5.8, 7.6, 0.45));
    return toCanvas(W, H, compose(W, H, [
      { m: wing, wing: ['rgba(200,240,255,0.38)', 'rgba(235,252,255,0.8)'] },
      { m: shell, fill: SHELL },
      { m: spot1, color: '#4a0a1e' },
      { m: spot2, color: '#4a0a1e' },
      { m: spot3, color: '#4a0a1e' },
      { m: head, fill: BHEAD },
      { m: horns, color: K },
      { m: legs, color: K },
      { m: eyeW, color: '#ffffff' },
      { m: pupil, color: K },
      { m: brow, color: K },
    ]));
  }
  DF.sprites.beetle = function (ctx, x, y, t) {
    const f = mod(Math.floor(t * 14), 4);
    ctx.drawImage(memo(beetleStore, f, () => beetleBase(f)), Math.round(x) - 11, Math.round(y) - 9);
  };

})();
