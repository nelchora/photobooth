const $ = s => document.querySelector(s);
const video = $('#cam'), countEl = $('#count'), flashEl = $('#flash'), strip = $('#strip'), sctx = strip.getContext('2d');
const startBtn = $('#start'), saveBtn = $('#save'), resetBtn = $('#reset'), backBtn = $('#backBooth'), statusEl = $('#status');
const PAD = 24, GAP = 16, FOOT = 100;
const layouts = { strip4: { n: 4, c: 1 }, strip3: { n: 3, c: 1 }, duo: { n: 2, c: 1 }, grid: { n: 4, c: 2 } };
const filters = {
    normal: 'none',
    blush: 'saturate(1.2) contrast(1.05) brightness(1.08) sepia(.15) hue-rotate(-10deg)',
    mono: 'grayscale(1) contrast(1.1)',
    retro: 'sepia(.6) saturate(1.4) contrast(.95)',
    dream: 'brightness(1.12) saturate(1.3) contrast(.9)'
};
let shots = [], lay = 'strip4', look = 'normal', frame = null, timer = 3, sticker = '', caption = 'togethercuts', busy = false, stream = null;
const wait = ms => new Promise(r => setTimeout(r, ms));
const say = t => { statusEl.textContent = t };
const frames = [
    ['solid', '#f3e0ff'], ['solid', '#fbcfe8'], ['solid', '#c7d2fe'], ['solid', '#d5f5e3'], ['solid', '#fff3b0'], ['solid', '#ffd9c7'], ['solid', '#ffffff'], ['solid', '#4a044e'], ['solid', '#1a1a1a'],
    ['radial', '#e9a5f5', '#ffffff'], ['radial', '#5b2a86', '#c08adf'], ['radial', '#2aa6c9', '#bdf0ff'], ['radial', '#c2476f', '#ffc2d6'], ['radial', '#ff6b3d', '#ffd27a'],
    ['linear', '#fbcfe8', '#c7b5ff'], ['linear', '#ffb199', '#ff6fa5'],
    ['stripe', '#ffffff', '#fbcfe8'], ['stripe', '#fff6d6', '#ffe08a'], ['stripe', '#e8f0ff', '#9db8ff'],
    ['dots', '#ffffff', '#f48fb1'], ['dots', '#4a2c2a', '#ffffff'], ['dots', '#f3e0ff', '#b64fd6'],
    ['gingham', '#ffffff', '#e0577a'], ['gingham', '#ffffff', '#3b5fa8'], ['gingham', '#ffffff', '#4f9b5f'],
    ['check', '#ffffff', '#f48fb1'], ['check', '#ffffff', '#222222'], ['check', '#ffd84d', '#2a4a9c'],
    ['plaid', '#f8d7e0', '#c0395f'], ['plaid', '#e5dcff', '#6b3fc2'],
    ['hearts', '#fff0f6', '#ff6fa5'], ['hearts', '#f3e0ff', '#b64fd6'],
    ['stars', '#1d1b4b', '#ffe27a'], ['stars', '#e8f0ff', '#8aa8ff'],
    ['leopard', '#d8a45a', '#5a3418'], ['cow', '#ffffff', '#111111'],
    ['glitter', '#ff4fa0'], ['glitter', '#b57cf5']
].map(([k, a, b]) => ({ k, a, b }));
frame = frames[0];
const stks = ['', '✨', '🎀', '⭐', '💜', '🌸', '🦋', '🍒', '🐰', '🌈', '🧸', '💖', '🍓', '🌟', '☁️', '🐱'];
const lum = h => { const n = parseInt(h.slice(1), 16); return (.299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255)) / 255 };
const textOn = f => lum(f.a) < .5 ? '#ffffff' : '#8a0f80';
const rnd = s => () => (s = s * 16807 % 2147483647) / 2147483647;

function paintFrame(x, w, h, f, sc) {
    const s = 28 * sc, r = rnd(7);
    x.save();
    x.fillStyle = f.a;
    x.fillRect(0, 0, w, h);
    if (f.k === 'radial' || f.k === 'linear') {
        const rad = f.k === 'radial';
        const g = rad ? x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * .7) : x.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, rad ? f.b : f.a);
        g.addColorStop(1, rad ? f.a : f.b);
        x.fillStyle = g;
        x.fillRect(0, 0, w, h);
    } else if (f.k === 'stripe') {
        x.fillStyle = f.b;
        for (let i = 0; i < w; i += s * 2)x.fillRect(i, 0, s, h);
    } else if (f.k === 'dots') {
        x.fillStyle = f.b;
        let o = 0;
        for (let j = 0; j < h + s; j += s, o ^= 1)for (let i = -s; i < w + s; i += s) { x.beginPath(); x.arc(i + o * s / 2, j, s * .22, 0, 7); x.fill(); }
    } else if (f.k === 'gingham') {
        x.fillStyle = f.b;
        x.globalAlpha = .4;
        for (let i = 0; i < w; i += s * 2)x.fillRect(i, 0, s, h);
        for (let j = 0; j < h; j += s * 2)x.fillRect(0, j, w, s);
    } else if (f.k === 'check') {
        x.fillStyle = f.b;
        for (let j = 0; j * s < h; j++)for (let i = 0; i * s < w; i++)if ((i + j) % 2) x.fillRect(i * s, j * s, s, s);
    } else if (f.k === 'plaid') {
        x.fillStyle = f.b;
        x.globalAlpha = .35;
        for (let i = s; i < w; i += s * 3)x.fillRect(i, 0, s * 1.2, h);
        for (let j = s; j < h; j += s * 3)x.fillRect(0, j, w, s * 1.2);
        x.globalAlpha = .7;
        for (let i = s * 2; i < w; i += s * 3)x.fillRect(i, 0, Math.max(1, s * .12), h);
        for (let j = s * 2; j < h; j += s * 3)x.fillRect(0, j, w, Math.max(1, s * .12));
    } else if (f.k === 'hearts' || f.k === 'stars') {
        x.fillStyle = f.b;
        x.font = s * .9 + 'px sans-serif';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        const ch = f.k === 'hearts' ? '♥' : '★';
        let o = 0;
        for (let j = 0; j < h + s; j += s * 1.2, o ^= 1)for (let i = -s; i < w + s; i += s * 1.4)x.fillText(ch, i + o * s * .7, j);
    } else if (f.k === 'leopard') {
        const n = w * h / (s * s) * 1.2;
        for (let i = 0; i < n; i++) {
            const px = r() * w, py = r() * h, a = r() * 3, rx = s * (.18 + r() * .2), ry = rx * .6;
            x.beginPath(); x.ellipse(px, py, rx, ry, a, 0, 7); x.fillStyle = f.b; x.fill();
            x.beginPath(); x.ellipse(px, py, rx * .55, ry * .5, a, 0, 7); x.fillStyle = f.a; x.fill();
        }
    } else if (f.k === 'cow') {
        x.fillStyle = f.b;
        const n = w * h / (s * s) * .35;
        for (let i = 0; i < n; i++) { x.beginPath(); x.ellipse(r() * w, r() * h, s * (.3 + r() * .5), s * (.2 + r() * .35), r() * 3, 0, 7); x.fill(); }
    } else if (f.k === 'glitter') {
        const n = w * h / (s * s) * 14, z = Math.max(1, sc * 2.2);
        for (let i = 0; i < n; i++) { x.globalAlpha = .3 + r() * .7; x.fillStyle = r() > .5 ? '#ffffff' : '#ffd6ec'; x.fillRect(r() * w, r() * h, z, z); }
    }
    x.restore();
}

const framesEl = $('#frames');
frames.forEach((f, i) => {
    const c = document.createElement('canvas');
    c.width = c.height = 44;
    paintFrame(c.getContext('2d'), 44, 44, f, .35);
    const b = document.createElement('button');
    b.className = 'sw';
    b.dataset.i = i;
    b.setAttribute('aria-pressed', i === 0);
    b.setAttribute('aria-label', f.k + ' ' + (i + 1));
    b.style.backgroundImage = 'url(' + c.toDataURL() + ')';
    framesEl.appendChild(b);
});
const stickersEl = $('#stickers');
stks.forEach((s, i) => {
    const b = document.createElement('button');
    b.className = 'pill';
    b.dataset.s = s;
    b.setAttribute('aria-pressed', i === 0);
    b.textContent = s || 'None';
    stickersEl.appendChild(b);
});

$('.logo').innerHTML = [...'togethercuts'].map((c, i) => `<span class="${i > 4 && i < 8 ? 'her' : ''}" style="--i:${i}">${c}</span>`).join('');

const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .3 });
document.querySelectorAll('.card').forEach(c => io.observe(c));

function show(name) {
    if (busy) return;
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === name));
    window.scrollTo(0, 0);
    if (name === 'booth') initCam(); else stopCam();
}
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => show(b.dataset.go)));

function dims() {
    const { n, c } = layouts[lay];
    const pw = c === 2 ? 300 : 372, ph = pw * 3 / 4, rows = Math.ceil(n / c);
    return { n, c, pw, ph, w: PAD * 2 + c * pw + (c - 1) * GAP, h: PAD + rows * ph + (rows - 1) * GAP + FOOT };
}

function drawStrip() {
    const d = dims();
    strip.width = d.w;
    strip.height = d.h;
    paintFrame(sctx, d.w, d.h, frame, 1);
    for (let i = 0; i < d.n; i++) {
        const x = PAD + (i % d.c) * (d.pw + GAP), y = PAD + Math.floor(i / d.c) * (d.ph + GAP);
        sctx.save();
        sctx.beginPath();
        sctx.rect(x, y, d.pw, d.ph);
        sctx.clip();
        if (shots[i]) {
            sctx.drawImage(shots[i], x, y, d.pw, d.ph);
        } else {
            sctx.fillStyle = '#f7f1ff';
            sctx.fillRect(x, y, d.pw, d.ph);
        }
        sctx.restore();
    }
    if (sticker) scatterStickers(d);
    const fy = d.h - FOOT;
    const plain = ['solid', 'radial', 'linear'].includes(frame.k);
    sctx.fillStyle = plain ? textOn(frame) : '#8a0f80';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.lineJoin = 'round';
    sctx.strokeStyle = '#ffffff';
    const put = (t, y, w) => { if (!plain) { sctx.lineWidth = w; sctx.strokeText(t, d.w / 2, y); } sctx.fillText(t, d.w / 2, y); };
    sctx.font = '600 38px Outfit, sans-serif';
    put((sticker ? sticker + ' ' : '') + (caption || 'togethercuts') + (sticker ? ' ' + sticker : ''), fy + 38, 9);
    sctx.font = '400 22px Outfit, sans-serif';
    put(new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }), fy + 76, 6);
}

function scatterStickers(d) {
    const r = rnd(sticker.codePointAt(0) * 7 + d.n * 13 + d.c), k = d.pw / 372, m = d.c === 2 ? 2 : 3;
    const A = [[0, 0], [1, 0], [0, 1], [1, 1], [.5, 0], [1, .5], [.5, 1], [0, .5]];
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    for (let i = 0; i < d.n; i++) {
        const x = PAD + (i % d.c) * (d.pw + GAP), y = PAD + Math.floor(i / d.c) * (d.ph + GAP);
        const pool = A.map(a => [r(), a]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
        for (let t = 0; t < m; t++) {
            const sz = (34 + r() * 32) * k, half = sz * .6;
            const px = Math.min(d.w - half, Math.max(half, x + pool[t][0] * d.pw + (r() - .5) * d.pw * .12));
            const py = Math.max(half * .8, y + pool[t][1] * d.ph + (r() - .5) * d.ph * .12);
            sctx.save();
            sctx.translate(px, py);
            sctx.rotate((r() - .5) * .9);
            sctx.scale(r() > .5 ? -1 : 1, 1);
            sctx.font = sz + 'px sans-serif';
            sctx.fillText(sticker, 0, 0);
            sctx.restore();
        }
    }
}

function grab() {
    const d = dims(), vw = video.videoWidth, vh = video.videoHeight;
    let sw = vw, sh = vw * 3 / 4;
    if (sh > vh) { sh = vh; sw = vh * 4 / 3; }
    const c = document.createElement('canvas');
    c.width = d.pw;
    c.height = d.ph;
    const x = c.getContext('2d');
    x.filter = filters[look];
    x.translate(d.pw, 0);
    x.scale(-1, 1);
    x.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, d.pw, d.ph);
    return c;
}

function setButtons() {
    startBtn.disabled = busy || !stream;
    saveBtn.disabled = busy || shots.length < dims().n;
    resetBtn.disabled = busy || !shots.length;
    backBtn.disabled = busy;
    startBtn.textContent = shots.length ? 'Retake' : 'Take Photo';
}

async function run() {
    if (busy) return;
    busy = true;
    shots = [];
    drawStrip();
    setButtons();
    const n = dims().n;
    for (let i = 0; i < n; i++) {
        say('Photo ' + (i + 1) + ' of ' + n + ', get ready!');
        for (let k = timer; k > 0; k--) {
            countEl.textContent = k;
            countEl.classList.remove('pop');
            void countEl.offsetWidth;
            countEl.classList.add('pop');
            await wait(1000);
        }
        countEl.textContent = '';
        flashEl.classList.remove('go');
        void flashEl.offsetWidth;
        flashEl.classList.add('go');
        shots.push(grab());
        drawStrip();
        strip.classList.remove('tick');
        void strip.offsetWidth;
        strip.classList.add('tick');
        await wait(700);
    }
    busy = false;
    say('All done! Personalize it, then download your strip.');
    setButtons();
}

function save() {
    strip.toBlob(b => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(b);
        a.download = 'togethercuts.png';
        a.click();
        URL.revokeObjectURL(a.href);
    });
}

function reset() {
    shots = [];
    drawStrip();
    say('Ready when you are.');
    setButtons();
}

async function initCam() {
    if (stream) { say('Ready when you are.'); setButtons(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        say('Camera needs https or localhost. Open this page with Live Server or host it online.');
        return;
    }
    say('Starting your camera…');
    try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
        video.srcObject = stream;
        await video.play();
        say('Ready when you are.');
    } catch (e) {
        say('Camera is blocked. Allow camera access in the address bar, then reload.');
    }
    setButtons();
}

function stopCam() {
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; }
}

function pick(id, apply) {
    $(id).addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        [...b.parentElement.children].forEach(s => s.setAttribute('aria-pressed', s === b));
        apply(b);
    });
}

pick('#layouts', b => { lay = b.dataset.l; shots = []; drawStrip(); setButtons(); });
pick('#filters', b => { look = b.dataset.f; video.style.filter = filters[look]; });
pick('#frames', b => { frame = frames[+b.dataset.i]; drawStrip(); });
pick('#timers', b => { timer = +b.dataset.t; });
pick('#stickers', b => { sticker = b.dataset.s; drawStrip(); });
$('#cap').addEventListener('input', e => { caption = e.target.value.trim(); drawStrip(); });
startBtn.addEventListener('click', run);
saveBtn.addEventListener('click', save);
resetBtn.addEventListener('click', reset);

drawStrip();
Promise.all([document.fonts.load('600 38px Outfit'), document.fonts.load('400 22px Outfit')]).then(drawStrip).catch(() => { });