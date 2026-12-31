// DragonFly: toda a arte do jogo. Um só traço (cor e espessura) para personagem, torres, chão e fundo.
// O cenário é pintado uma vez em faixas guardadas na memória; a cada quadro só se copia o que já está pronto.
"use strict";
const ARTE = (() => {
const K = "#2c1c45", LW = 2.1, TW = 58;
const P = d => new Path2D(d);
const TAU = Math.PI * 2;
function sorteio(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function mix(a, b, t) { const f = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)), A = f(a), B = f(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); }

const CORES = {
  dia: { ceu: ["#2f9fe0", "#7fd3f0", "#fff0c9"], astro: "sol", sol: ["#fff3b0", "#fffbe0"], raio: "#ffffff16", nuvem: ["#ffffff", "#b9dcf4"],
    longe: ["#9cc4ee", "#7ba5dc", "#ffffff", "#c4dcf5"], perto: ["#7f9fe0", "#6680c8", "#ffffff", "#c4dcf5"],
    col1: ["#58bd6d", "#83d97a"], col2: ["#7fd35c", "#b0ec74"], pinho: ["#2f9468", "#1f7360"], grama: ["#6cc64c", "#a9ea6a"], terra: ["#b9774a", "#96583f", "#d79a64"],
    pedra: ["#fbeccb", "#e4cfac", "#c0a093", "#9c7d86", "#cfb393", "#a98a88"], hera: ["#6fce55", "#43a457"], telhado: "#f0605a", flor: "#ffffff" },
  entardecer: { ceu: ["#6a4fa8", "#f0807e", "#ffe6a8"], astro: "sol", sol: ["#ffd77a", "#fff0b8"], raio: "#ffe2b01c", nuvem: ["#ffe6d2", "#f2a3a6"],
    longe: ["#d095bd", "#ab73ae", "#fff0e0", "#efbfc6"], perto: ["#9a68ac", "#784d94", "#ffe3d6", "#dba3bb"],
    col1: ["#a8638a", "#cf8396"], col2: ["#dd8d50", "#fbbd70"], pinho: ["#6b4688", "#50336f"], grama: ["#e09a48", "#ffcb70"], terra: ["#91504e", "#703a48", "#c47c62"],
    pedra: ["#ffe6bc", "#eebb92", "#bd8080", "#8f5b76", "#d79a78", "#a36a78"], hera: ["#e2b44c", "#b0703e"], telhado: "#c9485e", flor: "#fff0c0" },
  noite: { ceu: ["#141a4a", "#33439a", "#a59ade"], astro: "lua", sol: ["#fff3c4", "#fffbe8"], raio: "#c9d4ff0c", estrelas: 1, nuvem: ["#8a97dc", "#5a66b0"],
    longe: ["#5a6bbc", "#4555a0", "#d3deff", "#97a7e6"], perto: ["#3e4b98", "#2f3a7c", "#b4c2f4", "#7a8ad0"],
    col1: ["#2a5a78", "#3f7f96"], col2: ["#328078", "#56b898"], pinho: ["#23566a", "#194152"], grama: ["#3f9f82", "#7be0ae"], terra: ["#51457a", "#3d3360", "#7a6cac"],
    pedra: ["#c4c9f6", "#989cd8", "#6c70b4", "#52528f", "#8185c6", "#5d61a4"], hera: ["#4cbc98", "#2f8478"], telhado: "#8a4f9e", flor: "#d8dcff" },
  caverna: { ceu: ["#1d1440", "#452c80", "#9a68c4"], astro: "", raio: "", cristais: 1, nuvem: ["#6a50a4", "#4a3680"],
    longe: ["#64499e", "#4d3884", "#9af2f0", "#5cc0d6"], perto: ["#4a3784", "#38296a", "#ffb0e6", "#cc6cc0"],
    col1: ["#40417f", "#5f69b2"], col2: ["#33607e", "#4fa8b0"], pinho: ["#7fe8ea", "#3f9cc0"], grama: ["#3f919e", "#94f2e2"], terra: ["#523e74", "#3e2d5a", "#9274c8"],
    pedra: ["#d8c4f6", "#ae96dc", "#806ab4", "#5f4c90", "#967ec8", "#705ba2"], hera: ["#5cdcca", "#3498a8"], telhado: "#cc6cc0", flor: "#ffb0e6" },
  neve: { ceu: ["#4f9fdc", "#a9dbf3", "#f0faff"], astro: "sol", sol: ["#fff6cc", "#fffdf0"], raio: "#ffffff1c", neva: 1, nuvem: ["#ffffff", "#c3dcf2"],
    longe: ["#aecbee", "#8dafdc", "#ffffff", "#d3e5f8"], perto: ["#8aadd9", "#6c90c4", "#ffffff", "#cfe2f7"],
    col1: ["#c3dcf2", "#f0f8ff"], col2: ["#e2f0fc", "#ffffff"], pinho: ["#4c9c96", "#357a7c"], pinhoNeve: 1, grama: ["#eaf5ff", "#ffffff"], terra: ["#8ba5cc", "#6d87b4", "#b9cde8"],
    pedra: ["#fbf6ee", "#dcdae2", "#adb0ca", "#868cae", "#c4c6d6", "#979cba"], hera: ["#7cc4ac", "#4f9690"], telhado: "#5f86c8", flor: "", gelado: 1 },
  natal: { ceu: ["#1b2a6a", "#4a68b4", "#ffd0c0"], astro: "lua", sol: ["#fff3c4", "#fffbe8"], raio: "#c9d4ff10", estrelas: 1, neva: 1, nuvem: ["#c8d4f6", "#8c9cd8"],
    longe: ["#7f95d6", "#647abf", "#f2f6ff", "#bccbf4"], perto: ["#627ac4", "#4d62ab", "#e6eeff", "#a9bcee"],
    col1: ["#a5bdea", "#dbe8ff"], col2: ["#d3e2fa", "#ffffff"], pinho: ["#2f8f6c", "#20705a"], pinhoNeve: 1, enfeites: 1, grama: ["#e8f1ff", "#ffffff"], terra: ["#8a6078", "#6b4763", "#b98a98"],
    pedra: ["#fbf6ee", "#dcdae2", "#adb0ca", "#868cae", "#c4c6d6", "#979cba"], hera: ["#3fa86f", "#287f5c"], telhado: "#e04c50", flor: "", gelado: 1, arvores: 1 },
  magia: { ceu: ["#14224e", "#4562ac", "#ffc4b4"], astro: "lua", sol: ["#fff3c4", "#fffbe8"], raio: "#ffe9b010", estrelas: 1, magia: 1, nuvem: ["#8fb0d4", "#5f85b4"],
    longe: ["#5f8fb8", "#4a76a2", "#e6f2f4", "#a9cbdc"], perto: ["#44709a", "#335a84", "#c4dcea", "#8ab0ca"], muro: ["#98a4d2", "#7482b8", "#b4bfe4"],
    col1: ["#2d6470", "#46877f"], col2: ["#397352", "#69a45c"], pinho: ["#2a6458", "#1c4a4a"], grama: ["#5c9a4c", "#a6d468"], terra: ["#7a5450", "#5c3e46", "#a67e70"],
    pedra: ["#f4e6d2", "#d9c5b6", "#a8919a", "#806c86", "#bfa9a8", "#927c8a"], hera: ["#74bc5c", "#418452"], telhado: "#4c53a8", flor: "#ffe27a" },
  neon: { ceu: ["#120f3d", "#2b2a86", "#3f8fd6"], astro: "anel", sol: ["#ff6fc4", "#ffa6dc"], raio: "#6fe8ff0a", estrelas: 1, neon: 1, luz: ["#5ff2ff", "#ff62c0"], nuvem: ["#4448ac", "#33348c"],
    longe: ["#3a49a8", "#2d3888", "#5ff2ff", ""], perto: ["#3a3591", "#2b2874", "#ff62c0", ""],
    col1: ["#2c2f80", "#3d43a2"], col2: ["#272a70", "#4a63c8"], pinho: ["#4a4fb4", "#363a90"], grama: ["#3b7fd0", "#7df4ff"], terra: ["#2a2866", "#211f52", "#4d57b4"],
    pedra: ["#a6b0f4", "#7c86dc", "#565fb6", "#434a98", "#8f99ea", "#4c55a8"], hera: ["#5ff2ff", "#3f8fd6"], telhado: "#ff62c0", flor: "" },
};
const BOLAS = ["#ff5a5f", "#ffd23f", "#5cc8ff", "#ff8fd0"];

let px = 2, A = 780, EX = 0, C = CORES.dia, F = null, chave = "";
// Folha: desenho guardado, em coordenadas próprias (x0..x1, y0..y1)
function folha(x0, y0, x1, y1, desenho, escala = px) {
  const cv = document.createElement("canvas");
  cv.width = Math.ceil((x1 - x0) * escala); cv.height = Math.ceil((y1 - y0) * escala);
  const c = cv.getContext("2d");
  c.scale(escala, escala); c.translate(-x0, -y0); c.lineJoin = c.lineCap = "round";
  desenho(c);
  return { cv, x0, y0, w: cv.width / escala, h: cv.height / escala, e: escala };
}
const por = (c, f, x, y) => c.drawImage(f.cv, x + f.x0, y + f.y0, f.w, f.h);
const traco = (c, p, w = LW) => { c.strokeStyle = K; c.lineWidth = w; p ? c.stroke(p) : c.stroke(); };
const cheio = (c, p, cor, w = LW) => { c.fillStyle = cor; c.fill(p); if (w) traco(c, p, w); };
function poli(c, pts, fecha = true) { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); if (fecha) c.closePath(); }
// forma com sombra chapada dentro e contorno por cima
function forma(c, d, cor, sombra, corSombra, w = LW) {
  const p = P(d); c.fillStyle = cor; c.fill(p);
  if (sombra) { c.save(); c.clip(p); c.fillStyle = corSombra; c.fill(P(sombra)); c.restore(); }
  traco(c, p, w);
}
function bolhas(c, bs, cor, corLuz, w = LW, dx = .12, dy = .28) {
  const p = new Path2D(); for (const [a, b, q] of bs) { p.moveTo(a + q, b); p.arc(a, b, q, 0, 7); }
  c.save(); c.lineWidth = w * 2; c.strokeStyle = K; c.stroke(p); c.fillStyle = cor; c.fill(p);
  c.clip(p); c.fillStyle = corLuz; for (const [a, b, q] of bs) { c.beginPath(); c.arc(a - q * dx, b - q * dy, q * .94, 0, 7); c.fill(); }
  c.restore();
}

// ---------- Cidade neon (peças que substituem pedra, pinheiros e grama) ----------
// linha de luz: halo largo e transparente, cor viva e miolo claro
function luz(c, cor, w, p) {
  const t = () => p ? c.stroke(p) : c.stroke();
  c.strokeStyle = cor + "38"; c.lineWidth = w * 3.4; t(); c.strokeStyle = cor; c.lineWidth = w; t(); c.strokeStyle = mix(cor, "#ffffff", .7); c.lineWidth = w * .36; t();
}
const NEON = {
  monte(c, x, alt, l, r, by, cor, sem) {   // montanha facetada com arestas de luz
    const q = sorteio(sem), py = by - alt, h = alt, a = [x - l, by], b = [x - l * .52, py + h * (.44 + q() * .1)], t = [x, py], d = [x + r * .46, py + h * (.4 + q() * .12)], e = [x + r, by], m = [x + r * .06, py + h * .5], n = [x - l * .22, by], o = [x + r * .4, by];
    const f = (pts, k) => { poli(c, pts); c.fillStyle = k; c.fill(); };
    f([a, b, t, d, e], cor[0]); f([t, m, o, e, d], cor[1]); f([a, b, n], mix(cor[0], cor[1], .5)); f([b, t, m], mix(cor[0], "#ffffff", .1)); f([m, n, o], mix(cor[1], K, .15));
    c.globalAlpha = .5; c.strokeStyle = cor[2]; c.lineWidth = .9; c.beginPath(); for (const [u, v] of [[b, m], [t, m], [m, d], [b, n], [m, n], [m, o], [d, o]]) { c.moveTo(...u); c.lineTo(...v); } c.stroke(); c.globalAlpha = 1;
    poli(c, [a, b, t, d, e], false); traco(c, null, LW + 2.4); luz(c, cor[2], 1.5);
  },
  predio(c, x, y, s) {
    const q = sorteio(Math.round(x * 7)), w = (20 + q() * 10) * s, h = (38 + q() * 40) * s, cor = C.luz[q() > .55 ? 1 : 0], x0 = x - w / 2;
    c.fillStyle = C.pinho[0]; c.fillRect(x0, y - h, w, h + 16); c.fillStyle = C.pinho[1]; c.fillRect(x0 + w * .62, y - h, w * .38, h + 16);
    c.beginPath(); c.moveTo(x, y - h); c.lineTo(x, y - h - 9 * s); traco(c, null, 2.4); c.fillStyle = cor; c.beginPath(); c.arc(x, y - h - 10 * s, 1.9, 0, 7); c.fill();
    for (let j = 7; j < h - 4; j += 7) for (let i = 4; i < w - 5; i += 6) if (q() > .45) { c.fillStyle = q() > .8 ? "#ffe27a" : cor; c.globalAlpha = .85; c.fillRect(x0 + i, y - h + j, 3.2, 3); } c.globalAlpha = 1;
    c.beginPath(); c.rect(x0, y - h, w, h + 16); traco(c);
    c.beginPath(); c.moveTo(x0 + 2, y - h + 2.6); c.lineTo(x0 + w - 2, y - h + 2.6); luz(c, cor, 1.5);
  },
  degraus(c, W, f, cor, fundo) {   // colina em degraus, com a borda acesa
    const lin = (dy = 0) => { c.beginPath(); for (let x = -40; x <= W + 40; x += 40) { c.lineTo(x + 4, f(x) + dy); c.lineTo(x + 36, f(x) + dy); } };
    lin(); c.lineTo(W + 80, fundo); c.lineTo(-40, fundo); c.closePath(); c.fillStyle = cor[0]; c.fill();
    c.save(); c.clip(); lin(4); c.strokeStyle = cor[1]; c.lineWidth = 7; c.stroke(); c.strokeStyle = cor[1]; c.lineWidth = 1; for (let x = 0; x <= W; x += 40) { c.beginPath(); c.moveTo(x, f(x - 1)); c.lineTo(x, fundo); c.stroke(); } c.restore();
    lin(); traco(c); lin(3.4); luz(c, C.luz[0], 1.1);
  },
  corpo(c, alt, sem) {   // coluna de metal com placas e um tubo de energia no meio
    const q = sorteio(sem), S = C.pedra, cor = C.luz[1];
    c.fillStyle = S[1]; c.fillRect(0, 0, TW, alt); c.fillStyle = S[0]; c.fillRect(4, 0, 7, alt); c.fillStyle = S[2]; c.fillRect(37, 0, 21, alt); c.fillStyle = S[3]; c.fillRect(51, 0, 7, alt);
    c.lineWidth = 1.2; c.strokeStyle = K + "80";
    for (let y = 26 + q() * 20; y < alt; y += 44) { c.beginPath(); c.moveTo(0, y); c.lineTo(20, y); c.moveTo(38, y); c.lineTo(TW, y); c.stroke(); for (const x of [8, 50]) { c.fillStyle = K + "80"; c.beginPath(); c.arc(x, y + 6, 1.4, 0, 7); c.fill(); } }
    c.fillStyle = mix(S[3], K, .55); c.fillRect(21, 0, 16, alt); c.beginPath(); c.moveTo(21, 0); c.lineTo(21, alt); c.moveTo(37, 0); c.lineTo(37, alt); traco(c, null, 1.6);
    c.beginPath(); c.moveTo(29, 0); c.lineTo(29, alt); luz(c, cor, 3);
    c.beginPath(); for (let y = 12; y < alt; y += 22) { c.moveTo(23, y); c.lineTo(35, y); } traco(c, null, 2.2);
    c.beginPath(); c.moveTo(0, -4); c.lineTo(0, alt + 4); c.moveTo(TW, -4); c.lineTo(TW, alt + 4); traco(c);
  },
  janela(c) {   // visor hexagonal
    const h = k => { const v = []; for (let i = 0; i < 6; i++) v.push([2 + Math.cos(i * TAU / 6) * k, 2 + Math.sin(i * TAU / 6) * k]); return v; };
    poli(c, h(14)); c.fillStyle = C.pedra[0]; c.fill(); traco(c); poli(c, h(9.5)); c.fillStyle = "#2a2866"; c.fill(); traco(c, null, 1.6); poli(c, h(6)); luz(c, C.luz[0], 1.6);
  },
  boca(c, s) {
    const S = C.pedra; c.save(); c.translate(29, 0); c.scale(1, s);
    c.fillStyle = K + "55"; c.fillRect(-28, 26, 56, 9);
    const f = P("M-30,1L30,1Q34,1 34,5L34,18Q34,20 32,22L27,28L-27,28L-32,22Q-34,20 -34,18L-34,5Q-34,1 -30,1Z"); c.fillStyle = S[1]; c.fill(f);
    c.save(); c.clip(f); c.fillStyle = S[0]; c.fillRect(-31, 0, 10, 30); c.fillStyle = S[2]; c.fillRect(12, 0, 30, 30); c.fillStyle = S[3]; c.fillRect(27, 0, 10, 30); c.fillStyle = mix(S[3], K, .55); c.fillRect(-36, 8, 72, 9); c.restore();
    c.beginPath(); c.moveTo(-34, 8); c.lineTo(34, 8); c.moveTo(-34, 17); c.lineTo(34, 17); traco(c, null, 1.6);
    c.beginPath(); c.moveTo(-30, 12.5); c.lineTo(30, 12.5); luz(c, C.luz[1], 3); traco(c, f); c.restore();
  },
  base(c) {   // geradores e cabo que prendem a torre ao chão
    const S = C.pedra, cx = (x, w, h, cor) => { c.fillStyle = S[1]; c.beginPath(); c.roundRect(x, 4 - h, w, h + 6, 3); c.fill(); c.save(); c.clip(); c.fillStyle = S[2]; c.fillRect(x + w * .6, 0 - h, w, h + 12); c.restore(); c.beginPath(); c.roundRect(x, 4 - h, w, h + 6, 3); traco(c); c.beginPath(); c.moveTo(x + 5, 10 - h); c.lineTo(x + w - 5, 10 - h); luz(c, cor, 2); };
    c.beginPath(); c.moveTo(60, -4); c.bezierCurveTo(70, -20, 78, -14, 78, 6); traco(c, null, 5); c.strokeStyle = C.luz[0]; c.lineWidth = 1.8; c.stroke();
    cx(-10, 24, 13, C.luz[0]); cx(44, 24, 17, C.luz[0]); cx(33, 16, 10, C.luz[1]);
  },
  chao(c) {   // placa de circuito
    const W = P_CHAO + 4; c.fillStyle = C.terra[0]; c.fillRect(-2, 0, W + 4, 80); c.fillStyle = C.terra[1]; c.fillRect(-2, 44, W + 4, 160);
    c.strokeStyle = K; c.lineWidth = 1.6; c.beginPath(); for (let x = 0; x <= P_CHAO; x += 60) { c.moveTo(x, 12); c.lineTo(x, 44); c.moveTo(x + 30, 44); c.lineTo(x + 30, 200); } c.moveTo(-2, 44); c.lineTo(W, 44); c.stroke();
    [["M14,14V24L22,32H46", 46, 32, 0], ["M84,14V22L74,31", 74, 31, 1], ["M134,14V26L141,33H168", 168, 33, 0], ["M206,14V22L214,30H228", 228, 30, 1], ["M262,14V26L254,34", 254, 34, 0], ["M312,14V24L320,32H346", 346, 32, 0]].forEach(([d, x, y, k]) => { c.strokeStyle = C.luz[k]; c.globalAlpha = .75; c.lineWidth = 1.8; c.stroke(P(d)); c.globalAlpha = 1; c.fillStyle = C.luz[k]; c.beginPath(); c.arc(x, y, 3.2, 0, 7); c.fill(); traco(c, null, 1.4); });
    c.fillStyle = C.terra[2]; for (const [x, y] of [[8, 53], [68, 58], [132, 52], [188, 57], [246, 53], [308, 58]]) { c.beginPath(); c.roundRect(x + 30, y, 22, 8, 2.5); c.fill(); traco(c, null, 1.5); }
    c.fillStyle = C.grama[0]; c.fillRect(-2, 0, W + 4, 11); c.fillStyle = C.grama[1]; c.fillRect(-2, 0, W + 4, 4.5); c.fillStyle = "#ffffff"; c.fillRect(-2, 1.2, W + 4, 1.4);
    c.beginPath(); c.moveTo(-4, 0); c.lineTo(W + 4, 0); c.moveTo(-4, 11); c.lineTo(W + 4, 11); for (let x = 0; x <= P_CHAO; x += 30) { c.moveTo(x, 5); c.lineTo(x, 11); } traco(c);
  },
};

// ---------- Fundo ----------
function pintarCeu(c, L) {
  const G = A - 70, g = c.createLinearGradient(0, 0, 0, G - 60);
  g.addColorStop(0, C.ceu[0]); g.addColorStop(.55, C.ceu[1]); g.addColorStop(1, C.ceu[2]);
  c.fillStyle = g; c.fillRect(0, 0, L, A);
  const sx = 72, sy = A * .2;
  if (C.raio) { c.save(); c.translate(sx, sy); c.fillStyle = C.raio; for (let i = 0; i < 14; i++) { c.rotate(Math.PI / 7); poli(c, [[0, 0], [900, -80], [900, 80]]); c.fill(); } c.restore(); }
  if (C.estrelas) { const r = sorteio(9); for (let i = 0; i < 46; i++) { const x = r() * L, y = r() * G * .55, s = .8 + r() * 1.5; c.fillStyle = i % 5 ? "#ffffffcc" : "#fff3c4"; poli(c, [[x, y - s * 1.8], [x + s * .5, y - s * .5], [x + s * 1.8, y], [x + s * .5, y + s * .5], [x, y + s * 1.8], [x - s * .5, y + s * .5], [x - s * 1.8, y], [x - s * .5, y - s * .5]]); c.fill(); } }
  if (C.astro) {
    c.fillStyle = C.sol[0]; c.beginPath(); c.arc(sx, sy, 27, 0, 7); c.fill();
    if (C.astro === "anel") {   // planeta com anel de luz
      c.fillStyle = C.sol[1]; c.beginPath(); c.arc(sx - 6, sy - 7, 14, 0, 7); c.fill();
      c.beginPath(); c.arc(sx, sy, 27, 0, 7); traco(c); c.beginPath(); c.ellipse(sx, sy, 44, 11, -.35, -.35, Math.PI + .35); traco(c, null, 7); luz(c, C.luz[0], 2.6); return;
    }
    if (C.astro === "sol") { c.fillStyle = C.sol[1]; c.beginPath(); c.arc(sx - 5, sy - 6, 15, 0, 7); c.fill(); }
    else { c.fillStyle = mix(C.sol[0], "#c9a860", .35); for (const [a, b, q] of [[-9, -6, 5], [8, 5, 6.5], [-5, 12, 3.6], [9, -12, 3]]) { c.beginPath(); c.arc(sx + a, sy + b, q, 0, 7); c.fill(); } }
    c.beginPath(); c.arc(sx, sy, 27, 0, 7); traco(c);
  }
}
function pintarMonte(c, px_, alt, l, r, by, cor, sem) { if (C.neon) return NEON.monte(c, px_, alt, l, r, by, cor, sem);
  const q = sorteio(sem), py = by - alt, h = alt, j = () => (q() - .5) * h * .05;
  const pts = [[px_ - l, by], [px_ - l * .78 + j(), py + h * .74], [px_ - l * .55, py + h * .52 + j()], [px_ - l * .3 + j(), py + h * .33], [px_, py], [px_ + r * .22, py + h * .24 + j()], [px_ + r * .5 + j(), py + h * .56], [px_ + r * .74, py + h * .72 + j()], [px_ + r, by]];
  poli(c, pts); c.fillStyle = cor[0]; c.fill();
  c.save(); poli(c, pts); c.clip();
  poli(c, [[px_, py - 3], [px_ + 3, py + h * .16], [px_ - 5, py + h * .27], [px_ + 9, py + h * .42], [px_ - 2, py + h * .6], [px_ + 12, by], [px_ + r + 9, by], [px_ + r, py]]); c.fillStyle = cor[1]; c.fill();
  const n = [[px_ - l, py - 9], [px_ - l * .42, py + h * .36], [px_ - l * .24, py + h * .27], [px_ - l * .17, py + h * .38], [px_ - l * .05, py + h * .25], [px_ + r * .06, py + h * .4], [px_ + r * .15, py + h * .26], [px_ + r * .24, py + h * .35], [px_ + r * .5, py + h * .31], [px_ + r, py - 9]];
  poli(c, n); c.fillStyle = cor[2]; c.fill(); traco(c, null, 1.4);
  c.save(); poli(c, n); c.clip(); poli(c, [[px_, py - 3], [px_ + 3, py + h * .16], [px_ - 5, py + h * .27], [px_ + 3, py + h * .42], [px_ + r, py + h * .5], [px_ + r, py]]); c.fillStyle = cor[3]; c.fill(); c.restore();
  c.restore(); poli(c, pts, false); traco(c);
}
function pintarPinho(c, x, y, s) { if (C.neon) return NEON.predio(c, x, y, s);
  c.save(); c.translate(x, y); c.scale(s, s);
  if (C.cristais) {
    for (const [a, h, w, i] of [[-9, 24, 6, -.25], [9, 20, 5, .3], [0, 40, 8, 0]]) { c.save(); c.translate(a, 3); c.rotate(i); forma(c, `M${-w},0L${-w},${-h * .7}L0,${-h}L${w},${-h * .7}L${w},0Z`, C.pinho[0], `M1,0L1,${-h}L${w},${-h}L${w},0Z`, C.pinho[1], LW / s); c.restore(); }
    c.restore(); return;
  }
  forma(c, "M-3,-6h6v10h-6Z", "#7a4a3c", null, null, LW / s);
  [[0, 17, 18], [-11, 14, 17], [-23, 10, 17]].forEach(([b, w, h], i) => {
    const d = `M0,${b - h - 5}Q${w * .35},${b - h * .4} ${w},${b - 3}Q${w * .55},${b + 3} 0,${b + 1}Q${-w * .55},${b + 3} ${-w},${b - 3}Q${-w * .35},${b - h * .4} 0,${b - h - 5}Z`;
    forma(c, d, C.pinho[0], "M3,-60h30v80h-30Z", C.pinho[1], 0.01);
    if (C.pinhoNeve) { c.save(); c.clip(P(d)); c.fillStyle = "#fff"; c.fill(P(`M0,${b - h - 8}L${w * .8},${b - h * .3}Q${w * .4},${b - h * .1} ${w * .2},${b - h * .4}Q0,${b - h * .05} ${-w * .3},${b - h * .35}Q${-w * .6},${b} ${-w},${b - h * .2}Z`)); c.restore(); }
    traco(c, P(d), LW / s);
    if (C.enfeites) for (const k of [-.55, .1, .6]) { c.fillStyle = BOLAS[(i + (k * 10 | 0) + 9) % 4]; c.beginPath(); c.arc(w * k, b - 1.5, 2, 0, 7); c.fill(); }
  });
  c.restore();
}
function pintarCastelo(c, x, y) {
  c.save(); c.translate(x, y);
  const t = (a, w, h, tel) => {
    c.fillStyle = C.pedra[1]; c.fillRect(a, -h, w, h + 20); c.fillStyle = C.pedra[2]; c.fillRect(a + w * .6, -h, w * .4, h + 20); c.beginPath(); c.rect(a, -h, w, h + 20); traco(c, null, 1.7);
    poli(c, [[a - 3, -h], [a + w / 2, -h - tel], [a + w + 3, -h]]); c.fillStyle = C.telhado; c.fill(); traco(c, null, 1.7);
    c.fillStyle = C.estrelas ? "#ffd86a" : K; c.fillRect(a + w / 2 - 1.3, -h + 6, 2.6, 5);
  };
  t(12, 18, 20, 14); t(26, 11, 34, 16); t(2, 12, 28, 17); t(12, 13, 44, 20); c.restore();
}
function pintarColina(c, W, f, cor, fundo) { if (C.neon) return NEON.degraus(c, W, f, cor, fundo);
  const lin = () => { c.beginPath(); for (let x = -10; x <= W + 10; x += 4) c.lineTo(x, f(x)); };
  lin(); c.lineTo(W + 10, fundo); c.lineTo(-10, fundo); c.closePath(); c.fillStyle = cor[0]; c.fill();
  c.save(); c.clip(); lin(); c.lineWidth = 11; c.strokeStyle = cor[1]; c.stroke(); c.restore(); lin(); traco(c);
}

// Castelo de magia: desenho próprio, em um penhasco. Origem no pé do castelo.
function pintarCasteloGrande(c) {
  const [m, ms, ml] = C.muro, tel = C.telhado, telS = mix(tel, K, .4), ouro = "#ffd86a";
  forma(c, "M-150,130L-128,62L-112,8L-96,-6L108,-6L124,14L150,44L176,130Z", mix(C.perto[0], ms, .3), "M10,-10L26,30L8,62L40,96L30,134H180V-10Z", mix(C.perto[1], ms, .15));
  c.strokeStyle = K + "66"; c.lineWidth = 1.3; c.beginPath(); for (const [a, b, d, e] of [[-104, 14, -92, 52], [-60, 4, -70, 40], [-24, 10, -14, 48], [66, 8, 60, 44], [104, 18, 116, 58]]) { c.moveTo(a, b); c.lineTo(d, e); } c.stroke();
  const jan = (x, y, w = 5, h = 9) => { c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x - w / 2, y - h * .55); c.quadraticCurveTo(x - w / 2, y - h * .85, x, y - h); c.quadraticCurveTo(x + w / 2, y - h * .85, x + w / 2, y - h * .55); c.lineTo(x + w / 2, y); c.closePath(); c.fillStyle = ouro; c.fill(); traco(c, null, 1.2); };
  const torre = (x, w, h, t, js, topo) => {
    const a = x - w / 2; c.fillStyle = m; c.fillRect(a, -h, w, h + 4); c.fillStyle = ml; c.fillRect(a, -h, w * .2, h + 4); c.fillStyle = ms; c.fillRect(a + w * .62, -h, w * .38, h + 4); c.beginPath(); c.rect(a, -h, w, h + 4); traco(c, null, 1.8);
    c.fillStyle = ms; c.beginPath(); c.roundRect(a - 3, -h - 3, w + 6, 8, 2); c.fill(); traco(c, null, 1.6);
    forma(c, `M${a - 5},${-h - 2}Q${x - w * .22},${-h - t * .4} ${x},${-h - t}Q${x + w * .22},${-h - t * .4} ${a + w + 5},${-h - 2}Z`, tel, `M${x + w * .08},${-h - t}L${x + w * .16},${-h}H${a + w + 9}V${-h - t}Z`, telS, 1.8);
    for (const y of js) jan(x - w * .04, -y);
    const p = -h - t; if (topo) { c.beginPath(); c.moveTo(x, p + 2); c.lineTo(x, p - 13); traco(c, null, 1.8); }
    if (topo === "lua") { forma(c, `M${x + 3},${p - 25}A7,7 0 1 0 ${x + 6},${p - 14}A6,6 0 0 1 ${x + 3},${p - 25}Z`, ouro, null, null, 1.5); }
    if (topo === "flamula") forma(c, `M${x},${p - 13}Q${x + 8},${p - 17} ${x + 17},${p - 11}Q${x + 9},${p - 9} ${x},${p - 5}Z`, "#ff8f6b", null, null, 1.4);
  };
  torre(-52, 22, 176, 44, [160, 128], "flamula"); torre(22, 32, 214, 66, [194, 166, 138], "lua"); torre(66, 18, 158, 40, [142, 118]);
  // salão com telhado de duas águas e janelas altas
  c.fillStyle = m; c.fillRect(-76, -92, 128, 96); c.fillStyle = ms; c.fillRect(14, -92, 38, 96); c.beginPath(); c.rect(-76, -92, 128, 96); traco(c, null, 1.8);
  forma(c, "M-84,-90L-62,-124L38,-124L60,-90Z", tel, "M16,-128L24,-88H66V-128Z", telS, 1.8);
  for (const x of [-46, -12, 20]) { forma(c, `M${x - 8},-104V-112L${x},-122L${x + 8},-112V-104Z`, m, null, null, 1.5); jan(x, -105, 4.5, 8); }
  for (const x of [-64, -48, -32, -16, 0]) jan(x, -34, 8, 34);
  c.beginPath(); c.moveTo(-76, -24); c.lineTo(52, -24); traco(c, null, 1.3);
  forma(c, "M-42,4V-10Q-42,-20 -32,-22Q-22,-20 -22,-10V4Z", "#6b4660", "M-32,4V-22H-20V4Z", "#4c3050", 1.6);
  torre(-94, 26, 112, 42, [94, 66, 38]); torre(40, 24, 104, 40, [86, 60, 34], "flamula");
  // ponte de arcos até a torre da direita
  c.fillStyle = m; const pt = P("M52,-40H122V4H114Q112,-24 101,-24Q90,-24 88,4H82Q80,-24 69,-24Q58,-24 56,4H52Z"); c.fill(pt); traco(c, pt, 1.8); c.fillStyle = ml; c.fillRect(53, -39, 68, 4); c.beginPath(); c.moveTo(52, -34); c.lineTo(122, -34); traco(c, null, 1.3);
  torre(126, 24, 84, 40, [66, 38], "flamula");
}
function pintarVela(c) {   // vela que flutua no céu
  const g = c.createRadialGradient(0, -9, 1, 0, -9, 17); g.addColorStop(0, "#ffe9a0b0"); g.addColorStop(1, "#ffe9a000"); c.fillStyle = g; c.fillRect(-18, -27, 36, 36);
  c.fillStyle = "#fff6e0"; c.beginPath(); c.roundRect(-3, -3, 6, 15, 1.5); c.fill(); c.fillStyle = "#e0cdb8"; c.fillRect(.8, -2, 2, 13.5); c.beginPath(); c.roundRect(-3, -3, 6, 15, 1.5); traco(c, null, 1.5);
  forma(c, "M0,-13Q5,-7 0,-3Q-5,-7 0,-13Z", "#ffc53a", null, null, 1.4);
}
function pintarEstandarte(c) {   // pano com estrela pendurado na torre
  c.beginPath(); c.moveTo(-13, 0); c.lineTo(13, 0); traco(c, null, 4.6); c.strokeStyle = "#ffd86a"; c.lineWidth = 1.8; c.stroke();
  forma(c, "M-10,1H10V38L0,31L-10,38Z", C.telhado, "M3,0H12V40L3,34Z", mix(C.telhado, K, .35), 1.9);
  const e = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 2.8 : 6.4; e.push([Math.cos(a) * q, 15 + Math.sin(a) * q]); } poli(c, e); c.fillStyle = "#ffd86a"; c.fill(); traco(c, null, 1.2);
}

// ---------- Torres ----------
function pintarCorpo(c, alt, sem) { if (C.neon) return NEON.corpo(c, alt, sem);
  const q = sorteio(sem), S = C.pedra;
  c.fillStyle = S[1]; c.fillRect(0, 0, TW, alt); c.fillStyle = S[0]; c.fillRect(4, 0, 8, alt); c.fillStyle = S[2]; c.fillRect(38, 0, 20, alt); c.fillStyle = S[3]; c.fillRect(51, 0, 7, alt);
  let ant = -1;
  for (let y = 9; y < alt - 6; y += 13) {
    if (q() > .68) continue;
    let k = Math.floor(q() * 4); if (k === ant) k = (k + 1) % 4; ant = k;   // nunca duas pedras empilhadas na mesma coluna
    const w = 11 + q() * 5, x = [7, 22, 36, 15][k], u = (x + w / 2 - 29) / 29, s = (1 - u * u) * 2.4;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y + s * .4 + 1, x + w, y); c.lineTo(x + w, y + 7.5); c.quadraticCurveTo(x + w / 2, y + 8.5 + s * .4, x, y + 7.5); c.closePath();
    c.fillStyle = x > 34 ? S[5] : S[4]; c.fill(); c.lineWidth = 1.2; c.strokeStyle = K + "80"; c.stroke();
  }
  c.beginPath(); c.moveTo(0, -4); c.lineTo(0, alt + 4); c.moveTo(TW, -4); c.lineTo(TW, alt + 4); traco(c);
}
function pintarJanela(c) { if (C.neon) return NEON.janela(c);
  const S = C.pedra;
  forma(c, "M-9,13L-9,-3A9,9 0 0 1 9,-3L9,13Z", S[0]);
  const i = "M-5,13L-5,-3A5,5 0 0 1 5,-3L5,13Z"; forma(c, i, "#4a3263", "M-1,13L-1,-1A3,4 0 0 1 5,-3L5,13Z", "#ffc94d", 1.6);
  c.fillStyle = S[1]; c.beginPath(); c.roundRect(-12, 11, 24, 5, 2); c.fill(); traco(c);
}
function pintarBoca(c, s) { if (C.neon) return NEON.boca(c, s);   // s=1: ameias para cima; s=-1: para baixo
  const S = C.pedra; c.save(); c.translate(29, 0); c.scale(1, s);
  c.fillStyle = mix(S[3], K, .3); c.beginPath(); c.roundRect(-29, 3, 58, 14, 2); c.fill(); traco(c);
  c.fillStyle = K + "55"; c.fillRect(-28, 26, 56, 9);
  const f = P("M-34,11L34,11L34,20Q31,27 28,28Q0,33 -28,28Q-31,27 -34,20Z"); c.fillStyle = S[1]; c.fill(f);
  c.save(); c.clip(f); c.fillStyle = S[0]; c.fillRect(-31, 8, 10, 30); c.fillStyle = S[2]; c.fillRect(12, 8, 30, 30); c.fillStyle = S[3]; c.fillRect(27, 8, 10, 30); c.restore();
  const m = new Path2D(), ms = [[-34, 13], [-15.5, 12], [3.5, 12], [21, 13]]; for (const [a, w] of ms) m.roundRect(a, 1, w, 12, [2.5, 2.5, 0, 0]);
  traco(c, m, LW * 2); traco(c, f);
  ms.forEach(([a, w], i) => { c.fillStyle = [S[0], S[1], S[1], S[5]][i]; c.fillRect(a + .2, 1.6, w - .4, 13); if (C.gelado && s > 0) { c.fillStyle = "#fff"; c.beginPath(); c.roundRect(a, 1, w, 5, 2.5); c.fill(); } });
  c.beginPath(); c.moveTo(-34, 18.5); c.quadraticCurveTo(0, 22, 34, 18.5); traco(c, null, 1.4); c.restore();
}
function pintarHera(c, dir, n, len) {
  const q = sorteio(n * 7);
  for (let i = 0; i < n; i++) { const t = i / n, a = Math.sin(t * 7 + n) * 6, b = -t * len, s = 5.6 - 2.3 * t; for (const k of [-1, 1]) { c.save(); c.translate(a + k * 3.4, b + q() * 3); c.rotate(k * .9 + (dir < 0 ? Math.PI : 0)); forma(c, `M0,${s * .9}Q${s},0 0,${-s}Q${-s},0 0,${s * .9}Z`, k < 0 ? C.hera[0] : C.hera[1], null, null, 1.3); c.restore(); } }
}
function pintarBase(c) { if (C.neon) return NEON.base(c);   // pedras e moita que prendem a obra ao chão
  const S = C.pedra, ped = (x, s) => forma(c, `M${x - 11 * s},4Q${x - 12 * s},${4 - 9 * s} ${x - 3 * s},${4 - 11 * s}Q${x + 9 * s},${4 - 11 * s} ${x + 11 * s},4Z`, S[1], `M${x + 2 * s},-20h20v30h-20Z`, S[2]);
  if (C.arvores) {
    bolhas(c, [[2, 4, 12], [20, 2, 13], [40, 3, 13], [58, 5, 11]], "#b9cdf0", "#ffffff");
    const pres = (x, w, h, cor, fita) => { c.fillStyle = cor; c.fillRect(x, 4 - h, w, h); c.fillStyle = K + "33"; c.fillRect(x + w * .68, 4 - h, w * .32, h); c.fillStyle = fita; c.fillRect(x + w / 2 - 2, 4 - h, 4, h); c.beginPath(); c.rect(x, 4 - h, w, h); traco(c); forma(c, `M${x + w / 2},${4 - h}q-8,-8 -7,-1ZM${x + w / 2},${4 - h}q8,-8 7,-1Z`, fita, null, null, 1.5); };
    pres(-9, 17, 14, "#ff5a5f", "#ffe27a"); pres(50, 18, 18, "#4fb0f0", "#ffffff"); pres(38, 13, 10, "#5ccf7c", "#ff5a5f"); return;
  }
  ped(2, 1); bolhas(c, [[43, 2, 8], [52, -3.5, 9.5], [63, -1, 8.5], [71, 3, 6]], C.hera[1], C.hera[0]); ped(33, .7);
  if (C.gelado) bolhas(c, [[46, -7, 3.5], [53, -10, 5], [61, -8, 4]], "#d3e5f8", "#ffffff", 0);
}

// ---------- Árvores de Natal (mesma largura das torres) ----------
const CAMADA = 28;
function pintarCamada(c, yb, i, topo = 18) {
  const d = `M${-topo},${yb - 42}Q-26,${yb - 18} -34,${yb - 5}Q-29,${yb + 2} -21,${yb - 2}Q-15,${yb + 5} -8,${yb}Q0,${yb + 5} 8,${yb}Q15,${yb + 5} 21,${yb - 2}Q29,${yb + 2} 34,${yb - 5}Q26,${yb - 18} ${topo},${yb - 42}Z`;
  forma(c, d, "#36a06f", `M10,${yb - 50}Q16,${yb - 16} 12,${yb + 8}H40V${yb - 50}Z`, "#227a5c", .01);
  c.save(); c.clip(P(d)); c.fillStyle = "#fff"; c.fill(P(`M-36,${yb - 3}Q-30,${yb - 17} -22,${yb - 20}Q-21,${yb - 11} -15,${yb - 13}Q-14,${yb - 5} -22,${yb - 6}Q-28,${yb - 1} -36,${yb - 3}Z`)); c.fillStyle = "#cfe0fa"; c.fill(P(`M36,${yb - 3}Q30,${yb - 17} 24,${yb - 18}Q22,${yb - 9} 28,${yb - 7}Q30,${yb - 1} 36,${yb - 3}Z`));
  c.restore(); traco(c, P(d));
  c.beginPath(); c.moveTo(-23, yb - 21); c.quadraticCurveTo(0, yb - 6, 23, yb - 21); c.lineWidth = 3.6; c.strokeStyle = K; c.stroke(); c.lineWidth = 1.7; c.strokeStyle = "#ffe27a"; c.stroke();
  [[-9, -8], [8, -8], [i % 2 ? -1 : 19, i % 2 ? -23 : -9]].forEach(([x, y], k) => { c.fillStyle = BOLAS[(i + k) % 4]; c.beginPath(); c.arc(x, yb + y + 1, 3.5, 0, 7); c.fill(); traco(c, null, 1.4); c.fillStyle = "#ffffffcc"; c.beginPath(); c.arc(x - 1.1, yb + y, 1, 0, 7); c.fill(); });
}
function pintarColuna(c, n) { for (let i = n - 1; i >= 0; i--) pintarCamada(c, (i + 1) * CAMADA - 4, i); }
function pintarCopa(c) {   // topo largo, para o desenho acompanhar a área de colisão
  c.save(); c.beginPath(); c.rect(-50, 0, 100, 60); pintarCamada(c, CAMADA + 12, 5, 24); c.restore();
}
function pintarTopoArvore(c) {
  const d = "M-22,13Q-20,3 -10,3L10,3Q20,3 22,13Q28,26 34,35Q29,42 21,38Q15,45 8,40Q0,45 -8,40Q-15,45 -21,38Q-29,42 -34,35Q-28,26 -22,13Z";
  forma(c, d, "#36a06f", "M9,0Q16,24 12,48H40V0Z", "#227a5c", .01);
  c.save(); c.clip(P(d)); c.fillStyle = "#fff"; c.fill(P("M-36,0H36V16Q30,20 24,13Q18,19 12,11Q4,18 -3,11Q-10,20 -17,13Q-24,22 -36,20Z")); c.restore(); traco(c, P(d));
  const e = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 5.4 : 11.5; e.push([Math.cos(a) * r, 14 + Math.sin(a) * r]); }
  poli(c, e); c.fillStyle = "#ffd23f"; c.fill(); traco(c); c.fillStyle = "#fff3b0"; c.beginPath(); c.arc(-2, 12, 2.4, 0, 7); c.fill();
  [[-13, 31], [1, 34], [15, 31]].forEach(([x, y], k) => { c.fillStyle = BOLAS[k]; c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fill(); traco(c, null, 1.4); });
}

// ---------- Chão ----------
const P_CHAO = 360, P_MONTE = 480, P_COL = 400;
function pintarChao(c) { if (C.neon) return NEON.chao(c);
  const W = P_CHAO + 4; c.fillStyle = C.terra[0]; c.fillRect(-2, 0, W + 4, 80); c.fillStyle = C.terra[1]; c.fillRect(-2, EX ? 41 : 46, W + 4, 120);
  (EX ? [[30, 31, 11, 5], [112, 33, 9, 4.5], [196, 31, 9, 4.5], [262, 33, 11, 5], [330, 31, 10, 5], [70, 76, 12, 6], [160, 84, 9, 5], [232, 74, 10, 5], [306, 86, 12, 6]] : [[30, 32, 11, 6], [118, 42, 14, 7], [196, 30, 9, 5], [268, 47, 13, 7], [330, 32, 12, 6], [70, 57, 8, 5], [232, 61, 8, 4], [164, 58, 9, 5]]).forEach(([x, y, a, b]) => { c.fillStyle = C.terra[2]; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); traco(c, null, 1.6); });
  let d = `M-20,0L${W + 16},0L${W + 16},9`; for (let x = 378; x > -20; x -= 18) d += `L${x},9Q${x - 4},19 ${x - 9},12Q${x - 13},22 ${x - 18},9`;
  const g = P(d + "Z"); c.fillStyle = C.grama[0]; c.fill(g); c.fillStyle = C.grama[1]; c.fillRect(-2, 0, W + 4, 5); traco(c, g);
  if (C.flor) [92, 205, 300].forEach(x => { c.beginPath(); c.moveTo(x, 1); c.quadraticCurveTo(x, -8, x - 3, -11); traco(c, null, 1.9); for (let i = 0; i < 5; i++) { c.fillStyle = C.flor; c.beginPath(); c.arc(x - 3 + Math.cos(i * 1.257) * 3.4, -13 + Math.sin(i * 1.257) * 3.4, 2.6, 0, 7); c.fill(); traco(c, null, 1); } c.fillStyle = "#ffc53a"; c.beginPath(); c.arc(x - 3, -13, 2.1, 0, 7); c.fill(); });
}

const c1 = x => -98 + 13 * Math.sin(TAU * x / P_COL) + 6 * Math.sin(2 * TAU * x / P_COL + 1);
const c2 = x => -42 + 13 * Math.sin(TAU * x / P_COL + 2.4) + 5 * Math.sin(2 * TAU * x / P_COL);
function preparar(id, altura, escala, L, extra = 0) {
  const k = [id, altura.toFixed(1), escala.toFixed(3), extra.toFixed(1)].join();
  if (k === chave) return; chave = k; px = escala; A = altura; EX = extra; C = CORES[id] || CORES.dia;
  const s = Math.max(.62, Math.min(1.12, (A - 70) / 650));
  const montes = (lista, by, cor, sem) => c => { lista.forEach(([x, h, l, r], i) => { for (const o of [-P_MONTE, 0, P_MONTE]) pintarMonte(c, x + o, h * s, l * (.4 + .6 * s), r * (.4 + .6 * s), by, cor, sem + i); }); };
  F = {
    ceu: folha(0, 0, L, A, c => pintarCeu(c, L)),
    longe: folha(0, -300 * s - 50, P_MONTE + 4, -70, montes([[60, 215, 100, 95], [440, 205, 95, 90], [250, 222, 98, 92], [345, 285, 128, 112], [150, 268, 118, 122]], -50, C.longe, 1)),
    perto: folha(0, -200 * s - 40, P_MONTE + 4, -60, montes([[20, 150, 82, 80], [400, 178, 92, 88], [205, 150, 84, 80], [300, 140, 78, 84], [105, 196, 98, 94]].map(([x, h, ...w]) => [x, C.magia ? h * .55 : h, ...w]), -20, C.perto, 7)),
    col1: folha(0, -230, P_COL + 4, 0, c => {
      if (!C.cristais && !C.neon && !C.magia) for (const o of [0, P_COL]) pintarCastelo(c, 168 + o, c1(180) + 12);
      pintarColina(c, P_COL + 4, c1, C.col1, 0);
      (C.neon ? [[24, 6, .8], [52, 10, 1.05], [82, 6, .7], [118, 8, .95], [150, 10, .75], [196, 8, 1.1], [228, 10, .8], [262, 6, .95], [296, 10, .7], [326, 8, 1.1], [362, 10, .85]] : [[40, 9, .8], [62, 14, 1], [84, 8, .7], [226, 14, .95], [300, 10, .8], [322, 15, 1.1], [346, 9, .85]]).forEach(([x, y, e]) => pintarPinho(c, x, c1(x) + y, e));
    }),
    col2: folha(0, -72, P_COL + 4, 2, c => pintarColina(c, P_COL + 4, c2, C.col2, 6)),
    chao: folha(0, -22, P_CHAO + 4, 74 + EX, pintarChao),
    nuvens: C.cristais ? [] : NUVENS.map(([, , s]) => folha(-52 * s, -36 * s, 58 * s, 28 * s, c => bolhas(c, [[-34, 6, 13], [-17, -3, 18], [5, -9, 22], [26, 0, 17], [41, 7, 11], [4, 8, 15]].map(b => b.map(v => v * s)), C.nuvem[1], C.nuvem[0]))),
    teto: C.cristais ? folha(0, -4, P_COL + 4, 130, c => { [[20, 70, 24], [62, 40, 18], [120, 96, 26], [168, 46, 20], [230, 80, 26], [280, 38, 18], [330, 110, 24], [376, 54, 22]].forEach(([x, h, w], i) => forma(c, `M${x - w},-6Q${x - w * .3},${h * .3} ${x},${h}Q${x + w * .3},${h * .3} ${x + w},-6Z`, i % 3 ? C.nuvem[0] : C.pinho[0], `M${x + 1},${h + 4}L${x + 2},-8H${x + w + 4}V${h}Z`, i % 3 ? C.nuvem[1] : C.pinho[1])); }) : null,
  };
  if (C.magia) {
    F.castelo = folha(-155 * s, -310 * s, 180 * s, 100 * s, c => { c.scale(s, s); pintarCasteloGrande(c); }); F.yCastelo = -118 * s;
    F.vela = folha(-18, -27, 18, 14, pintarVela); F.estandarte = folha(-16, -4, 16, 42, pintarEstandarte);
  }
  if (C.arvores) {
    const n = Math.ceil(A / CAMADA) + 1;
    F.coluna = folha(-38, 0, 38, n * CAMADA, c => pintarColuna(c, n)); F.topo = folha(-38, -1, 38, 46, pintarTopoArvore);
  } else {
    F.corpos = [3, 8, 14].map(k => folha(-3, 0, TW + 3, A, c => pintarCorpo(c, A, k)));
    F.janela = folha(-15, -15, 15, 19, pintarJanela); F.bocaA = folha(-9, -2, TW + 9, 37, c => pintarBoca(c, 1)); F.bocaB = folha(-9, -37, TW + 9, 2, c => pintarBoca(c, -1));
    F.heraA = folha(-20, -66, 20, 10, c => pintarHera(c, 1, 9, 56)); F.heraB = folha(-20, -10, 20, 62, c => pintarHera(c, -1, 7, -50));
  }
  F.base = folha(-22, -28, 90, 8, c => { c.beginPath(); c.rect(-40, -60, 160, 68); c.clip(); pintarBase(c); });
}
const VELAS = [[20, .1], [96, .36], [150, .07], [205, .27], [262, .14], [318, .31], [372, .09], [418, .24]];
const NUVENS = [[70, .3, .66, .035], [300, .15, 1, .06], [210, .42, .5, .03], [470, .33, .8, .05]];   // x, altura, tamanho, velocidade
function faixa(c, f, periodo, desl, y, L) { let x = -(((desl % periodo) + periodo) % periodo); for (; x < L; x += periodo) por(c, f, x, y); }

function fundo(c, dist, tempo, L) {
  const G = A - 70;
  por(c, F.ceu, 0, 0);
  if (F.teto) faixa(c, F.teto, P_COL, dist * .08, 0, L);
  else NUVENS.forEach(([x, y, s, v], i) => { const X = ((x - dist * v - tempo * 3 * s) % 520 + 520) % 520 - 80; if (X < L + 60) por(c, F.nuvens[i], X, A * y); });
  faixa(c, F.longe, P_MONTE, dist * .05 + 20, G, L);
  if (C.magia) {
    for (let x = 232 - (dist * .08) % 600; x < L + 180; x += 600) if (x > -190) por(c, F.castelo, x, G + F.yCastelo);
    VELAS.forEach(([x, y], i) => { const X = ((x - dist * .16) % 440 + 440) % 440 - 20; if (X < L + 20) por(c, F.vela, X, A * y + Math.sin(tempo * 1.3 + i * 1.9) * 5); });
  }
  faixa(c, F.perto, P_MONTE, dist * .12, G, L);
  faixa(c, F.col1, P_COL, dist * .28, G, L); faixa(c, F.col2, P_COL, dist * .5, G, L);
}
function recorte(c, f, x, y, h, sy) { if (h > 0) c.drawImage(f.cv, 0, sy * f.e, f.cv.width, h * f.e, x + f.x0, y, f.w, h); }
function obstaculos(c, lista, L) {
  const G = A - 70;
  for (const b of lista) {
    const x = b.x; if (x > L + 30 || x < -100) continue;
    if (C.arvores) {
      const n = F.coluna.h; recorte(c, F.coluna, x + 29, 0, b.cima, n - b.cima);
      recorte(c, F.coluna, x + 29, b.baixo + 30, G + 4 - b.baixo - 30, 0); por(c, F.topo, x + 29, b.baixo);
    } else {
      const corpo = F.corpos[b.v || 0], h1 = b.cima - 20, h2 = G + 4 - b.baixo - 20;
      recorte(c, corpo, x, 0, h1, corpo.h - h1); recorte(c, corpo, x, b.baixo + 20, h2, 0);
      if (b.cima > (C.magia ? 260 : 150)) por(c, F.janela, x + 27, b.cima * .52); if (h2 > 110) por(c, F.janela, x + 27, b.baixo + 74);
      if (!C.neon) { if (C.magia) { if (b.cima > 130) por(c, F.estandarte, x + 28, b.cima - 78); } else if (b.cima > 110) por(c, F.heraB, x + 46, 0); if (h2 > 90) por(c, F.heraA, x + 50, G); }
      por(c, F.bocaB, x, b.cima); por(c, F.bocaA, x, b.baixo);
    }
    por(c, F.base, x, G);
  }
}
const flocos = Array.from({ length: 34 }, (_, i) => { const r = sorteio(i + 50); return [r(), r(), 1.1 + r() * 1.6, 18 + r() * 26]; });
function frente(c, dist, tempo, L) {
  faixa(c, F.chao, P_CHAO, dist, A - 70, L);
  if (C.neva) { c.fillStyle = "#ffffffdd"; c.beginPath(); for (const [a, b, r, v] of flocos) { const x = (((a * L + Math.sin(tempo + a * 9) * 9 - dist * .4) % L) + L) % L, y = (b * A + tempo * v) % (A - 66); c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); } c.fill(); }
  if (C.magia) {   // vaga-lumes dourados que piscam
    for (let i = 0; i < 16; i++) { const [a, b, r, v] = flocos[i], x = (((a * L + Math.sin(tempo * .7 + i) * 14 - dist * .5) % L) + L) % L, y = A - 80 - ((b * A * .6 + tempo * v * .35) % (A * .6)), k = r * (.55 + .45 * Math.sin(tempo * 3 + i * 2)); c.fillStyle = "#ffd86a55"; c.beginPath(); c.arc(x, y, k * 2.4, 0, 7); c.fill(); c.fillStyle = "#fff3b8"; c.beginPath(); c.arc(x, y, k, 0, 7); c.fill(); }
  }
  if (C.neon) {   // pulsos correndo na borda do chão e fagulhas de luz subindo
    c.fillStyle = "#ffffff"; for (let i = 0; i < 3; i++) { const x = (((i * 137 - dist - tempo * 150) % 430) + 430) % 430 - 40; c.fillRect(x, A - 69, 26, 3.4); }
    for (let k = 0; k < 2; k++) { c.fillStyle = C.luz[k] + "cc"; for (let i = k; i < 18; i += 2) { const [a, b, r, v] = flocos[i], x = (((a * L - dist * .4) % L) + L) % L, y = A - 76 - (b * A + tempo * v * .8) % (A - 76); c.fillRect(x, y, r * 1.5, r * 1.5); } }
  }
}

// ---------- Personagens ----------
// Partes paradas ficam guardadas; asas, rabo e cachecol são desenhados a cada quadro, com movimento contínuo.
const E = .8;      // escala dos personagens
const lw = LW / E; // o traço final fica igual ao do cenário
const corpos = {};
function corpoDe(id, d, fim) {
  const k = id + (fim ? "x" : "") + px.toFixed(2);
  if (!corpos[k]) corpos[k] = folha(-50, -50, 56, 40, c => CORPO[d.desenho || "dragao"](c, d, fim), px * E * 1.15);
  return corpos[k];
}
function olho(c, x, y, a, b, fim) {
  if (fim) { c.beginPath(); c.moveTo(x - 4, y - 4); c.lineTo(x + 4, y + 4); c.moveTo(x + 4, y - 4); c.lineTo(x - 4, y + 4); traco(c, null, 2.6); return; }
  c.fillStyle = "#fff"; c.beginPath(); c.ellipse(x, y, a, b, .08, 0, 7); c.fill(); traco(c, null, 2);
  c.fillStyle = K; c.beginPath(); c.ellipse(x + 1.7, y + .8, a * .56, b * .66, 0, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(x + 2.6, y - 1.6, a * .28, 0, 7); c.fill();
}
const CORPO = {
  dragao(c, d, fim) {
    const s = mix(d.corpo, K, .3), l = mix(d.corpo, "#ffffff", .16), ls = mix(d.corpo, K, .18), b2 = mix(d.barriga, "#c0703a", .3);
    for (const a of [[-15, -5, -20, -13, -10, -9], [-9, -9, -11, -18, -2, -12]]) forma(c, `M${a[0]},${a[1]}L${a[2]},${a[3]}L${a[4]},${a[5]}Z`, d.chifre, null, null, lw * .85);
    forma(c, "M-17,3C-16,-9 -4,-13 7,-9C14,-5 12,14 1,17C-10,19 -18,13 -17,3Z", d.corpo, "M-20,8C-8,15 4,12 12,2L16,24L-20,24Z", s, lw);
    forma(c, "M10,0C12,10 6,16 -1,16.5C-6,12 -4,3 3,-1Z", d.barriga, "M-6,12Q4,12 12,5L10,20L-6,20Z", b2, lw * .75);
    c.lineWidth = 1.2; c.strokeStyle = mix(b2, K, .3); c.beginPath(); c.moveTo(-2, 6); c.quadraticCurveTo(4, 8, 9.5, 5); c.moveTo(-2.5, 11); c.quadraticCurveTo(2, 13, 6.5, 11); c.stroke();
    const ch = mix(d.chifre, "#c0602a", .25);
    forma(c, "M6,-19C1,-22 -3,-27 -3,-33C4,-32 11,-28 13,-22Z", d.chifre, "M-3,-20C3,-22 8,-22 14,-28L14,-16L0,-16Z", ch, lw * .85); forma(c, "M14,-21C12,-25 12,-30 14,-35C19,-32 22,-27 21,-21Z", d.chifre, "M17,-36L24,-34V-18H16Z", ch, lw * .85);
    forma(c, "M1,-10C1,-21 11,-25 20,-22C27,-20 28,-15 29,-13C36,-12 38,-3 33,1C27,6 16,6 9,3C3,1 1,-4 1,-10Z", l, "M0,-6C8,1 22,1 38,-6L38,10L0,10Z", ls, lw);
    c.fillStyle = mix(d.corpo, "#ffffff", .55); c.beginPath(); c.ellipse(11, -17.5, 4.6, 2.2, -.5, 0, 7); c.fill();
    olho(c, 19.5, -11.3, 5.8, 7.2, fim);
    c.fillStyle = K; c.beginPath(); c.ellipse(32.2, -7.3, 1.2, 1.7, .3, 0, 7); c.fill();
    c.beginPath(); if (fim) c.ellipse(28, .4, 2.6, 2, 0, 0, 7); else { c.moveTo(34, -1.8); c.quadraticCurveTo(26, 3, 19.5, -.6); } traco(c, null, 1.8);
    if (!fim) { poli(c, [[27.5, .7], [30.6, -.2], [29.4, 3.6]]); c.fillStyle = "#fff"; c.fill(); traco(c, null, 1); }
    c.fillStyle = "#ff7fa8aa"; c.beginPath(); c.ellipse(11.5, -3, 3.6, 2.3, 0, 0, 7); c.fill();
  },
  pomba(c, d, fim) {
    const s = "#c5d6ee";
    forma(c, "M24,-7Q33,-9 37,-3Q31,-1 24,-2Z", "#ffb02e", "M22,-4L38,-4V2H22Z", "#e8872a", lw * .85);
    forma(c, "M-20,7C-12,-4 -2,-8 5,-10C5,-20 14,-24 21,-20C28,-16 28,-6 23,-1C21,9 11,16 -1,15C-10,14 -16,11 -20,7Z", d.corpo, "M-24,6C-8,12 8,10 18,-3C22,-3 26,-6 28,-10L30,20L-24,20Z", s, lw);
    c.beginPath(); c.moveTo(36, -3); c.quadraticCurveTo(38, 4, 35, 11); traco(c, null, 1.8);   // raminho de oliveira
    for (const [x, y, r] of [[38.5, 2, .9], [34, 5, -.9], [38, 9, .7]]) { c.save(); c.translate(x, y); c.rotate(r); forma(c, "M0,4.5Q4,0 0,-5Q-4,0 0,4.5Z", "#6fce55", null, null, 1.3); c.restore(); }
    olho(c, 17.5, -12, 3.6, 4.4, fim);
    c.fillStyle = "#ff9fb880"; c.beginPath(); c.ellipse(13, -5.5, 3, 2, 0, 0, 7); c.fill();
  },
  morcego(c, d, fim) {
    const s = mix(d.corpo, K, .4);
    for (const [a, b, i] of [["M-2,-12C-8,-20 -8,-30 -5,-35C3,-32 9,-24 10,-17Z", "M1,-16C-3,-21 -4,-26 -3,-30C2,-27 5,-22 6,-17Z"], ["M12,-17C13,-26 18,-33 24,-34C27,-27 26,-18 22,-12Z", "M16,-17C17,-23 20,-28 22,-29C23,-24 22,-18 20,-14Z"]]) { forma(c, a, d.corpo, null, null, lw); c.fillStyle = "#ff9fc0"; c.fill(P(b)); }
    forma(c, "M-12,0C-14,-14 -3,-22 10,-21C24,-20 30,-9 27,2C24,13 14,18 5,17C-5,16 -11,10 -12,0Z", d.corpo, "M-14,4C0,14 18,12 30,-4L30,22H-14Z", s, lw);
    c.fillStyle = mix(d.corpo, "#ffffff", .35); c.beginPath(); c.ellipse(0, -13, 4.5, 2.4, -.7, 0, 7); c.fill();
    olho(c, 7.5, -6, 5.6, 6.6, fim); olho(c, 20.5, -6, 4.6, 6.2, fim);
    c.fillStyle = K; c.beginPath(); c.ellipse(15.5, .5, 2, 1.3, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(8, 4.5); c.quadraticCurveTo(15, 9, 22, 4); traco(c, null, 1.8);
    for (const x of [11, 17.6]) { poli(c, [[x, 6], [x + 3.4, 6], [x + 1.7, 10.4]]); c.fillStyle = "#fff"; c.fill(); traco(c, null, 1.1); }
  },
  papai(c, d, fim) {
    // saco de presentes
    forma(c, "M-30,4C-37,-8 -32,-22 -20,-21C-9,-21 -6,-8 -10,5Z", "#b98a52", "M-22,-24C-14,-14 -16,0 -20,8H-4V-24Z", "#936638", lw); forma(c, "M-25,-20L-28,-27L-20,-25L-14,-28L-15,-20Z", "#b98a52", null, null, lw * .85);
    // Papai Noel
    forma(c, "M-8,8C-10,-6 -2,-13 7,-12C16,-11 20,-2 18,8Z", d.corpo, "M4,-14C8,-4 8,2 6,12H24V-14Z", mix(d.corpo, K, .35), lw);
    forma(c, "M-1,-18C-1,-27 8,-30 15,-26C22,-22 22,-13 18,-8L2,-8Z", "#ffcfa8", null, null, lw * .85);
    forma(c, "M-2,-17C2,-14 5,-15 7,-13C12,-10 17,-11 21,-14C24,-6 18,3 10,3C2,3 -4,-6 -2,-17Z", "#fff", "M-4,-6C4,0 14,-2 24,-10V8H-4Z", "#cfdcf2", lw * .85);
    olho(c, 11.5, -16.8, 2.7, 3.3, fim); c.fillStyle = "#ff8a80"; c.beginPath(); c.arc(19, -15.5, 2.8, 0, 7); c.fill(); traco(c, null, 1.4);
    forma(c, "M-2,-24C0,-36 10,-40 18,-32C21,-30 21,-27 20,-25Z", d.corpo, "M-2,-22C6,-28 14,-28 22,-29V-20H-2Z", mix(d.corpo, K, .3), lw);
    c.fillStyle = "#fff"; c.beginPath(); c.roundRect(-5, -27, 27, 6.4, 3.2); c.fill(); traco(c, null, lw * .85);
    // braço segurando a rédea
    forma(c, "M2,-3C8,-6 16,-3 23,-3L23,3C15,4 6,5 2,-3Z", d.corpo, null, null, lw * .85); forma(c, "M22,-5C28,-6 29,3 23,4Z", "#fff", null, null, lw * .75);
    // trenó
    forma(c, "M-36,-3C-30,4 -20,4 -10,4L16,4C26,4 30,-2 30,-10C38,-10 42,-3 38,6C34,15 24,18 12,18L-16,18C-30,18 -38,8 -36,-3Z", "#c8323c", "M-40,9C-20,14 20,14 44,2V24H-40Z", "#8f2038", lw);
    c.beginPath(); c.moveTo(-31, 6.4); c.quadraticCurveTo(-20, 9.5, 14, 9); c.quadraticCurveTo(28, 8.5, 33, -1); c.lineWidth = 2.6; c.strokeStyle = "#ffd23f"; c.stroke();
    // patins
    for (const x of [-18, 12]) { c.beginPath(); c.moveTo(x, 18); c.lineTo(x - 1, 25); traco(c, null, 5); c.lineWidth = 1.8; c.strokeStyle = "#ffd23f"; c.stroke(); }
    c.beginPath(); c.moveTo(-32, 26); c.lineTo(26, 26); c.bezierCurveTo(40, 26, 44, 16, 37, 13); traco(c, null, 6.4); c.lineWidth = 2.4; c.strokeStyle = "#ffd23f"; c.stroke();
  },
};
CORPO.moto = (c, d, fim) => {
  const s = mix(d.corpo, K, .45), l = mix(d.corpo, "#ffffff", .22), n = d.luz;
  // piloto: perna, tronco inclinado, braço no guidão e capacete
  forma(c, "M-15,-9C-19,-20 -8,-27 3,-22C8,-19 8,-12 4,-7L-6,-1Z", d.corpo, "M-18,-6C-6,-6 2,-12 6,-24L14,-10L-4,4Z", s, lw);
  c.beginPath(); c.moveTo(-13.5, -11); c.quadraticCurveTo(-13, -21, -3, -21.5); luz(c, n, 1.7);
  // carenagem de uma roda à outra
  forma(c, "M-37,3C-36,-9 -25,-14 -14,-10C-6,-7 2,-7 8,-11C16,-16 28,-13 34,-5C38,0 38,5 36,8C32,-1 18,-4 12,5C9,11 6,14 0,14L-6,14C-9,14 -9,9 -11,6C-16,-3 -31,-4 -37,3Z", d.corpo, "M-40,8C-26,-6 -12,0 0,3C10,4 20,-8 40,0L36,20H-40Z", s, lw);
  c.fillStyle = l; c.fill(P("M-28,-7C-22,-10 -16,-8 -11,-6.4C-16,-5 -22,-6 -28,-7ZM15,-10C21,-12 26,-9 29,-6C24,-8 19,-8.6 15,-10Z"));
  c.beginPath(); c.moveTo(-8, 8.5); c.quadraticCurveTo(-7, -1, 3, -2); c.quadraticCurveTo(12, -3, 20, -6.5); luz(c, n, 2);
  forma(c, "M-14,-9C-14,-13 -8,-13 -4,-10L4,-4C6,-1 2,3 -1,1L-9,-4Z", d.corpo, "M-12,-4L2,4L8,-2L0,-8Z", s, lw * .85);
  forma(c, "M26,-10C24,-15 21,-18 17,-20L15,-17C19,-14 20,-11 20,-9Z", l, null, null, lw * .75);
  forma(c, "M-1,-19C4,-22 8,-18 11,-16L18,-18.5C21,-18 21,-14 18,-13.5L10,-11C5,-11 0,-14 -1,-19Z", l, "M0,-14L10,-13L20,-17V-8H0Z", d.corpo, lw * .85);
  forma(c, "M-4,-27C-4,-37 4,-42 12,-41C21,-40 25,-33 24,-26C23,-20 17,-18 11,-18C2,-18 -4,-21 -4,-27Z", "#eef4ff", "M-6,-24C4,-18 16,-20 26,-32V-14H-6Z", "#b4c2ec", lw);
  forma(c, "M6,-34C12,-36 20,-35 23,-31C24,-26 22,-23 18,-22.5C12,-22 7,-23 5,-26C4,-29 4,-32 6,-34Z", "#23235c", null, null, lw * .8);
  c.strokeStyle = c.fillStyle = mix(n, "#ffffff", .35);
  if (fim) { c.lineWidth = 2; for (const x of [11, 18.5]) { c.beginPath(); c.moveTo(x - 2.2, -31); c.lineTo(x + 2.2, -26); c.moveTo(x + 2.2, -31); c.lineTo(x - 2.2, -26); c.stroke(); } }
  else for (const x of [11.4, 18.6]) { c.beginPath(); c.ellipse(x, -28.6, 2, 3.3, .1, 0, 7); c.fill(); }
  c.beginPath(); c.moveTo(-1.5, -30); c.quadraticCurveTo(1, -37, 7, -38.6); luz(c, n, 1.5);
};
CORPO.esfera = (c, d, fim) => {   // bolinha de ouro gravada
  const s = mix(d.corpo, "#8a4a1c", .5), p = P("M22,0A17,17 0 1 1 -12,0A17,17 0 1 1 22,0Z"), g = mix(s, K, .3);
  c.fillStyle = d.corpo; c.fill(p); c.save(); c.clip(p);
  c.fillStyle = s; c.fill(P("M-16,5C-5,15 15,12 25,-9V24H-16Z")); c.fillStyle = mix(d.corpo, "#ffffff", .65); c.beginPath(); c.ellipse(-2.5, -10.5, 5.4, 3, -.7, 0, 7); c.fill();
  c.strokeStyle = g; c.lineWidth = 1.6; c.stroke(P("M5,-18V-12M5,-12C1,-12 0,-9 2.5,-8.5M5,-12C9,-12 10,-9 7.5,-8.5M-8,14C-8,7 -1,7 -1,11C-1,13.5 -4,13 -3.6,11M18,14C18,7 11,7 11,11C11,13.5 14,13 13.6,11M5,18V12")); c.fillStyle = g; c.beginPath(); c.arc(5, 11, 1.6, 0, 7); c.fill();
  c.restore(); traco(c, p, lw);
  if (fim) { c.beginPath(); for (const x of [-.5, 11.5]) { c.moveTo(x - 2.8, -4.8); c.lineTo(x + 2.8, .8); c.moveTo(x + 2.8, -4.8); c.lineTo(x - 2.8, .8); } traco(c, null, 2.2); }
  else { olho(c, -.6, -2.4, 3.8, 4.8); olho(c, 11.4, -2.4, 3.8, 4.8); }
  c.beginPath(); if (fim) c.ellipse(5.5, 5, 1.8, 1.4, 0, 0, 7); else { c.moveTo(2.4, 4.2); c.quadraticCurveTo(5.6, 7, 8.8, 4.2); } traco(c, null, 1.7);
};
function roda(c, x, y, giro, cor, apagada) {
  c.fillStyle = "#34346e"; c.beginPath(); c.arc(x, y, 12, 0, 7); c.fill(); traco(c, null, lw);
  c.fillStyle = "#1f1d4a"; c.beginPath(); c.arc(x, y, 4.6, 0, 7); c.fill();
  c.beginPath(); c.arc(x, y, 7.4, 0, 7); if (apagada) { c.strokeStyle = mix(cor, K, .5); c.lineWidth = 3; c.stroke(); return; }
  luz(c, cor, 3); c.strokeStyle = "#ffffff"; c.lineWidth = 2.6; for (const a of [0, TAU / 3, TAU * 2 / 3]) { c.beginPath(); c.arc(x, y, 7.4, giro + a, giro + a + .55); c.stroke(); }
}
// Rastro de luz: segue o caminho que a moto fez; pts em coordenadas da tela, do mais novo ao mais velho
function rastro(c, pts, cor, forca = 1) {
  if (pts.length < 2 || forca <= 0) return;
  const x0 = pts[0][0], g = k => { const q = c.createLinearGradient(x0, 0, x0 - 112, 0); q.addColorStop(0, k + "ff"); q.addColorStop(.45, k + "c0"); q.addColorStop(1, k + "00"); return q; };
  c.save(); c.globalAlpha = forca; c.lineJoin = "round"; c.lineCap = "butt"; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  for (const [k, w] of [[K, 13], [cor, 13 - LW * 2], [mix(cor, "#ffffff", .75), 3]]) { c.strokeStyle = g(k); c.lineWidth = w; c.stroke(); }
  c.restore();
}
// asa: desenhada aberta para cima; a batida gira em torno do ombro e a ponta atrasa, por isso ela dobra sem nunca sumir
function asa(c, ox, oy, cmds, s, atraso, giro) {
  const e = .86 + .14 * Math.min(1, Math.abs(s));
  const T = (x, y) => { const d = Math.hypot(x, y) / 42, f = -((1 - s) * giro + atraso * d * d * .45), k = Math.cos(f) * e, n = Math.sin(f) * e; return [ox + x * k - y * n, oy + x * n + y * k]; };
  c.beginPath(); cmds.forEach((m, i) => { const a = T(m[0], m[1]); if (!i) c.moveTo(...a); else if (m.length === 2) c.lineTo(...a); else c.quadraticCurveTo(...a, ...T(m[2], m[3])); });
  return T;
}
const ASA_DRAGAO = [[2, 2], [-9, -18, -11, -35], [-21, -34, -35, -23], [-26, -22, -24, -13], [-17, -15, -13, -6], [-8, -7, -5, 2], [-2, 6, 2, 2]];
const ASA_POMBA = [[6, 0], [-2, -18, -12, -34], [-18, -32, -20, -27], [-25, -27, -26, -20], [-30, -19, -29, -12], [-31, -9, -27, -4], [-14, 4, 6, 0]];
const ASA_OURO = [[3, 1], [-6, -15, -26, -27], [-34, -30, -40, -26], [-36, -22, -33, -20], [-35, -17, -36, -14], [-30, -12, -26, -11], [-26, -7, -26, -5], [-18, -4, -14, -3], [-6, 4, 3, 1]];
const ASA_MORCEGO = [[2, 2], [-10, -16, -18, -30], [-28, -26, -38, -12], [-30, -13, -27, -5], [-21, -8, -17, 0], [-11, -3, -7, 5], [-2, 6, 2, 2]];
function desenharAsa(c, tipo, ox, oy, cor, s, at, dedos) {
  const T = asa(c, ox, oy, tipo, s, at, tipo === ASA_MORCEGO || tipo === ASA_OURO ? .85 : 1.05); c.fillStyle = cor; c.fill(); traco(c, null, lw);
  c.beginPath(); for (const [x0, y0, x1, y1, x2, y2] of dedos) { c.moveTo(...T(x0, y0)); c.quadraticCurveTo(...T(x1, y1), ...T(x2, y2)); } traco(c, null, 1.7);
}
function personagem(c, id, d, x, y, ang, m, escala = 1) {   // m: { s, at, s2, at2, tempo, fim, cai }
  const tipo = d.desenho || "dragao", t = m.tempo;
  c.save(); c.translate(x, y); c.rotate(ang); c.scale(E * escala, E * escala); c.translate(tipo === "papai" ? -1 : -5, tipo === "papai" ? 3 : 1); c.lineJoin = c.lineCap = "round";
  if (tipo === "dragao") {
    desenharAsa(c, ASA_DRAGAO, 3, -6, d.asaT, m.s2 * .88, m.at2, [[-11, -35, -12, -20, -13, -6]]);
    const a = Math.sin(t * 6) * 2.5, b = Math.sin(t * 6 - .9) * 3.5 + m.cai * -5;
    c.beginPath(); c.moveTo(-9, 11); c.bezierCurveTo(-21, 18 + a, -33, 13 + a, -35, 2 + b); c.lineTo(-30.5, 1 + b); c.bezierCurveTo(-27, 6 + a, -20, 5 + a, -12, 0); c.closePath(); c.fillStyle = d.cauda; c.fill(); traco(c, null, lw);
    poli(c, [[-35, 3 + b], [-42, 4 + b], [-36, -11 + b], [-26, 0 + b], [-31, 1 + b]]); c.fillStyle = d.chifre; c.fill(); traco(c, null, lw * .85);
    const p = 2 * m.cai + Math.sin(t * 6 + 2) * .8;
    c.beginPath(); c.moveTo(-12, 12); c.quadraticCurveTo(-16 - p, 20, -10 - p, 22); c.lineTo(-3 - p, 21); c.quadraticCurveTo(-1, 15, -3, 11); c.closePath(); c.fillStyle = d.cauda; c.fill(); traco(c, null, lw);
    por(c, corpoDe(id, d, m.fim), 0, 0);
    c.beginPath(); c.moveTo(2, 12); c.quadraticCurveTo(0 - p, 20, 5 - p, 22); c.lineTo(12 - p, 21); c.quadraticCurveTo(12, 15, 8, 11); c.closePath(); c.fillStyle = mix(d.corpo, "#ffffff", .1); c.fill(); traco(c, null, lw);
    desenharAsa(c, ASA_DRAGAO, -5, 1, d.asaF, m.s, m.at, [[-11, -35, -16, -24, -24, -13], [-11, -35, -11, -20, -13, -6]]);
  } else if (tipo === "pomba") {
    desenharAsa(c, ASA_POMBA, 4, -3, d.asaT, m.s2 * .9, m.at2, [[-20, -27, -14, -20, -10, -10]]);
    const b = Math.sin(t * 5) * 1.5;
    c.beginPath(); c.moveTo(-13, 1); c.lineTo(-33, -5 + b); c.quadraticCurveTo(-38, -2 + b, -33, 1 + b); c.quadraticCurveTo(-40, 4 + b, -34, 7 + b); c.quadraticCurveTo(-37, 12 + b, -29, 13 + b); c.lineTo(-11, 11); c.closePath(); c.fillStyle = d.cauda; c.fill(); traco(c, null, lw);
    por(c, corpoDe(id, d, m.fim), 0, 0);
    desenharAsa(c, ASA_POMBA, -3, 1, d.asaF, m.s, m.at, [[-20, -27, -15, -20, -10, -13], [-26, -20, -19, -14, -13, -8], [-29, -12, -21, -8, -15, -4]]);
  } else if (tipo === "morcego") {
    const e = [[-18, -30, -24, -20, -27, -5], [-18, -30, -17, -16, -17, 0]];
    c.save(); c.scale(-1, 1); desenharAsa(c, ASA_MORCEGO, -20, 0, mix(d.asaT, K, .25), m.s2 * .8, m.at2, e); c.restore();
    const p = Math.sin(t * 6) * 1; for (const x of [2, 11]) { c.beginPath(); c.moveTo(x, 14); c.lineTo(x - 1 + p, 21); c.lineTo(x + 5 + p, 21); c.lineTo(x + 5, 14); c.fillStyle = d.cauda; c.fill(); traco(c, null, lw * .85); }
    por(c, corpoDe(id, d, m.fim), 0, 0);
    desenharAsa(c, ASA_MORCEGO, -8, 0, d.asaF, m.s, m.at, e);
  } else if (tipo === "esfera") {
    if (!m.fim) for (let i = 0; i < 6; i++) { const f = (t * 1.5 + i / 6) % 1, X = -22 - f * 38, Y = 2 + Math.sin(i * 2.4 + f * 4) * 8, q = (1 - f) * 2.6; c.fillStyle = i % 2 ? "#ffe27a" : "#ffffff"; c.beginPath(); c.arc(X, Y, q, 0, 7); c.fill(); }   // poeira de ouro
    const e = [[-33, -20, -20, -17, -11, -8], [-26, -11, -18, -10, -10, -4]];
    c.save(); c.scale(-1, 1); desenharAsa(c, ASA_OURO, -16, -4, d.asaT, m.s2 * .9, m.at2, e); c.restore();
    desenharAsa(c, ASA_OURO, -6, -4, d.asaF, m.s, m.at, e);
    por(c, corpoDe(id, d, m.fim), 0, 0);
  } else if (tipo === "moto") {
    if (!m.voo) rastro(c, [[-20, 9], [-48, 9]], d.luz);   // na loja: um pedaço do rastro
    if (C.estrelas || C.cristais) {   // brilho em volta, para destacar a moto no escuro
      const k = "halo" + d.luz + px.toFixed(2);
      corpos[k] ||= folha(-62, -56, 66, 52, q => { q.translate(2, -4); q.scale(1, .8); const g = q.createRadialGradient(0, 0, 14, 0, 0, 58); g.addColorStop(0, d.luz + "80"); g.addColorStop(.5, d.luz + "38"); g.addColorStop(1, d.luz + "00"); q.fillStyle = g; q.beginPath(); q.arc(0, 0, 60, 0, 7); q.fill(); });
      if (m.voo && !m.fim) por(c, corpos[k], 0, 0);
    }
    const b = m.bat || 0, g = t * 11, v = Math.sin(t * 9) * .5;
    if (b > .02) { c.fillStyle = d.luz + "66"; for (const x of [-20, 22]) { c.beginPath(); c.moveTo(x - 7, 18); c.quadraticCurveTo(x, 24 + 26 * b + v * 3, x + 7, 18); c.fill(); } }   // impulso do toque
    roda(c, -21, 9 + v, g, d.luz, m.fim); roda(c, 23, 9 - v, g + 1, d.luz, m.fim);
    por(c, corpoDe(id, d, m.fim), 0, 0);
  } else {
    if (!m.fim) for (let i = 0; i < 7; i++) {   // rastro de estrelinhas
      const f = (t * 1.6 + i / 7) % 1, X = -34 - f * 34, Y = 14 + Math.sin(i * 2.4 + f * 5) * 9, r = (1 - f) * 4.2;
      poli(c, [[X, Y - r], [X + r * .3, Y - r * .3], [X + r, Y], [X + r * .3, Y + r * .3], [X, Y + r], [X - r * .3, Y + r * .3], [X - r, Y], [X - r * .3, Y - r * .3]]); c.fillStyle = i % 2 ? "#ffe27a" : "#ffffff"; c.fill();
    }
    por(c, corpoDe(id, d, m.fim), 0, 0);
    const w = Math.sin(t * 7) * 2.5 - m.cai * 8 + m.s * 3;   // ponta do gorro e cachecol balançam
    c.beginPath(); c.moveTo(3, -36); c.quadraticCurveTo(-8, -38 + w * .4, -13, -30 + w); c.lineTo(-9, -27 + w); c.quadraticCurveTo(-3, -31, 1, -28); c.closePath(); c.fillStyle = d.corpo; c.fill(); traco(c, null, lw * .85);
    c.beginPath(); c.arc(-12, -27 + w, 4.2, 0, 7); c.fillStyle = "#fff"; c.fill(); traco(c, null, lw * .85);
    c.beginPath(); c.moveTo(27, 0); c.quadraticCurveTo(33, 6 + w * .5, 37, -4); traco(c, null, 1.8);
  }
  c.restore();
}

// Miniatura de cenário para a loja
const minis = {};
function miniCena(id) {
  if (minis[id]) return minis[id];
  const antes = C; C = CORES[id];
  minis[id] = folha(0, 0, 130, 60, c => {
    c.beginPath(); c.roundRect(1, 1, 128, 58, 8); c.save(); c.clip();
    const g = c.createLinearGradient(0, 0, 0, 50); C.ceu.forEach((k, i) => g.addColorStop(i / 2, k)); c.fillStyle = g; c.fillRect(0, 0, 130, 60);
    if (C.magia) { c.save(); c.translate(38, 42); c.scale(.15, .15); c.lineWidth = 6; pintarCasteloGrande(c); c.restore(); }
    if (C.astro) { c.fillStyle = C.sol[0]; c.beginPath(); c.arc(20, 15, 7, 0, 7); c.fill(); traco(c, null, 1.4); }
    c.save(); c.translate(0, 54); c.scale(.34, .34); pintarMonte(c, 60, 105, 75, 75, 0, C.longe, 1); pintarMonte(c, 300, 120, 90, 80, 0, C.longe, 2); pintarMonte(c, 165, 80, 65, 70, 0, C.perto, 3);
    pintarColina(c, 400, x => -22 + 9 * Math.sin(x * .022), C.col1, 40); pintarPinho(c, 60, -10, 1); pintarPinho(c, 96, -6, .8); pintarPinho(c, 330, -8, 1); c.restore();
    c.save(); c.translate(70, 24); c.scale(.42, .42);
    if (C.arvores) { c.translate(29, 0); c.save(); c.translate(0, 30); pintarColuna(c, 2); c.restore(); pintarTopoArvore(c); } else { c.save(); c.translate(0, 18); pintarCorpo(c, 80, 3); c.restore(); pintarBoca(c, 1); }
    c.restore();
    c.fillStyle = C.grama[0]; c.fillRect(0, 52, 130, 10); c.beginPath(); c.moveTo(0, 52); c.lineTo(130, 52); traco(c, null, 1.6);
    c.restore(); c.beginPath(); c.roundRect(1, 1, 128, 58, 8); traco(c, null, 1.8);
  }, 3);
  C = antes; return minis[id];
}
return { K, LW, cores: () => ({ ceu: C.ceu[0], terra: C.terra[1] }), preparar, fundo, obstaculos, frente, rastro, personagem, miniCena, por };
})();
