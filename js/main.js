import { PROJECTS } from './projects.js';
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(hover: none)').matches, cl = (x) => Math.min(1, Math.max(0, x)), out = (x) => 1 - (1 - x) ** 3;
const { default: Lenis } = calm ? {} : await import('./lenis.mjs').catch(() => ({})), lenis = Lenis ? new Lenis({ lerp: .11, anchors: true }) : null;

// ── Intro: a full-screen film that moves only when you do ──────
// media/film holds its frames. Scrolling (or moving the cursor) picks the frame, so it runs both ways and at your speed.
const N = 174, HAND = 149, SHOTS = [[0, 0], [.17, 29], [.53, 97], [.88, HAND], [1, 160]];                    // [how far down the film, frame]: raise .53 to slow the tunnel. From HAND on, the room is empty and the astronaut is a separate layer
const film = $('.film'), hold = $('.film .hold'), reel = $('#reel'), rx = reel.getContext('2d'), cue = $('#cue'), fall = $('#fall'), title = $('.head h2'), shots = []; let shown = '', mx = 0, my = 0, px = 0, py = 0;
title.setAttribute('aria-label', title.textContent); title.innerHTML = [...title.textContent].map(c => c === ' ' ? ' ' : `<i aria-hidden="true">${c}</i>`).join(''); const letters = $$('i', title);
history.scrollRestoration = 'manual'; if (!location.hash) scrollTo(0, 0);            // always open on the film, even after a reload further down
if (touch) cue.textContent = 'Scroll to fall';
const body = [], BODY = 36; if (!calm) { let k = 0; const more = (i = k++) => { if (i >= BODY) return; const im = new Image(); im.onload = () => im.decode().catch(() => {}).then(() => { body[i] = im; more(); }); im.onerror = () => more(); im.src = `media/fall/${String(i).padStart(2, '0')}.webp`; }; more(); more(); }
if (!calm) { const step = touch ? 2 : 1, order = [...new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, HAND, ...[16, 8, 4, 2, 1].filter(n => n >= step).flatMap(n => Array.from({ length: Math.ceil(N / n) }, (_, i) => i * n)), N - 1])]; let at = 0;   // a rough pass first, then the frames in between
  const next = (i = order[at++], again = 0) => { if (i === undefined) return; const im = new Image(); im.onload = () => im.decode().catch(() => {}).then(() => { shots[i] = im; shown = ''; next(); }); im.onerror = () => again < 2 ? setTimeout(next, 500, i, again + 1) : next(); im.src = `media/film/${String(i).padStart(3, '0')}.webp`; }; for (let i = 0; i < 8; i++) next(); }
const near = (i, d) => { for (; i >= 0 && i < N; i += d) if (shots[i]) return i; return -1; };
let geo = null, empty = false;                                                       // where the film sits on screen; is the empty room showing
function draw(at) {
  const dpr = Math.min(devicePixelRatio || 1, 2), W = Math.round(Math.min(reel.clientWidth * dpr, 1920)), H = Math.round(W * reel.clientHeight / reel.clientWidth); if (reel.width !== W || reel.height !== H) { reel.width = W; reel.height = H; shown = ''; }
  let a = near(Math.floor(at), -1), b = near(Math.floor(at) + 1, 1); if (a < 0) a = b; if (a < 0) return; if (b < 0) b = a;
  if (at < HAND) { if (b >= HAND) b = a; } else if (a < HAND && b >= HAND && body[0]) a = b; if (a >= HAND && (at < HAND || !body[0])) a = b = near(HAND - 1, -1); if (a < 0) return; empty = a >= HAND; const mix = b > a ? cl((at - a) / (b - a)) : 0, key = [a, b, mix.toFixed(2), px.toFixed(3), py.toFixed(3)].join(); if (key === shown) return; shown = key;
  const s = Math.max(W / 1440, H / 810) * 1.05, w = 1440 * s, h = 810 * s, x = (W - w) / 2 - px * w * .022, y = (H - h) / 2 - py * h * .022;
  { const c = reel.clientWidth / W; geo = [x * c, y * c, w * c, h * c]; } rx.globalAlpha = 1; rx.drawImage(shots[a], x, y, w, h); if (mix > .03) { rx.globalAlpha = mix; rx.drawImage(shots[b], x, y, w, h); }
}
// Moving the cursor carries you through the film too, as far as the moment he drops out of the frame.
let last = null; addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return; mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; const d = last ? Math.min(90, Math.hypot(e.clientX - last[0], e.clientY - last[1])) : 0; last = [e.clientX, e.clientY];
  const end = film.offsetHeight - innerHeight; if (!lenis || !d || lenis.isStopped || !links.hidden || e.target.closest?.('#bar') || lenis.targetScroll >= end) return; lenis.scrollTo(Math.min(end, lenis.targetScroll + d * innerHeight / 900), { lerp: .09, programmatic: false });
}, { passive: true });

// The same astronaut leaves the film: from HAND on he is drawn over the page, starting exactly where the film had him,
// and stays with you while the room scrolls away. Once the page has landed, gravity takes him out of the bottom.
const BOX = [.225, .405, .5 / 1600], CROP = [380, 20], MID = [400, 405], fx = fall.getContext('2d'); let u = 0, vel = 0, pose = -1; const back = (x) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2, mixn = (a, b, t) => a + (b - a) * t, ease = (x) => x * x * (3 - 2 * x);
function landing(g, q, dt, now) {
  if (q >= .9) { vel += dt * 2.4; u = Math.min(1, u + vel * dt); } else { vel = 0; u = u < .002 ? 0 : u * Math.exp(-dt * 9); }
  const W = innerWidth, v = innerHeight, d = g * .3 + cl(q) * .7, on = geo && empty && g > 0 && u < 1 && q < 1.6; fall.style.visibility = on ? 'visible' : 'hidden';
  if (on) {
    let i = Math.round(cl(d * .8 + u * .25) * (BODY - 1)); while (i > 0 && !body[i]) i--; if (i !== pose && body[i]) { pose = i; fx.clearRect(0, 0, 820, 840); fx.drawImage(body[i], 0, 0); }
    const s0 = BOX[2] * geo[2], t = ease(cl(d / .85)), x0 = geo[0] + BOX[0] * geo[2] + (CROP[0] + MID[0]) * s0, y0 = geo[1] + BOX[1] * geo[3] + (CROP[1] + MID[1]) * s0, s1 = Math.max(s0, Math.min(v * .66 / 760, W * .82 / 760));
    const s = mixn(s0, s1, t) * (1 + u * .12), x = mixn(x0, W * .55, t) + u * W * .05, y = mixn(y0, Math.max(y0, v * .72), t) + Math.sin(now / 750) * 7 * t + u * u * v * 1.1;
    fall.style.transform = `translate(${x}px, ${y}px) rotate(${u * 38}deg) scale(${s}) translate(${-MID[0]}px, ${-MID[1]}px)`;
  }
  letters.forEach((l, i) => { const e = cl((q - .52 - i * .016) / .26); l.style.transform = e < 1 ? `translateY(${(1 - back(e)) * 120}%) rotate(${(1 - e) * 14}deg)` : ''; });
  title.nextElementSibling.style.opacity = cl((q - .8) / .18);
  cards.slice(0, 4).forEach((c, i) => { const e = cl((q - .58 - i * .05) / .27); c.style.transform = e < 1 ? `translateY(${(1 - back(e)) * 60}vh) rotate(${(1 - e) * (i % 2 ? 9 : -9)}deg)` : ''; c.style.opacity = cl(e * 3); });
}

// ── Featured work ────────────────────────────────────────────
$('#grid').innerHTML = PROJECTS.map((p, i) => `<button class="card" data-i="${i}" aria-label="${p.name}: watch the video"><div class="pic"><img src="media/${p.id}.jpg" alt="" loading="lazy" width="960" height="540"><video src="media/${p.id}-s.mp4" muted loop playsinline preload="none"></video></div><small>${p.win ? `<span class="win">${p.win}</span>` : p.tech.slice(0, 4).join(', ')}</small><h3>${p.name}</h3></button>`).join('') + `<a class="card more" href="https://github.com/RoshailAhmad" target="_blank" rel="noopener"><div class="pic"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg></div><small>All my repositories</small><h3>More on GitHub</h3></a>`;
const cards = $$('.card'), play = (c, on) => { const v = $('video', c), p = $('.pic', c); if (!v || calm) return; if (on) v.play().then(() => p.classList.add('play')).catch(() => {}); else { v.pause(); p.classList.remove('play'); } };
if (touch) { const io = new IntersectionObserver(es => es.forEach(e => play(e.target, e.isIntersecting)), { threshold: .7 }); cards.forEach(c => io.observe(c)); } else cards.forEach(c => { c.onpointerenter = c.onfocus = () => play(c, true); c.onpointerleave = c.onblur = () => play(c, false); });

const show = $('#show'); let from = null;
function open(i) {
  const p = PROJECTS[i], N = PROJECTS.length, first = !show.open; from = cards[i];
  show.innerHTML = `<div class="sheet"><div class="top"><button class="pill" data-go="x">Close</button><div><button class="pill" data-go="${(i + N - 1) % N}">Previous</button><button class="pill" data-go="${(i + 1) % N}">Next</button></div></div><video src="media/${p.id}.mp4" poster="media/${p.id}.jpg" controls muted loop playsinline></video><div><p class="k">${p.win || p.kind}</p><h2 id="s-name">${p.name}</h2><p class="t">${p.text}</p><ul>${p.points.map(x => `<li>${x}</li>`).join('')}</ul><p class="tech">${p.tech.join(', ')}</p>${p.code ? `<a class="pill" href="${p.code}" target="_blank" rel="noopener">See the code</a>` : ''}</div></div>`;
  if (first) { const r = $('.pic', from).getBoundingClientRect(); show.showModal(); lenis?.stop(); if (!calm) show.animate([{ clipPath: `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 22px)` }, { clipPath: 'inset(0 0 0 0 round 0px)' }], { duration: 750, easing: 'cubic-bezier(.7,0,.15,1)' }); }
  if (!calm) $('video', show).play().catch(() => {});
}
const shut = () => { $('video', show)?.pause(); const end = () => { show.close(); show.innerHTML = ''; lenis?.start(); from?.focus({ preventScroll: true }); if (!touch) play(from, false); }; calm ? end() : show.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(30px)' }], { duration: 260, easing: 'ease-in' }).onfinish = end; };
$('#grid').onclick = e => { const c = e.target.closest('button.card'); if (c) open(+c.dataset.i); }; show.onclick = e => { const b = e.target.closest('[data-go]'); if (b) b.dataset.go === 'x' ? shut() : open(+b.dataset.go); }; show.oncancel = e => { e.preventDefault(); shut(); };

// ── Experience ───────────────────────────────────────────────
const JOBS = [['Workolive', 'Software Engineer', 'June to August 2026, remote', ['Built Node.js REST APIs for an app that connects Instagram, Facebook, LinkedIn and X', 'Designed the PostgreSQL schema on Supabase that serves all four platforms'], ['#3b1fd6', '#ff5a8a', '#ffb36b']], ['Zist Organic', 'Synthetic Media Engineer', 'March to April 2026, freelance', ['Brought eight AI tools, including OpenAI, ElevenLabs, HeyGen and D-ID, into automated workflows', 'Presented AI demos to stakeholders'], ['#06443a', '#2fbf83', '#f3e27a']], ['AI SkillBridge', 'Agentic AI Engineer', 'July to November 2025, Islamabad', ['Built AI agents and multi-step workflows with LangChain and LangGraph', 'Automated work with LLM tools and third-party APIs', 'Selected in the top 100 of more than 5,000 applicants'], ['#7a1204', '#ff5a1c', '#ffd9b0']]];
$('#jobs').innerHTML = JOBS.map(([co, r, d, l]) => `<article class="job"><div class="tab"><div><div class="scr"><canvas width="320" height="200" aria-hidden="true"></canvas><b>${co}</b><span>${r}</span></div></div></div><div><h3>${r}</h3><time>${co}, ${d}</time><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul></div></article>`).join('');
const scr = $$('.scr canvas').map((c, i) => ({ c, x: c.getContext('2d'), k: JOBS[i][4], s: i * 9 })), paint = (o, t) => { const { x, k } = o; x.fillStyle = k[0]; x.fillRect(0, 0, 320, 200); for (let i = 0; i < 5; i++) { const a = t * .35 + o.s + i * 1.7, X = 160 + Math.cos(a) * 130, Y = 110 + Math.sin(a * 1.3) * 80, r = 90 + 40 * Math.sin(a * .7), g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, k[1 + i % 2] + 'cc'); g.addColorStop(1, k[1 + i % 2] + '00'); x.fillStyle = g; x.fillRect(0, 0, 320, 200); } x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, 0, 320, 200); };

// ── Achievements: cards that tilt towards the cursor ─────────
const deck = $$('.prize').map(el => ({ el, box: el.firstElementChild, text: [$('h3', el), $('p', el)], x: 0, y: 0, z: 0, gx: 0, gy: 0, gz: 0 }));
if (!touch) deck.forEach(d => { d.el.onpointermove = e => { const r = d.el.getBoundingClientRect(); d.gx = cl((e.clientX - r.left) / r.width) * 2 - 1; d.gy = cl((e.clientY - r.top) / r.height) * 2 - 1; d.gz = 1; }; d.el.onpointerleave = () => { d.gx = d.gy = d.gz = 0; }; });
function tilt() {
  for (const d of deck) {
    if (touch) { const r = d.el.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) continue; const q = (r.top + r.height / 2) / innerHeight - .5; d.gy = -q * 1.5; d.gx = q * (d.el.offsetLeft > innerWidth / 3 ? -1 : 1); d.gz = 1 - Math.min(1, Math.abs(q) * 2); }   // no cursor: the scroll tilts them
    d.x += (d.gx - d.x) * .13; d.y += (d.gy - d.y) * .13; d.z += (d.gz - d.z) * .1; if (Math.abs(d.x) + Math.abs(d.y) + d.z < .002) { if (d.on) { d.on = 0; d.box.style.transform = ''; d.text.forEach(t => t.style.transform = ''); } continue; } d.on = 1;
    d.box.style.transform = `rotateX(${-d.y * 17}deg) rotateY(${d.x * 21}deg) scale(${1 + d.z * .04})`; d.box.style.setProperty('--sx', -d.x * 34 + 'px'); d.box.style.setProperty('--sy', 30 - d.y * 26 + 'px');
    d.text.forEach((t, i) => t.style.transform = `translateZ(${d.z * (i ? 30 : 56)}px)`);
  }
}

// ── Ribbon that draws itself as you scroll ───────────────────
const rib = $('#r1'), path = $('path', rib), paper = $('.paper'); let len = 1;
function line() { const w = paper.clientWidth, h = paper.scrollHeight, y0 = $('#experience').offsetTop, y1 = $('#achievements').offsetTop, a = $('#grid').offsetTop + $('#grid').offsetHeight, v = innerHeight; rib.setAttribute('viewBox', `0 0 ${w} ${h}`); rib.style.height = h + 'px'; const x = (p) => p * w; path.setAttribute('d', `M${x(1.06)} ${a + v * .02} C${x(.7)} ${a - v * .02} ${x(.5)} ${a + v * .1} ${x(.62)} ${y0 + v * .26} S${x(1.02)} ${y0 + v * .3} ${x(.9)} ${y0 + v * .62} S${x(.42)} ${y0 + v * .7} ${x(.5)} ${y0 + v * 1.25} S${x(1.1)} ${y0 + v * 1.4} ${x(.98)} ${y0 + v * 1.9} S${x(-.06)} ${y0 + v * 1.8} ${x(.02)} ${y0 + v * 2.4} S${x(.7)} ${y1 - v * .25} ${x(1.08)} ${y1 + v * .06}`); len = path.getTotalLength(); path.style.strokeDasharray = len; rib.dataset.a = a; rib.dataset.b = y1 + v * .1; }
new ResizeObserver(line).observe(paper); document.fonts.ready.then(line);

const bar = $('#bar'), menu = $('#menu'), links = $('#links'), tog = (o) => { links.hidden = !o; menu.setAttribute('aria-expanded', o); menu.textContent = o ? 'Close' : 'Menu'; }; menu.onclick = () => tog(links.hidden); addEventListener('click', e => { if (!e.target.closest('#menu') && !links.hidden) tog(false); }); addEventListener('keydown', e => { if (e.key === 'Escape' && !links.hidden) { tog(false); menu.focus(); } });
const pics = $$('.pic'), tabs = $$('.tab > div'); let ly = 0, was = 0;
function frame(now) {
  const dt = Math.min(.05, (now - was) / 1000); was = now; lenis?.raf(now); const y = scrollY, v = innerHeight, pr = paper.getBoundingClientRect(), ar = $('#about').getBoundingClientRect();
  bar.classList.toggle('ink', pr.top < 50 && ar.top > 50); if (Math.abs(y - ly) > 6) { bar.classList.toggle('up', y > ly && pr.top < -v * .6 && links.hidden); ly = y; }
  if (!calm) {
    const go = cl(y / (film.offsetHeight - v)); if (pr.top > -50) { const k = Math.max(1, SHOTS.findIndex(s => s[0] >= go)), e = go >= 1 ? 4 : k, [p0, f0] = SHOTS[e - 1], [p1, f1] = SHOTS[e]; px += (mx - px) * .07; py += (my - py) * .07; draw(Math.min(N - 1, cl(1 - pr.top / v) * 13 + f0 + (f1 - f0) * cl((go - p0) / (p1 - p0)) + (1 - cl(go * 30)) * (4 - 4 * Math.cos(now / 1100)))); cue.style.opacity = 1 - cl(go * 22); }
    landing(cl((go - SHOTS[3][0]) / (1 - SHOTS[3][0])), 1 - pr.top / v, dt, now); tilt();
    const f = cl(1 - pr.top / v); if (pr.top < v && pr.top > -50) hold.style.transform = `translateY(${f * 22}%)`;
    for (const p of pics) { const r = p.parentElement.getBoundingClientRect(); if (r.top > v * 1.2 || r.bottom < -80) continue; const k = 1 - out(cl((v - r.top) / (v * .55))); p.style.transform = k ? `rotateX(${-k * 26}deg) scale(${1 - k * .1})` : ''; }
    tabs.forEach((d, i) => { const r = d.parentElement.getBoundingClientRect(); if (r.top > v || r.bottom < 0) return; const q = (r.top + r.height / 2) / v - .5, s = i % 2 ? -1 : 1; d.style.transform = `rotateY(${s * q * 26}deg) rotateX(${-q * 14}deg) rotateZ(${s * q * -5}deg)`; paint(scr[i], now / 1000); });
    const a = +rib.dataset.a, b = +rib.dataset.b; path.style.strokeDashoffset = len * (1 - cl((-pr.top + v * .72 - a) / (b - a)));
  }
  requestAnimationFrame(frame);
}
if (calm) scr.forEach(s => paint(s, 2)); requestAnimationFrame(frame);
