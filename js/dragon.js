/* DragonFly: dragao filhote desenhado com caminhos vetoriais (antialias), cache por quadro em escala S=4.
   Sem Math.random na renderizacao. Assinatura: DF.sprites.hero(ctx, x, y, angle, t, state). */
(() => {
  const DF = window.DF = window.DF || {};
  const PI = Math.PI;
  const S = 4;            // pixels de cache por pixel virtual
  const K = 0.8;          // escala do desenho: silhueta ~28x24 px virtuais (antes ~48x42)
  const B = 38;           // lado do sprite em px virtuais (centro = pivo de rotacao)
  const CW = B * S;       // lado do canvas de cache em px
  const STEP = PI / 30;   // passo de angulo do cache
  const OUT = '#1e3556';  // contorno azul-escuro, 1 px virtual
  const LW = 2 / K;       // traco de 2 px (metade por dentro, coberta pelo preenchimento)
  const INK = '#1b1238';

  // paleta (mesmo estilo da versao anterior)
  const BLUE = ['#2b6a94', '#4a9cc4', '#7cc4e0'];   // sombra, meio, luz
  const ORNG = ['#b04a26', '#e8703a', '#f79a5c'];   // asa: sombra, meio, luz
  const CREAM = ['#c9a86a', '#f0dca8', '#fff3cf'];  // barriga / chifres
  const CREST = ['#a33a22', '#e4663a', '#f7a06a'];  // crista
  const SPOT = '#cdeffa';
  const FINGER = '#7a2c1c';
  const IRIS = '#2f86c4';
  const PUPIL = '#142650';
  const STRIPE = '#8a4a2b';
  const BLUSH = '#f58a8a';

  function mod(n, m) { return ((n % m) + m) % m; }

  // ---------- formas (cada uma e uma funcao c => caminho) ----------
  const circ = (x, y, r) => c => { c.moveTo(x + r, y); c.arc(x, y, r, 0, 2 * PI); };
  const ell = (x, y, rx, ry, rot = 0) => c => {
    c.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot));
    c.ellipse(x, y, rx, ry, rot, 0, 2 * PI);
  };
  const withClip = (c, list, fn) => {
    c.save(); c.beginPath();
    for (const b of list) b(c);
    c.clip(); fn(); c.restore();
  };
  // forma com contorno: primeiro traca o contorno de todas as partes, depois preenche (uniao sem costuras)
  function union(c, list, color) {
    c.lineWidth = LW; c.strokeStyle = OUT; c.lineJoin = 'round';
    for (const b of list) { c.beginPath(); b(c); c.stroke(); }
    c.fillStyle = color;
    for (const b of list) { c.beginPath(); b(c); c.fill(); }
  }
  function solid(c, list, color, alpha = 1) {
    const a = c.globalAlpha;
    c.globalAlpha = a * alpha; c.fillStyle = color;
    for (const b of list) { c.beginPath(); b(c); c.fill(); }
    c.globalAlpha = a;
  }
  // traco grosso com contorno (cauda, pescoco)
  function thick(c, build, w, color) {
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); build(c); c.strokeStyle = OUT; c.lineWidth = w + LW; c.stroke();
    c.beginPath(); build(c); c.strokeStyle = color; c.lineWidth = w; c.stroke();
  }
  // chifre afilado: base (bx,by), ponta (tx,ty), meia largura w na base, curvatura bend
  function drawHorn(c, bx, by, tx, ty, w, bend, color) {
    const dx = tx - bx, dy = ty - by, L = Math.hypot(dx, dy);
    const nx = -dy / L, ny = dx / L;
    const mx = (bx + tx) / 2 + nx * bend, my = (by + ty) / 2 + ny * bend;
    const shape = c => {
      c.moveTo(bx + nx * w, by + ny * w);
      c.quadraticCurveTo(mx + nx * w * 0.7, my + ny * w * 0.7, tx, ty);
      c.quadraticCurveTo(mx - nx * w * 0.7, my - ny * w * 0.7, bx - nx * w, by - ny * w);
      c.closePath();
    };
    union(c, [shape], color);
    withClip(c, [shape], () => {
      c.strokeStyle = STRIPE; c.lineWidth = 0.5; c.lineCap = 'round';
      for (const t of [0.42, 0.7]) {
        const px = (1 - t) * (1 - t) * bx + 2 * t * (1 - t) * mx + t * t * tx;
        const py = (1 - t) * (1 - t) * by + 2 * t * (1 - t) * my + t * t * ty;
        const wt = w * (1 - t) * 1.6;
        c.beginPath(); c.moveTo(px - nx * wt, py - ny * wt); c.lineTo(px + nx * wt, py + ny * wt); c.stroke();
      }
    });
  }
  // espinho de crista em folha: base (bx,by), ponta (tx,ty), meia largura hw
  const leaf = (bx, by, tx, ty, hw) => c => {
    const mx = (bx + tx) / 2, my = (by + ty) / 2;
    const dx = tx - bx, dy = ty - by, L = Math.hypot(dx, dy);
    const nx = -dy / L * hw, ny = dx / L * hw;
    c.moveTo(bx, by);
    c.quadraticCurveTo(mx + nx, my + ny, tx, ty);
    c.quadraticCurveTo(mx - nx, my - ny, bx, by);
  };

  // ---------- asa de morcego: raiz no ombro, 4 pontas por quadro (alta, meio descendo, baixa, meio subindo) ----------
  const ROOT = [-2.5, -3.5];
  const WING = [
    [[-3, -19], [-14.5, -14.5], [-17, -6.5], [-10, -1.5]],
    [[-4.5, -14], [-15.5, -9.5], [-15, -1.5], [-8, 2.5]],
    [[-2.5, -8], [-11, -4.5], [-10.5, 3], [-4, 5.5]],
    [[-5.5, -15.5], [-15.5, -12], [-15.5, -4], [-8.5, -0.5]],
  ];
  const DEAD_WING = [[-6, -4], [-14, -0.5], [-13.5, 4.5], [-7, 6]];   // asa caida sobre as costas
  function wingShape(tips) {
    return c => {
      const a = tips[0];
      c.moveTo(ROOT[0], ROOT[1]);
      c.lineTo(a[0], a[1]);
      let p = a;
      for (const q of [tips[1], tips[2], tips[3]]) {           // bordas festonadas (curvas para dentro)
        const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
        c.quadraticCurveTo(mx + (ROOT[0] - mx) * 0.5, my + (ROOT[1] - my) * 0.5, q[0], q[1]);
        p = q;
      }
      c.closePath();
    };
  }

  // ---------- pintura de um quadro, em coordenadas do desenho (origem = centro do dragao) ----------
  function paintDragon(c, si, f) {
    const dead = si === 2;
    const tips = dead ? DEAD_WING : WING[f];
    const wing = wingShape(tips);

    // cauda com ponta em espada laranja
    thick(c, c2 => { c2.moveTo(-4, 4); c2.quadraticCurveTo(-11, 9.5, -16, 3.2); }, 3.2, BLUE[1]);
    union(c, [ell(-17, 1.4, 2.0, 1.5, -0.7)], ORNG[1]);

    // pes com garras claras
    union(c, [ell(-3.2, 10, 2.7, 1.9), ell(3.8, 10.4, 2.7, 1.9)], BLUE[1]);
    solid(c, [circ(-4.6, 11.8, 0.45), circ(-2.2, 12, 0.45), circ(2.6, 12.2, 0.45), circ(5, 12.1, 0.45)], CREAM[2]);

    // asa de morcego atras do tronco (a raiz fica escondida pelo corpo)
    union(c, [wing], ORNG[1]);
    withClip(c, [wing], () => solid(c, [circ(ROOT[0], ROOT[1], 6)], ORNG[0], 0.45));
    c.strokeStyle = FINGER; c.lineWidth = 0.75; c.lineCap = 'round';
    for (const q of tips) {
      c.beginPath(); c.moveTo(ROOT[0], ROOT[1]); c.lineTo(q[0], q[1]); c.stroke();
    }
    c.strokeStyle = ORNG[2]; c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(ROOT[0], ROOT[1]); c.lineTo(tips[0][0] * 0.96, tips[0][1] * 0.96); c.stroke();

    // pescoco e tronco
    thick(c, c2 => { c2.moveTo(1, 1); c2.quadraticCurveTo(4, -1, 6.5, -4.5); }, 6, BLUE[1]);
    const body = ell(-0.5, 3.2, 8.2, 6.4);
    union(c, [body], BLUE[1]);
    withClip(c, [body], () => {
      solid(c, [ell(1.2, 6.2, 7.6, 4.0)], BLUE[0], 0.7);
      solid(c, [ell(-3.4, -0.4, 4.0, 2.4, -0.3)], BLUE[2], 0.85);
      solid(c, [circ(-4.2, 1.2, 0.5), circ(-6, 4.4, 0.45), circ(-2.8, 6.8, 0.4), circ(-6.6, 1.8, 0.35)], SPOT);
    });
    // barriga creme com faixas suaves
    const belly = ell(1.8, 4.2, 4.8, 4.6);
    solid(c, [belly], CREAM[1]);
    withClip(c, [belly], () => {
      solid(c, [ell(3.4, 6.6, 4.2, 2.6)], CREAM[0], 0.5);
      c.strokeStyle = CREAM[0]; c.lineWidth = 0.45; c.lineCap = 'round';
      for (const y of [1.6, 4.2, 6.8]) {
        c.beginPath(); c.moveTo(-1.2, y); c.quadraticCurveTo(1.8, y + 0.9, 4.8, y); c.stroke();
      }
    });

    // chifres (atras da cabeca) e crista de 3 espinhos
    drawHorn(c, 3.5, -8.6, 0.2, -15.0, 1.7, 1.0, CREAM[0]);
    drawHorn(c, 6.5, -9.5, 3.2, -17.2, 1.9, -1.1, CREAM[1]);
    union(c, [leaf(7.4, -10.2, 7.0, -14.6, 1.4), leaf(10.2, -10.1, 10.6, -14.0, 1.5),
      leaf(12.6, -8.6, 13.6, -11.0, 1.3)], CREST[1]);

    // cabeca grande e focinho
    const head = circ(8, -4.5, 6.2), snout = ell(12.4, -2.7, 3.2, 2.8);
    union(c, [head, snout], BLUE[1]);
    withClip(c, [head, snout], () => {
      solid(c, [ell(5.4, -9.6, 3.8, 1.9, -0.25)], BLUE[2], 0.85);
      solid(c, [ell(9.6, 2.4, 7.2, 3.0)], BLUE[0], 0.55);
      solid(c, [circ(4.2, -6.9, 0.45), circ(6.4, -9.6, 0.4), circ(3.6, -3.2, 0.38), circ(6, -1.6, 0.36)], SPOT);
    });
    solid(c, [ell(11.6, -1.4, 1.5, 0.85)], BLUSH, 0.75);

    // olhos: grande (frente) e pequeno (lado distante)
    if (dead) {
      c.strokeStyle = INK; c.lineWidth = 0.7; c.lineCap = 'round';
      c.beginPath(); c.moveTo(8.2, -8.2); c.lineTo(11, -3.6); c.moveTo(11, -8.2); c.lineTo(8.2, -3.6); c.stroke();
      c.beginPath(); c.moveTo(12.6, -7.2); c.lineTo(14.4, -4.8); c.moveTo(14.4, -7.2); c.lineTo(12.6, -4.8); c.stroke();
    } else {
      const eye = ell(9.6, -5.6, 2.5, 2.8);
      union(c, [eye], '#ffffff');
      withClip(c, [eye], () => {
        solid(c, [ell(10.1, -5.2, 2.0, 2.2)], IRIS);
        solid(c, [ell(10.4, -5.0, 1.15, 1.4)], PUPIL);
        solid(c, [circ(11, -6.6, 0.75), circ(9, -3.9, 0.32)], '#ffffff');
      });
      const far = ell(13.4, -5.3, 1.3, 1.6);
      union(c, [far], '#ffffff');
      withClip(c, [far], () => {
        solid(c, [ell(13.7, -5.0, 0.8, 1.0)], PUPIL);
        solid(c, [circ(13.9, -6.0, 0.35)], '#ffffff');
      });
    }
    // sorriso e narina
    c.beginPath(); c.moveTo(11.6, -0.6); c.quadraticCurveTo(13.4, 0.2, 15, -1.5);
    c.strokeStyle = INK; c.lineWidth = 0.45; c.lineCap = 'round'; c.stroke();
    solid(c, [circ(14.3, -3.5, 0.3)], INK);
  }

  // ---------- cache: um canvas por (estado, quadro), sem angulo; o giro e feito com ctx.rotate ao copiar ----------
  // (cache por angulo somaria ~15 MB no celular; assim ficam ~9 canvas de ~90 KB)
  function renderFrame(si, f) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = CW;
    const c = cv.getContext('2d');
    c.setTransform(S * K, 0, 0, S * K, CW / 2, CW / 2);   // origem = centro do dragao
    paintDragon(c, si, f);
    return cv;
  }

  const store = new Map();
  DF.sprites = DF.sprites || {};
  DF.sprites.hero = function (ctx, x, y, angle, t, state) {
    const si = state === 'dead' ? 2 : state === 'flap' ? 1 : 0;
    // batida lenta entre toques (~1 s por ciclo); batida rapida ao tocar (~0,3 s por ciclo)
    const f = si === 2 ? 0 : mod(Math.floor(t * (si === 1 ? 13.3 : 4)), 4);
    let ai = Math.round((angle || 0) / STEP);
    if (ai < -32) ai = -32; else if (ai > 31) ai = 31;   // faixa de angulos: -32..31 passos
    const key = si * 4 + f;
    let img = store.get(key);
    if (!img) { img = renderFrame(si, f); store.set(key, img); }
    ctx.imageSmoothingEnabled = true;              // so para este desenho
    ctx.imageSmoothingQuality = 'high';            // reducao 4x do cache: evita serrilhado
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ai * STEP);
    ctx.drawImage(img, -B / 2, -B / 2, B, B);
    ctx.restore();
    ctx.imageSmoothingEnabled = false;
  };

})();
