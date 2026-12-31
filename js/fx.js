(()=>{
const DF = window.DF = window.DF || {};

// ---------------------------------------------------------------- utilitarios
const rnd = (a,b)=> a + Math.random()*(b-a);
const pick = arr => arr[(Math.random()*arr.length)|0];
const hash = n => { const s = Math.sin(n*127.1+311.7)*43758.5453; return s - Math.floor(s); };
const clamp = (v,a,b)=> v<a ? a : (v>b ? b : v);
const reducedMotion = ()=>{
  try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  catch(e) { return false; }
};
// alpha em degraus de 1/4 (pixel art: nada de transparencia suave)
const qAlpha = r => Math.max(0.25, Math.ceil(clamp(r,0,1)*4)/4);

// ---------------------------------------------------------------- FX: particulas
const MAX = 150;
const pool = [];
for (let i=0;i<MAX;i++) pool.push({on:false,x:0,y:0,vx:0,vy:0,g:0,d:1.5,life:0,max:1,c:'#fff',s:1,k:'sq',sc:1});
let texts = [];
const OFFSET = {x:0, y:0};
let frame = 0;
let shakeAmp = 0;
const imgCache = new Map();

// sc = fator de scroll (1 = preso ao mundo, 0 = preso a heroina)
function spawn(x,y,vx,vy,g,life,c,s,k,sc,d){
  let p = null;
  for (let i=0;i<MAX;i++) if (!pool[i].on) { p = pool[i]; break; }
  if (!p) { // pool cheio: recicla a particula com menos vida relativa
    let best = 2;
    for (const q of pool) { const r = q.life/q.max; if (r < best) { best = r; p = q; } }
  }
  p.on=true; p.x=x; p.y=y; p.vx=vx; p.vy=vy; p.g=g; p.d=d; p.life=life; p.max=life;
  p.c=c; p.s=s; p.k=k; p.sc=sc;
}

function burst(kind,x,y){
  switch (kind) {
    case 'flap': // sopro: sopros claros indo para tras
      for (let i=0;i<5;i++)
        spawn(x+rnd(-2,2), y+rnd(-4,4), rnd(-110,-50), rnd(-25,25), 0, rnd(0.18,0.32),
              i%2 ? '#e8fbff' : '#9fe6ff', 1, 'sq', 0, 4);
      break;
    case 'coin': // faiscas douradas
      for (let i=0;i<10;i++) {
        const a = rnd(0, Math.PI*2), sp = rnd(60,140);
        const star = i%3===0;
        spawn(x, y, Math.cos(a)*sp, Math.sin(a)*sp - 40, 220, rnd(0.35,0.55),
              pick(['#ffe066','#fff4b0','#ffb400']), star ? 2 : 1, star ? 'plus' : 'sq', 1, 1.5);
      }
      break;
    case 'hit': // estilhacos
      for (let i=0;i<14;i++) {
        const a = rnd(0, Math.PI*2), sp = rnd(90,220);
        spawn(x, y, Math.cos(a)*sp, Math.sin(a)*sp - 120, 380, rnd(0.45,0.8),
              pick(['#ffffff','#ffd6e0','#ff6b8a','#5a2a4a']), i%2 ? 2 : 3, 'sq', 0, 1.5);
      }
      break;
    case 'power': // flor: brilhos subindo
      for (let i=0;i<16;i++)
        spawn(x+rnd(-10,10), y+rnd(-6,6), rnd(-50,50), rnd(-150,-60), -30, rnd(0.6,1.0),
              pick(['#fff5a0','#ffffff','#ff9ee6','#8ff7ff']), i%2 ? 2 : 1, i%2 ? 'plus' : 'sq', 1, 1.5);
      break;
    case 'score': // anel de pontos saindo
      for (let i=0;i<8;i++) {
        const a = i*Math.PI/4 + rnd(-0.1,0.1), sp = rnd(50,90);
        spawn(x, y, Math.cos(a)*sp, Math.sin(a)*sp, 0, 0.4, pick(['#ffffff','#ffe066']), 2, 'sq', 1, 2.5);
      }
      break;
    case 'break': // escudo quebrando: cacos de vidro azul
      for (let i=0;i<12;i++) {
        const a = rnd(0, Math.PI*2), sp = rnd(90,220);
        spawn(x, y, Math.cos(a)*sp, Math.sin(a)*sp - 40, 320, rnd(0.6,0.9),
              pick(['#bdf6ff','#7fe0ff','#3aa8e0','#ffffff']), i%3 ? 2 : 3, 'sq', 0, 1.5);
      }
      break;
    default: return;
  }
}

// ---------------------------------------------------------------- FX: textos (fonte 3x5 propria)
const FONT = {
  '0':[7,5,5,5,7],'1':[2,6,2,2,7],'2':[7,1,7,4,7],'3':[7,1,7,1,7],'4':[5,5,7,1,1],
  '5':[7,4,7,1,7],'6':[7,4,7,5,7],'7':[7,1,1,1,1],'8':[7,5,7,5,7],'9':[7,5,7,1,7],
  '+':[0,2,7,2,0],'-':[0,0,7,0,0],'!':[2,2,2,0,2],'.':[0,0,0,0,2],' ':[0,0,0,0,0],
  'A':[2,5,7,5,5],'B':[6,5,6,5,6],'C':[3,4,4,4,3],'D':[6,5,5,5,6],'E':[7,4,6,4,7],
  'F':[7,4,6,4,4],'G':[3,4,5,5,3],'H':[5,5,7,5,5],'I':[7,2,2,2,7],'J':[1,1,1,5,2],
  'K':[5,5,6,5,5],'L':[4,4,4,4,7],'M':[5,7,7,5,5],'N':[5,7,7,7,5],'O':[2,5,5,5,2],
  'P':[6,5,6,4,4],'Q':[2,5,5,6,3],'R':[6,5,6,5,5],'S':[3,4,2,1,6],'T':[7,2,2,2,2],
  'U':[5,5,5,5,7],'V':[5,5,5,5,2],'W':[5,5,7,7,5],'X':[5,5,2,5,5],'Y':[5,5,2,2,2],'Z':[7,1,2,4,7]
};

function textImg(str,color){
  const key = str+'|'+color;
  const hit = imgCache.get(key);
  if (hit) return hit;
  if (imgCache.size > 24) imgCache.clear();
  const cv = document.createElement('canvas');
  cv.width = str.length*4 + 1; cv.height = 7;
  const g = cv.getContext('2d');
  const pts = [];
  for (let i=0;i<str.length;i++) {
    const rows = FONT[str[i]] || FONT[' '];
    for (let r=0;r<5;r++) for (let c=0;c<3;c++)
      if ((rows[r]>>(2-c))&1) pts.push(1+i*4+c, 1+r);
  }
  g.fillStyle = '#1b1238'; // contorno escuro
  for (let j=0;j<pts.length;j+=2)
    for (let dy=-1;dy<=1;dy++) for (let dx=-1;dx<=1;dx++)
      if (dx||dy) g.fillRect(pts[j]+dx, pts[j+1]+dy, 1, 1);
  g.fillStyle = color;
  for (let j=0;j<pts.length;j+=2) g.fillRect(pts[j], pts[j+1], 1, 1);
  imgCache.set(key, cv);
  return cv;
}

// ---------------------------------------------------------------- FX: API
const fx = {
  burst,

  text(str,x,y,color){
    str = String(str).toUpperCase();
    if (!str.length) return;
    const img = textImg(str, color || '#fff6c2');
    texts.push({img, x, y, life:1.1, max:1.1});
    if (texts.length > 6) texts.shift();
  },

  update(dt,scrollSpeed){
    dt = clamp(+dt || 0, 0, 0.05);
    const sp = +scrollSpeed || 0;
    frame++;
    shakeAmp *= Math.exp(-dt*12);
    if (shakeAmp < 0.2) shakeAmp = 0;
    for (let i = 0; i < MAX; i++) {
      const p = pool[i];
      if (!p.on) continue;
      p.life -= dt;
      if (p.life <= 0) { p.on = false; continue; }
      p.vy += p.g*dt;
      p.vx *= 1 - Math.min(1, dt*p.d);
      p.x += p.vx*dt - sp*dt*p.sc;
      p.y += p.vy*dt;
    }
    // textos: remove no lugar (sem criar array novo a cada quadro)
    let n = 0;
    for (let i = 0; i < texts.length; i++) {
      const t = texts[i];
      t.life -= dt; t.y -= 14*dt;
      if (t.life > 0) texts[n++] = t;
    }
    texts.length = n;
  },

  draw(ctx){
    if (!ctx) return;
    const prev = ctx.globalAlpha;
    for (let i = 0; i < MAX; i++) {
      const p = pool[i];
      if (!p.on) continue;
      ctx.globalAlpha = qAlpha(p.life/p.max);
      ctx.fillStyle = p.c;
      const px = Math.round(p.x), py = Math.round(p.y), s = p.s;
      if (p.k === 'plus') {
        ctx.fillRect(px-s, py, 2*s+1, 1);
        ctx.fillRect(px, py-s, 1, 2*s+1);
      } else {
        ctx.fillRect(px - (s>>1), py - (s>>1), s, s);
      }
    }
    for (let i = 0; i < texts.length; i++) {
      const t = texts[i];
      ctx.globalAlpha = qAlpha(t.life/t.max);
      ctx.drawImage(t.img, Math.round(t.x - t.img.width/2), Math.round(t.y));
    }
    ctx.globalAlpha = prev;
  },

  clear(){
    for (let i = 0; i < MAX; i++) pool[i].on = false;
    texts = [];
    shakeAmp = 0;
  },

  shake(power){
    if (reducedMotion()) return;
    shakeAmp = Math.min(8, Math.max(shakeAmp, +power || 0));
  },

  // devolve sempre o mesmo objeto (sem alocar por quadro)
  offset(){
    const o = OFFSET;
    if (shakeAmp < 0.5 || reducedMotion()) { o.x = 0; o.y = 0; return o; }
    const a = hash(frame*2.1) * 2 - 1, b = hash(frame*3.7 + 11) * 2 - 1;
    o.x = Math.round(a*shakeAmp); o.y = Math.round(b*shakeAmp);
    return o;
  }
};
DF.fx = fx;

// ---------------------------------------------------------------- AUDIO
const AudioCtor = window.AudioContext || window.webkitAudioContext;
const MASTER_VOL = 0.55;
const MUSIC_VOL = 0.5;
const LOOK = 0.2;           // segundos de antecedencia do agendador
let actx = null, master = null, muted = false, noiseBuf = null, sess = null;
let musicOn = true, sfxOn = true;   // configurações do jogador: música de fundo e efeitos

function ensure(){
  if (actx) return true;
  if (!AudioCtor) return false;
  try {
    const c = new AudioCtor();
    const m = c.createGain();
    m.gain.value = muted ? 0 : MASTER_VOL;
    m.connect(c.destination);
    actx = c; master = m;
  } catch(e) { actx = null; master = null; }
  return !!actx;
}
// O iPhone tambem usa o estado "interrupted" (ligacao, Siri, outro app), que so volta com resume().
let pedido = 0, velho = false;   // pedido = desde quando espera o som voltar; velho = contexto a recriar no proximo toque
function resume(){
  try {
    if (!actx || actx.state === 'closed') return;
    if (actx.state === 'running') { pedido = 0; return; }
    if (!pedido) pedido = performance.now();
    const p = actx.resume();
    if (p && p.then) p.then(()=>{ pedido = 0; }, ()=>{});
  } catch(e) {}
}
// No iPhone, "playback" toca mesmo com a chave no silencioso; o padrao ("ambient") fica mudo.
// Com a musica desligada volta ao padrao, para nao parar o som de outros apps.
function sessao(){
  try {
    const a = navigator.audioSession, tipo = musicOn && !muted ? 'playback' : 'ambient';
    if (a && a.type !== tipo) a.type = tipo;
  } catch(e) {}
}
// Depois de ir para segundo plano o iOS pode dizer "running" e nao emitir som: troca o contexto inteiro.
function renovar(){
  const antigo = actx;
  stopMusic(0.01);
  actx = null; master = null; noiseBuf = null; pedido = 0; velho = false;
  try { const p = antigo.close(); if (p && p.catch) p.catch(()=>{}); } catch(e) {}
}
function getNoise(){
  if (!noiseBuf) {
    noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i=0;i<d.length;i++) d[i] = Math.random()*2 - 1;
  }
  return noiseBuf;
}

// Oscilador com envelope curto (sem estalo). Nó se desconecta ao terminar.
function osc(dest,type,f0,f1,t,dur,vol,set){
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 && f1 !== f0) o.frequency.linearRampToValueAtTime(f1, t+dur);
  const a = Math.min(0.008, dur*0.25);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t+a);
  g.gain.linearRampToValueAtTime(0, t+dur);
  o.connect(g); g.connect(dest);
  const rec = {o, g, set};
  o.onended = ()=>{
    if (set) set.delete(rec);
    try { o.disconnect(); g.disconnect(); } catch(e) {}
  };
  if (set) set.add(rec);
  o.start(t); o.stop(t+dur+0.03);
}

// Ruido com filtro (chiado, impacto). f1 opcional: varredura exponencial do filtro.
function noise(dest,t,dur,vol,ftype,f0,f1,set){
  const src = actx.createBufferSource();
  src.buffer = getNoise();
  const f = actx.createBiquadFilter();
  f.type = ftype;
  f.frequency.setValueAtTime(f0, t);
  if (f1) f.frequency.exponentialRampToValueAtTime(f1, t+dur);
  const g = actx.createGain();
  const a = Math.min(0.005, dur*0.25);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t+a);
  g.gain.linearRampToValueAtTime(0, t+dur);
  src.connect(f); f.connect(g); g.connect(dest);
  const rec = {o: src, g, f, set};
  src.onended = ()=>{
    if (set) set.delete(rec);
    try { src.disconnect(); f.disconnect(); g.disconnect(); } catch(e) {}
  };
  if (set) set.add(rec);
  src.start(t, Math.random()*0.8);
  src.stop(t+dur+0.03);
}

function arp(dest,type,notes,t,step,dur,vol){
  notes.forEach((f,i)=> osc(dest,type,f,f,t+i*step,dur,vol,null));
}

const SFX = {
  flap(t){
    osc(master,'square',520,880,t,0.09,0.10,null);
    noise(master,t,0.05,0.05,'highpass',2000,null,null);
  },
  coin(t){
    osc(master,'square',988,988,t,0.07,0.11,null);
    osc(master,'square',1319,1319,t+0.07,0.16,0.11,null);
  },
  score(t){ arp(master,'square',[660,880,1100],t,0.05,0.07,0.09); },
  hit(t){
    noise(master,t,0.3,0.18,'lowpass',1800,200,null);
    osc(master,'square',240,70,t,0.28,0.14,null);
  },
  power(t){
    osc(master,'triangle',300,1200,t,0.28,0.18,null);
    arp(master,'square',[784,988,1175,1568],t+0.12,0.05,0.07);
  },
  break(t){
    noise(master,t,0.22,0.2,'highpass',3000,800,null);
    osc(master,'square',1800,400,t,0.2,0.08,null);
  },
  world(t){ arp(master,'triangle',[392,523,659,784,1046],t,0.09,0.14,0.16); },
  start(t){
    arp(master,'square',[523,659,784],t,0.08,0.12,0.10);
    osc(master,'triangle',262,262,t,0.3,0.12,null);
  },
  record(t){
    arp(master,'square',[660,660,880,660,990,1100],t,0.09,0.09,0.10);
    osc(master,'triangle',330,495,t,0.6,0.14,null);
  }
};

// Trilhas originais (semitons relativos a 'root'; -99 = pausa). 32 passos de 1/16 = 2 compassos.
const R = -99;
const WORLDS = [
  // 0 jardim de dia: trilha original, animada e saltitante (melodia própria, estilo 8 bits de plataforma)
  {root:60, bpm:150, wave:'square', bass:[0,7], kick:4, hat:1,
   mel:[4,R,7,9, 12,R,9,7, 4,R,5,7, 9,R,R,R,  11,R,12,R, 9,R,7,R, 5,R,4,R, 2,R,R,R]},
  // 1 por do sol: la menor, mais lenta e melancolica
  {root:69, bpm:108, wave:'square', bass:[0,5], kick:8, hat:0.6,
   mel:[7,R,R,8, 7,R,5,R, 3,R,R,R, 5,R,7,R,  8,R,R,7, 5,R,3,R, 0,R,R,R, 3,R,5,R]},
  // 2 caverna: re dorio, espacada, com triangulo
  {root:62, bpm:100, wave:'triangle', bass:[0,10], kick:16, hat:0.3,
   mel:[0,R,3,R, 5,R,R,R, 7,R,9,R, 7,R,5,R, 3,R,R,R, 2,R,0,R, R,R,R,R, R,R,R,R]},
  // 3 noite estrelada: mi menor, esparsa
  {root:64, bpm:92, wave:'triangle', bass:[0,5], kick:16, hat:0,
   mel:[12,R,R,R, 10,R,8,R, 7,R,5,R, 7,R,R,R, 8,R,R,R, 10,R,12,R, 8,R,R,R, 7,R,R,R]}
];
const midi = m => 440*Math.pow(2,(m-69)/12);

function schedStep(s,t,step){
  const w = s.w, p = step & 31, sd = 60/w.bpm/4;
  const m = w.mel[p];
  if (m > -50) { const f = midi(w.root+m); osc(s.bus,w.wave,f,f,t,sd*0.9,0.07,s.set); }
  if (p%2 === 0) {
    const f = midi(w.root-12+w.bass[p>=16 ? 1 : 0]);
    osc(s.bus,'triangle',f,f,t,sd*1.8,0.18,s.set);
  }
  if (p%w.kick === 0) osc(s.bus,'triangle',150,45,t,0.12,0.35,s.set);
  if (p%8 === 4) noise(s.bus,t,0.1,0.14,'highpass',1500,null,s.set);
  if (w.hat > 0 && p%2 === 1) noise(s.bus,t,0.03,0.05*w.hat,'highpass',7000,null,s.set);
}

// ---------------------------------------------------------------- MUSICAS POR CENARIO
// O dia usa a trilha original acima. As outras sao escritas em notas: "Nota:duracao" em passos, "-" = pausa.
// "Jingle Bells" (1857) e de dominio publico; o arranjo e as demais melodias sao proprios.
const MUSICAS = {
  // fim de tarde: calma, um pouco nostalgica
  entardecer: { vol: 1.25, bpm: 96, div: 4, voz: 'suave', acordes: 'Dm7 A#M7 FM7 C7 Dm7 A#M7 Gm7 A7',
    mel: '-:2 D5:2 F5:2 A5:6 G5:4  F5:6 D5:2 F5:8  -:2 C5:2 F5:2 A5:4 G5:2 F5:4  E5:6 G5:2 E5:8  -:2 D5:2 F5:2 A5:6 C6:4  A#5:6 A5:2 F5:8  -:2 A#4:2 D5:2 G5:4 F5:2 D5:4  C#5:6 E5:2 A4:8',
    baixo: 'r.....q.r.....q.', acorde: 'x.....x...x.....', bumbo: 'x.......x.......', chiado: '..x...x...x...x.', estalo: '....x.......x...', forca: .5 },
  // noite: pesada, baixo galopado e guitarra
  noite: { vol: 1.3, bpm: 140, div: 4, voz: 'guitarra', acordes: 'E5 E5 C5 D5 E5 G5 C5 B5',
    mel: 'E5:4 -:2 G5:2 F#5:4 D5:4  E5:8 B4:4 D5:4  C5:4 -:2 E5:2 G5:4 E5:4  F#5:6 D5:2 A5:8  B5:4 -:2 A5:2 G5:4 E5:4  G5:6 F#5:2 D5:8  E5:4 G5:4 C6:4 B5:4  B5:6 A5:2 D#5:4 F#5:4',
    baixo: 'r.rrr.rrr.rrr.rr', serra: 1, parede: 1, bumbo: 'x..x....x.x.....', chiado: 'x.x.x.x.x.x.x.x.', caixa: '....x.......x...', forca: 1 },
  // caverna: misteriosa, com eco
  caverna: { vol: 1.1, bpm: 92, div: 4, voz: 'sino', eco: 1, acordes: 'Dm Dm A#M C Gm Dm A#M A',
    mel: 'D5:6 F5:2 A5:8  G5:4 F5:4 E5:8  D5:6 F5:2 A#5:8  A5:4 G5:4 E5:8  G5:6 A#5:2 D6:8  A5:4 F5:4 D5:8  F5:6 D5:2 A#4:8  C#5:8 E5:8',
    baixo: 'R...............', arpejo: 'x.x.x.x.x.x.x.x.', bumbo: 'x.........x.....', chiado: '......x.......x.', forca: .7 },
  // inverno: caixinha de musica
  neve: { vol: 1.25, bpm: 104, div: 4, voz: 'sino', acordes: 'G D Em C G D C D',
    mel: 'D5:4 G5:4 B5:4 D6:4  C6:4 B5:2 A5:2 F#5:8  E5:4 G5:4 B5:6 A5:2  G5:4 E5:4 C5:8  D5:4 G5:4 B5:4 G6:4  F#6:4 D6:4 A5:8  E6:4 D6:2 C6:2 G5:4 A5:4  A5:6 F#5:2 D5:8',
    baixo: 'r.......q.......', arpejo: 'x.x.x.x.x.x.x.x.', bumbo: 'x.......x.......', chiado: '..x...x...x...x.', forca: .35 },
  // Natal: Jingle Bells com guizos
  natal: { vol: 1.4, bpm: 184, div: 2, voz: 'natal', acordes: 'C C C C F C D7 G C C C C F C G C',
    mel: 'E5:2 E5:2 E5:4  E5:2 E5:2 E5:4  E5:2 G5:2 C5:3 D5:1  E5:8  F5:2 F5:2 F5:3 F5:1  F5:2 E5:2 E5:2 E5:1 E5:1  E5:2 D5:2 D5:2 E5:2  D5:4 G5:4 ' +
         'E5:2 E5:2 E5:4  E5:2 E5:2 E5:4  E5:2 G5:2 C5:3 D5:1  E5:8  F5:2 F5:2 F5:3 F5:1  F5:2 E5:2 E5:2 E5:1 E5:1  G5:2 G5:2 F5:2 D5:2  C5:8',
    baixo: 'r...q...', acorde: '..x...x.', bumbo: 'x...x...', guizo: 'x.xxx.xx', forca: .6 },
  // castelo magico: celesta e harpa; composicao propria
  magia: { vol: 1.25, bpm: 112, div: 4, voz: 'sino', eco: 1, acordes: 'Gm D#M Cm D Gm A#M F D',
    mel: 'G5:3 A5:1 A#5:4 D6:6 C6:2  A#5:4 G5:4 D#5:6 F5:2  G5:3 D#5:1 C5:4 D#5:4 G5:4  F#5:6 E5:2 D5:8  D6:3 C6:1 A#5:4 G5:6 A5:2  F5:4 A#5:4 D6:6 F6:2  C6:4 A5:4 F5:4 A5:4  F#5:4 A5:4 D6:8',
    baixo: 'r.......q...r...', arpejo: 'x.x.x.x.x.x.x.x.', bumbo: 'x.......x.......', chiado: '....x.......x...', forca: .35 },
  // cidade neon: eletronica, com baixo pulsante; composicao propria
  neon: { vol: 1.2, bpm: 118, div: 4, voz: 'neon', acordes: 'Am Am F G Am C F E',
    mel: 'A4:6 C5:2 E5:6 D5:2  C5:4 B4:2 A4:2 E5:8  F5:6 E5:2 C5:6 A4:2  D5:4 E5:2 D5:2 B4:8  A5:6 G5:2 E5:6 C5:2  G5:4 E5:4 C5:4 D5:4  F5:4 A5:4 G5:4 F5:4  E5:6 B4:2 G#5:8',
    baixo: '..r.r.r...r.r.r.', serra: 1, arpejo: 'x.x.x.x.x.x.x.x.', bumbo: 'x...x...x...x...', chiado: '..x...x...x...x.', caixa: '....x.......x...', forca: .8 },
};
const TONS = {C:0,'C#':1,D:2,'D#':3,E:4,F:5,'F#':6,G:7,'G#':8,A:9,'A#':10,B:11};
const TIPOS = {'':[0,4,7],m:[0,3,7],m7:[0,3,7,10],M:[0,4,7],M7:[0,4,7,11],'7':[0,4,7,10],sus:[0,5,7],'5':[0,7,12]};

// Transforma a partitura em eventos por passo, uma vez so; tocar vira apenas percorrer a lista.
function compor(m){
  if (m.passos) return m;
  const porBarra = m.div*4, barras = m.acordes.split(' '), n = barras.length*porBarra, sd = 60/m.bpm/m.div;
  const ev = Array.from({length:n}, ()=>[]);
  const nota = (p, midiN, dur, tipo, vol)=> ev[p % n].push({f: midi(midiN), d: dur*sd, k: tipo, v: vol});
  let p = 0;
  for (const x of m.mel.trim().split(/\s+/)) {
    const [q, d] = x.split(':'), dur = +d;
    if (q !== '-') {
      const o = +q.slice(-1), h = TONS[q.slice(0,-1)] + 12*(o+1);
      nota(p, h, dur, m.voz, 1);
      if (m.eco) { nota(p+3, h, dur, m.voz, .38); nota(p+6, h, dur, m.voz, .16); }
    }
    p += dur;
  }
  if (p !== n) throw new Error('compasso errado: ' + p + ' de ' + n);
  barras.forEach((a, b)=>{
    const c = a.match(/^([A-G]#?)(.*)$/), r = TONS[c[1]], notas = TIPOS[c[2]], base = b*porBarra;
    const grave = 36 + (r < 4 ? r + 12 : r), medio = 48 + (r < 7 ? r + 12 : r);   // graves altos o bastante para o alto-falante do celular
    for (let i=0;i<porBarra;i++) {
      const q = base+i, x = m.baixo[i];
      if (x === 'r') nota(q, grave, m.serra ? .9 : 1.8, m.serra ? 'serra' : 'baixo', 1);
      if (x === 'q') nota(q, grave+7 > 52 ? grave-5 : grave+7, 1.8, 'baixo', .9);
      if (x === 'R') nota(q, grave, porBarra*.95, 'baixo', .8);
      if (m.acorde && m.acorde[i] === 'x') notas.slice(0,3).forEach(z=> nota(q, medio+z, 2, 'dedo', .7));
      if (m.arpejo && m.arpejo[i] === 'x') nota(q, medio + notas[[0,1,2,1][(i>>1)%4]] + (i%8 === 4 ? 12 : 0), 2, 'dedo', .8);
      if (m.parede && i === 0) [0,7].forEach(z=> nota(q, grave+12+z, porBarra*.92, 'parede', 1));
      if (m.bumbo[i] === 'x') ev[q].push({k:'bumbo', v:m.forca});
      if (m.caixa && m.caixa[i] === 'x') ev[q].push({k:'caixa', v:m.forca});
      if (m.estalo && m.estalo[i] === 'x') ev[q].push({k:'estalo', v:m.forca});
      if (m.chiado && m.chiado[i] === 'x') ev[q].push({k:'chiado', v:m.forca});
      if (m.guizo && m.guizo[i] === 'x') ev[q].push({k:'guizo', v:i%2 ? .5 : i%4 ? .75 : 1});
    }
  });
  m.sd = sd; m.passos = ev;
  return m;
}
// Nota que ataca e some aos poucos (sino, corda dedilhada)
function pinga(s,type,f,t,dur,vol){
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t+0.005);
  g.gain.exponentialRampToValueAtTime(vol*0.02, t+dur); g.gain.linearRampToValueAtTime(0, t+dur+0.02);
  o.connect(g); g.connect(s.bus);
  const rec = {o, g}; o.onended = ()=>{ s.set.delete(rec); try { o.disconnect(); g.disconnect(); } catch(e) {} };
  s.set.add(rec); o.start(t); o.stop(t+dur+0.03);
}
function tocaEvento(s,e,t){
  const v = e.v, f = e.f, d = e.d;
  switch (e.k) {
    case 'suave': osc(s.bus,'triangle',f,f,t,d*0.95,0.17*v,s.set); break;
    case 'guitarra': osc(s.bus,'square',f,f,t,d*0.92,0.062*v,s.set); osc(s.filtro,'sawtooth',f*1.006,f*1.006,t,d*0.92,0.07*v,s.set); break;
    case 'neon': for (const k of [.996, 1.004]) osc(s.filtro,'sawtooth',f*k,f*k,t,d*0.9,0.1*v,s.set); osc(s.bus,'square',f,f,t,d*0.8,0.03*v,s.set); break;
    case 'sino': { const q = Math.max(0.5, Math.min(1.5, d*1.6)); pinga(s,'sine',f,t,q,0.2*v); if (v > .3) pinga(s,'sine',f*3,t,q*0.4,0.045*v); break; }
    case 'natal': osc(s.bus,'square',f,f,t,d*0.85,0.055*v,s.set); pinga(s,'sine',f*2,t,Math.max(0.35,d),0.1*v); break;
    case 'baixo': osc(s.bus,'triangle',f,f,t,d,0.2*v,s.set); break;
    case 'serra': osc(s.filtro,'sawtooth',f,f,t,d,0.19*v,s.set); break;
    case 'parede': osc(s.filtro,'sawtooth',f,f,t,d,0.07*v,s.set); break;
    case 'dedo': pinga(s,'triangle',f,t,Math.max(0.25,d),0.075*v); break;
    case 'bumbo': osc(s.bus,'triangle',150,45,t,0.13,0.36*v,s.set); break;
    case 'caixa': noise(s.bus,t,0.14,0.2*v,'highpass',1200,null,s.set); osc(s.bus,'triangle',220,140,t,0.08,0.16*v,s.set); break;
    case 'estalo': noise(s.bus,t,0.04,0.1*v,'bandpass',2200,null,s.set); break;
    case 'chiado': noise(s.bus,t,0.03,0.05*v,'highpass',7000,null,s.set); break;
    case 'guizo': noise(s.bus,t,0.07,0.07*v,'highpass',8500,null,s.set); break;
  }
}

// Agendador: setInterval curto, agenda ate LOOK s a frente pelo relogio do AudioContext.
function tick(s){
  if (s.dead || !actx) return;
  const now = actx.currentTime;
  if (actx.state !== 'running') { s.nextT = now + 0.1; s.parado = 0; return; }
  if (now !== s.relogio) { s.relogio = now; s.parado = 0; }
  else if (++s.parado > 12) velho = true;   // relogio travado ha mais de meio segundo
  // aba parada: pula para o presente, sem tocar notas acumuladas
  if (s.nextT < now) s.nextT = now + 0.03;
  const sd = s.w.sd || 60/s.w.bpm/4;
  while (s.nextT < now + LOOK) {
    if (muted) {} else if (s.w.passos) { for (const e of s.w.passos[s.step % s.w.passos.length]) tocaEvento(s, e, s.nextT); }
    else schedStep(s, s.nextT, s.step); // mudo: nenhuma nota e criada
    s.nextT += sd;
    s.step++;
  }
}

function stopMusic(fade){
  const s = sess;
  if (!s) return;
  sess = null;
  s.dead = true;
  clearInterval(s.timer);
  try {
    const now = actx.currentTime;
    s.bus.gain.cancelScheduledValues(now);
    s.bus.gain.setValueAtTime(s.bus.gain.value, now);
    s.bus.gain.setTargetAtTime(0, now, fade/3);
  } catch(e) {}
  setTimeout(()=>{
    for (const r of Array.from(s.set)) { try { r.o.stop(); } catch(e) {} }
    s.set.clear();
    try { s.filtro.disconnect(); s.bus.disconnect(); } catch(e) {}
  }, fade*1000 + 40);
}

const audio = {
  // Chamado em todo toque (inicio e fim): o iPhone so libera o som no fim do toque.
  unlock(){
    try {
      if (actx && actx.state === 'running' && !velho) return;
      sessao();
      if (actx && (velho || (pedido && performance.now() - pedido > 1500))) {
        const mundo = sess ? sess.mundo : null;
        renovar();
        if (mundo !== null) { audio.music(true, mundo); return; }
      }
      ensure(); resume();
    } catch(e) {}
  },

  // App em segundo plano: solta o som do aparelho e recria tudo na volta.
  dormir(){
    try {
      if (!actx) return;
      velho = true;
      const p = actx.suspend(); if (p && p.catch) p.catch(()=>{});
    } catch(e) {}
  },

  // Efeito curto do jogo (toque, batida), no mesmo contexto da musica.
  bip(freq,dur,tipo,vol){
    try {
      if (!sfxOn || muted || !ensure()) return;
      resume();
      const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
      o.type = tipo;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(actx.destination);
      o.onended = ()=>{ try { o.disconnect(); g.disconnect(); } catch(e) {} };
      o.start(t); o.stop(t + dur);
    } catch(e) {}
  },

  estado(){
    const e = actx ? actx.state : 'sem toque';
    return ({running:'ligado', suspended:'parado', interrupted:'interrompido pelo iPhone'})[e] || e;
  },

  play(name){
    try {
      if (!ensure() || muted || !sfxOn) return;
      const f = SFX[name];
      if (!f) return;
      resume();
      f(actx.currentTime + 0.005);
    } catch(e) {}
  },

  music(on,world){
    try {
      if (!ensure()) return;
      if (!on) { stopMusic(0.06); return; }
      if (!musicOn) return;
      resume();
      const w = MUSICAS[world] ? compor(MUSICAS[world]) : WORLDS[((world|0)%4 + 4) % 4];
      stopMusic(0.04); // troca: a trilha antiga some antes da nova
      const now = actx.currentTime;
      const bus = actx.createGain();
      bus.gain.setValueAtTime(0, now);
      bus.gain.setTargetAtTime(MUSIC_VOL*(w.vol || 1), now+0.05, 0.04);
      bus.connect(master);
      const filtro = actx.createBiquadFilter();   // tira o excesso de agudo das ondas serra
      filtro.type = 'lowpass'; filtro.frequency.value = 1400; filtro.Q.value = 0.8; filtro.connect(bus);
      const s = {w, mundo:world, relogio:-1, parado:0, bus, filtro, set:new Set(), timer:0, dead:false, step:0, nextT: now+0.1};
      sess = s;
      s.timer = setInterval(()=>tick(s), 50);
      tick(s);
    } catch(e) {}
  },

  setMusicOn(b){
    musicOn = !!b;
    if (actx) sessao();
    if (!musicOn) { try { stopMusic(0.06); } catch(e) {} }
  },

  setSfxOn(b){ sfxOn = !!b; },

  setMuted(b){
    muted = !!b;
    if (actx) sessao();
    try {
      if (!actx || !master) return;
      const now = actx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.setTargetAtTime(muted ? 0 : MASTER_VOL, now, 0.02); // rampa curta, sem estalo
    } catch(e) {}
  }
};
DF.audio = audio;
})();
