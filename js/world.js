// DragonFly: cenarios em paralaxe. Todas as camadas sao pre-renderizadas em canvas offscreen
// de 512 px de largura (emenda perfeita) e copiadas com drawImage a cada quadro.
(() => {
  'use strict';
  const DF = (window.DF = window.DF || {});
  const TILE = 512;
  const SKY_H = 208;
  const GY = 208;
  const GROUND_H = 32;
  const OUT = '#1b1238';
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  // ---------- utilitarios ----------
  const mod = (a, m) => ((a % m) + m) % m;

  // hash deterministico (nunca Math.random dentro do desenho)
  const hash = (a, b = 0) => {
    let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };

  // gerador pseudoaleatorio com semente (usado so para layout, na pre-renderizacao)
  const rng = (seed) => {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  const mk = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return { c, g };
  };

  // pinta regioes horizontais com fillRect (uma chamada por trecho de mesma cor)
  function paint(g, x0, y0, w, h, fn) {
    for (let y = 0; y < h; y++) {
      const Y = y0 + y;
      let run = null;
      let start = 0;
      for (let x = 0; x <= w; x++) {
        const col = x < w ? fn(x0 + x, Y) : null;
        if (col !== run) {
          if (run) {
            g.fillStyle = run;
            g.fillRect(x0 + start, Y, x - start, 1);
          }
          run = col;
          start = x;
        }
      }
    }
  }

  // formas (coordenadas do objeto)
  const el = (cx, cy, rx, ry) => (X, Y) =>
    ((X - cx) * (X - cx)) / (rx * rx) + ((Y - cy) * (Y - cy)) / (ry * ry) <= 1;
  const circ = (cx, cy, r) => el(cx, cy, r, r);
  const box = (x0, y0, x1, y1) => (X, Y) => X >= x0 && X <= x1 && Y >= y0 && Y <= y1;
  const un = (...fs) => (X, Y) => fs.some((f) => f(X, Y));

  // contorno fora da forma; luz do alto a esquerda: realce no canto superior esquerdo,
  // sombra no inferior direito, textura pontual com hash
  const shadeAt = (inS, X, Y, p, tex) => {
    if (!inS(X, Y)) {
      return p.o && (inS(X + 1, Y) || inS(X - 1, Y) || inS(X, Y + 1) || inS(X, Y - 1)) ? p.o : null;
    }
    if (!inS(X - 2, Y - 2)) return p.h;
    if (!inS(X + 2, Y + 2)) return p.s;
    if (p.t && tex && hash(X, Y) < tex) return p.t;
    return p.b;
  };

  // desenha uma forma em volta de 0..512 com copias em -512, 0 e +512 (emenda perfeita)
  function wrapPaint(g, bb, fn) {
    for (const dx of [-TILE, 0, TILE]) {
      if (bb[2] + dx < -3 || bb[0] + dx > TILE + 3) continue;
      paint(g, bb[0] + dx - 1, bb[1] - 1, bb[2] - bb[0] + 3, bb[3] - bb[1] + 3, (X, Y) => fn(X - dx, Y));
    }
  }
  const sh = (inS, p, tex = 0) => (X, Y) => shadeAt(inS, X, Y, p, tex);

  // discos concentricos: rings de fora para dentro [[raio, cor], ...]
  function disc(g, cx, cy, rings) {
    const R = rings[0][0];
    paint(g, cx - R - 1, cy - R - 1, 2 * R + 3, 2 * R + 3, (X, Y) => {
      const d = (X - cx) * (X - cx) + (Y - cy) * (Y - cy);
      for (let k = rings.length - 1; k >= 0; k--) if (d <= rings[k][0] * rings[k][0]) return rings[k][1];
      return null;
    });
  }

  function flower(g, x, y, c, pt) {
    g.fillStyle = pt;
    g.fillRect(x - 1, y, 3, 1);
    g.fillRect(x, y - 1, 1, 3);
    g.fillStyle = c;
    g.fillRect(x, y, 1, 1);
  }

  // ---------- ceu ----------
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));

  // gradiente com dithering ordenado (Bayer 4x4) entre as cores da lista
  function buildSky(cfg) {
    const { c, g } = mk(TILE, SKY_H);
    const cols = cfg.sky.map(rgb);
    const N = cols.length;
    const img = g.createImageData(TILE, SKY_H);
    const d = img.data;
    for (let y = 0; y < SKY_H; y++) {
      const v = (y / (SKY_H - 1)) * (N - 1);
      const lo = Math.min(N - 2, Math.floor(v));
      const fr = v - lo;
      for (let x = 0; x < TILE; x++) {
        const th = (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
        const col = cols[fr > th ? lo + 1 : lo];
        const i = (y * TILE + x) * 4;
        d[i] = col[0];
        d[i + 1] = col[1];
        d[i + 2] = col[2];
        d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    if (cfg.decor) cfg.decor(g);
    return c;
  }

  function decorDay(g) {
    const cx = 84;
    const cy = 40;
    g.fillStyle = '#fff3a0';
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      g.fillRect(Math.round(cx + Math.cos(a) * 21) - 1, Math.round(cy + Math.sin(a) * 21) - 1, 2, 2);
    }
    wrapPaint(
      g,
      [cx - 16, cy - 16, cx + 16, cy + 16],
      sh(circ(cx, cy, 15), { o: '#e8900f', h: '#fff8c4', b: '#ffe066', s: '#ffc53a' })
    );
  }

  function decorSunset(g) {
    disc(g, 330, 132, [
      [30, '#ffc28a'],
      [24, '#ffb070'],
      [18, '#ffd27a'],
      [12, '#fff0a6'],
    ]);
  }

  function decorNight(g) {
    disc(g, 440, 38, [
      [21, '#26317a'],
      [17, '#38479a'],
    ]);
    wrapPaint(g, [427, 25, 453, 51], sh(circ(440, 38, 13), { o: '#b9c7f5', h: '#ffffff', b: '#e9eeff', s: '#b4bfe9' }));
    g.fillStyle = '#b4bfe9';
    [
      [434, 33],
      [444, 42],
      [437, 44],
    ].forEach(([x, y]) => g.fillRect(x, y, 2, 2));
  }

  // ---------- camadas (cada uma vira um canvas 512 x 208) ----------
  const BUILD = {
    clouds(L) {
      const { c, g } = mk(TILE, SKY_H);
      const R = rng(L.seed);
      const p = L.p;
      for (let i = 0; i < L.n; i++) {
        const cx = Math.round(R() * TILE);
        const base = Math.round(L.y0 + R() * (L.y1 - L.y0));
        const s = Math.round(L.s0 + R() * (L.s1 - L.s0));
        const inS = un(
          box(cx - 2 * s, base - s, cx + 2 * s, base),
          circ(cx - 2 * s, base - s, Math.round(0.9 * s)),
          circ(cx, base - Math.round(1.6 * s), Math.round(1.2 * s)),
          circ(cx + 2 * s, base - s, Math.round(0.9 * s)),
          circ(cx + s, base - Math.round(2.2 * s), Math.round(0.9 * s))
        );
        wrapPaint(g, [cx - 3 * s - 1, base - 3 * s, cx + 3 * s + 1, base], (X, Y) => {
          const col = shadeAt(inS, X, Y, p, 0);
          return col === p.b && Y >= base - 1 ? p.s : col; // faixa de sombra na base
        });
      }
      return c;
    },

    hills(L) {
      const { c, g } = mk(TILE, SKY_H);
      const R = rng(L.seed);
      for (let i = 0; i < L.n; i++) {
        const cx = Math.round((i + 0.15 + R() * 0.7) * (TILE / L.n));
        const rx = Math.round(L.rx[0] + R() * (L.rx[1] - L.rx[0]));
        const ry = Math.round(L.ry[0] + R() * (L.ry[1] - L.ry[0]));
        wrapPaint(g, [cx - rx, GY - ry, cx + rx, GY], sh(el(cx, GY, rx, ry), L.p, L.tex));
      }
      return c;
    },

    // fileiras flutuantes de 3 a 5 blocos de tijolo, com um bloco dourado liso com rebites no meio
    islands(L) {
      const { c, g } = mk(TILE, SKY_H);
      const R = rng(L.seed);
      const P = L.p;
      const S = 12; // lado do bloco
      for (let i = 0; i < L.n; i++) {
        const cx = Math.round(R() * TILE);
        const top = Math.round(L.y0 + R() * (L.y1 - L.y0));
        const nb = 3 + Math.floor(R() * 3);
        const x0 = cx - Math.round((nb * S) / 2);
        const x1 = x0 + nb * S;
        const gold = Math.floor(nb / 2);
        const inRow = (X, Y) => X >= x0 && X < x1 && Y >= top && Y < top + S;
        wrapPaint(g, [x0 - 1, top - 1, x1 + 1, top + S + 1], (X, Y) => {
          if (!inRow(X, Y)) {
            return inRow(X + 1, Y) || inRow(X - 1, Y) || inRow(X, Y + 1) || inRow(X, Y - 1) ? P.o : null;
          }
          const k = Math.floor((X - x0) / S);
          const lx = X - x0 - k * S;
          const ly = Y - top;
          if (lx === 0 || ly === 0 || ly === S - 1 || (k === nb - 1 && lx === S - 1)) return P.o; // contorno de cada bloco
          if (k === gold) { // bloco dourado liso com rebites
            if ((lx === 2 || lx === S - 3) && (ly === 2 || ly === S - 3)) return P.rv;
            if (lx === 1 || ly === 1) return P.gh;
            if (lx === S - 2 || ly === S - 2) return P.gs;
            return P.gb;
          }
          if (ly === S / 2) return P.m;                                  // junta horizontal
          if (lx === (ly < S / 2 ? S / 2 : (k & 1 ? 3 : 8))) return P.m; // junta vertical alternada
          if (lx === 1 || ly === 1) return P.h;
          if (lx === S - 2 || ly === S - 2) return P.s;
          return P.b;
        });
      }
      return c;
    },

    // arbustos com flores
    bushes(L) {
      const { c, g } = mk(TILE, SKY_H);
      const R = rng(L.seed);
      const sb = GY - 1;
      for (let i = 0; i < L.n; i++) {
        const cx = Math.round((i + 0.1 + R() * 0.8) * (TILE / L.n));
        const r = Math.round(6 + R() * 4);
        const body = un(
          circ(cx - r, sb - Math.round(r * 0.7), Math.round(r * 0.8)),
          circ(cx, sb - r, r),
          circ(cx + r, sb - Math.round(r * 0.7), Math.round(r * 0.8)),
          box(cx - 2 * r, sb - Math.round(r * 0.7), cx + 2 * r, sb)
        );
        const inS = (X, Y) => Y <= sb && body(X, Y);
        wrapPaint(g, [cx - 2 * r, sb - 2 * r, cx + 2 * r, sb], sh(inS, L.p, 0));
        const nF = 1 + Math.floor(R() * 3);
        for (let k = 0; k < nF; k++) {
          const fx = cx + Math.round((R() - 0.5) * r * 2.4);
          const fy = sb - 2 * r + 3 + Math.round(R() * (r - 3));
          const pal = L.flowers[Math.floor(R() * L.flowers.length)];
          for (const dx of [-TILE, 0, TILE]) flower(g, fx + dx, fy, pal[0], pal[1]);
        }
      }
      return c;
    },

    // cavernas: rocha pendurada do teto
    stalactites(L) {
      const { c, g } = mk(TILE, SKY_H);
      const R = rng(L.seed);
      for (let i = 0; i < L.n; i++) {
        const cx = Math.round(R() * TILE);
        const len = Math.round(L.len[0] + R() * (L.len[1] - L.len[0]));
        const w = Math.round(L.w[0] + R() * (L.w[1] - L.w[0]));
        const inS = (X, Y) => Math.abs(X - cx) <= w && Y <= len * (1 - Math.abs(X - cx) / w);
        wrapPaint(g, [cx - w, -20, cx + w, len], sh(inS, L.p, L.tex));
      }
      return c;
    },

    // cavernas: estalagmites, com tochas presas na parede
    stalagmites(L) {
      const { c, g } = mk(TILE, SKY_H);
      const R = rng(L.seed);
      for (let i = 0; i < L.n; i++) {
        const cx = Math.round(R() * TILE);
        const h = Math.round(L.h[0] + R() * (L.h[1] - L.h[0]));
        const w = Math.round(L.w[0] + R() * (L.w[1] - L.w[0]));
        const top = GY - h;
        const inS = (X, Y) => Y >= top && Y < GY && Math.abs(X - cx) <= (w * (Y - top)) / h;
        wrapPaint(g, [cx - w, top - 1, cx + w, GY - 1], sh(inS, L.p, L.tex));
      }
      for (const tx of L.torch || []) {
        for (const dx of [-TILE, 0, TILE]) {
          const x = tx + dx;
          g.fillStyle = OUT;
          g.fillRect(x - 4, 120, 9, 6);
          g.fillRect(x - 2, 126, 5, 13);
          g.fillStyle = '#5a3b2a';
          g.fillRect(x - 3, 121, 7, 4);
          g.fillStyle = '#8a5a34';
          g.fillRect(x - 1, 126, 3, 12);
        }
      }
      return c;
    },

    // cristais de cor (cyan e rosa)
    crystals(L) {
      const { c, g } = mk(TILE, SKY_H);
      const R = rng(L.seed);
      for (let i = 0; i < L.n; i++) {
        const cx = Math.round(R() * TILE);
        const h = Math.round(L.h[0] + R() * (L.h[1] - L.h[0]));
        const w = Math.round(L.w[0] + R() * (L.w[1] - L.w[0]));
        const P = R() < 0.4 ? L.p2 : L.p;
        const top = GY - h;
        const inS = (X, Y) =>
          Y >= top && Y < GY && Math.abs(X - cx) <= w * (1 - Math.abs((Y - top) / h - 0.45) / 0.45);
        wrapPaint(g, [cx - w, top - 1, cx + w, GY - 1], sh(inS, P, 0.12));
      }
      return c;
    },

    // estrelas: pontos fixos; algumas com cruz que pisca no overlay
    stars(L) {
      const { c, g } = mk(TILE, SKY_H);
      const R = rng(L.seed);
      L.tw = [];
      for (let i = 0; i < L.n; i++) {
        const x = 2 + Math.floor(R() * (TILE - 4));
        const y = 4 + Math.floor(R() * 120);
        const k = R();
        if (k < 0.18) {
          g.fillStyle = '#8fb4ff';
          g.fillRect(x - 1, y, 3, 1);
          g.fillRect(x, y - 1, 1, 3);
          g.fillStyle = '#ffffff';
          g.fillRect(x, y, 1, 1);
          L.tw.push([x, y]);
        } else {
          g.fillStyle = k < 0.7 ? '#ffffff' : k < 0.9 ? '#cfe3ff' : '#ffe9a8';
          g.fillRect(x, y, 1, 1);
        }
      }
      return c;
    },
  };

  // ---------- mundos ----------
  const CYAN = { o: OUT, h: '#ecfdff', b: '#56e0ff', s: '#2a8fc0', t: '#7feaff' };
  const PINK = { o: OUT, h: '#ffe6fb', b: '#ff7ad9', s: '#b03f9a', t: '#ff9ae3' };

  const WORLDS = [
    { // 0: jardim de dia
      top: '#2f9be8',
      sky: ['#2f9be8', '#5bbcf4', '#92dbff', '#d2f5ff'],
      decor: decorDay,
      G: { cap: true, gl: '#d9ff8a', g: '#6fd64a', gd: '#2f8f3c', o: OUT, d: '#e0a25a', d2: '#c98646', dl: '#f6cb8a', dd: '#a86a35' },
      layers: [
        { k: 'clouds', f: 0.08, seed: 11, n: 5, y0: 16, y1: 48, s0: 4, s1: 6,
          p: { o: '#5b8fd0', h: '#ffffff', b: '#f7fcff', s: '#cde9ff' } },
        { k: 'hills', f: 0.05, seed: 21, n: 4, rx: [70, 100], ry: [44, 60], tex: 0.05,
          p: { o: '#6aaec0', h: '#dcfbf0', b: '#a9e6cc', s: '#86cdb4', t: '#bff0da' } },
        { k: 'islands', f: 0.1, seed: 31, n: 4, y0: 52, y1: 96,
          p: { o: OUT, h: '#f0b7a2', b: '#cf8470', s: '#9a5a4a', m: '#7a4a42', gb: '#d9b56a', gh: '#f3dca0', gs: '#a6823f', rv: '#7a5a2a' } },
        { k: 'clouds', f: 0.16, seed: 41, n: 5, y0: 56, y1: 100, s0: 6, s1: 8,
          p: { o: '#3d6fbd', h: '#ffffff', b: '#fbfdff', s: '#c4e2ff' } },
        { k: 'hills', f: 0.25, seed: 51, n: 3, rx: [60, 85], ry: [30, 44], tex: 0.12,
          p: { o: OUT, h: '#c4f77a', b: '#6fd34a', s: '#3c9a48', t: '#58bf56' } },
        { k: 'bushes', f: 0.5, seed: 61, n: 7,
          p: { o: OUT, h: '#b9f27a', b: '#4fbf4f', s: '#2a8040', t: '#3fa84a' },
          flowers: [['#ffd23f', '#ff6fa8'], ['#ffffff', '#ffd23f'], ['#ff6fa8', '#ffffff']] },
      ],
    },
    { // 1: por do sol
      top: '#2b1d5c',
      sky: ['#2b1d5c', '#6a3b9c', '#c0558e', '#ff8f6b', '#ffd08a'],
      decor: decorSunset,
      G: { gl: '#ffc3e6', g: '#b56ad6', gd: '#6b2f8f', o: OUT, d: '#8a4fa0', d2: '#743f8c', dl: '#c07ed0', dd: '#4f2a6e' },
      layers: [
        { k: 'clouds', f: 0.07, seed: 12, n: 4, y0: 18, y1: 56, s0: 4, s1: 7,
          p: { o: '#7a2f7a', h: '#ffe0c4', b: '#ffb8a0', s: '#e27d92' } },
        { k: 'hills', f: 0.05, seed: 22, n: 4, rx: [70, 100], ry: [50, 66], tex: 0.05,
          p: { o: '#4b2a6e', h: '#a77fd0', b: '#8457b0', s: '#643f94', t: '#9466bd' } },
        { k: 'islands', f: 0.1, seed: 32, n: 3, y0: 60, y1: 100,
          p: { o: OUT, h: '#d7a6c6', b: '#b07ba6', s: '#7e5383', m: '#5a3a66', gb: '#c9a46e', gh: '#e2c596', gs: '#8f7046', rv: '#5a4424' } },
        { k: 'clouds', f: 0.15, seed: 42, n: 5, y0: 50, y1: 100, s0: 6, s1: 9,
          p: { o: '#8a2f6f', h: '#ffd6bd', b: '#ffa6a0', s: '#dd6f8f' } },
        { k: 'hills', f: 0.25, seed: 52, n: 3, rx: [60, 90], ry: [30, 44], tex: 0.1,
          p: { o: OUT, h: '#e28bbf', b: '#b0508f', s: '#7b2f74', t: '#9a3f82' } },
        { k: 'bushes', f: 0.5, seed: 62, n: 6,
          p: { o: OUT, h: '#ff9f6b', b: '#c0456f', s: '#7a2a62', t: '#a23b72' },
          flowers: [['#ffd23f', '#ffa45c'], ['#ffb3e0', '#ff7ab6']] },
      ],
    },
    { // 2: caverna
      top: '#1e1936',
      sky: ['#1e1936', '#282245', '#322b55', '#3b3566'],
      fire: true,
      G: { gl: '#a9a6e0', g: '#7676b8', gd: '#4a4a8a', o: OUT, d: '#4d4780', d2: '#403a6e', dl: '#6a64a0', dd: '#2e2a58' },
      layers: [
        { k: 'islands', f: 0.1, seed: 33, n: 3, y0: 70, y1: 112,
          p: { o: OUT, h: '#7d78b0', b: '#5a5690', s: '#3a3668', m: '#2e2a55', gb: '#9c8a52', gh: '#c4b27a', gs: '#6a5b30', rv: '#3d3418' } },
        { k: 'stalactites', f: 0.05, seed: 13, n: 12, len: [16, 44], w: [6, 12], tex: 0.1,
          p: { o: OUT, h: '#6a60a0', b: '#4a4282', s: '#2e2960', t: '#3d3774' } },
        { k: 'hills', f: 0.1, seed: 23, n: 4, rx: [80, 120], ry: [40, 62], tex: 0.15,
          p: { o: '#16112e', h: '#4d4585', b: '#3a3368', s: '#2a2550', t: '#433c78' } },
        { k: 'stalagmites', f: 0.25, seed: 53, n: 6, h: [24, 40], w: [9, 14], tex: 0.22, torch: [70, 250, 420],
          p: { o: OUT, h: '#7b6fb0', b: '#564d8e', s: '#3a3368', t: '#63599c' } },
        { k: 'crystals', f: 0.5, seed: 63, n: 9, h: [12, 24], w: [3, 6], p: CYAN, p2: PINK },
      ],
    },
    { // 3: noite estrelada
      top: '#0b0d26',
      sky: ['#0b0d26', '#131840', '#1b2360', '#243075'],
      decor: decorNight,
      G: { gl: '#5fd6c8', g: '#2f8f88', gd: '#1d5f66', o: OUT, d: '#2a3266', d2: '#222a58', dl: '#3c4680', dd: '#171d44' },
      layers: [
        { k: 'stars', f: 0.02, seed: 14, n: 70 },
        { k: 'islands', f: 0.1, seed: 34, n: 3, y0: 60, y1: 110,
          p: { o: '#080a1e', h: '#4a5aa0', b: '#2f3d78', s: '#1e2856', m: '#18204a', gb: '#7f7448', gh: '#a8a070', gs: '#55502c', rv: '#2e2a18' } },
        { k: 'hills', f: 0.05, seed: 24, n: 4, rx: [80, 110], ry: [40, 60], tex: 0.05,
          p: { o: '#080a1e', h: '#2a3a70', b: '#1c2a58', s: '#141e42', t: '#213064' } },
        { k: 'clouds', f: 0.12, seed: 44, n: 4, y0: 40, y1: 90, s0: 5, s1: 8,
          p: { o: '#080b20', h: '#3a4a8a', b: '#2a3670', s: '#1c2552' } },
        { k: 'hills', f: 0.25, seed: 54, n: 3, rx: [60, 90], ry: [30, 44], tex: 0.08,
          p: { o: OUT, h: '#34508a', b: '#1f3262', s: '#14204a', t: '#27407a' } },
        { k: 'bushes', f: 0.5, seed: 64, n: 6,
          p: { o: OUT, h: '#4a6ea8', b: '#253f72', s: '#16285a', t: '#2d4c85' },
          flowers: [['#e8f2ff', '#9fd0ff']] },
      ],
    },
  ];

  const cfgOf = (w) => WORLDS[mod(w | 0, WORLDS.length)];

  // ---------- chao ----------
  function buildGround(G) {
    const { c, g } = mk(TILE, GROUND_H);
    const gh = (X) => 4 + (hash(X, 3) < 0.4 ? 1 : 0) + (hash(X, 4) < 0.2 ? 1 : 0); // altura da grama
    paint(g, 0, 0, TILE, GROUND_H, (X, Y) => {
      const row = Y >> 4;
      const ly = Y & 15;
      const lx = X & 15;
      const bx = X >> 4;
      if (lx === 15 || ly === 15) return G.o; // junta escura entre blocos
      if (G.cap && row === 0 && ly < gh(X)) { // topo de grama
        if (ly === 0) return G.gl;
        if (ly === gh(X) - 1) return G.gd;
        return G.g;
      }
      if (lx === 0 || ly === 0) return G.dl;  // relevo: luz em cima e a esquerda
      if (lx === 14 || ly === 14) return G.dd; // relevo: sombra embaixo e a direita
      if ((lx === 1 || lx === 14) && (ly === 1 || ly === 14)) return G.o; // cantos marcados
      if (hash(X, Y) < 0.06) return G.dd;      // textura de pedra
      if (hash(X + 9, Y + 5) < 0.05) return G.dl;
      const face = hash(bx, row) < 0.3 ? G.d2 : G.d;
      if (ly === 7) return G.dd;                               // junta horizontal do tijolo
      if (lx === (ly < 7 ? 8 : (bx & 1 ? 4 : 12))) return G.dd; // junta vertical alternada
      return face;
    });
    return c;
  }

  // ---------- desenho ----------
  // desenha um canvas de largura 512 em paralaxe, cobrindo 0..W
  function tile(ctx, img, W, scroll, f, y) {
    const off = mod(Math.round(scroll * f), TILE);
    for (let x = -off; x < W; x += TILE) ctx.drawImage(img, x, y);
  }

  // estrelas piscando: laço por índice, sem callbacks nem arrays por quadro
  function overlayStars(ctx, L, W, scroll, t) {
    ctx.fillStyle = '#ffffff';
    const off = mod(Math.round(scroll * L.f), TILE);
    for (let i = 0; i < L.tw.length; i++) {
      if (Math.sin(t * 2.2 + i * 1.7) < 0.3) continue;
      const x = L.tw[i][0], y = L.tw[i][1];
      for (let k = -1; k <= 1; k++) {
        const X = x + k * TILE - off;
        if (X > -8 && X < W + 8) {
          ctx.fillRect(X - 1, y, 3, 1);
          ctx.fillRect(X, y - 1, 1, 3);
        }
      }
    }
  }

  function flame(ctx, x, y, t, i) {
    const k = Math.sin(t * 11 + i * 2.3) + Math.sin(t * 5.3 + i * 0.7);
    const h = k > 0.8 ? 6 : k > -0.2 ? 5 : 4;
    ctx.fillStyle = '#ff6b2e';
    ctx.fillRect(x - 2, y - h + 2, 5, h - 1);
    ctx.fillStyle = '#ffb02e';
    ctx.fillRect(x - 1, y - h, 3, h);
    ctx.fillStyle = '#fff3a0';
    ctx.fillRect(x, y - h + 2, 1, 2);
  }

  function overlayTorches(ctx, L, W, scroll, t) {
    const off = mod(Math.round(scroll * L.f), TILE);
    for (let i = 0; i < L.torch.length; i++) {
      for (let k = -1; k <= 1; k++) {
        const X = L.torch[i] + k * TILE - off;
        if (X > -8 && X < W + 8) flame(ctx, X, 121, t, i);
      }
    }
  }

  function overlayFireflies(ctx, W, scroll, t) {
    const off = mod(Math.round(scroll * 0.4), TILE);
    for (let i = 0; i < 14; i++) {
      if (Math.sin(t * 2.7 + i * 1.3) < -0.25) continue;
      const x = Math.round(20 + hash(i, 5) * 470 + Math.cos(t * 0.5 + i * 2) * 12);
      const y = Math.round(40 + hash(i, 6) * 120 + Math.sin(t * 0.8 + i) * 5);
      for (let k = -1; k <= 1; k++) {
        const X = x + k * TILE - off;
        if (X <= -8 || X >= W + 8) continue;
        ctx.fillStyle = '#5b5a2a';
        ctx.fillRect(X - 1, y, 3, 1);
        ctx.fillRect(X, y - 1, 1, 3);
        ctx.fillStyle = '#fff27a';
        ctx.fillRect(X, y, 1, 1);
      }
    }
  }

  DF.world = {
    draw(ctx, W, scroll, t, world) {
      const cfg = cfgOf(world);
      if (!cfg.skyCanvas) cfg.skyCanvas = buildSky(cfg);
      tile(ctx, cfg.skyCanvas, W, 0, 0, 0);
      for (let i = 0; i < cfg.layers.length; i++) {
        const L = cfg.layers[i];
        if (!L.c) L.c = BUILD[L.k](L);
        // tijolos flutuantes: mais claros e sem contraste de obstáculo
        ctx.globalAlpha = L.k === 'islands' ? 0.45 : 1;
        tile(ctx, L.c, W, scroll, L.f, 0);
        ctx.globalAlpha = 1;
        if (L.tw) overlayStars(ctx, L, W, scroll, t);
        if (L.torch) overlayTorches(ctx, L, W, scroll, t);
      }
      if (cfg.fire) overlayFireflies(ctx, W, scroll, t);
    },

    ground(ctx, W, scroll, t, world) {
      const cfg = cfgOf(world);
      if (!cfg.ground) cfg.ground = buildGround(cfg.G);
      tile(ctx, cfg.ground, W, scroll, 1, GY);
    },

    skyColor(world) {
      return cfgOf(world).top;
    },
  };
})();
