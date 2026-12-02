/* EVELYN-HUD-v1 (02/12): plancia alla Jarvis.
   Reattore: la sfera di Evelyn al centro; attorno gli SMS al minuto degli ultimi 60 minuti come un orologio, l'arco delle consegne
   di oggi, i paesi con la coda (gli SMS partono dal centro verso il paese al ritmo vero, i falliti in rosso), i sei agenti in orbita
   (anello che gira quando lavorano a una missione) e il radar. Angoli: SMS/min, ora UTC e collegamento, coda, SIM attive.
   Sottotitoli: domanda e risposta di Evelyn scritte sotto il reattore, con gli strumenti usati davvero.
   Pannelli: oggi, da guardare, paesi, squadra, attività, sistema. Dati: POST agente/hud del gateway, ogni 12 s solo con la plancia
   aperta e visibile (il gateway lo tiene 10 s in memoria). Gateway senza «hud»: resta la conversazione come prima. */
(() => {
'use strict';
const D = { data:null, ok:null, lat:null, view:'hud', seenFeed:new Set(), timer:null, clock:null, booted:false, lastErr:0 };
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const nf = (v, d = 0) => Number(v || 0).toLocaleString('it-IT', { minimumFractionDigits:d, maximumFractionDigits:d });
const kf = v => { v = Number(v || 0); return v >= 100000 ? nf(v / 1000) + 'k' : v >= 10000 ? nf(v / 1000, 1) + 'k' : nf(v); };
const eur = v => nf(v, 2) + ' €';
const hm = ts => new Date(ts * 1000).toISOString().slice(11, 16);
const ago = ts => { const s = Math.max(0, Date.now() / 1000 - ts); return s < 90 ? 'adesso' : s < 3600 ? Math.round(s / 60) + ' min fa' : Math.round(s / 3600) + ' h fa'; };
const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const accent = () => (ACCENTS[settings.accent] || ACCENTS.cyan);
const ST_RGB = { ok:[142,240,193], warn:[242,179,91], bad:[255,122,133], idle:[95,116,137], run:[107,140,255] };

/* ---------- markup: reattore, sottotitoli, pannelli (le parti nuove non toccano la conversazione) ---------- */
function build(){
  const main = document.querySelector('main');
  const c = mk('div', 'hudc'); c.id = 'hudC';
  c.innerHTML = `<div class="rx" id="rx" aria-label="Plancia del gateway">
      <canvas id="rxfx" aria-hidden="true"></canvas><div class="rx-core" id="rxCore"></div>
      <div class="rx-c tl"><span>SMS / min</span><b id="rxSpm">—</b><small id="rxSpmS"></small></div>
      <div class="rx-c tr"><span>UTC</span><b id="rxClock">--:--:--</b><small class="lk" id="rxLink"><i></i><em>collego…</em></small></div>
      <div class="rx-c bl"><span>In coda</span><b id="rxQ">—</b><small id="rxQS"></small></div>
      <div class="rx-c br"><span>SIM attive</span><b id="rxSims">—</b><small id="rxSimsS"></small></div>
    </div>
    <div class="cap" id="cap" title="Apri la conversazione"><div class="cap-q" id="capQ"></div><div class="cap-t short" id="capT"></div>
      <div class="cap-more">continua nella conversazione ›</div><div class="cap-tools" id="capTools"></div></div>`;
  const L = mk('div', 'hudside'); L.id = 'hudL';
  L.innerHTML = `<section class="hp" id="hpOggi"><i class="scan"></i><h3>Oggi<small id="oggiSub"></small></h3>
      <div class="kp"><div><span>SMS</span><b id="kSms">—</b><small id="kSmsS"></small></div>
        <div><span>Consegnati</span><b id="kPct">—</b><small id="kPctS"></small></div>
        <div><span>Margine</span><b id="kMar">—</b><small id="kMarS"></small></div></div>
      <div class="hrs" id="hrs"></div><div class="hrs-x"><span>00</span><span>06</span><span>12</span><span>18</span><em>oggi · ieri</em></div></section>
    <section class="hp" id="hpWatch"><i class="scan"></i><h3>Da guardare<small id="watchSub"></small></h3><ul class="wl" id="wl"></ul></section>
    <section class="hp" id="hpPaesi"><i class="scan"></i><h3>Paesi<small id="paesiSub"></small></h3><div class="cl" id="cl"></div><div class="cl-sum" id="clSum"></div></section>`;
  const R = mk('div', 'hudside'); R.id = 'hudR';
  R.innerHTML = `<section class="hp" id="hpTeam"><i class="scan"></i><h3>Squadra<small id="teamSub"></small></h3><div class="tm" id="tm"></div></section>
    <section class="hp" id="hpFeed"><i class="scan"></i><h3><i class="livedot"></i>Attività<small>ultime 6 ore</small></h3><ul class="fd" id="fd"></ul></section>
    <section class="hp" id="hpSys"><i class="scan"></i><h3>Sistema<small id="sysSub">60 minuti</small></h3><div class="sy-g" id="syg"></div>
      <div class="svc" id="svc"></div><div class="evy" id="evy"></div></section>`;
  main.insertBefore(c, main.firstChild); main.appendChild(L); main.appendChild(R);
  const btn = mk('button', 'icon'); btn.id = 'btnView'; btn.type = 'button'; btn.title = 'Plancia o conversazione'; btn.setAttribute('aria-label', 'Plancia o conversazione');
  btn.innerHTML = `<svg class="i-chat" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>
    <svg class="i-hud" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7" stroke-dasharray="3 2.2"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/></svg>`;
  btn.onclick = () => setView(D.view === 'hud' ? 'chat' : 'hud');
  const top = document.querySelector('.top'); top.insertBefore(btn, $('#btnData'));
  $('#cap').onclick = () => setView('chat');
}

/* ---------- numeri che scorrono ---------- */
function tween(node, to, fmt){
  if (!node) return;
  to = Number(to); if (!isFinite(to)){ node.textContent = '—'; delete node.dataset.v; return; }
  const from = node.dataset.v === undefined ? to * .6 : Number(node.dataset.v); node.dataset.v = to;
  if (reduce || Math.abs(from - to) < 1e-9){ node.textContent = fmt(to); return; }
  const t0 = performance.now(), dur = 1000;
  const step = now => { if (Number(node.dataset.v) !== to) return; const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    node.textContent = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
const flash = id => { const s = $('#' + id); if (!s || reduce) return; s.classList.remove('flash'); void s.offsetWidth; s.classList.add('flash'); };

/* ---------- reattore ---------- */
const RX = (() => {
  let cv, ctx, box, S = 0, R = 0, C = 0, dpr = 1, raf = 0, on = false, last = 0, t0 = performance.now();
  let rot = 0, orbit = 0, sweep = -Math.PI / 2, energy = .15, level = 0, boot = reduce ? 1 : 0, bootStart = 0;
  let bars = new Float32Array(60), barsT = new Float32Array(60), fails = new Float32Array(60), failsT = new Float32Array(60);
  let pct = 0, pctT = 0, stato = 'ok', countries = [], agents = [], parts = [], pings = [], grid = null, vis = true, spawn = 0;
  const STATE_E = { idle:.15, wake:.25, listening:.55, thinking:1, speaking:.6 };
  function init(){
    box = $('#rx'); cv = $('#rxfx'); ctx = cv.getContext('2d');
    new ResizeObserver(resize).observe(box); resize();
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { vis = es[0].isIntersecting; run(); }).observe(box);
    cv.addEventListener('pointerup', tap);
  }
  function resize(){
    dpr = Math.min(devicePixelRatio || 1, 2); S = box.clientWidth; R = S / 2; C = S / 2;
    if (!S) return; cv.width = S * dpr; cv.height = S * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); grid = null;
    if (!on) draw(performance.now(), true);
  }
  function rgba(c, a){ return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }
  function stateCol(){ const b = document.body.classList; return b.contains('s-listening') ? [142,240,193] : b.contains('s-thinking') ? [242,179,91] : b.contains('s-wake') ? [107,140,255] : accent(); }
  function drawGrid(){
    const g = document.createElement('canvas'); g.width = S * dpr; g.height = S * dpr; const x = g.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const a = accent();
    x.strokeStyle = rgba(a, .07); x.lineWidth = 1;
    for (const r of [.5, .6, .69, .755, .9]){ x.setLineDash(r === .69 ? [2, 6] : []); x.beginPath(); x.arc(C, C, R * r, 0, 6.283); x.stroke(); }
    x.setLineDash([1, 5]);
    for (let i = 0; i < 12; i++){ const an = i / 12 * 6.283; x.beginPath(); x.moveTo(C + Math.cos(an) * R * .47, C + Math.sin(an) * R * .47); x.lineTo(C + Math.cos(an) * R * .9, C + Math.sin(an) * R * .9); x.stroke(); }
    x.setLineDash([]);
    grid = g;
  }
  function set(d){
    const f = d.flusso && d.flusso.minuti || [];
    const sent = f.map(m => m.sent), mx = Math.max(10, ...sent);
    for (let i = 0; i < 60; i++){ const m = f[f.length - 60 + i]; barsT[i] = m ? m.sent / mx : 0; const fr = m ? (m.fail || 0) / Math.max(1, m.sent) : 0; failsT[i] = fr >= .05 ? Math.min(1, fr) : 0; }
    pctT = d.oggi && d.oggi.pct != null ? d.oggi.pct / 100 : 0;
    stato = d.stato || 'ok';
    const rete = (d.rete && d.rete.paesi || []).filter(p => p.coda > 0 || p.al_min).slice(0, 8);
    const prev = new Map(countries.map(c => [c.iso, c]));
    countries = rete.map((p, i) => { const o = prev.get(p.iso) || { a:0, sz:0, glow:0, acc:0 };
      const nn = rete.length, from = Math.PI * .78, to = Math.PI * 2.22, aT = nn === 1 ? -Math.PI / 2 : from + (to - from) * i / (nn - 1);
      return Object.assign(o, p, { aT, szT:Math.min(1, Math.sqrt((p.coda || 0) / 6000)) }); });
    countries.forEach(c => { if (!prev.has(c.iso)) c.a = c.aT; });
    const totMin = countries.reduce((s, c) => s + (c.al_min || 0), 0);
    countries.forEach(c => { c.share = totMin ? (c.al_min || 0) / totMin : (c.coda ? 1 / countries.length : 0); });
    const last = f[f.length - 1] || {};
    spawn = reduce ? 0 : Math.max(.25, Math.min(9, (last.sent || 0) / 60 * 1.2));
    D.failRate = last.sent ? Math.min(.5, (last.fail || 0) / last.sent) : 0;
    agents = (d.squadra || []).map((a, i) => ({ id:a.id, nome:a.nome, stato:a.stato || 'idle', run:!!a.lavora, i }));
    if (!on) draw(performance.now(), true);
  }
  function bezier(c, t){
    const a0 = c.a, r0 = R * .34, r1 = R * .5;
    const x0 = C + Math.cos(a0) * r0, y0 = C + Math.sin(a0) * r0, x1 = C + Math.cos(c.a) * r1, y1 = C + Math.sin(c.a) * r1;
    const mx = (x0 + x1) / 2 - Math.sin(a0) * R * .05 * c.bend, my = (y0 + y1) / 2 + Math.cos(a0) * R * .05 * c.bend;
    const u = 1 - t; return [u * u * x0 + 2 * u * t * mx + t * t * x1, u * u * y0 + 2 * u * t * my + t * t * y1];
  }
  function draw(now, still){
    if (!S) return;
    const dt = Math.min(64, now - (last || now)) / 1000, time = (now - t0) / 1000; last = now;
    if (!boot && !reduce){ bootStart = bootStart || now; }
    const bk = reduce ? 1 : Math.min(1, (now - (bootStart || now)) / 1700), be = 1 - Math.pow(1 - bk, 3); boot = bk;
    const st = Object.keys(STATE_E).find(k => document.body.classList.contains('s-' + k)) || 'idle';
    energy += ((STATE_E[st] || .15) - energy) * Math.min(1, dt * 3); level *= Math.pow(.02, dt);
    rot += dt * (.05 + energy * .5); orbit += dt * .035; sweep += dt * (1.05 + energy * 1.5);
    for (let i = 0; i < 60; i++){ bars[i] += (barsT[i] - bars[i]) * Math.min(1, dt * 4); fails[i] += (failsT[i] - fails[i]) * Math.min(1, dt * 4); }
    pct += (pctT - pct) * Math.min(1, dt * 2.5);
    const col = stateCol(), a = accent(), warnC = stato === 'bad' ? ST_RGB.bad : stato === 'warn' ? ST_RGB.warn : a;
    ctx.clearRect(0, 0, S, S);
    if (!grid) drawGrid();
    ctx.globalAlpha = be; ctx.drawImage(grid, 0, 0, S, S); ctx.globalAlpha = 1;
    // radar
    if (!reduce && ctx.createConicGradient){
      const g = ctx.createConicGradient(sweep - .9, C, C); g.addColorStop(0, rgba(col, 0)); g.addColorStop(.14, rgba(col, .11 + energy * .06)); g.addColorStop(.145, rgba(col, 0)); g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(C, C, R * .9, 0, 6.283); ctx.arc(C, C, R * .47, 0, 6.283, true); ctx.fill();
      ctx.strokeStyle = rgba(col, .35); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(C + Math.cos(sweep + .01) * R * .47, C + Math.sin(sweep + .01) * R * .47); ctx.lineTo(C + Math.cos(sweep + .01) * R * .9, C + Math.sin(sweep + .01) * R * .9); ctx.stroke();
    }
    // tacche esterne che girano
    const n = 120, rt = R * .94;
    ctx.lineWidth = 1;
    for (let i = 0; i < n * be; i++){ const an = i / n * 6.283 - rot * .15, long = i % 10 === 0, l = long ? R * .035 : R * .016;
      ctx.strokeStyle = rgba(i % 30 === 0 ? warnC : col, long ? .55 : .22); ctx.beginPath(); ctx.moveTo(C + Math.cos(an) * rt, C + Math.sin(an) * rt); ctx.lineTo(C + Math.cos(an) * (rt - l), C + Math.sin(an) * (rt - l)); ctx.stroke(); }
    ctx.setLineDash([R * .02, R * .05]); ctx.lineDashOffset = rot * R * .3; ctx.strokeStyle = rgba(col, .25);
    ctx.beginPath(); ctx.arc(C, C, R * .965, 0, 6.283 * be); ctx.stroke(); ctx.setLineDash([]);
    if (energy > .7){   // pensa: archi che scandiscono
      ctx.lineWidth = 2; ctx.strokeStyle = rgba(col, .6);
      for (let k = 0; k < 3; k++){ const s0 = rot * 2.2 + k * 2.094; ctx.beginPath(); ctx.arc(C, C, R * .985, s0, s0 + .35); ctx.stroke(); }
    }
    // SMS al minuto, ultimi 60 minuti (il più recente in alto)
    const r0 = R * .765, rl = R * .125, step = 6.283 / 60;
    ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1.6, R * step * .38);
    for (let i = 0; i < 60; i++){
      if (i / 60 > be) break;
      const an = -Math.PI / 2 + (i + 1) * step - step / 2, v = bars[i], len = Math.max(R * .012, v * rl), recent = i >= 57;
      const x0 = C + Math.cos(an) * r0, y0 = C + Math.sin(an) * r0, x1 = C + Math.cos(an) * (r0 + len), y1 = C + Math.sin(an) * (r0 + len);
      ctx.strokeStyle = rgba(a, .25 + .55 * (i / 60) + (recent ? .2 : 0)); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      if (fails[i] > .04){ const fl = Math.max(R * .012, len * Math.min(1, fails[i] * 2)); ctx.strokeStyle = rgba(ST_RGB.bad, .85);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(C + Math.cos(an) * (r0 + fl), C + Math.sin(an) * (r0 + fl)); ctx.stroke(); }
    }
    ctx.lineCap = 'butt';
    // segno di «adesso» in alto
    const nowA = -Math.PI / 2; ctx.fillStyle = rgba(col, .9); ctx.beginPath();
    ctx.moveTo(C, C - R * .905); ctx.lineTo(C - R * .02, C - R * .935); ctx.lineTo(C + R * .02, C - R * .935); ctx.fill();
    // arco delle consegne di oggi (270°, apertura in basso)
    const ra = R * .6, a0 = Math.PI * .75, span = Math.PI * 1.5;
    ctx.lineWidth = Math.max(2, R * .018); ctx.strokeStyle = rgba(a, .1); ctx.beginPath(); ctx.arc(C, C, ra, a0, a0 + span * be); ctx.stroke();
    const pv = Math.max(0, Math.min(1, pct)) * be, pcol = pct >= .9 ? ST_RGB.ok : pct >= .7 ? a : ST_RGB.warn;
    if (pv > 0){
      ctx.strokeStyle = rgba(pcol, .9); ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(C, C, ra, a0, a0 + span * pv); ctx.stroke(); ctx.lineCap = 'butt';
      const ea = a0 + span * pv, ex = C + Math.cos(ea) * ra, ey = C + Math.sin(ea) * ra, gl = ctx.createRadialGradient(ex, ey, 0, ex, ey, R * .06);
      gl.addColorStop(0, rgba(pcol, .9)); gl.addColorStop(1, rgba(pcol, 0)); ctx.fillStyle = gl; ctx.fillRect(ex - R * .06, ey - R * .06, R * .12, R * .12);
    }
    ctx.textAlign = 'center'; ctx.fillStyle = rgba(pcol, .95); ctx.font = `600 ${Math.max(11, R * .07)}px "Chakra Petch",sans-serif`;
    ctx.fillText(pctT ? (Math.round(pct * 1000) / 10).toLocaleString('it-IT') + '%' : '—', C, C + ra - R * .015);
    ctx.fillStyle = rgba(a, .5); ctx.font = `500 ${Math.max(7, R * .034)}px "Chakra Petch",sans-serif`; ctx.fillText('CONSEGNATI', C, C + ra + R * .035);
    // paesi: nodi sull'anello e SMS che partono dal centro
    const rc = R * .5;
    for (const c of countries){
      c.a += (c.aT - c.a) * Math.min(1, dt * 2); c.sz += (c.szT - c.sz) * Math.min(1, dt * 2);
      c.glow = Math.max(0, (c.glow || 0) - dt * 1.4);
      const ad = Math.abs(((sweep - c.a) % 6.283 + 6.283) % 6.283); if (ad < dt * 2 && !reduce){ c.glow = 1; pings.push({ x:C + Math.cos(c.a) * rc, y:C + Math.sin(c.a) * rc, t:0 }); }
      if (!still && spawn){ c.acc = (c.acc || 0) + dt * spawn * c.share; while (c.acc >= 1 && parts.length < 140){ c.acc -= 1; parts.push({ c, t:0, v:.9 + Math.random() * .7, bend:Math.random() * 2 - 1, f:Math.random() < D.failRate }); } }
    }
    ctx.globalCompositeOperation = 'lighter';
    parts = parts.filter(p => {
      p.t += dt * p.v; if (p.t >= 1){ if (!p.f) p.c.glow = Math.min(1, p.c.glow + .25); return false; }
      if (p.f && p.t > .7) return false;
      const c = { a:p.c.a, bend:p.bend }, [x, y] = bezier(c, p.t), [x2, y2] = bezier(c, Math.max(0, p.t - .12)), pc = p.f ? ST_RGB.bad : col;
      const lg = ctx.createLinearGradient(x2, y2, x, y); lg.addColorStop(0, rgba(pc, 0)); lg.addColorStop(1, rgba(pc, p.f ? .9 * (1 - p.t / .7) : .85));
      ctx.strokeStyle = lg; ctx.lineWidth = Math.max(1, R * .008); ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = rgba(pc, .9); ctx.beginPath(); ctx.arc(x, y, Math.max(1, R * .007), 0, 6.283); ctx.fill();
      return true;
    });
    ctx.globalCompositeOperation = 'source-over';
    ctx.textAlign = 'center';
    for (const c of countries){
      const x = C + Math.cos(c.a) * rc, y = C + Math.sin(c.a) * rc, rr = R * (.018 + c.sz * .03), slow = c.eta_min && c.eta_min > 120, ncol = slow ? ST_RGB.warn : col;
      const gl = ctx.createRadialGradient(x, y, 0, x, y, rr * 3.2); gl.addColorStop(0, rgba(ncol, .35 + c.glow * .4)); gl.addColorStop(1, rgba(ncol, 0));
      ctx.globalAlpha = be; ctx.fillStyle = gl; ctx.fillRect(x - rr * 3.2, y - rr * 3.2, rr * 6.4, rr * 6.4);
      ctx.fillStyle = 'rgba(8,14,22,.85)'; ctx.strokeStyle = rgba(ncol, .9); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.283); ctx.fill(); ctx.stroke();
      const cs = Math.cos(c.a), sn = Math.sin(c.a), out = rr + R * .045, lx = x + cs * out, ly = y + sn * out;   // etichetta fuori dal cerchio
      ctx.textAlign = cs > .35 ? 'left' : cs < -.35 ? 'right' : 'center';
      const dy = Math.abs(cs) > .8 ? -R * .005 : (sn < 0 ? -R * .06 : R * .04);
      ctx.fillStyle = rgba(ncol, .95); ctx.font = `600 ${Math.max(9, R * .05)}px "Chakra Petch",sans-serif`; ctx.fillText(c.iso, lx, ly + dy);
      if (c.coda){ ctx.fillStyle = rgba(a, .6); ctx.font = `500 ${Math.max(8, R * .04)}px "Chakra Petch",sans-serif`; ctx.fillText(kf(c.coda), lx, ly + dy + R * .045); }
      ctx.textAlign = 'center';
      ctx.globalAlpha = 1;
    }
    // squadra in orbita
    const ro = R * .69, ar = Math.max(7, R * .048);
    agents.forEach((g, i) => {
      const an = -Math.PI / 2 + orbit + i * 6.283 / Math.max(1, agents.length), x = C + Math.cos(an) * ro, y = C + Math.sin(an) * ro, sc = ST_RGB[g.stato] || ST_RGB.idle;
      g.x = x; g.y = y; g.r = ar;
      const ad = Math.abs(((sweep - an) % 6.283 + 6.283) % 6.283); if (ad < dt * 2 && !reduce) pings.push({ x, y, t:0, c:sc });
      ctx.globalAlpha = be;
      ctx.fillStyle = 'rgba(8,14,22,.92)'; ctx.strokeStyle = rgba(sc, .95); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, ar, 0, 6.283); ctx.fill(); ctx.stroke();
      if (g.run && !reduce){ ctx.strokeStyle = rgba(a, .95); ctx.lineWidth = 1.6; ctx.beginPath(); const s0 = time * 4 + i; ctx.arc(x, y, ar + 3.5, s0, s0 + 2.2); ctx.stroke();
        if ((time + i * .7) % 3 < .6){ const k = ((time + i * .7) % 3) / .6, bx = x + (C - x) * k * .55, by = y + (C - y) * k * .55; ctx.fillStyle = rgba(a, 1 - k); ctx.beginPath(); ctx.arc(bx, by, 1.8, 0, 6.283); ctx.fill(); } }
      ctx.fillStyle = rgba(sc, 1); ctx.font = `600 ${Math.max(9, ar * 1.05)}px "Chakra Petch",sans-serif`; ctx.fillText(g.nome.charAt(0), x, y + ar * .38);
      ctx.globalAlpha = 1;
    });
    // increspature del radar
    pings = pings.filter(p => { p.t += dt * 1.3; if (p.t >= 1) return false; ctx.strokeStyle = rgba(p.c || col, (1 - p.t) * .55); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(p.x, p.y, R * (.02 + p.t * .07), 0, 6.283); ctx.stroke(); return true; });
    // voce: anello che vibra
    if (level > .02){ ctx.strokeStyle = rgba(col, .25 + level * .5); ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i = 0; i <= 96; i++){ const an = i / 96 * 6.283, rr = R * (.455 + level * .04 * Math.sin(i * 1.9 + time * 9)); const x = C + Math.cos(an) * rr, y = C + Math.sin(an) * rr; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke(); }
  }
  function frame(now){ raf = 0; if (!on) return; draw(now, false); raf = requestAnimationFrame(frame); }
  function run(){
    const want = D.view === 'hud' && vis && document.visibilityState === 'visible' && !reduce;
    if (want && !on){ on = true; last = 0; raf = requestAnimationFrame(frame); }
    else if (!want && on){ on = false; if (raf) cancelAnimationFrame(raf); raf = 0; draw(performance.now(), true); }
  }
  function tap(e){
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const g = agents.find(g => g.x !== undefined && Math.hypot(g.x - x, g.y - y) < g.r + 12);
    if (g){ try{ navigator.vibrate && navigator.vibrate(8); }catch(_){} handleUser(`Cosa dice ${g.nome}?`, [], { quick:false }); return; }
    const rc = R * .5, c = countries.find(c => Math.hypot(C + Math.cos(c.a) * rc - x, C + Math.sin(c.a) * rc - y) < R * .09);
    if (c){ try{ navigator.vibrate && navigator.vibrate(8); }catch(_){} handleUser(`Com'è la coda verso ${c.iso}?`, [], { quick:true }); }
  }
  return { init, set, run, voice(l){ level = Math.max(level, l || 0); }, rebootAnim(){ bootStart = 0; boot = 0; } };
})();

/* ---------- pannelli ---------- */
function renderCorners(d){
  const f = d.flusso && d.flusso.minuti || [], last = f[f.length - 1];
  tween($('#rxSpm'), last ? last.sent : NaN, v => nf(v));
  if (f.length){ const avg = f.reduce((s, m) => s + m.sent, 0) / f.length, fl = last.fail || 0;
    $('#rxSpmS').textContent = fl >= .5 ? `falliti ${nf(fl, 1)}/min` : `media 60′ ${nf(avg)}`; } else $('#rxSpmS').textContent = 'nessun dato';
  tween($('#rxQ'), last ? last.held : (d.rete ? (d.rete.paesi || []).reduce((s, p) => s + p.coda, 0) : NaN), v => kf(v));
  const pa = (d.rete && d.rete.paesi || []).filter(p => p.coda > 0);
  $('#rxQS').textContent = pa.length ? `${pa.length} ${pa.length === 1 ? 'paese' : 'paesi'} in attesa` : 'niente in attesa';
  const sims = last ? last.sims : d.rete && d.rete.sim_pronte;
  tween($('#rxSims'), sims, v => nf(v));
  const t = d.telefoni; $('#rxSimsS').textContent = t ? `${nf(t.online)} telefoni online` : '';
  $('#rx').classList.toggle('bad', d.stato === 'bad'); $('#rx').classList.toggle('warn', d.stato === 'warn');
}
function renderOggi(d){
  const o = d.oggi || {}, h = d.ore;
  tween($('#kSms'), o.sms, v => kf(v));
  if (h){ const ieri = h.ieri.slice(0, h.ora + 1).reduce((a, b) => a + b, 0), dif = ieri ? Math.round((o.sms - ieri) * 100 / ieri) : null;
    const s = $('#kSmsS'); s.textContent = dif === null ? '' : `${dif >= 0 ? '+' : ''}${dif}% su ieri`; s.title = "rispetto a ieri alla stessa ora"; s.className = dif === null ? '' : dif >= 0 ? 'up' : 'down'; }
  tween($('#kPct'), o.pct, v => nf(v, 1) + '%');
  $('#kPctS').textContent = o.falliti ? `${nf(o.falliti)} falliti` : (o.sms ? 'nessun fallito' : '');
  tween($('#kMar'), o.margine, v => eur(v));
  $('#kMarS').textContent = o.ricavo ? `ricavo ${eur(o.ricavo)}` : '';
  $('#oggiSub').textContent = 'UTC';
  const box = $('#hrs');
  if (h){
    if (box.children.length !== 24){ box.innerHTML = ''; for (let i = 0; i < 24; i++){ const b = mk('i'); b.append(mk('span', 'y'), mk('span', 't')); box.appendChild(b); } }
    const mx = Math.max(1, ...h.oggi, ...h.ieri);
    [...box.children].forEach((b, i) => {
      b.querySelector('.y').style.height = (h.ieri[i] / mx * 100) + '%'; b.querySelector('.t').style.height = (h.oggi[i] / mx * 100) + '%';
      b.className = i === h.ora ? 'now' : i > h.ora ? 'fut' : ''; b.title = `${String(i).padStart(2, '0')}:00 · oggi ${nf(h.oggi[i])} · ieri ${nf(h.ieri[i])}`;
    });
  }
}
function renderWatch(d){
  const ul = $('#wl'), g = d.guardare || [], key = JSON.stringify(g.map(x => x.id));
  if (ul.dataset.k === key) return; ul.dataset.k = key; ul.innerHTML = '';
  $('#watchSub').textContent = g.length ? `${g.length}` : '';
  if (!g.length){ const li = mk('li', 'none'); li.textContent = '✓ Niente da guardare adesso'; ul.appendChild(li); return; }
  for (const v of g){ const li = mk('li', 'p' + v.prio); li.append(mk('i'), mk('span', '', v.testo)); li.onclick = () => handleUser(`Spiegami: ${v.testo}`, [], { quick:false }); ul.appendChild(li); }
  flash('hpWatch');
}
function renderPaesi(d){
  const r = d.rete || {}, ps = r.paesi || [], box = $('#cl');
  if (!ps.length){ box.innerHTML = ''; box.appendChild(mk('p', 'hempty', 'Nessun paese con messaggi in attesa.')); }
  else {
    const mx = Math.max(1, ...ps.map(p => p.coda)), have = new Map([...box.querySelectorAll('.cr')].map(e => [e.dataset.iso, e]));
    const keep = new Set();
    ps.forEach(p => {
      let e = have.get(p.iso);
      if (!e){ e = mk('div', 'cr'); e.dataset.iso = p.iso; e.innerHTML = '<span class="f"></span><span class="bar"><i></i></span><span class="n"></span><span class="m"></span>';
        e.onclick = () => handleUser(`Com'è la coda verso ${p.iso}?`, [], { quick:true }); }
      box.appendChild(e); keep.add(p.iso);
      e.querySelector('.f').innerHTML = ''; e.querySelector('.f').append(document.createTextNode(p.flag || ''), mk('small', '', p.iso));
      e.querySelector('.bar i').style.width = Math.max(2, p.coda / mx * 100) + '%';
      e.querySelector('.bar i').style.setProperty('--spd', p.al_min ? Math.max(.35, Math.min(4, 30 / p.al_min)) + 's' : '0s');
      e.querySelector('.n').textContent = p.coda ? kf(p.coda) : '0';
      const eta = p.eta_min ? (p.eta_min >= 90 ? `~${nf(p.eta_min / 60, 1)} h` : `~${Math.round(p.eta_min)} min`) : '';
      e.querySelector('.m').textContent = [`${p.pronte} SIM pronte`, p.al_min ? `${nf(p.al_min, 1)}/min` : (p.coda ? 'fermo' : ''), eta].filter(Boolean).join(' · ');
      e.classList.toggle('stop', !!p.coda && !p.al_min); e.classList.toggle('slow', !!(p.eta_min && p.eta_min > 120));
    });
    have.forEach((e, iso) => { if (!keep.has(iso)) e.remove(); });
    box.querySelectorAll('.hempty').forEach(x => x.remove());
  }
  $('#paesiSub').textContent = ps.length ? `${ps.filter(p => p.coda).length} in attesa` : '';
  $('#clSum').innerHTML = '';
  if (r.cap_min){ const a = mk('span'); a.append('capacità ', mk('b', '', nf(r.cap_min) + '/min')); const b = mk('span'); b.append('SIM pronte ', mk('b', '', `${nf(r.sim_pronte)} di ${nf(r.sim_tot)}`)); $('#clSum').append(a, b); }
}
function renderTeam(d){
  const box = $('#tm'), sq = d.squadra || [];
  box.innerHTML = '';
  let lav = 0;
  for (const a of sq){
    const e = mk('div', 'ag ' + (a.stato || 'idle') + (a.lavora ? ' run' : ''));
    e.appendChild(mk('div', 'av', (a.nome || '?').charAt(0)));
    const nm = mk('div', 'nm', a.nome); nm.appendChild(mk('small', '', a.ruolo || '')); if (a.ts){ const t = mk('time', '', ago(a.ts)); nm.appendChild(t); } e.appendChild(nm);
    e.appendChild(mk('div', 'sy', a.sintesi || 'In attesa del primo giro.'));
    if (a.lavora){ lav++; e.appendChild(mk('div', 'ms', 'Al lavoro: ' + a.lavora)); }
    else if (a.prossima) e.appendChild(mk('div', 'ms q', 'In coda: ' + a.prossima));
    e.onclick = () => handleUser(`Cosa dice ${a.nome}?`, [], { quick:false });
    box.appendChild(e);
  }
  $('#teamSub').textContent = lav ? `${lav} al lavoro` : `${sq.length} agenti`;
}
function renderFeed(d){
  const ul = $('#fd'), ev = d.attivita || [];
  const first = !D.seenFeed.size;
  ul.innerHTML = '';
  if (!ev.length){ ul.appendChild(mk('li', '', '')).appendChild(mk('span', 'tx', 'Niente di nuovo nelle ultime 6 ore.')); return; }
  let nuovi = 0;
  for (const x of ev.slice(0, 18)){
    const k = x.ts + '|' + x.testo, li = mk('li', x.livello || 'info');
    if (!first && !D.seenFeed.has(k)){ li.classList.add('new'); nuovi++; }
    D.seenFeed.add(k);
    li.appendChild(mk('time', '', hm(x.ts))); li.appendChild(mk('span', 'dt'));
    const tx = mk('span', 'tx'); tx.appendChild(mk('b', '', x.chi)); tx.append(x.testo); li.appendChild(tx); ul.appendChild(li);
  }
  if (nuovi) flash('hpFeed');
}
function spark(cv, vals, col, opt = {}){
  const w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
  const dpr = Math.min(devicePixelRatio || 1, 2); cv.width = w * dpr; cv.height = h * dpr; const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const v = vals.map(n => (n == null || !isFinite(n)) ? null : Number(n)), ok = v.filter(n => n !== null); if (!ok.length) return;
  const mx = Math.max(opt.max || 0, ...ok) || 1, mn = opt.zero === false ? Math.min(...ok) : 0, sx = w / Math.max(1, v.length - 1);
  const yy = n => h - 2 - (n - mn) / Math.max(1e-9, mx - mn) * (h - 6);
  const c = `rgb(${col.join(',')})`, g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `rgba(${col.join(',')},.28)`); g.addColorStop(1, `rgba(${col.join(',')},0)`);
  x.beginPath(); let started = false;
  v.forEach((n, i) => { if (n === null) return; const px = i * sx, py = yy(n); started ? x.lineTo(px, py) : (x.moveTo(px, py), started = true); });
  x.strokeStyle = c; x.lineWidth = 1.5; x.stroke();
  x.lineTo((v.length - 1) * sx, h); x.lineTo(0, h); x.closePath(); x.fillStyle = g; x.fill();
  if (opt.line){ x.strokeStyle = 'rgba(255,122,133,.45)'; x.setLineDash([3, 3]); x.beginPath(); x.moveTo(0, yy(opt.line)); x.lineTo(w, yy(opt.line)); x.stroke(); x.setLineDash([]); }
  const li = v.length - 1, ln = v[li]; if (ln !== null){ x.fillStyle = c; x.beginPath(); x.arc(li * sx - 1.5, yy(ln), 2.4, 0, 6.283); x.fill(); }
}
const SYS = [
  ['sent', 'Inviati al minuto', v => nf(v), [142,240,193]],
  ['held', 'Messaggi in coda', v => kf(v), [111,211,255]],
  ['load', 'Carico macchina', v => nf(v, 1), [242,179,91]],
  ['pg', 'Query su Postgres', v => nf(v), [189,147,255]],
  ['hb', 'Battito telefoni p95', v => nf(v) + ' ms', [111,211,255]],
  ['panel', 'Pannello p95', v => nf(v) + ' ms', [142,240,193]],
];
function renderSys(d){
  const f = d.flusso, box = $('#syg');
  if (!f){ box.innerHTML = ''; box.appendChild(mk('p', 'hempty', 'Telemetria della macchina non disponibile.')); }
  else {
    if (box.children.length !== SYS.length){ box.innerHTML = ''; for (const [k, lab] of SYS){ const s = mk('div', 'sp'); s.dataset.k = k; const hd = mk('header'); hd.append(mk('span', '', lab), mk('b', '', '—')); s.append(hd, mk('canvas')); box.appendChild(s); } }
    const m = f.minuti, lastM = m[m.length - 1] || {};
    for (const [k, , fmt, col] of SYS){
      const s = box.querySelector(`[data-k="${k}"]`), vals = m.map(x => x[k]);
      s.querySelector('b').textContent = lastM[k] == null ? '—' : fmt(lastM[k]);
      spark(s.querySelector('canvas'), vals, col, k === 'load' ? { line:f.ncpu, max:f.ncpu * 1.1 } : {});
    }
    $('#sysSub').textContent = f.eta > 150 ? `dati di ${Math.round(f.eta / 60)} min fa` : '60 minuti';
  }
  const sv = $('#svc'); sv.innerHTML = '';
  for (const [u, s] of Object.entries(d.servizi || {})){ const e = mk('span', s === 'active' ? '' : 'down'); e.append(mk('i'), u + (s === 'active' ? '' : ` (${s})`)); sv.appendChild(e); }
  const t = d.telefoni, ev = d.evelyn, y = $('#evy'); y.innerHTML = '';
  if (t){ const a = mk('span'); a.append('telefoni ', mk('b', '', nf(t.online)), ' online · ', mk('b', '', nf(t.offline)), ' spenti'); y.appendChild(a); }
  if (ev){ const a = mk('span'); a.append('Evelyn oggi ', mk('b', '', nf(ev.risposte)), ' risposte · ', mk('b', '', nf(ev.auto)), ' azioni da sola · ', mk('b', '', '$' + nf(ev.usd, 2))); y.appendChild(a); }
}
function render(d){
  D.data = d;
  try{ renderCorners(d); }catch(e){ console.warn('hud corners', e); }
  try{ renderOggi(d); }catch(e){ console.warn('hud oggi', e); }
  try{ renderWatch(d); }catch(e){ console.warn('hud watch', e); }
  try{ renderPaesi(d); }catch(e){ console.warn('hud paesi', e); }
  try{ renderTeam(d); }catch(e){ console.warn('hud team', e); }
  try{ renderFeed(d); }catch(e){ console.warn('hud feed', e); }
  try{ renderSys(d); }catch(e){ console.warn('hud sys', e); }
  RX.set(d);
}

/* ---------- dati dal gateway ---------- */
async function tick(){
  if (!hookBase()) return;
  const t = performance.now();
  let d;
  try{ d = await gwAction('agente/hud', {}, 15000); }
  catch(e){ link(null); return; }
  D.lat = Math.round(performance.now() - t);
  if (!d || d.__status === 404 || d.__status === 403){ if (D.ok === null){ D.ok = false; setView('chat'); $('#btnView').hidden = true; } return; }
  if (d.__status >= 400){ link(null); return; }
  link(D.lat);
  const first = D.ok !== true; D.ok = true; $('#btnView').hidden = false;
  render(d);
  if (first) bootLines(d);
}
function link(ms){
  const el = $('#rxLink'); if (!el) return;
  el.className = 'lk' + (ms === null ? ' off' : ms > 1500 ? ' slow' : '');
  el.querySelector('em').textContent = ms === null ? 'gateway non raggiungibile' : `gateway ${nf(ms)} ms`;
}
function schedule(){
  clearTimeout(D.timer);
  const vis = document.visibilityState === 'visible';
  D.timer = setTimeout(async () => { if (document.visibilityState === 'visible' && D.view === 'hud') await tick(); schedule(); }, vis && D.view === 'hud' ? 12000 : 30000);
}
function clock(){ const c = $('#rxClock'); if (c) c.textContent = new Date().toISOString().slice(11, 19); }

/* ---------- sottotitoli ---------- */
const CAP = { typing:0, think:0, t0:0, queue:null, booting:false };
function capQ(text){ const q = $('#capQ'); if (q) q.textContent = text ? '› ' + text : ''; }
function capType(text, cls = ''){
  if (CAP.booting){ CAP.queue = [text, cls]; return; }
  const t = $('#capT'), cap = $('#cap'); if (!t) return;
  clearInterval(CAP.typing); clearInterval(CAP.think);
  const full = String(text || '').trim(), shown = full.length > 360 ? full.slice(0, 340).replace(/\s+\S*$/, '') + '…' : full;
  cap.classList.toggle('long', full.length > 360); t.className = 'cap-t ' + cls + (shown.length < 160 ? ' short' : '');
  if (reduce || !shown){ t.textContent = shown; cap.classList.toggle('long', full.length > 360 || t.scrollHeight > t.clientHeight + 4); return; }
  const per = Math.max(2, Math.ceil(shown.length / 70));   // al massimo ~2,3 s per scriverla tutta
  let i = 0; t.textContent = ''; const caret = mk('span', 'caret'), txt = document.createTextNode(''); t.append(txt, caret);
  CAP.typing = setInterval(() => { i = Math.min(shown.length, i + per); txt.data = shown.slice(0, i);
    if (i >= shown.length){ clearInterval(CAP.typing); cap.classList.toggle('long', full.length > 360 || t.scrollHeight > t.clientHeight + 4); setTimeout(() => caret.remove(), 1600); } }, 33);
}
function capThinking(on){
  const t = $('#capT'); if (!t || CAP.booting) return;
  clearInterval(CAP.think);
  if (!on) return;
  clearInterval(CAP.typing); $('#capTools').innerHTML = '';
  CAP.t0 = performance.now(); t.className = 'cap-t think short';
  const upd = () => { t.textContent = `Ci penso · ${((performance.now() - CAP.t0) / 1000).toFixed(1).replace('.', ',')} s`; t.appendChild(mk('span', 'caret')); };
  upd(); CAP.think = setInterval(upd, 100);
}
function capTools(list){
  const box = $('#capTools'); if (!box) return; box.innerHTML = '';
  (list || []).slice(0, 6).forEach((n, i) => { const s = mk('span', '', String(n).replace(/_/g, ' ')); s.style.animationDelay = (i * 110) + 'ms'; box.appendChild(s); });
}
function bootLines(d){
  if (D.booted || reduce || sessionStorage.getItem('hudBoot')){ D.booted = true; return; }
  D.booted = true; sessionStorage.setItem('hudBoot', '1'); RX.rebootAnim();
  const t = $('#capT'); if (!t) return;
  CAP.booting = true; clearInterval(CAP.typing);
  const f = d.flusso, sq = (d.squadra || []).length, lines = [
    `Collegamento al gateway · ${nf(D.lat)} ms`, f ? `Telemetria · ${f.minuti.length} minuti di traffico` : 'Telemetria · traffico di oggi',
    `Squadra · ${sq} agenti in linea`, d.guardare && d.guardare.length ? `${d.guardare.length} cose da guardare` : 'Nessun allarme'];
  t.className = 'cap-t boot'; t.textContent = '';
  lines.forEach((l, i) => setTimeout(() => { const row = mk('div'); row.append('› ' + l + ' ', mk('em', '', '✓')); t.appendChild(row); }, 220 + i * 330));
  setTimeout(() => { CAP.booting = false; const q = CAP.queue; CAP.queue = null; if (q) capType(q[0], q[1]); else lastBot(); }, 220 + lines.length * 330 + 700);
}
function lastBot(){ const all = document.querySelectorAll('#log .msg.bot'); const b = all[all.length - 1]; if (b) capType(b.textContent, b.classList.contains('alert') ? 'alert' : ''); }

/* ---------- viste ---------- */
function setView(v){
  D.view = v === 'chat' ? 'chat' : 'hud';
  document.body.classList.toggle('v-hud', D.view === 'hud'); document.body.classList.toggle('v-chat', D.view !== 'hud');
  const orb = $('#orb'), top = document.querySelector('.top');
  if (D.view === 'hud' && orb.parentElement.id !== 'rxCore') $('#rxCore').appendChild(orb);
  if (D.view !== 'hud' && orb.parentElement !== top) top.insertBefore(orb, top.firstChild);
  store.set('hudView', D.view);
  dispatchEvent(new Event('resize')); RX.run();
  if (D.view === 'hud'){ if (D.ok !== false) tick(); } else scrollLog();
  schedule();
}

/* ---------- aggancio all'app (le funzioni di prima restano, la plancia ne riceve una copia) ---------- */
function hook(){
  const _addMsg = addMsg;
  addMsg = function(kind, text){
    const el = _addMsg.apply(this, arguments);
    try{
      if (kind === 'user') capQ(text);
      else if (/^bot/.test(kind) && !/\bdim\b/.test(kind)) capType(text, /alert/.test(kind) ? 'alert' : '');
      else if (kind === 'err') capType(text, 'alert');
    }catch(e){}
    return el;
  };
  const _setState = setState;
  setState = function(s){   // setState riscrive le classi del body: si rimette la vista
    _setState.apply(this, arguments);
    try{ document.body.classList.add(D.view === 'hud' ? 'v-hud' : 'v-chat'); capThinking(s === 'thinking'); RX.run(); }catch(e){}
  };
  const _gw = gwAction;
  gwAction = async function(name){
    const d = await _gw.apply(this, arguments);
    try{ if (name === 'agente/chiedi' && d){ capTools(d.strumenti); if (D.view === 'hud' && D.ok) setTimeout(tick, 1500); } }catch(e){}
    return d;
  };
  const _conf = addConfirm;
  addConfirm = function(){ const r = _conf.apply(this, arguments); try{ if (D.view === 'hud' && innerWidth < 1100) setView('chat'); }catch(e){} return r; };
  const _meter = meter;
  meter = function(l){ _meter.apply(this, arguments); try{ RX.voice(l); }catch(e){} };
}

function start(){
  build(); RX.init(); hook();
  // l'app scrive document.body.className in più punti (stato, dettatura): la classe della vista si rimette subito
  new MutationObserver(() => { const b = document.body.classList; if (!b.contains('v-hud') && !b.contains('v-chat')){ b.add(D.view === 'hud' ? 'v-hud' : 'v-chat'); RX.run(); } })
    .observe(document.body, { attributes:true, attributeFilter:['class'] });
  const v = store.get('hudView', 'hud');
  setView(hookBase() ? v : 'chat');
  if (!hookBase()) $('#btnView').hidden = true;
  clock(); setInterval(() => { if (D.view === 'hud' && document.visibilityState === 'visible') clock(); }, 1000);
  document.addEventListener('visibilitychange', () => { RX.run(); if (document.visibilityState === 'visible' && D.view === 'hud') tick(); });
  lastBot();
  window.HUD = { tick, setView, render, D };
}
start();
})();
