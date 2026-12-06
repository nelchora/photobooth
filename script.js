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
let shots = [], lay = 'strip4', look = 'normal', frame = { c: '#f3e0ff', t: '#8a0f80' }, sticker = '', caption = 'togethercuts', busy = false, stream = null;
const wait = ms => new Promise(r => setTimeout(r, ms));
const say = t => { statusEl.textContent = t };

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
    sctx.fillStyle = frame.c;
    sctx.fillRect(0, 0, d.w, d.h);
    for (let i = 0; i < d.n; i++) {
        const x = PAD + (i % d.c) * (d.pw + GAP), y = PAD + Math.floor(i / d.c) * (d.ph + GAP);
        sctx.save();
        sctx.beginPath();
        sctx.roundRect(x, y, d.pw, d.ph, 14);
        sctx.clip();
        if (shots[i]) {
            sctx.drawImage(shots[i], x, y, d.pw, d.ph);
        } else {
            sctx.fillStyle = 'rgba(255,255,255,.6)';
            sctx.fillRect(x, y, d.pw, d.ph);
            sctx.fillStyle = 'rgba(138,15,128,.3)';
            sctx.font = '600 56px Outfit, sans-serif';
            sctx.textAlign = 'center';
            sctx.textBaseline = 'middle';
            sctx.fillText('♡', x + d.pw / 2, y + d.ph / 2);
        }
        sctx.restore();
        if (sticker) {
            sctx.font = '44px sans-serif';
            sctx.textAlign = 'center';
            sctx.textBaseline = 'middle';
            sctx.fillText(sticker, x + d.pw - 32, y + 32);
        }
    }
    const fy = d.h - FOOT;
    sctx.fillStyle = frame.t;
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.font = '600 38px Outfit, sans-serif';
    sctx.fillText((sticker ? sticker + ' ' : '') + (caption || 'togethercuts') + (sticker ? ' ' + sticker : ''), d.w / 2, fy + 38);
    sctx.font = '400 22px Outfit, sans-serif';
    sctx.fillText(new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }), d.w / 2, fy + 76);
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
    startBtn.textContent = shots.length ? 'Go again' : 'Start';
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
        for (let k = 3; k > 0; k--) {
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
pick('#frames', b => { frame = { c: b.dataset.c, t: b.dataset.t }; drawStrip(); });
pick('#stickers', b => { sticker = b.dataset.s; drawStrip(); });
$('#cap').addEventListener('input', e => { caption = e.target.value.trim(); drawStrip(); });
startBtn.addEventListener('click', run);
saveBtn.addEventListener('click', save);
resetBtn.addEventListener('click', reset);

drawStrip();
Promise.all([document.fonts.load('600 38px Outfit'), document.fonts.load('400 22px Outfit')]).then(drawStrip).catch(() => { });