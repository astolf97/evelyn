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
/* HUD-FLUID-v1 (09/12, «deve essere tutto fluido… leggera senza appesantire»): un formattatore per numero di decimali, creato una volta
   (toLocaleString con le opzioni ne creava uno a ogni chiamata, anche più volte per fotogramma nelle etichette del reattore) */
const NFC = new Map();
const nf = (v, d = 0) => { let f = NFC.get(d); if (!f){ f = new Intl.NumberFormat('it-IT', { minimumFractionDigits:d, maximumFractionDigits:d }); NFC.set(d, f); } return f.format(Number(v || 0)); };
/* HUD-FLUID-v1: al massimo ~60 disegni al secondo anche sugli schermi a 120-165 Hz; dietro la scheda del giro o un pannello grande il
   reattore va piano (è spento e coperto) e dietro un pannello grande si ferma del tutto */
const FRAME_MS = 12.5, BG_MS = 40;
const bgState = () => { const b = document.body.classList; return b.contains('fx-open') ? 2 : b.contains('spot-on') ? 1 : 0; };
const kf = v => { v = Number(v || 0); return v >= 1e6 ? nf(v / 1e6, 1) + ' M' : v >= 100000 ? nf(v / 1000) + 'k' : v >= 10000 ? nf(v / 1000, 1) + 'k' : nf(v); };
const eur = v => nf(v, 2) + '\u00a0€';   // spazio che non va a capo: «€» resta col numero
const hm = ts => new Date(ts * 1000).toISOString().slice(11, 16);
const ago = ts => { const s = Math.max(0, Date.now() / 1000 - ts); return s < 90 ? 'adesso' : s < 3600 ? Math.round(s / 60) + ' min fa' : Math.round(s / 3600) + ' h fa'; };
const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const accent = () => (ACCENTS[settings.accent] || ACCENTS.cyan);
const ST_RGB = { ok:[142,240,193], warn:[242,179,91], bad:[255,122,133], idle:[95,116,137], run:[107,140,255] };

/* ---------- markup: reattore, sottotitoli, pannelli (le parti nuove non toccano la conversazione) ---------- */
function build(){
  const main = document.querySelector('main');
  const c = mk('div', 'hudc'); c.id = 'hudC';
  c.innerHTML = `<div class="qm-head" id="qmHead" hidden><div class="qm-tot"><b id="qmTot">—</b><span>SMS in coda</span></div><div class="qm-sub" id="qmSub"></div>
      <button type="button" class="qm-x" id="qmX" title="Torna alla vista intera (la coda resta qui sotto, la modalità torna da sola se la coda cresce)">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7" stroke-dasharray="3 2.2"/></svg>Vista intera</button></div>
    <div class="qm" id="qm" hidden><canvas id="qmfx" aria-hidden="true"></canvas></div>
    <div class="sqrow" id="hpTeam" aria-label="Squadra"><div class="sqd" id="tm" role="list"></div><div class="sq-say" id="sqSay" hidden></div></div>
    <div class="rx" id="rx" aria-label="Plancia del gateway">
      <div class="rx-clip"><div class="rx-stage" id="rxStage"><canvas id="rxfx" aria-hidden="true"></canvas><div class="rx-core" id="rxCore"></div></div></div>
      <div class="rx-call" id="rxCall" hidden><i class="rx-lead"></i><div class="rx-cc"><span class="k"></span><b></b><p></p></div></div>
      <div class="rx-c tl"><span>SMS / min</span><b id="rxSpm">—</b><small id="rxSpmS"></small></div>
      <div class="rx-c tr"><span>UTC</span><b id="rxClock">--:--:--</b><small class="lk" id="rxLink"><i></i><em>collego…</em></small></div>
      <div class="rx-c bl"><span>In coda</span><b id="rxQ">—</b><small id="rxQS"></small></div>
      <div class="rx-c br"><span>SIM attive</span><b id="rxSims">—</b><small id="rxSimsS"></small></div>
    </div>
    <button type="button" class="verdict" id="verdict" hidden><i></i><b></b><span></span></button>
    <ul class="rx-leg" id="rxLeg" aria-label="Come si legge il reattore">
      <li><i class="lg-bar"></i>SMS al minuto, ultima ora</li><li><i class="lg-bar bad"></i>minuto con oltre il 5% di falliti</li>
      <li><i class="lg-arc"></i>consegnati oggi</li><li><i class="lg-node"></i>paese: grande quanto la coda, i punti sono gli SMS che partono</li></ul>
    <div class="cap" id="cap" title="Apri la conversazione"><div class="cap-q" id="capQ"></div><div class="cap-t short" id="capT"></div>
      <div class="cap-more">continua nella conversazione ›</div><div class="cap-tools" id="capTools"></div></div>`;
  const L = mk('div', 'hudside'); L.id = 'hudL';
  L.innerHTML = `<section class="hp" id="hpOggi"><i class="scan"></i><h3>Oggi<small id="oggiSub"></small></h3>
      <div class="kp"><div><span>SMS</span><b id="kSms">—</b><small id="kSmsS"></small></div>
        <div><span>Consegnati</span><b id="kPct">—</b><small id="kPctS"></small></div>
        <div><span>Margine</span><b id="kMar">—</b><small id="kMarS"></small></div></div>
      <div class="hrs" id="hrs"></div><div class="hrs-x"><span>00</span><span>06</span><span>12</span><span>18</span><em>oggi · ieri</em></div></section>
    <section class="hp" id="hpFleet"><i class="scan"></i><h3>Flotta<small id="fleetSub"></small></h3>
      <div class="fl-top"><svg class="fl-don" id="flDon" viewBox="0 0 120 120" role="img" aria-label="SIM per stato"></svg>
        <div class="fl-k"><div class="fl-tel"><span>Telefoni online</span><b id="flTel">—</b><small id="flTelS"></small></div>
          <ul class="fl-st" id="flSt"></ul></div></div></section>
    <section class="hp" id="hpPaesi"><i class="scan"></i><h3>Paesi<small id="paesiSub"></small></h3>
      <div class="kp pk"><div><span>In attesa</span><b id="pWait">—</b><small id="pWaitS"></small></div>
        <div><span>Capacità</span><b id="pCap">—</b><small>SMS al minuto</small></div>
        <div><span>SIM pronte</span><b id="pSim">—</b><small id="pSimS"></small></div></div></section>
    <section class="hp" id="hpSys"><i class="scan"></i><h3>Sistema<small id="sysSub">60 minuti</small></h3><div class="sy-g" id="syg"></div>
      <div class="svc" id="svc"></div><div class="evy" id="evy"></div></section>
    <section class="hp" id="hpFeed"><i class="scan"></i><h3><i class="livedot"></i>Attività<small>ultime 6 ore</small></h3><ul class="fd" id="fd"></ul></section>`;
  const R = mk('div', 'hudside'); R.id = 'hudR';
  R.innerHTML = `<section class="hp rp" id="hpRp"><i class="scan"></i><h3>Chat<small id="chatSub">con Evelyn</small></h3>
      <div class="rp-b" id="rpChat"><button type="button" class="rp-new" id="rpNew" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>Nuovi messaggi</button></div></section>`;
  main.insertBefore(c, main.firstChild); main.appendChild(L); main.appendChild(R);
  [...document.querySelectorAll('.hp')].forEach((p, i) => { p.style.setProperty('--i', i); p.appendChild(mk('i', 'edge')); });
  const btn = mk('button', 'icon'); btn.id = 'btnView'; btn.type = 'button'; btn.title = 'Plancia o conversazione'; btn.setAttribute('aria-label', 'Plancia o conversazione');
  btn.innerHTML = `<svg class="i-chat" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>
    <svg class="i-hud" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7" stroke-dasharray="3 2.2"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/></svg>`;
  btn.onclick = () => setView(D.view === 'hud' ? 'chat' : 'hud');
  const top = document.querySelector('.top'); top.insertBefore(btn, $('#btnData'));
  // HUD-BELL-v1 (09/12, «il da guardare deve diventare un'icona in alto a destra tipo notifica, così la chat diventa più grande»)
  const bell = mk('button', 'icon wbell'); bell.id = 'btnWatch'; bell.type = 'button'; bell.title = 'Da guardare'; bell.setAttribute('aria-label', 'Da guardare'); bell.setAttribute('aria-expanded', 'false');
  bell.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg><b id="watchSub"></b>`;
  top.insertBefore(bell, btn);
  const pop = mk('div', 'wpop'); pop.id = 'watchPop'; pop.hidden = true; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Da guardare');
  pop.innerHTML = `<div class="wpop-h">Da guardare<small id="watchN"></small></div><ul class="wl" id="wl"></ul>`;
  document.body.appendChild(pop);
  const popShow = v => { pop.hidden = !v; bell.setAttribute('aria-expanded', String(v)); bell.classList.toggle('on', v);
    if (v){ bell.classList.remove('ring'); const r = bell.getBoundingClientRect(), pr = pop.getBoundingClientRect(); pop.style.setProperty('--bx', Math.max(8, Math.round(pr.right - (r.left + r.width / 2) - 6)) + 'px'); } };
  bell.onclick = e => { e.stopPropagation(); popShow(pop.hidden); };
  document.addEventListener('pointerdown', e => { if (!pop.hidden && !pop.contains(e.target) && !bell.contains(e.target)) popShow(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden){ popShow(false); bell.focus(); } });
  D.popShow = popShow;
  $('#cap').onclick = () => setView('chat');
  $('#verdict').onclick = () => { openFx('guardare'); handleUser("Com'è la situazione?", [], { quick:true }); };
}

/* ---------- numeri che scorrono ---------- */
const flash = id => { const s = $('#' + id); if (!s || reduce) return; s.classList.remove('flash'); void s.offsetWidth; s.classList.add('flash'); };
/* EVELYN-HUD-v2: numeri a rulli (contachilometri): ogni cifra scorre fino al valore nuovo, da destra a sinistra; il primo giro parte da zero */
function roll(node, str){
  if (!node) return;
  str = String(str);
  if (reduce){ node.textContent = str; node.dataset.s = str; return; }
  const prev = node.dataset.s; if (prev === str) return;
  node.dataset.s = str;
  const shape = x => String(x || '').replace(/\d/g, '0');
  const apply = () => [...str].forEach((ch, i) => { const c = node._odo[i]; if (c){ c.style.transitionDelay = ((str.length - i) * 40) + 'ms'; c.style.transform = `translateY(${-Number(ch) * 10}%)`; } });
  if (!node._odo || shape(prev) !== shape(str)){
    node.textContent = ''; node.classList.add('odo'); node._odo = [];
    for (const ch of str){
      if (/\d/.test(ch)){ const d = mk('span', 'od'), col = mk('span', 'oc'); for (let k = 0; k <= 9; k++) col.appendChild(mk('span', '', String(k))); d.appendChild(col); node.appendChild(d); node._odo.push(col); }
      else { node.appendChild(mk('span', 'os', ch)); node._odo.push(null); }
    }
    node.setAttribute('aria-label', str);
    requestAnimationFrame(() => requestAnimationFrame(apply));
  } else { node.setAttribute('aria-label', str); apply(); }
  if (prev !== undefined){ node.classList.remove('bump'); void node.offsetWidth; node.classList.add('bump'); }
}
const rollNum = (node, v, fmt) => roll(node, v == null || !isFinite(Number(v)) ? '—' : fmt(Number(v)));

/* ---------- reattore ---------- */
const RX = (() => {
  /* EVELYN-HUD-v2 «ologramma vivo»: onda a ogni aggiornamento, anello dei minuti che scatta, scie luminose degli SMS con l'arrivo al paese,
     pacchetti di luce dagli agenti, flussi verso il centro mentre Evelyn pensa e raggi verso i dati che ha consultato, allarme rosso,
     inclinazione 3D col giroscopio o col mouse. Bagliori pre-disegnati (niente shadowBlur), fermo fuori schermo e con «riduci animazioni». */
  let cv, ctx, box, S = 0, R = 0, C = 0, dpr = 1, raf = 0, on = false, last = 0, t0 = performance.now();
  let rot = 0, orbit = 0, sweep = -Math.PI / 2, energy = .15, level = 0, bootStart = 0, first = true;
  let bars = new Float32Array(60), barsT = new Float32Array(60), fails = new Float32Array(60), failsT = new Float32Array(60);
  let pct = 0, pctT = 0, stato = 'ok', countries = [], agents = [], grid = null, vis = true, spawn = 0, rotOff = 0, tipSpark = 0, lastMin = 0;
  let parts = [], pings = [], shocks = [], beams = [], packets = [], sparks = [], inflow = [], flashes = [], inAcc = 0;
  const agentTs = new Map(), SPR = new Map();
  const STATE_E = { idle:.15, wake:.25, listening:.55, thinking:1, speaking:.6 };
  const tilt = { x:0, y:0, tx:0, ty:0, base:null, src:'' };
  /* EVELYN-HUD-v3: viva ma leggera — se il telefono non sta dietro (fotogrammi oltre ~33 ms per 3 s) si passa a «leggero»: meno
     particelle, niente radar a gradiente, meno pixel; si torna pieni dopo 10 s fluidi. */
  const Q = { lite:false, ema:16, slowSince:0, fastSince:0, drops:0 };
  /* EVELYN-FOCUS-v1: telecamera della lente (zoom e spostamento della scena) e mirino sul dettaglio inquadrato */
  const cam = { x:0, y:0, z:1, tx:null, ty:null, tz:1, follow:null, boost:1, applied:'' };
  let lock = null, stage = null, qmode = false;   // EVELYN-QUEUE-v1: in modalità coda i paesi e i loro SMS li disegna la modalità coda, attorno
  function init(){
    box = $('#rx'); cv = $('#rxfx'); ctx = cv.getContext('2d'); stage = $('#rxStage');
    new ResizeObserver(resize).observe(box); resize();
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { vis = es[0].isIntersecting; run(); }).observe(box);
    cv.addEventListener('pointerup', tap);
    if (!reduce){
      addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || tilt.src === 'gyro') return; const r = box.getBoundingClientRect();
        tilt.src = 'mouse'; tilt.ty = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (r.width * .8))) * 7;
        tilt.tx = -Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / (r.height * .8))) * 7; }, { passive:true });
      addEventListener('deviceorientation', e => { if (e.gamma == null || e.beta == null) return; tilt.src = 'gyro';
        if (tilt.base === null) tilt.base = e.beta; tilt.base += (e.beta - tilt.base) * .004;          // la posizione «di riposo» segue piano la mano
        tilt.ty = Math.max(-9, Math.min(9, e.gamma * .35)); tilt.tx = Math.max(-9, Math.min(9, -(e.beta - tilt.base) * .35)); }, { passive:true });
    }
  }
  function resize(){
    dpr = Math.min(3, Math.min(devicePixelRatio || 1, Q.lite ? 1.25 : 2) * (Q.lite ? 1 : cam.boost)); S = box.clientWidth; R = S / 2; C = S / 2;
    if (!S) return; cv.width = S * dpr; cv.height = S * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); grid = null;
    if (!on) draw(performance.now(), true);
  }
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  function sprite(c){   // bagliore pre-disegnato per colore
    const k = c.join(','); let s = SPR.get(k); if (s) return s;
    s = document.createElement('canvas'); s.width = s.height = 64; const x = s.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.16, `rgba(${k},.95)`); g.addColorStop(.42, `rgba(${k},.3)`); g.addColorStop(1, `rgba(${k},0)`);
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); SPR.set(k, s); return s;
  }
  const glow = (c, x, y, r, a = 1) => { ctx.globalAlpha = a; ctx.drawImage(sprite(c), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; };
  function stateCol(){ const b = document.body.classList; return b.contains('s-listening') ? [142,240,193] : b.contains('s-thinking') ? [242,179,91] : b.contains('s-wake') ? [107,140,255] : accent(); }
  function drawGrid(){
    const g = document.createElement('canvas'); g.width = S * dpr; g.height = S * dpr; const x = g.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const a = accent();
    x.strokeStyle = rgba(a, .07); x.lineWidth = 1;
    for (const r of [.5, .755, .9]){ x.beginPath(); x.arc(C, C, R * r, 0, 6.283); x.stroke(); }   // HUD-CLEAN-v1: niente orbita degli agenti
    x.setLineDash([1, 5]);
    for (let i = 0; i < 12; i++){ const an = i / 12 * 6.283; x.beginPath(); x.moveTo(C + Math.cos(an) * R * .755, C + Math.sin(an) * R * .755); x.lineTo(C + Math.cos(an) * R * .9, C + Math.sin(an) * R * .9); x.stroke(); }
    x.setLineDash([]);
    grid = g;
  }
  const cPos = (c, r = R * .5) => [C + Math.cos(c.a) * r, C + Math.sin(c.a) * r];
  function set(d){
    const f = d.flusso && d.flusso.minuti || [];
    const mx = Math.max(10, ...f.map(m => m.sent));
    const lastTs = f.length ? f[f.length - 1].ts : 0;
    if (lastMin && lastTs > lastMin && !reduce){   // minuti nuovi: l'anello scatta e la barra nuova cresce da zero
      const k = Math.min(60, Math.round((lastTs - lastMin) / 60)) || 1;
      bars.copyWithin(0, k); fails.copyWithin(0, k); bars.fill(0, 60 - k); fails.fill(0, 60 - k); rotOff += k; tipSpark = 1;
    }
    lastMin = lastTs;
    for (let i = 0; i < 60; i++){ const m = f[f.length - 60 + i]; barsT[i] = m ? m.sent / mx : 0;
      const fr = m ? (m.fail || 0) / Math.max(1, m.sent) : 0; failsT[i] = fr >= .05 ? Math.min(1, fr) : 0; }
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
    const lm = f[f.length - 1] || {};
    spawn = reduce ? 0 : Math.max(.25, Math.min(9, (lm.sent || 0) / 60 * 1.2));
    D.failRate = lm.sent ? Math.min(.5, (lm.fail || 0) / lm.sent) : 0;
    agents = [];   // HUD-CLEAN-v1 (09/12, «le scritte non devono sovrapporsi»): la squadra non gira più nel reattore
    if (!first) pulse();
    first = false;
    if (!on) draw(performance.now(), true);
  }
  function pulse(col){ if (!reduce) shocks.push({ t:0, col:col || null }); }
  /* raggi verso i dati che Evelyn ha consultato (strumenti della risposta) */
  const TOOL_T = [[/coda|capacit|paes|destin|sched|hold|davanti|ferm|rotta|vendor/, 'countries'], [/telefon|sim|esim|duck|chip|test|disposit|limit/, 'sims'],
    [/squadra|rapport|missio|agente|collega|esperienza/, 'agents'], [/./, 'ring']];
  function fire(tools){
    if (reduce || !S) return [];
    const kinds = [...new Set((tools || []).map(t => (TOOL_T.find(([re]) => re.test(String(t))) || [])[1]).filter(Boolean))];
    let delay = 0;
    for (const k of kinds){
      let tg = [];
      if (k === 'countries') tg = qmode ? [] : countries.slice(0, 5).map(c => ({ fn:() => cPos(c), hit:() => { c.glow = 1; } }));
      else if (k === 'agents') tg = agents.map(g => ({ fn:() => [g.x || C, g.y || C], hit:() => { g.flash = 1; } }));
      else if (k === 'sims') tg = [{ fn:() => [S - R * .12, S - R * .12], hit:() => {} }];
      else tg = [{ fn:() => [C, C - R * .83], hit:() => { tipSpark = 1; } }, { fn:() => [C + R * .6, C + R * .55], hit:() => {} }];
      tg.forEach((x, j) => beams.push(Object.assign(x, { t:-(delay + j * .08), col:accent() })));
      delay += .22;
    }
    return kinds;
  }
  function draw(now, still, bg){
    if (!S) return;
    const dt = Math.min(64, now - (last || now)) / 1000, time = (now - t0) / 1000; last = now;
    // HUD-FLUID-v1: sotto ~45 fotogrammi al secondo per 3 s → «leggero»; si torna pieni solo dopo 20 s quasi a 60 e mai più dopo due cadute
    if (!still && !bg && dt > 0){ Q.ema += (dt * 1000 - Q.ema) * Math.min(1, dt * 2);   // media sul tempo, non sui fotogrammi
      if (!Q.lite){ if (Q.ema > 22){ Q.slowSince = Q.slowSince || now; if (now - Q.slowSince > 3000){ Q.lite = true; Q.drops++; Q.fastSince = 0; resize(); } } else Q.slowSince = 0; }
      else if (Q.drops < 2 && Q.ema < 18){ Q.fastSince = Q.fastSince || now; if (now - Q.fastSince > 20000){ Q.lite = false; Q.slowSince = 0; resize(); } } else Q.fastSince = 0; }
    if (!bootStart) bootStart = now;
    const bk = reduce ? 1 : Math.min(1, (now - bootStart) / 1700), be = 1 - Math.pow(1 - bk, 3);
    const st = Object.keys(STATE_E).find(k => document.body.classList.contains('s-' + k)) || 'idle';
    energy += ((STATE_E[st] || .15) - energy) * (reduce ? 1 : Math.min(1, dt * 3)); level *= Math.pow(.02, dt);
    rot += dt * (.05 + energy * .5); orbit += dt * .035; sweep += dt * (1.05 + energy * 1.5);
    rotOff += (0 - rotOff) * Math.min(1, dt * 5); if (Math.abs(rotOff) < .002) rotOff = 0; tipSpark = Math.max(0, tipSpark - dt * .8);
    // con «riduci animazioni» (o disegno da fermo) i valori vanno subito al dato vero: niente rincorse che restano a metà
    const k4 = reduce || still ? 1 : Math.min(1, dt * 4), k25 = reduce || still ? 1 : Math.min(1, dt * 2.5);
    for (let i = 0; i < 60; i++){ bars[i] += (barsT[i] - bars[i]) * k4; fails[i] += (failsT[i] - fails[i]) * k4; }
    pct += (pctT - pct) * k25;
    const col = stateCol(), a = accent(), alarm = stato === 'bad', warnC = alarm ? ST_RGB.bad : stato === 'warn' ? ST_RGB.warn : a;
    // telecamera: si avvicina al dettaglio e lo tiene al centro della lente
    if (stage){
      if (cam.follow){ const [fx, fy] = cam.follow(); cam.tx = fx; cam.ty = fy; }
      const tx = cam.tx == null ? C : cam.tx, ty = cam.ty == null ? C : cam.ty, kc = reduce || still ? 1 : Math.min(1, dt * 2.4);
      cam.x += (tx - cam.x) * kc; cam.y += (ty - cam.y) * kc; cam.z += (cam.tz - cam.z) * kc;
      if (!cam.x){ cam.x = tx; cam.y = ty; }
      const z = Math.max(1, cam.z), ox = Math.min(0, Math.max(S - S * z, C - cam.x * z)), oy = Math.min(0, Math.max(S - S * z, C - cam.y * z));
      const tr = z < 1.002 ? '' : `translate(${ox.toFixed(1)}px,${oy.toFixed(1)}px) scale(${z.toFixed(3)})`;
      if (tr !== cam.applied){ stage.style.transform = tr; cam.applied = tr; }
    }
    // inclinazione 3D (ologramma)
    if (!reduce){ tilt.x += (tilt.tx - tilt.x) * Math.min(1, dt * 5); tilt.y += (tilt.ty - tilt.y) * Math.min(1, dt * 5);
      const tx = tilt.x.toFixed(1), ty = tilt.y.toFixed(1);   // HUD-FLUID-v1: solo quando cambia (a mouse fermo niente)
      if (tx !== tilt.wx || ty !== tilt.wy){ tilt.wx = tx; tilt.wy = ty; box.style.transform = `rotateX(${tx}deg) rotateY(${ty}deg)`;
        const sx = (50 + tilt.y * 4).toFixed(0) + '%', sy = (38 - tilt.x * 4).toFixed(0) + '%';
        if (sx !== tilt.sx || sy !== tilt.sy){ tilt.sx = sx; tilt.sy = sy; box.style.setProperty('--sx', sx); box.style.setProperty('--sy', sy); } } }
    ctx.clearRect(0, 0, S, S);
    if (!grid) drawGrid();
    ctx.globalAlpha = be; ctx.drawImage(grid, 0, 0, S, S); ctx.globalAlpha = 1;
    // HUD-SPOT-v1 (09/12, «il radar no, i lampeggi sì»): il raggio che girava non si disegna più; i paesi lampeggiano ancora a turno
    // onde: un aggiornamento dei dati attraversa il reattore
    shocks = shocks.filter(s => { s.t += dt / 1.5; if (s.t >= 1) return false; const e = 1 - Math.pow(1 - s.t, 3), r = R * (.36 + e * .64), c = s.col || col;
      ctx.strokeStyle = rgba(c, (1 - s.t) * .55); ctx.lineWidth = 1 + (1 - s.t) * 2.5; ctx.beginPath(); ctx.arc(C, C, r, 0, 6.283); ctx.stroke();
      ctx.strokeStyle = rgba(c, (1 - s.t) * .18); ctx.lineWidth = 8 * (1 - s.t); ctx.beginPath(); ctx.arc(C, C, r - 5, 0, 6.283); ctx.stroke(); return true; });
    const shockLit = shocks.length ? Math.max(...shocks.map(s => 1 - s.t)) : 0;
    // tacche esterne che girano
    const n = 120, rt = R * .94, blink = alarm && Math.floor(time * 2) % 2 === 0;
    ctx.lineWidth = 1;
    for (const [lg, mj] of [[false, false], [true, false], [true, true]]){   // HUD-FLUID-v1: corte, lunghe, maggiori (ogni 30)
      const tc = alarm && (blink || mj) ? ST_RGB.bad : (mj ? warnC : col), l = lg ? R * .035 : R * .016;
      ctx.strokeStyle = rgba(tc, (lg ? .55 : .22) + shockLit * .3); ctx.beginPath();
      for (let i = 0; i < n * be; i++){ if ((i % 10 === 0) !== lg || (i % 30 === 0) !== mj) continue;
        const an = i / n * 6.283 - rot * .15, cs = Math.cos(an), sn = Math.sin(an); ctx.moveTo(C + cs * rt, C + sn * rt); ctx.lineTo(C + cs * (rt - l), C + sn * (rt - l)); }
      ctx.stroke(); }
    ctx.setLineDash([R * .02, R * .05]); ctx.lineDashOffset = rot * R * .3; ctx.strokeStyle = rgba(col, .25);
    ctx.beginPath(); ctx.arc(C, C, R * .965, 0, 6.283 * be); ctx.stroke(); ctx.setLineDash([]);
    if (energy > .7 || alarm){   // pensa (ambra) o allarme (rosso): archi che scandiscono il bordo
      const ac = alarm && energy <= .7 ? ST_RGB.bad : col; ctx.lineWidth = 2; ctx.strokeStyle = rgba(ac, .65); ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++){ const s0 = rot * (alarm && energy <= .7 ? 1.4 : 2.2) + k * 2.094; ctx.beginPath(); ctx.arc(C, C, R * .985, s0, s0 + .35); ctx.stroke(); }
      ctx.lineCap = 'butt';
    }
    // SMS al minuto, ultimi 60 minuti (il più recente in alto); scattano di uno quando arriva un minuto nuovo
    const r0 = R * .765, rl = R * .125, step = 6.283 / 60;
    ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1.6, R * step * .38);
    for (let i = 0; i < 60; i++){
      if (i / 60 > be) break;
      const pos = i + 1 + rotOff, an = -Math.PI / 2 + pos * step - step / 2, v = bars[i], len = Math.max(R * .012, v * rl), recent = i >= 57;
      const fade = pos > 60 ? Math.max(0, 1 - (pos - 60)) : 1;
      const x0 = C + Math.cos(an) * r0, y0 = C + Math.sin(an) * r0, x1 = C + Math.cos(an) * (r0 + len), y1 = C + Math.sin(an) * (r0 + len);
      ctx.strokeStyle = rgba(a, (.25 + .55 * (i / 60) + (recent ? .2 : 0) + shockLit * .15) * fade); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      if (fails[i] > .04){ const fl = Math.max(R * .012, len * Math.min(1, fails[i] * 2)); ctx.strokeStyle = rgba(ST_RGB.bad, .85 * fade);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(C + Math.cos(an) * (r0 + fl), C + Math.sin(an) * (r0 + fl)); ctx.stroke(); }
      if (i === 59 && (tipSpark > 0 || recent)){ ctx.globalCompositeOperation = 'lighter'; glow(a, x1, y1, R * (.035 + tipSpark * .05), .5 + tipSpark * .5); ctx.globalCompositeOperation = 'source-over'; }
    }
    ctx.lineCap = 'butt';
    ctx.fillStyle = rgba(col, .9); ctx.beginPath();
    ctx.moveTo(C, C - R * .905); ctx.lineTo(C - R * .02, C - R * .935); ctx.lineTo(C + R * .02, C - R * .935); ctx.fill();
    // arco delle consegne di oggi (270°, apertura in basso)
    const ra = R * .68, a0 = Math.PI * .75, span = Math.PI * 1.5;
    ctx.lineWidth = Math.max(2, R * .018); ctx.strokeStyle = rgba(a, .1); ctx.beginPath(); ctx.arc(C, C, ra, a0, a0 + span * be); ctx.stroke();
    const pv = Math.max(0, Math.min(1, pct)) * be, pcol = pct >= .9 ? ST_RGB.ok : pct >= .7 ? a : ST_RGB.warn;
    if (pv > 0){
      ctx.strokeStyle = rgba(pcol, .9); ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(C, C, ra, a0, a0 + span * pv); ctx.stroke(); ctx.lineCap = 'butt';
      const ea = a0 + span * pv; ctx.globalCompositeOperation = 'lighter'; glow(pcol, C + Math.cos(ea) * ra, C + Math.sin(ea) * ra, R * (.05 + .015 * Math.sin(time * 3)), .9);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.textAlign = 'center'; ctx.fillStyle = rgba(pcol, .95); ctx.font = `600 ${Math.max(11, R * .07)}px "Chakra Petch",sans-serif`;
    ctx.fillText(pctT ? (Math.round(pct * 1000) / 10).toLocaleString('it-IT') + '%' : '—', C, C + ra - R * .015);
    ctx.fillStyle = rgba(a, .5); ctx.font = `500 ${Math.max(7, R * .034)}px "Chakra Petch",sans-serif`; ctx.fillText('CONSEGNATI', C, C + ra + R * .035);
    // paesi: SMS che partono dal centro con la scia, arrivo con un lampo
    const rc = R * .5;
    for (const c of countries){
      const k2 = reduce || still ? 1 : Math.min(1, dt * 2); c.a += (c.aT - c.a) * k2; c.sz += (c.szT - c.sz) * k2;
      c.glow = Math.max(0, (c.glow || 0) - dt * 1.4);
      const ad = Math.abs(((sweep - c.a) % 6.283 + 6.283) % 6.283); if (ad < dt * 2 && !reduce && !qmode){ c.glow = Math.max(c.glow, .6); const [px, py] = cPos(c); pings.push({ x:px, y:py, t:0 }); }
      if (!still && spawn && !qmode){ c.acc = (c.acc || 0) + dt * spawn * c.share; while (c.acc >= 1 && parts.length < (Q.lite ? 40 : 100)){ c.acc -= 1; parts.push({ c, t:0, v:.9 + Math.random() * .7, bend:Math.random() * 2 - 1, f:Math.random() < D.failRate }); } }
    }
    ctx.globalCompositeOperation = 'lighter';
    const curve = (c, bend, t, rA = R * .34, rB = rc) => { const x0 = C + Math.cos(c.a) * rA, y0 = C + Math.sin(c.a) * rA, x1 = C + Math.cos(c.a) * rB, y1 = C + Math.sin(c.a) * rB;
      const mx = (x0 + x1) / 2 - Math.sin(c.a) * R * .05 * bend, my = (y0 + y1) / 2 + Math.cos(c.a) * R * .05 * bend, u = 1 - t;
      return [u * u * x0 + 2 * u * t * mx + t * t * x1, u * u * y0 + 2 * u * t * my + t * t * y1]; };
    parts = parts.filter(p => {
      p.t += dt * p.v;
      if (p.t >= 1){ if (!p.f){ p.c.glow = Math.min(1, p.c.glow + .3); const [x, y] = cPos(p.c);
          for (let k = 0; k < (Q.lite ? 0 : 3) && sparks.length < 60; k++){ const an = Math.random() * 6.283; sparks.push({ x, y, vx:Math.cos(an) * R * .25, vy:Math.sin(an) * R * .25, t:0, col }); } }
        return false; }
      if (p.f && p.t > .7) return false;
      const [x, y] = curve(p.c, p.bend, p.t), [x2, y2] = curve(p.c, p.bend, Math.max(0, p.t - .16)), [x3, y3] = curve(p.c, p.bend, Math.max(0, p.t - .07)), pc = p.f ? ST_RGB.bad : col;
      const al = p.f ? .9 * (1 - p.t / .7) : .8;   // scia in due tratti (senza un gradiente per particella a ogni fotogramma)
      ctx.lineWidth = Math.max(1, R * .009); ctx.strokeStyle = rgba(pc, al * .25); ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
      ctx.strokeStyle = rgba(pc, al * .7); ctx.beginPath(); ctx.moveTo(x3, y3); ctx.lineTo(x, y); ctx.stroke();
      glow(pc, x, y, R * .022, p.f ? 1 - p.t / .7 : .95);
      return true;
    });
    sparks = sparks.filter(s => { s.t += dt * 2.2; if (s.t >= 1) return false; s.x += s.vx * dt; s.y += s.vy * dt; glow(s.col, s.x, s.y, R * .012, 1 - s.t); return true; });
    // Evelyn pensa: i dati affluiscono dal bordo verso il centro
    if (!reduce && !still && energy > .8){ inAcc += dt * (Q.lite ? 6 : 14); while (inAcc >= 1 && inflow.length < (Q.lite ? 25 : 70)){ inAcc -= 1; inflow.push({ a:Math.random() * 6.283, t:0, v:1.1 + Math.random() * .8 }); } }
    inflow = inflow.filter(p => { p.t += dt * p.v; if (p.t >= 1) return false; const e = p.t * p.t, r1 = R * (.92 - e * .56), r2 = R * (.92 - Math.max(0, p.t - .12) ** 2 * .56);
      const x = C + Math.cos(p.a) * r1, y = C + Math.sin(p.a) * r1, x2 = C + Math.cos(p.a) * r2, y2 = C + Math.sin(p.a) * r2;
      ctx.strokeStyle = rgba(col, .4); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x, y); ctx.stroke(); glow(col, x, y, R * .016, .8); return true; });
    ctx.globalCompositeOperation = 'source-over';
    ctx.textAlign = 'center';
    // HUD-CLEAN-v1: paesi — cerchio grande quanto la coda, colore dello stato (fermo rosso, lento ambra), etichetta in una riga su
    // fondo scuro verso l'esterno; le etichette non si toccano (i paesi sono distribuiti sull'arco, al massimo 8)
    for (const c of qmode ? [] : countries){
      const [x, y] = cPos(c), rr = R * (.018 + c.sz * .03), stop = c.coda > 0 && !c.al_min, slow = !stop && c.eta_min && c.eta_min > 120;
      const ncol = stop ? ST_RGB.bad : slow ? ST_RGB.warn : col;
      ctx.globalAlpha = be; ctx.globalCompositeOperation = 'lighter'; glow(ncol, x, y, rr * 3.4, .35 + c.glow * .55); ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = be; ctx.fillStyle = 'rgba(8,14,22,.85)'; ctx.strokeStyle = rgba(ncol, .9); ctx.lineWidth = 1.2 + c.glow; ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.283); ctx.fill(); ctx.stroke();
      const fs = Math.max(10, R * .048), fs2 = Math.max(9, R * .04), num = c.coda ? kf(c.coda) : '';
      ctx.font = `600 ${fs}px "Chakra Petch",sans-serif`; const w1 = ctx.measureText(c.iso).width;
      ctx.font = `500 ${fs2}px "Chakra Petch",sans-serif`; const w2 = num ? ctx.measureText(num).width + fs * .35 : 0;
      const w = w1 + w2, h = fs * 1.25, cs = Math.cos(c.a), sn = Math.sin(c.a), gap = rr + R * .028;
      // il riquadro dell'etichetta sta appena fuori dal cerchio, lungo il raggio: a destra/sinistra si allarga orizzontalmente, sopra/sotto centrato
      let bx = x + cs * gap + (cs > .3 ? 0 : cs < -.3 ? -w : -w / 2), by = y + sn * gap + (sn < -.3 ? -h : sn > .3 ? 0 : -h / 2);
      ctx.fillStyle = 'rgba(5,9,15,.78)'; ctx.beginPath(); (ctx.roundRect ? ctx.roundRect(bx - 4, by, w + 8, h, 3) : ctx.rect(bx - 4, by, w + 8, h)); ctx.fill();
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = rgba(ncol, .98); ctx.font = `600 ${fs}px "Chakra Petch",sans-serif`; ctx.fillText(c.iso, bx, by + h / 2);
      if (num){ ctx.fillStyle = rgba(ST_RGB.idle.map((v, i) => Math.round(v + (234 - v) * .55)), .95); ctx.font = `500 ${fs2}px "Chakra Petch",sans-serif`; ctx.fillText(num, bx + w1 + fs * .35, by + h / 2 + .5); }
      ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'center'; ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'lighter';
    // raggi verso i dati consultati
    beams = beams.filter(b => {
      b.t += dt; if (b.t < 0) return true;
      const dur = .55, p = Math.min(1, b.t / dur), [tx, ty] = b.fn(), an = Math.atan2(ty - C, tx - C), sx = C + Math.cos(an) * R * .34, sy = C + Math.sin(an) * R * .34;
      const e = 1 - Math.pow(1 - p, 3), hx = sx + (tx - sx) * e, hy = sy + (ty - sy) * e, fade = b.t > dur ? Math.max(0, 1 - (b.t - dur) / .45) : 1;
      if (p >= 1 && !b.hitDone){ b.hitDone = true; b.hit(); pings.push({ x:tx, y:ty, t:0, c:b.col }); }
      if (fade <= 0) return false;
      const lg = ctx.createLinearGradient(sx, sy, hx, hy); lg.addColorStop(0, rgba(b.col, .05 * fade)); lg.addColorStop(1, rgba(b.col, .95 * fade));
      ctx.strokeStyle = lg; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
      glow(b.col, hx, hy, R * (p < 1 ? .035 : .06 * fade), fade); return true;
    });
    // mirino: quattro parentesi che si stringono sul dettaglio e un anello tratteggiato che gira
    if (lock){
      const [lx, ly] = lock.fn(), lt = (now - lock.t0) / 1000, le = reduce ? 1 : 1 - Math.pow(1 - Math.min(1, lt / .7), 3);
      const rr = lock.r * (2.6 - 1.45 * le), arm = rr * .42, rotL = reduce ? 0 : time * .5, lc = lock.col || a;
      ctx.strokeStyle = rgba(lc, .95 * le + .05); ctx.lineWidth = 1.6;
      for (let k = 0; k < 4; k++){ const an = rotL + k * Math.PI / 2 + Math.PI / 4, cx0 = lx + Math.cos(an) * rr, cy0 = ly + Math.sin(an) * rr;
        const a1 = an + Math.PI * .75, a2 = an - Math.PI * .75;
        ctx.beginPath(); ctx.moveTo(cx0 + Math.cos(a1) * arm, cy0 + Math.sin(a1) * arm); ctx.lineTo(cx0, cy0); ctx.lineTo(cx0 + Math.cos(a2) * arm, cy0 + Math.sin(a2) * arm); ctx.stroke(); }
      ctx.setLineDash([3, 5]); ctx.lineDashOffset = -time * 20; ctx.strokeStyle = rgba(lc, .45 * le); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(lx, ly, lock.r * 1.25, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
      if (!reduce && lt < 1.2){ ctx.globalCompositeOperation = 'lighter'; glow(lc, lx, ly, lock.r * (1 + lt), Math.max(0, .5 - lt * .4)); ctx.globalCompositeOperation = 'source-over'; }
    }
    // il centro si illumina quando riceve un pacchetto
    flashes = flashes.filter(f => { f.t += dt * 1.6; if (f.t >= 1) return false; glow(f.col, C, C, R * (.38 + f.t * .1), (1 - f.t) * .55);
      ctx.strokeStyle = rgba(f.col, (1 - f.t) * .7); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(C, C, R * (.36 + f.t * .08), 0, 6.283); ctx.stroke(); return true; });
    ctx.globalCompositeOperation = 'source-over';
    pings = pings.filter(p => { p.t += dt * 1.3; if (p.t >= 1) return false; ctx.strokeStyle = rgba(p.c || col, (1 - p.t) * .55); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(p.x, p.y, R * (.02 + p.t * .07), 0, 6.283); ctx.stroke(); return true; });
    if (level > .02){ ctx.strokeStyle = rgba(col, .25 + level * .5); ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i = 0; i <= 96; i++){ const an = i / 96 * 6.283, rr = R * (.455 + level * .04 * Math.sin(i * 1.9 + time * 9)); const x = C + Math.cos(an) * rr, y = C + Math.sin(an) * rr; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke(); }
  }
  let lastDraw = 0;
  function frame(now){ raf = 0; if (!on) return;
    const bg = bgState();   // HUD-FLUID-v1
    if (bg < 2 && now - lastDraw >= (bg ? BG_MS : FRAME_MS)){ lastDraw = now; draw(now, false, bg); } else if (bg === 2) last = 0;
    raf = requestAnimationFrame(frame); }
  function run(){
    const want = D.view === 'hud' && vis && document.visibilityState === 'visible' && !reduce;
    if (want && !on){ on = true; last = 0; raf = requestAnimationFrame(frame); }
    else if (!want && on){ on = false; if (raf) cancelAnimationFrame(raf); raf = 0; draw(performance.now(), true); }
  }
  function tap(e){
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * S / r.width, y = (e.clientY - r.top) * S / r.height;
    const g = agents.find(g => g.x !== undefined && Math.hypot(g.x - x, g.y - y) < g.r + 12);
    if (g){ try{ navigator.vibrate && navigator.vibrate(8); }catch(_){} g.flash = 1; handleUser(`Cosa dice ${g.nome}?`, [], { quick:false }); return; }
    const c = !qmode && countries.find(c => { const [cx, cy] = cPos(c); return Math.hypot(cx - x, cy - y) < R * .09; });
    if (c){ try{ navigator.vibrate && navigator.vibrate(8); }catch(_){} c.glow = 1; handleUser(`Com'è la coda verso ${c.iso}?`, [], { quick:true }); }
  }
  /* focus({target:'ring'|'arc'|'core'|'country:NL'|'agent:nando', z}) inquadra un dettaglio; focus(null) torna alla vista intera */
  function focus(spec){
    let fn = null, r = R * .1, col = null;
    if (spec){
      const t = String(spec.target || 'core');
      if (t === 'ring'){ fn = () => [C, C - R * .83]; r = R * .1; }
      else if (t === 'arc'){ fn = () => [C, C + R * .64]; r = R * .11; }
      else if (t === 'core'){ fn = () => [C, C]; r = R * .4; }
      else if (t.startsWith('country:')){ const iso = t.slice(8), c = countries.find(x => x.iso === iso); if (c){ fn = () => cPos(c); r = R * (.03 + (c.sz || .5) * .03); } }
      else if (t.startsWith('agent:')){ const id = t.slice(6), g = agents.find(x => x.id === id); if (g){ fn = () => [g.x || C, g.y || C]; r = Math.max(7, R * .048) * 1.5; col = ST_RGB[g.stato] || null; } }
    }
    const z = fn && !reduce ? Math.max(1, Math.min(2.4, spec.z || 1.6)) : 1;
    cam.follow = fn && !reduce ? fn : null; cam.tz = z; if (!fn){ cam.tx = cam.ty = null; }
    lock = fn ? { fn, r, col, t0:performance.now() } : null;
    const nb = Q.lite || reduce ? 1 : Math.min(1.8, z);
    if (Math.abs(nb - cam.boost) > .05){ cam.boost = nb; resize(); }   // più pixel quando si ingrandisce: la lente resta nitida
    if (!on) draw(performance.now(), true);
    return !!fn;
  }
  return { init, set, run, pulse, fire, focus, queueMode(v){ qmode = !!v; parts = []; if (!on) draw(performance.now(), true); }, voice(l){ level = Math.max(level, l || 0); }, rebootAnim(){ bootStart = 0; }, quality(){ return Q.lite ? 'leggera' : 'piena'; },
    visible(){ return vis; } };
})();

/* ---------- pannelli ---------- */
function renderCorners(d){
  const f = d.flusso && d.flusso.minuti || [], last = f[f.length - 1];
  rollNum($('#rxSpm'), last ? last.sent : null, v => nf(v));
  if (f.length){ const avg = f.reduce((s, m) => s + m.sent, 0) / f.length, fl = last.fail || 0;
    $('#rxSpmS').textContent = fl >= .5 ? `falliti ${nf(fl, 1)}/min` : `media 60′ ${nf(avg)}`; } else $('#rxSpmS').textContent = 'nessun dato';
  const qtot = d.rete && (d.rete.paesi || []).length ? d.rete.paesi.reduce((s, p) => s + p.coda, 0) : null;   // stesso totale del primo piano «Coda»
  rollNum($('#rxQ'), qtot != null ? qtot : (last ? last.held : null), v => kf(v));
  const pa = (d.rete && d.rete.paesi || []).filter(p => p.coda > 0);
  $('#rxQS').textContent = pa.length ? `${pa.length} ${pa.length === 1 ? 'paese' : 'paesi'} in attesa` : 'niente in attesa';
  const sims = last ? last.sims : d.rete && d.rete.sim_pronte;
  rollNum($('#rxSims'), sims, v => nf(v));
  const t = d.telefoni; $('#rxSimsS').textContent = t ? `${nf(t.online)} telefoni online` : '';
  $('#rx').classList.toggle('bad', d.stato === 'bad'); $('#rx').classList.toggle('warn', d.stato === 'warn');
}
/* EVELYN-HUD-v3: il verdetto in una riga sotto il reattore — stato, quante cose da guardare e la più importante (PRODUCT.md: un colpo
   d'occhio prima di una domanda). Il testo dice la stessa cosa del colore. */
function renderVerdict(d){
  const v = $('#verdict'); if (!v) return;
  const g = d.guardare || [], st = d.stato || 'ok', urg = g.filter(x => x.prio === 0), sv = d.servizi || {};
  const giu = Object.entries(sv).filter(([, s]) => s !== 'active').map(([u]) => u);
  let head, rest;
  if (giu.length){ head = giu.length === 1 ? 'Servizio fermo' : `${giu.length} servizi fermi`; rest = giu.join(', '); }
  else if (urg.length){ head = urg.length === 1 ? 'Urgente' : `${urg.length} urgenti`; rest = urg[0].testo; }
  else if (g.length){ head = g.length === 1 ? '1 da guardare' : `${g.length} da guardare`; rest = g[0].testo; }
  else { const o = d.oggi || {}; head = 'Tutto in ordine'; rest = o.pct != null ? `consegne ${nf(o.pct, 1)}% · ${kf(o.sms)} SMS oggi` : ''; }
  const key = st + '|' + head + '|' + rest;
  if (v.dataset.k === key) return;
  const changed = v.dataset.k !== undefined; v.dataset.k = key;
  v.className = 'verdict ' + st; v.hidden = false;
  v.querySelector('b').textContent = head; v.querySelector('span').textContent = rest;
  v.title = rest ? `${head}: ${rest}` : head;
  if (changed && !reduce){ v.classList.remove('flash'); void v.offsetWidth; v.classList.add('flash'); }
}
function renderOggi(d){
  const o = d.oggi || {}, h = d.ore;
  rollNum($('#kSms'), o.sms, v => kf(v));
  if (h){ const ieri = h.ieri.slice(0, h.ora + 1).reduce((a, b) => a + b, 0), dif = ieri ? Math.round((o.sms - ieri) * 100 / ieri) : null;
    const s = $('#kSmsS'); s.textContent = dif === null ? '' : `${dif >= 0 ? '+' : ''}${dif}% su ieri`; s.title = "rispetto a ieri alla stessa ora"; s.className = dif === null ? '' : dif >= 0 ? 'up' : 'down'; }
  rollNum($('#kPct'), o.pct, v => nf(v, 1) + '%');
  $('#kPctS').textContent = o.falliti ? `${nf(o.falliti)} falliti` : (o.sms ? 'nessun fallito' : '');
  rollNum($('#kMar'), o.margine, v => eur(v));
  $('#kMarS').textContent = o.ricavo ? `ricavo ${eur(o.ricavo)}` : '';
  $('#oggiSub').textContent = 'UTC';
  const box = $('#hrs');
  if (h){
    let fresh = false;
    if (box.children.length !== 24){ fresh = true; box.innerHTML = ''; for (let i = 0; i < 24; i++){ const b = mk('i'); b.append(mk('span', 'y'), mk('span', 't')); box.appendChild(b); } }
    const mx = Math.max(1, ...h.oggi, ...h.ieri);
    const setH = () => [...box.children].forEach((b, i) => { const y = b.querySelector('.y'), t = b.querySelector('.t');
      y.style.transitionDelay = t.style.transitionDelay = fresh ? (i * 22) + 'ms' : '0ms';
      y.style.height = (h.ieri[i] / mx * 100) + '%'; t.style.height = (h.oggi[i] / mx * 100) + '%'; });
    if (fresh && !reduce) requestAnimationFrame(() => requestAnimationFrame(setH)); else setH();
    [...box.children].forEach((b, i) => {
      b.className = i === h.ora ? 'now' : i > h.ora ? 'fut' : ''; b.title = `${String(i).padStart(2, '0')}:00 · oggi ${nf(h.oggi[i])} · ieri ${nf(h.ieri[i])}`;
    });
  }
}
/* HUD-BELL-v1 (09/12): «da guardare» è la campanella in alto a destra — il numero (rosso se c'è un urgente, ambra altrimenti) e,
   toccandola, l'elenco sotto (al massimo 8 righe; «+N» apre il primo piano). Un urgente nuovo fa suonare la campanella. */
function renderWatch(d){
  const ul = $('#wl'), g = d.guardare || [], key = JSON.stringify(g.map(x => x.id)), urg = g.some(x => x.prio === 0);
  const ws = $('#watchSub'); ws.textContent = g.length ? (g.length > 99 ? '99+' : `${g.length}`) : ''; ws.className = urg ? 'urg' : g.length ? 'att' : '';
  const bell = $('#btnWatch'); if (bell){ bell.title = g.length ? `${g.length} ${g.length === 1 ? 'cosa' : 'cose'} da guardare${urg ? ' (urgente)' : ''}` : 'Niente da guardare'; bell.setAttribute('aria-label', bell.title); }
  $('#watchN').textContent = g.length ? `${g.length}` : '';
  if (ul.dataset.k === key) return; ul.dataset.k = key; ul.innerHTML = '';
  if (!g.length){ const li = mk('li', 'none'); li.textContent = '✓ Niente da guardare adesso'; ul.appendChild(li); return; }
  D.seenUrg = D.seenUrg || new Set();
  const MAX = 8;
  let ring = false;
  for (const v of g.slice(0, g.length > MAX ? MAX - 1 : MAX)){ const li = mk('li', 'p' + v.prio); li.append(mk('i'), mk('span', '', v.testo)); li.title = v.testo;
    li.onclick = () => { D.popShow && D.popShow(false); handleUser(`Spiegami: ${v.testo}`, [], { quick:false }); };
    if (D.data && v.prio === 0 && !D.seenUrg.has(v.id) && D.seenUrg.size){ li.classList.add('fresh'); ring = true; }
    ul.appendChild(li); }
  if (g.length > MAX){ const n = g.length - (MAX - 1), m = mk('li', 'more'); m.tabIndex = 0; m.setAttribute('role', 'button');
    m.textContent = `+${n} ${n === 1 ? 'altra' : 'altre'} · vedi tutto`; const go = () => { D.popShow && D.popShow(false); openFx('guardare'); };
    m.onclick = go; m.onkeydown = e => { if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); go(); } }; ul.appendChild(m); }
  if (ring){ SPOT.alert(); if (bell && !reduce){ bell.classList.remove('ring'); void bell.offsetWidth; bell.classList.add('ring'); } }
  g.filter(v => v.prio === 0).forEach(v => D.seenUrg.add(v.id)); D.seenUrg.add('_');
}
/* Paesi da PC: tre numeri — in attesa, capacità al minuto, SIM pronte; l'elenco dei paesi è nel dettaglio (giro dei dettagli) */
function renderPaesi(d){
  const r = d.rete || {}, ps = r.paesi || [], wait = ps.reduce((a, p) => a + (p.coda || 0), 0), np = ps.filter(p => p.coda).length;
  rollNum($('#pWait'), ps.length ? wait : null, v => kf(v)); $('#pWaitS').textContent = np ? `${np} ${np === 1 ? 'paese' : 'paesi'}` : 'niente in coda';
  rollNum($('#pCap'), r.cap_min, v => nf(v)); rollNum($('#pSim'), r.sim_pronte, v => nf(v)); $('#pSimS').textContent = r.sim_tot ? `su ${nf(r.sim_tot)}` : '';
  $('#paesiSub').textContent = np ? `${np} in attesa` : '';
  $('#pWait').closest('div').classList.toggle('stop', ps.some(p => p.coda > 0 && !p.al_min));
}
function paesiRows(ps){   // righe dei paesi per il dettaglio
  const box = mk('div', 'cl'), mx = Math.max(1, ...ps.map(p => p.coda));
  ps.forEach((p, i) => {
    const e = mk('div', 'cr'); e.style.setProperty('--i', i);
    e.innerHTML = '<span class="f"></span><span class="bar"><i></i></span><span class="n"></span><span class="m"></span>';
    e.querySelector('.f').append(document.createTextNode(p.flag || ''), mk('small', '', p.iso));
    const bi = e.querySelector('.bar i'); bi.style.setProperty('--spd', p.al_min ? Math.max(.35, Math.min(4, 30 / p.al_min)) + 's' : '0s');
    requestAnimationFrame(() => requestAnimationFrame(() => { bi.style.width = Math.max(2, p.coda / mx * 100) + '%'; }));
    e.querySelector('.n').textContent = p.coda ? kf(p.coda) : '0';
    const eta = p.eta_min ? (p.eta_min >= 90 ? `~${nf(p.eta_min / 60, 1)} h` : `~${Math.round(p.eta_min)} min`) : '';
    e.querySelector('.m').textContent = [regionName(p.iso === 'UK' ? 'GB' : p.iso), `${p.pronte} SIM pronte`, p.al_min ? `${nf(p.al_min, 1)}/min` : (p.coda ? 'fermo' : ''), eta].filter(Boolean).join(' · ');
    e.classList.toggle('stop', !!p.coda && !p.al_min); e.classList.toggle('slow', !!(p.eta_min && p.eta_min > 120));
    e.onclick = () => handleUser(`Com'è la coda verso ${p.iso}?`, [], { quick:true });
    box.appendChild(e);
  });
  return box;
}
/* HUD-SPOT-v1 (09/12, «la squadra a destra: dei pallini per ognuno, quando hanno una notifica si aprono o gli viene il +1»): un pallino
   per agente con l'iniziale e l'anello del suo stato (gira se lavora a una missione); un rapporto nuovo dall'ultima volta che l'hai
   guardato = «+1» e il pallino si apre: sotto la fila compare cosa dice, per qualche secondo. Un tocco chiede a Evelyn cosa dice. */
const SQ = { seen:null, sayT:0, said:'' };
function renderTeam(d){
  const box = $('#tm'), sq = d.squadra || [];
  if (!SQ.seen){ SQ.seen = store.get('hudAgSeen', null); if (!SQ.seen){ SQ.seen = {}; sq.forEach(a => { SQ.seen[a.id] = a.ts || 0; }); store.set('hudAgSeen', SQ.seen); } }
  const have = new Map([...box.children].map(e => [e.dataset.id, e]));
  let lav = 0, nuovi = 0, fresh = null;
  sq.forEach(a => {
    let e = have.get(a.id);
    if (!e){ e = mk('button', 'sqa'); e.type = 'button'; e.dataset.id = a.id; e.setAttribute('role', 'listitem');
      e.innerHTML = '<span class="sqa-av"><b></b><em></em></span><span class="sqa-n"></span>';
      e.onclick = () => { SQ.seen[a.id] = Math.max(SQ.seen[a.id] || 0, (D.data && (D.data.squadra || []).find(x => x.id === a.id) || {}).ts || 0); store.set('hudAgSeen', SQ.seen);
        e.classList.remove('nuovo'); handleUser(`Cosa dice ${a.nome}?`, [], { quick:false }); };
      e.onmouseenter = () => say(a.id, true); e.onfocus = () => say(a.id, true); }
    box.appendChild(e);
    const isNew = a.ts && a.ts > (SQ.seen[a.id] || 0);
    e.className = 'sqa ' + (a.stato || 'idle') + (a.lavora ? ' run' : '') + (isNew ? ' nuovo' : '');
    e.querySelector('b').textContent = (a.nome || '?').charAt(0); e.querySelector('em').textContent = isNew ? '+1' : '';
    e.querySelector('.sqa-n').textContent = a.nome;
    e.title = `${a.nome}${a.ruolo ? ' · ' + a.ruolo : ''}${a.ts ? ' · ' + ago(a.ts) : ''}\n${a.lavora ? 'Al lavoro: ' + a.lavora : (a.sintesi || 'In attesa del primo giro.')}`;
    e.setAttribute('aria-label', `${a.nome}: ${a.lavora ? 'al lavoro' : ({ ok:'tutto bene', warn:'da guardare', bad:'problema' }[a.stato] || 'in attesa')}${isNew ? ', rapporto nuovo' : ''}`);
    if (a.lavora) lav++;
    if (isNew){ nuovi++; if (!fresh || a.ts > fresh.ts) fresh = a; }
  });
  have.forEach((e, id) => { if (!sq.some(a => a.id === id)) e.remove(); });
  const ts = $('#teamSub'); if (ts){ ts.textContent = nuovi ? `${nuovi} ${nuovi === 1 ? 'novità' : 'novità'}` : lav ? `${lav} al lavoro` : `${sq.length} agenti`; ts.className = nuovi ? 'new' : ''; }
  if (fresh && SQ.said !== fresh.id + ':' + fresh.ts){ SQ.said = fresh.id + ':' + fresh.ts; say(fresh.id); }
}
function say(id, hover){   // il pallino «si apre»: sotto la fila cosa dice l'agente, poi si richiude
  const a = (D.data && D.data.squadra || []).find(x => x.id === id), box = $('#sqSay'); if (!a || !box) return;
  clearTimeout(SQ.sayT);
  document.querySelectorAll('#tm .sqa').forEach(e => e.classList.toggle('open', e.dataset.id === id));
  box.hidden = false; box.className = 'sq-say ' + (a.stato || 'idle'); box.innerHTML = '';
  const hd = mk('div', 'sq-h'); hd.append(mk('b', '', a.nome), mk('span', '', [a.ruolo, a.ts ? ago(a.ts) : ''].filter(Boolean).join(' · '))); box.appendChild(hd);
  box.appendChild(mk('p', '', a.lavora ? 'Al lavoro: ' + a.lavora : (a.sintesi || 'In attesa del primo giro.')));
  const btn = [...document.querySelectorAll('#tm .sqa')].find(e => e.dataset.id === id);
  if (btn){ const r = btn.getBoundingClientRect(), pr = box.parentElement.getBoundingClientRect(); box.style.setProperty('--ax', Math.round(r.left + r.width / 2 - pr.left) + 'px'); }
  SQ.sayT = setTimeout(() => { box.hidden = true; document.querySelectorAll('#tm .sqa.open').forEach(e => e.classList.remove('open')); }, hover ? 4000 : 9000);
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
  ['held', 'Trattenuti dallo scheduler', v => kf(v), 'accent'],
  ['load', 'Carico macchina', v => nf(v, 1), [242,179,91]],
  ['pg', 'Query su Postgres', v => nf(v), [189,147,255]],
  ['hb', 'Battito telefoni p95', v => nf(v) + ' ms', 'accent'],
  ['panel', 'Pannello p95', v => nf(v) + ' ms', [142,240,193]],
];
function renderSys(d){
  const f = d.flusso, box = $('#syg');
  if (!f){ box.innerHTML = ''; box.appendChild(mk('p', 'hempty', 'Telemetria della macchina non disponibile.')); }
  else {
    if (box.children.length !== SYS.length){ box.innerHTML = ''; for (const [k, lab] of SYS){ const s = mk('div', 'sp'); s.dataset.k = k; s.title = lab; const hd = mk('header'); hd.append(mk('span', '', lab), mk('b', '', '—')); s.append(hd, mk('canvas')); box.appendChild(s); } }
    const m = f.minuti, lastM = m[m.length - 1] || {};
    for (const [k, , fmt, col] of SYS){
      const s = box.querySelector(`[data-k="${k}"]`), vals = m.map(x => x[k]);
      s.querySelector('b').textContent = lastM[k] == null ? '—' : fmt(lastM[k]);
      spark(s.querySelector('canvas'), vals, col === 'accent' ? accent() : col, k === 'load' ? { line:f.ncpu, max:f.ncpu * 1.1 } : {});
    }
    $('#sysSub').textContent = f.eta > 150 ? `dati di ${Math.round(f.eta / 60)} min fa` : '60 minuti';
  }
  const sv = $('#svc'); sv.innerHTML = '';
  const svs = Object.entries(d.servizi || {}), giu = svs.filter(([, s]) => s !== 'active');
  if (svs.length && !giu.length && innerWidth >= 1100){   // HUD-NOSCROLL-v1: tutti attivi = una riga; l'elenco solo se qualcuno è fermo
    const e = mk('span'); e.append(mk('i'), `${svs.length} servizi attivi`); e.title = svs.map(([u]) => u).join(', '); sv.appendChild(e); }
  else for (const [u, s] of giu.concat(svs.filter(([, s]) => s === 'active'))){ const e = mk('span', s === 'active' ? '' : 'down'); e.append(mk('i'), u + (s === 'active' ? '' : ` (${s})`)); sv.appendChild(e); }
  const t = d.telefoni, ev = d.evelyn, y = $('#evy'); y.innerHTML = '';
  if (t){ const a = mk('span', 'tel'); a.append('telefoni ', mk('b', '', nf(t.online)), ' online · ', mk('b', '', nf(t.offline)), ' spenti'); y.appendChild(a); }
  if (ev){ const a = mk('span'); a.append('Evelyn oggi ', mk('b', '', nf(ev.risposte)), ' risposte · ', mk('b', '', nf(ev.auto)), ' azioni da sola · ', mk('b', '', '$' + nf(ev.usd, 2))); y.appendChild(a); }
}
/* ---------- HUD-FLEET-v1 (09/12): flotta — telefoni online, SIM per stato (ciambella) e per operatore (un pallino per SIM) ----------
   Colori solo di stato (DESIGN.md): pronta = accento pieno, al limite di oggi = ambra, in test = blu, senza rete = rosso, ferma
   (in pausa, credito, telefono in pausa) = anello spento. Le SIM in sola ricezione non sono capacità: fuori dal conto. */
const FL_ST = [['pronte', 'pronte', 'ok'], ['limite', 'al limite', 'lim'], ['test', 'in test', 'tst'], ['rete', 'senza rete', 'net'], ['pausa', 'ferme', 'off']];
function renderFleet(d){
  const t = d.telefoni || {}, r = d.rete || {};
  let ops = (r.operatori || []).map(o => Object.assign({}, o, { tot:(o.tot || 0) - (o.ricezione || 0) })).filter(o => o.tot > 0);
  if (!ops.length && r.sim_tot) ops = [{ op:'sim', label:'SIM', tot:r.sim_tot, pronte:r.sim_pronte || 0, limite:0, test:0, rete:0, pausa:Math.max(0, r.sim_tot - (r.sim_pronte || 0)) }];
  const on = t.online || 0, off = t.offline || 0;
  rollNum($('#flTel'), t.online != null ? on : null, v => nf(v));
  $('#flTelS').textContent = t.online != null ? (off ? `${nf(off)} spenti da poco` : 'nessuno spento') : '';
  const sum = k => ops.reduce((a, o) => a + (o[k] || 0), 0), tot = sum('tot'), ready = sum('pronte');
  $('#fleetSub').textContent = tot ? `${nf(ready)} SIM pronte su ${nf(tot)}` : '';
  // ciambella per stato: un arco per stato, pieno quanto la sua parte; al centro le pronte
  const svg = $('#flDon'), C0 = 60, RR = 46, L = 2 * Math.PI * RR;
  let html = `<circle cx="60" cy="60" r="${RR}" class="dn-tr"/>`, acc = 0;
  FL_ST.forEach(([k, , cls]) => { const n = sum(k); if (!n || !tot) return; const len = n / tot * L, g = tot > 1 && n < tot ? Math.min(2.5, len * .3) : 0;
    html += `<circle cx="60" cy="60" r="${RR}" class="dn-s ${cls}" stroke-dasharray="${Math.max(.01, len - g).toFixed(2)} ${(L - len + g).toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" transform="rotate(-90 60 60)"><title>${n} ${FL_ST.find(x => x[0] === k)[1]}</title></circle>`;
    acc += len; });
  html += `<text x="60" y="58" class="dn-n">${tot ? nf(ready) : '—'}</text><text x="60" y="76" class="dn-l">SIM pronte</text>`;
  if (svg.dataset.k !== html){ svg.dataset.k = html; svg.innerHTML = html; svg.setAttribute('aria-label', `${ready} SIM pronte su ${tot}`); }
  const st = $('#flSt'); st.innerHTML = '';
  FL_ST.forEach(([k, lab, cls]) => { const n = sum(k); if (!n && k !== 'pronte') return; const li = mk('li', cls); li.append(mk('i'), mk('b', '', nf(n)), mk('span', '', lab)); st.appendChild(li); });
}
function fleetOps(d, MAXR = 10){   // righe per operatore con un pallino per SIM (dettaglio della flotta)
  const r = d.rete || {};
  let ops = (r.operatori || []).map(o => Object.assign({}, o, { tot:(o.tot || 0) - (o.ricezione || 0) })).filter(o => o.tot > 0);
  const box = mk('div', 'fl-ops');
  let rows = ops.slice(0, MAXR);
  if (ops.length > MAXR){ const rest = ops.slice(MAXR - 1), o = { label:`altri ${rest.length}` };
    FL_ST.forEach(([k]) => { o[k] = rest.reduce((a, x) => a + (x[k] || 0), 0); }); o.tot = rest.reduce((a, x) => a + x.tot, 0); rows = ops.slice(0, MAXR - 1).concat([o]); }
  rows.forEach((o, i) => {
    const lab = !o.label || o.label === '?' ? 'senza operatore' : o.label, row = mk('div', 'fo'), nm = mk('span', 'fo-n'); nm.textContent = lab; nm.title = lab;
    row.style.setProperty('--i', i);
    const dots = mk('span', 'fo-d'), max = 48; let left = Math.min(max, o.tot);
    FL_ST.forEach(([k, l2, cls]) => { for (let n = 0; n < (o[k] || 0) && left > 0; n++, left--){ const pt = mk('i', cls); pt.title = l2; dots.appendChild(pt); } });
    if (o.tot > max) dots.appendChild(mk('em', '', `+${o.tot - max}`));
    const why = FL_ST.slice(1).filter(([k]) => o[k]).map(([k, l2]) => `${o[k]} ${l2}`).join(' · ');
    const n = mk('span', 'fo-c'); n.append(mk('b', '', nf(o.pronte || 0)), `/${nf(o.tot)}`);
    const w = mk('span', 'fo-w', why || 'tutte pronte');
    row.title = `${lab}: ${o.pronte || 0} pronte su ${o.tot}${why ? ' · ' + why : ''}`;
    row.append(nm, dots, n, w);
    if (o.op) row.onclick = () => handleUser(`Come stanno le SIM ${lab}?`, [], { quick:false });
    box.appendChild(row);
  });
  if (!rows.length) box.appendChild(mk('p', 'hempty', 'Nessuna SIM dal gateway.'));
  return box;
}

/* ---------- HUD-RP-v1 / HUD-SPOT-v1 (09/12): da PC la conversazione vera (#log, con le proposte Esegui/No) sta sempre aperta nella
   colonna destra, sotto la squadra e «da guardare». Sul telefono e nella vista conversazione #log resta dov'era. Se hai scorso in su
   per rileggere, un messaggio nuovo non ti riporta giù: compare «Nuovi messaggi». ---------- */
const RP = (() => {
  const desk = matchMedia('(min-width:1100px)');
  const S = { home:null, barHome:null, away:false };
  const inPanel = () => { const l = $('#log'); return !!(l && l.parentElement && l.parentElement.id === 'rpChat'); };
  function place(){
    const log = $('#log'), box = $('#rpChat'); if (!log || !box) return;
    if (!S.home) S.home = { parent:log.parentElement, next:log.nextSibling };
    const want = desk.matches && D.view === 'hud';
    if (want && log.parentElement !== box){ box.insertBefore(log, box.firstChild); log.scrollTop = log.scrollHeight; }
    else if (!want && log.parentElement === box){ S.home.parent.insertBefore(log, S.home.next && S.home.next.parentElement === S.home.parent ? S.home.next : null); }
    // HUD-BELL-v1: da PC la barra di scrittura (domande rapide, campo, microfono, invio) sta sotto la chat, nella colonna destra
    const bar = document.querySelector('footer.bar'), panel = $('#hpRp');
    if (bar && panel){ if (!S.barHome) S.barHome = { parent:bar.parentElement, next:bar.nextSibling };
      if (want && bar.parentElement !== panel) panel.appendChild(bar);
      else if (!want && bar.parentElement === panel) S.barHome.parent.insertBefore(bar, S.barHome.next && S.barHome.next.parentElement === S.barHome.parent ? S.barHome.next : null); }
  }
  function hold(){ if (!inPanel() || !S.away) return false; const n = $('#rpNew'); if (n) n.hidden = false; return true; }
  function stick(){ S.away = false; const n = $('#rpNew'); if (n) n.hidden = true; }
  function bottom(){ const l = $('#log'); stick(); if (l) l.scrollTop = l.scrollHeight; }
  function init(){
    const log = $('#log');
    log.addEventListener('scroll', () => { if (!inPanel()) return; S.away = log.scrollHeight - log.scrollTop - log.clientHeight > 120; if (!S.away) stick(); }, { passive:true });
    $('#rpNew').onclick = bottom;
    place(); desk.addEventListener('change', place);
  }
  return { init, place, hold, stick };
})();
function fitFade(){   // HUD-NOSCROLL-v1: le liste che non ci stanno si sfumano in fondo
  for (const id of ['fd']){ const e = $('#' + id); if (e) e.classList.toggle('over', e.scrollHeight > e.clientHeight + 2); }
}
/* ---------- HUD-SPOT-v1 / HUD-SPOT-v2 (09/12): il giro dei dettagli ----------
   Richieste dell'utente: «ogni 30 s, se non parla e non deve segnalare niente, dal reattore allunga un connettore e porta davanti il
   dato di oggi al centro, ingrandito come un focus»; poi «deve essere più fluido, stare anche 30 secondi, fare qualche animazione
   fighina mentre chiude e si concentra sui focus, non a ripetizione».
   Da PC, con la plancia tranquilla (Evelyn a riposo, nessun tasto, tocco o messaggio da 30 s, niente primo piano né modalità coda,
   nessun urgente nuovo nell'ultimo minuto) si apre UN dettaglio alla volta, a turno Oggi → Flotta → Paesi:
   1) un impulso di luce corre dal bordo del reattore al pannello lasciando il filo, il pannello si accende e lo attraversa una scansione;
   2) un contorno luminoso vola dal pannello al centro, il reattore si spegne piano dietro;
   3) la scheda si apre dalla linea di mezzo (si allarga in altezza), i contenuti entrano in cascata, i numeri girano a rulli;
   4) resta 30 s (ferma con il mouse sopra): ogni pochi secondi un impulso corre lungo il filo dal pannello alla scheda e una
      riflessione attraversa la scheda;
   5) si richiude sulla linea di mezzo, il contorno torna nel pannello, il filo si ritira verso il reattore, il reattore si riaccende.
   Poi la plancia resta com'è per almeno 60 s prima del dettaglio successivo. Qualsiasi tasto, tocco, messaggio o voce chiude subito. */
const SPOT = (() => {
  const desk = matchMedia('(min-width:1100px)');
  const IDLE = 30000, GAP = 60000, HOLD = 30000;
  const T = { pulse:700, fly:720, open:560, close:460, back:620, unwire:520 };
  const ORDER = ['oggi', 'flotta', 'paesi'], SRC = { oggi:'hpOggi', flotta:'hpFleet', paesi:'hpPaesi' }, TITLE = { oggi:'Oggi', flotta:'Flotta', paesi:'Paesi' };
  const S = { last:Date.now(), wait:IDLE, alertAt:0, open:false, busy:false, i:0, kind:null, holdT:0, steps:[], hover:false, left:0, t0:0, raf:0, anchor:null };
  let card, body, link, path, dot, spark, ghost;
  const on = () => store.get('hudSpot', true) !== false;
  const later = (fn, ms) => { const t = setTimeout(fn, reduce ? 0 : ms); S.steps.push(t); return t; };
  const ease = t => 1 - Math.pow(1 - t, 3);
  function quiet(){
    const b = document.body.classList, a = document.activeElement;
    return on() && desk.matches && D.view === 'hud' && !!D.data && document.visibilityState === 'visible' && b.contains('s-idle') && !QM.on()
      && $('#fx').hidden && !FOC.on && !(a && a.id === 'input' && a.value.trim()) && Date.now() - S.alertAt > 60000
      && (!$('#watchPop') || $('#watchPop').hidden);
  }
  function build(){
    card = mk('div', 'sp-card'); card.id = 'spCard'; card.hidden = true; card.setAttribute('role', 'region'); card.setAttribute('aria-live', 'polite');
    card.innerHTML = `<i class="sp-sheen" aria-hidden="true"></i><div class="sp-top"><span class="sp-k"></span><span class="sp-steps" aria-hidden="true">${ORDER.map(() => '<i></i>').join('')}</span>
      <button type="button" class="sp-x" title="Chiudi (riprende fra qualche minuto)" aria-label="Chiudi il dettaglio"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <div class="sp-body"></div><div class="sp-prog" aria-hidden="true"><i></i></div>`;
    body = card.querySelector('.sp-body');
    ghost = mk('div', 'sp-ghost'); ghost.hidden = true;
    link = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); link.id = 'spLink'; link.setAttribute('class', 'sp-link'); link.setAttribute('aria-hidden', 'true');
    link.innerHTML = '<path class="sp-p"/><circle class="sp-d" r="3.5"/><circle class="sp-s" r="5"/>';
    path = link.querySelector('.sp-p'); dot = link.querySelector('.sp-d'); spark = link.querySelector('.sp-s');
    document.body.append(link, ghost, card);
    card.querySelector('.sp-x').onclick = () => { close(); S.last = Date.now(); S.wait = 5 * 60000; };
    card.addEventListener('pointerenter', () => { S.hover = true; card.classList.add('held'); });
    card.addEventListener('pointerleave', () => { S.hover = false; card.classList.remove('held'); });
  }
  const center = r => [r.left + r.width / 2, r.top + r.height / 2];
  function curve(a, b){ const mx = (a[0] + b[0]) / 2; return `M${a[0].toFixed(1)},${a[1].toFixed(1)} C${mx.toFixed(1)},${a[1].toFixed(1)} ${mx.toFixed(1)},${b[1].toFixed(1)} ${b[0].toFixed(1)},${b[1].toFixed(1)}`; }
  function travel(dur, from, to, done){   // impulso di luce che corre lungo il filo (from/to = frazioni della lunghezza)
    cancelAnimationFrame(S.raf); const L = path.getTotalLength(), t0 = performance.now();
    if (reduce){ done && done(); return; }
    spark.style.opacity = 1;
    const step = now => { const k = Math.min(1, (now - t0) / dur), e = ease(k), p = path.getPointAtLength(L * (from + (to - from) * e));
      spark.setAttribute('cx', p.x); spark.setAttribute('cy', p.y); spark.style.opacity = k < .85 ? 1 : (1 - k) / .15;
      if (k < 1) S.raf = requestAnimationFrame(step); else { spark.style.opacity = 0; done && done(); } };
    S.raf = requestAnimationFrame(step);
  }
  function drawWire(a, b, grow){
    path.setAttribute('d', curve(a, b)); const L = path.getTotalLength(); path.style.strokeDasharray = L; dot.setAttribute('cx', b[0]); dot.setAttribute('cy', b[1]);
    if (grow && !reduce){ path.style.transition = 'none'; path.style.strokeDashoffset = L; void path.getBoundingClientRect(); path.style.transition = `stroke-dashoffset ${T.pulse}ms cubic-bezier(.65,0,.35,1)`; }
    path.style.strokeDashoffset = 0; link.classList.add('on');
  }
  function edgeTo(rect, pt){
    const [cx, cy] = center(rect), vx = pt[0] - cx, vy = pt[1] - cy, hw = rect.width / 2, hh = rect.height / 2;
    const k = Math.min(Math.abs(hw / (vx || 1e-6)), Math.abs(hh / (vy || 1e-6))); return [cx + vx * k, cy + vy * k];
  }
  function box(el, r){ el.style.left = r.left + 'px'; el.style.top = r.top + 'px'; el.style.width = r.width + 'px'; el.style.height = r.height + 'px'; }
  function open(kind){
    const src = $('#' + SRC[kind]), d = D.data;
    if (!src || !d || !src.offsetParent) return false;
    const el = SPOTV[kind](d); if (!el) return false;
    S.kind = kind; S.open = true; S.busy = true; body.innerHTML = ''; body.appendChild(el);
    card.querySelector('.sp-k').textContent = TITLE[kind];
    card.querySelectorAll('.sp-steps i').forEach((x, i) => x.classList.toggle('on', ORDER[i] === kind));
    const rx = $('#rx').getBoundingClientRect(), sr = src.getBoundingClientRect(), hc = $('#hudC').getBoundingClientRect();
    const anchor = [sr.right + 3, sr.top + Math.min(sr.height / 2, 60)]; S.anchor = anchor;
    const [rcx, rcy] = center(rx), vx = anchor[0] - rcx, vy = anchor[1] - rcy, l = Math.hypot(vx, vy) || 1, R = rx.width / 2 * .93, e0 = [rcx + vx / l * R, rcy + vy / l * R];
    // 1) impulso dal reattore al pannello, il filo resta
    drawWire(e0, anchor, true); travel(T.pulse, 0, 1, () => { src.classList.add('spot-src'); flash(SRC[kind]); });
    // 2) il contorno vola dal pannello al centro
    later(() => {
      const W = Math.round(Math.min(Math.max(rx.width * 1.1, 600), hc.width - 24, 780));
      card.style.width = W + 'px'; card.style.maxHeight = 'none'; card.hidden = false; card.className = 'sp-card measuring';
      for (const R of [4, 3, 2]){ if (card.offsetHeight <= innerHeight - 40) break; body.innerHTML = ''; body.appendChild(SPOTV[kind](D.data, R)); }   // non ci sta: meno righe
      const H = card.offsetHeight;
      const top = Math.max(8, Math.min(rcy - H / 2, innerHeight - H - 12)), left = Math.round(rcx - W / 2);
      card.style.left = left + 'px'; card.style.top = Math.round(top) + 'px'; card.className = 'sp-card shut';
      const target = { left, top:Math.round(top), width:W, height:Math.round(H) };
      document.body.classList.add('spot-on');
      ghost.hidden = false; ghost.className = 'sp-ghost'; ghost.style.transition = 'none'; box(ghost, sr); ghost.style.opacity = '.0'; void ghost.offsetWidth;
      ghost.style.transition = reduce ? 'none' : `left ${T.fly}ms cubic-bezier(.65,0,.35,1),top ${T.fly}ms cubic-bezier(.65,0,.35,1),width ${T.fly}ms cubic-bezier(.65,0,.35,1),height ${T.fly}ms cubic-bezier(.65,0,.35,1),opacity ${T.fly * .4}ms`;
      box(ghost, target); ghost.style.opacity = '1';
      drawWire(anchor, edgeTo(target, anchor), false);
      // 3) la scheda si apre dalla linea di mezzo, i contenuti entrano in cascata
      later(() => {
        card.className = 'sp-card opening'; void card.offsetWidth; card.className = 'sp-card in';
        later(() => { ghost.className = 'sp-ghost fade'; card.classList.add('run'); S.busy = false; hold(); later(() => { ghost.hidden = true; }, 400); }, T.open);
      }, T.fly);
    }, T.pulse - 120);
    return true;
  }
  function hold(){   // resta HOLD ms; ogni ~5 s un impulso dal pannello alla scheda e una riflessione sulla scheda
    clearTimeout(S.holdT); S.left = HOLD; S.t0 = Date.now(); let beat = 0;
    const bar = card.querySelector('.sp-prog i'); bar.style.transition = 'none'; bar.style.transform = 'scaleX(0)'; void bar.offsetWidth;
    const tickH = () => {
      if (!S.open) return;
      if (S.hover){ S.t0 = Date.now(); S.holdT = setTimeout(tickH, 250); return; }
      const dt = Date.now() - S.t0; S.left -= dt; S.t0 = Date.now(); beat += dt;
      bar.style.transition = 'transform .25s linear'; bar.style.transform = `scaleX(${Math.min(1, 1 - S.left / HOLD)})`;
      if (beat >= 5200 && !reduce){ beat = 0; travel(1100, 0, 1); card.classList.remove('shine'); void card.offsetWidth; card.classList.add('shine'); }
      if (S.left <= 0){ close(); return; }
      S.holdT = setTimeout(tickH, 250);
    };
    S.holdT = setTimeout(tickH, 250);
  }
  function close(){   // si richiude sulla linea di mezzo, il contorno torna nel pannello, il filo si ritira
    clearTimeout(S.holdT); S.steps.forEach(clearTimeout); S.steps = []; cancelAnimationFrame(S.raf); spark.style.opacity = 0;
    if (!S.open) return;
    S.open = false; S.busy = true; S.last = Date.now(); S.wait = GAP; S.i = (S.i + 1) % ORDER.length;
    const kind = S.kind, src = kind && $('#' + SRC[kind]);
    const finish = () => { link.classList.remove('on'); path.style.transition = 'none'; ghost.hidden = true; card.hidden = true; card.className = 'sp-card';
      if (src) src.classList.remove('spot-src'); S.kind = null; S.busy = false; };
    if (reduce || card.hidden){ document.body.classList.remove('spot-on'); finish(); return; }
    const cr = card.getBoundingClientRect();
    card.className = 'sp-card closing';
    later(() => {
      card.hidden = true;
      ghost.hidden = false; ghost.className = 'sp-ghost'; ghost.style.transition = 'none'; box(ghost, { left:cr.left, top:cr.top + cr.height / 2 - 1, width:cr.width, height:2 }); ghost.style.opacity = '1'; void ghost.offsetWidth;
      ghost.style.transition = `left ${T.back}ms cubic-bezier(.65,0,.35,1),top ${T.back}ms cubic-bezier(.65,0,.35,1),width ${T.back}ms cubic-bezier(.65,0,.35,1),height ${T.back}ms cubic-bezier(.65,0,.35,1),opacity ${T.back}ms ease-in`;
      if (src){ const sr = src.getBoundingClientRect(); box(ghost, sr); } ghost.style.opacity = '0';
      document.body.classList.remove('spot-on');
      // il filo si ritira verso il reattore con l'impulso che torna indietro
      later(() => { const L = path.getTotalLength(); travel(T.unwire, 1, 0); path.style.transition = `stroke-dashoffset ${T.unwire}ms cubic-bezier(.65,0,.35,1)`; path.style.strokeDashoffset = -L; }, T.back * .6);
      later(finish, T.back * .6 + T.unwire + 40);
    }, T.close);
  }
  function stop(){ if (S.open || S.busy) close(); }
  function activity(){ S.last = Date.now(); S.wait = Math.max(S.wait, IDLE); if (S.open) close(); }
  function alert(){ S.alertAt = Date.now(); if (S.open) close(); }
  function init(){
    build();
    addEventListener('keydown', e => { if (e.key === 'Escape' && S.open){ close(); } else activity(); }, true);
    addEventListener('pointerdown', e => { if (!card.contains(e.target)) activity(); }, true);
    addEventListener('wheel', e => { if (!card.contains(e.target)) activity(); }, { passive:true, capture:true });
    addEventListener('resize', () => { if (S.open) close(); });
    setInterval(() => {
      if (S.open){ if (!desk.matches || D.view !== 'hud' || QM.on() || !$('#fx').hidden || document.visibilityState !== 'visible') close(); return; }
      if (!S.busy && Date.now() - S.last >= S.wait && quiet()){ if (!open(ORDER[S.i])){ S.i = (S.i + 1) % ORDER.length; S.last = Date.now(); } }
    }, 1000);
  }
  return { init, stop, activity, alert, on:() => S.open, start:() => { if (!S.open && !S.busy) open(ORDER[S.i]); } };
})();
/* HUD-SPOT-v3 (09/12, «più user like, tono di conversazione quasi reale ma tecnica»; «i dettagli devono essere leggibili, non tagliati,
   più da rapporto e controllo veloce a occhio»): ogni scheda comincia con due o tre frasi con i numeri, poi righe con il nome intero,
   una barra per confrontare a colpo d'occhio e i numeri principali scritti per esteso. Se non ci sta, meno righe (mai testo tagliato). */
const ago_h = m => { if (m == null) return ''; if (m < 75) return `circa ${Math.max(5, Math.round(m / 5) * 5)} minuti`; const h = Math.round(m / 30) / 2;
  return h === 1.5 ? "circa un'ora e mezza" : h === 1 ? "circa un'ora" : `circa ${nf(h, h % 1 ? 1 : 0)} ore`; };
function sayBox(lines){ const p = mk('div', 'sp-say'); lines.filter(Boolean).forEach(t => p.appendChild(mk('p', '', t))); return p; }
function repRows(items, opt){   // righe da rapporto: nome intero, valore a destra, barra, dettaglio sotto
  const box = mk('div', 'rr-l'), mx = Math.max(1, ...items.map(x => opt.bar(x) || 0));
  items.forEach((x, i) => {
    const r = mk('div', 'rr' + (opt.cls ? ' ' + opt.cls(x) : '')); r.style.setProperty('--i', i);
    const h = mk('div', 'rr-h'), n = mk('span', 'rr-n'); if (opt.flag && opt.flag(x)) n.appendChild(mk('span', 'rr-f', opt.flag(x))); n.append(opt.name(x));
    const v = mk('b', 'rr-v ' + (opt.vcls ? opt.vcls(x) : ''), opt.value(x)); h.append(n, v);
    const bar = mk('div', 'rr-b'), fill = mk('i'); bar.appendChild(fill); const w = Math.max(1.5, (opt.bar(x) || 0) / mx * 100);
    requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = w + '%'; }));
    r.append(h, bar, mk('div', 'rr-m', opt.meta(x)));
    if (opt.title) r.title = opt.title(x);
    if (opt.ask && opt.ask(x)){ r.classList.add('ask'); r.tabIndex = 0; r.setAttribute('role', 'button'); const go = () => handleUser(opt.ask(x), [], { quick:false });
      r.onclick = go; r.onkeydown = e => { if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); go(); } }; }
    box.appendChild(r);
  });
  return box;
}
const flagOf = iso => { iso = iso === 'UK' ? 'GB' : iso; return /^[A-Z]{2}$/.test(iso || '') ? String.fromCodePoint(...[...iso].map(c => 0x1F1E6 + c.charCodeAt(0) - 65)) : ''; };
const SPOTV = {
  oggi(d, R = 5){
    const o = d.oggi || {}, hr = d.ore, det = d.oggi_det || {}, h = mk('div', 'sp-oggi');
    const costo = o.ricavo != null && o.margine != null ? o.ricavo - o.margine : null;
    let dif = null; if (hr){ const ie = hr.ieri.slice(0, hr.ora + 1).reduce((a, b) => a + b, 0); if (ie) dif = Math.round((o.sms - ie) * 100 / ie); }
    const az = det.aziende || det.clienti || [], pa = det.paesi || [];
    const topA = az.find(x => x.azienda !== 'altri' && x.cliente !== 'altri'), topP = pa.find(x => x.iso !== 'altri' && x.iso !== '?');
    const lines = [
      o.sms != null ? `Oggi sono partiti ${nf(o.sms)} SMS${dif == null ? '' : dif >= 0 ? `, il ${dif}% in più di ieri a quest'ora` : `, il ${-dif}% in meno di ieri a quest'ora`}${o.pct != null ? `, e ne è arrivato il ${nf(o.pct, 1)}%` : ''}${o.falliti ? ` (${nf(o.falliti)} non sono arrivati)` : ''}.` : '',
      o.ricavo != null ? `Abbiamo fatturato ${eur(o.ricavo)} e speso ${eur(costo)}: il margine è di ${eur(o.margine)}${o.ricavo ? `, il ${nf(o.margine * 100 / o.ricavo, 0)}% dei ricavi` : ''}.` : '',
      topA ? `Il cliente che manda di più è ${topA.azienda || topA.cliente} (${nf(topA.sms)} SMS)${topP ? `, e la destinazione principale è ${regionName(topP.iso === 'UK' ? 'GB' : topP.iso)} con ${nf(topP.sms)} SMS` : ''}.` : ''];
    h.appendChild(sayBox(lines));
    const k = mk('div', 'sp-kpi six');
    [['SMS partiti', nf(o.sms), dif == null ? '' : `${dif >= 0 ? '+' : ''}${dif}% su ieri`], ['Arrivati', o.pct != null ? nf(o.pct, 1) + '%' : '—', o.consegnati != null ? `${nf(o.consegnati)} SMS` : ''],
     ['Non arrivati', nf(o.falliti), ''], ['Ricavi', o.ricavo != null ? eur(o.ricavo) : '—', ''], ['Costi', costo != null ? eur(costo) : '—', ''],
     ['Margine', o.margine != null ? eur(o.margine) : '—', o.ricavo ? `${nf(o.margine * 100 / o.ricavo, 1)}% dei ricavi` : '']]
      .forEach(([l, v, sub], i) => { const c = mk('div', l === 'Margine' ? (o.margine >= 0 ? 'pos' : 'neg') : ''); c.style.setProperty('--i', i); c.append(mk('span', '', l)); const b = mk('b'); roll(b, v); c.appendChild(b); if (sub) c.appendChild(mk('small', '', sub)); k.appendChild(c); });
    h.appendChild(k);
    if (az.length || pa.length){
      const two = mk('div', 'sp-two');
      const colA = mk('div', 'sp-t'); colA.appendChild(mk('h4', '', 'Clienti di oggi'));
      colA.appendChild(repRows(az.slice(0, R), { name:x => x.azienda === 'altri' || x.cliente === 'altri' ? `altri ${x.n}` : (x.azienda || x.cliente), bar:x => x.sms,
        value:x => (x.margine >= 0 ? '+' : '') + eur(x.margine), vcls:x => x.margine >= 0 ? 'pos' : 'neg',
        meta:x => [`${nf(x.sms)} SMS`, x.pct != null ? `arrivati ${nf(x.pct, 1)}%` : '', `ricavi ${eur(x.ricavo)}`].filter(Boolean).join(' · '),
        cls:x => x.pct != null && x.pct < 70 ? 'low' : '',
        title:x => x.account ? `${x.nome || x.azienda} · account ${x.account.join(', ')} · costi ${eur(x.costo)}` : '',
        ask:x => x.azienda === 'altri' || x.cliente === 'altri' ? '' : `Com'è andato oggi ${x.azienda || x.cliente}?` }));
      const colP = mk('div', 'sp-t'); colP.appendChild(mk('h4', '', 'Dove sono andati'));
      colP.appendChild(repRows(pa.slice(0, R), { name:x => x.iso === 'altri' ? `altri ${x.n} paesi` : (regionName(x.iso === 'UK' ? 'GB' : x.iso) || x.iso), flag:x => flagOf(x.iso), bar:x => x.sms,
        value:x => `${nf(x.sms)} SMS`, meta:x => [x.pct != null ? `arrivati ${nf(x.pct, 1)}%` : '', `margine ${eur(x.margine)}`].filter(Boolean).join(' · '),
        cls:x => x.pct != null && x.pct < 70 ? 'low' : '', ask:x => x.iso === 'altri' ? '' : `Com'è andato oggi il traffico verso ${x.iso}?` }));
      two.append(colA, colP); h.appendChild(two);
    }
    return h;
  },
  flotta(d, R = 7){
    const t = d.telefoni || {}, r = d.rete || {}, h = mk('div', 'sp-flotta');
    const ops = (r.operatori || []).map(o => Object.assign({}, o, { tot:(o.tot || 0) - (o.ricezione || 0) })).filter(o => o.tot > 0);
    const sum = k => ops.reduce((a, o) => a + (o[k] || 0), 0), tot = sum('tot'), parts = [];
    if (sum('limite')) parts.push(`${nf(sum('limite'))} hanno finito il limite di oggi`); if (sum('test')) parts.push(`${nf(sum('test'))} stanno facendo il test`);
    if (sum('rete')) parts.push(`${nf(sum('rete'))} sono senza rete`); if (sum('pausa')) parts.push(`${nf(sum('pausa'))} sono ferme`);
    const best = ops.filter(o => o.op && o.op !== '?').sort((a, b) => (b.pronte || 0) - (a.pronte || 0))[0];
    h.appendChild(sayBox([
      t.online != null ? `Sono accesi ${nf(t.online)} telefoni${t.offline ? `, ${nf(t.offline)} si sono spenti da poco` : ''}.` : '',
      tot ? `Delle ${nf(tot)} SIM nei telefoni accesi, ${nf(sum('pronte'))} sono pronte a mandare${parts.length ? '; ' + parts.join(', ').replace(/, ([^,]*)$/, ' e $1') : ''}.` : '',
      best && best.pronte ? `Le più pronte sono le ${best.label}: ${nf(best.pronte)} su ${nf(best.tot)}.` : '']));
    const top = mk('div', 'sp-fltop');
    const don = $('#flDon').cloneNode(true); don.removeAttribute('id'); don.classList.add('big');
    const st = $('#flSt').cloneNode(true); st.removeAttribute('id'); top.append(don, st); h.appendChild(top);
    h.appendChild(mk('h4', '', 'Per operatore · un pallino per SIM'));
    h.appendChild(fleetOps(d, R)); return h;
  },
  paesi(d, R = 6){
    const r = d.rete || {}, all = r.paesi || [], h = mk('div', 'sp-paesi');
    const wait = all.reduce((a, p) => a + (p.coda || 0), 0), inq = all.filter(p => p.coda > 0).sort((a, b) => b.coda - a.coda), stop = inq.filter(p => !p.al_min);
    const nm = p => regionName(p.iso === 'UK' ? 'GB' : p.iso) || p.iso, top = inq[0];
    h.appendChild(sayBox(wait ? [
      `In coda ci sono ${nf(wait)} SMS verso ${inq.length} ${inq.length === 1 ? 'paese' : 'paesi'}. Con ${nf(r.sim_pronte)} SIM pronte possiamo mandarne ${nf(r.cap_min)} al minuto.`,
      top ? `${nm(top)} ne ha di più: ${nf(top.coda)}${top.eta_min ? `, e si svuota in ${ago_h(top.eta_min)}` : top.al_min ? '' : ', e adesso non parte niente'}.` : '',
      stop.length ? `${stop.map(nm).join(', ')} ${stop.length === 1 ? 'è fermo' : 'sono fermi'}: nessuna SIM sta mandando lì.` : ''] : [
      `Niente in coda. Con ${nf(r.sim_pronte)} SIM pronte possiamo mandare ${nf(r.cap_min)} SMS al minuto${r.cap_giorno ? `, circa ${nf(r.cap_giorno)} al giorno` : ''}.`]));
    const list = (inq.length ? inq : all).concat(inq.length ? all.filter(p => !p.coda) : []).slice(0, R);
    if (!list.length){ h.appendChild(mk('p', 'hempty', 'Nessun paese con traffico o coda.')); return h; }
    h.appendChild(repRows(list, { name:nm, flag:p => flagOf(p.iso), bar:p => p.coda, value:p => p.coda ? `${nf(p.coda)} in coda` : 'niente in coda',
      vcls:p => p.coda && !p.al_min ? 'neg' : '', cls:p => p.coda && !p.al_min ? 'stop' : p.eta_min > 120 ? 'slow' : '',
      meta:p => [`${nf(p.pronte)} SIM pronte`, p.al_min ? `${nf(p.al_min, 1)} al minuto` : (p.coda ? 'non parte niente' : ''), p.coda && p.eta_min ? `si svuota in ${ago_h(p.eta_min)}` : ''].filter(Boolean).join(' · '),
      ask:p => `Com'è la coda verso ${p.iso}?` }));
    return h;
  },
};
function render(d){
  D.data = d;
  try{ renderCorners(d); }catch(e){ console.warn('hud corners', e); }
  try{ renderVerdict(d); }catch(e){ console.warn('hud verdetto', e); }
  try{ renderOggi(d); }catch(e){ console.warn('hud oggi', e); }
  try{ renderWatch(d); }catch(e){ console.warn('hud watch', e); }
  try{ renderFleet(d); }catch(e){ console.warn('hud flotta', e); }
  try{ renderPaesi(d); }catch(e){ console.warn('hud paesi', e); }
  try{ renderTeam(d); }catch(e){ console.warn('hud team', e); }
  try{ renderFeed(d); }catch(e){ console.warn('hud feed', e); }
  try{ renderSys(d); }catch(e){ console.warn('hud sys', e); }
  try{ if (FX.kind) fxRender(true); }catch(e){ console.warn('hud primo piano', e); }
  RX.set(d);
  try{ QM.update(d); }catch(e){ console.warn('hud modalità coda', e); }
  requestAnimationFrame(fitFade);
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
  document.body.classList.add('hboot'); setTimeout(() => document.body.classList.remove('hboot'), 2600);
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
  store.set('hudView', D.view); if (D.view !== 'hud'){ clearFocus(); closeFx(); QM.leave(); }
  try{ RP.place(); }catch(e){}
  dispatchEvent(new Event('resize')); RX.run(); QM.run();
  if (D.view === 'hud'){ if (D.ok !== false) tick(); if (D.data) QM.update(D.data); }
  else { scrollLog(); try{ if (typeof planciaStale !== 'undefined' && planciaStale) planciaTick(); }catch(e){} }   // HUD-FLUID-v1
  schedule();
}

/* ---------- aggancio all'app (le funzioni di prima restano, la plancia ne riceve una copia) ---------- */
function hook(){
  const _addMsg = addMsg;
  addMsg = function(kind, text){
    if (kind === 'user') try{ RP.stick(); }catch(e){}
    try{ SPOT.activity(); }catch(e){}   // HUD-SPOT-v1: un messaggio ferma il giro dei dettagli
    const el = _addMsg.apply(this, arguments);
    try{
      if (kind === 'user'){ capQ(text); focusQuestion(text); }
      else if (/^bot/.test(kind) && !/\bdim\b/.test(kind)){ capType(text, /alert/.test(kind) ? 'alert' : ''); if (unlockedFocus) focusAnswer(text); }
      else if (kind === 'err') capType(text, 'alert');
    }catch(e){}
    return el;
  };
  const _setState = setState;
  setState = function(s){   // setState riscrive le classi del body: si rimette la vista
    _setState.apply(this, arguments);
    try{ document.body.classList.add(D.view === 'hud' ? 'v-hud' : 'v-chat'); if (FOC.on) document.body.classList.add('touring');
      if (QM.on()) document.body.classList.add('qmode'); if (FX.kind) document.body.classList.add('fx-open');
      capThinking(s === 'thinking'); RX.run(); if (s !== 'idle') SPOT.activity(); }catch(e){}
  };
  const _gw = gwAction;
  gwAction = async function(name){
    const d = await _gw.apply(this, arguments);
    try{ if (name === 'agente/chiedi' && d){ capTools(d.strumenti);
      const kinds = RX.fire(d.strumenti), PANEL = { countries:'hpPaesi', sims:'hpFleet', agents:'hpTeam', ring:'hpOggi' };
      kinds.forEach((k, i) => setTimeout(() => flash(PANEL[k]), 450 + i * 220));
      if (QM.on() && kinds.includes('countries')) setTimeout(QM.flash, 450);
      if (D.view === 'hud' && D.ok) setTimeout(tick, 1500); } }catch(e){}
    return d;
  };
  const _conf = addConfirm;
  addConfirm = function(){ const r = _conf.apply(this, arguments); try{ if (D.view === 'hud' && innerWidth < 1100) setView('chat'); else if (QM.on()) QM.snooze(QM.PAUSE); }catch(e){} return r; };   // EVELYN-QUEUE-v1: la scheda Esegui/No sta sotto il reattore nella vista intera
  const _scroll = scrollLog;
  scrollLog = function(){ try{ if (RP.hold()) return; }catch(e){} return _scroll.apply(this, arguments); };   // HUD-NOSCROLL-v1
  const _pulse = NN.pulse;
  NN.pulse = function(){ _pulse.apply(NN, arguments); try{ if (document.body.classList.contains('s-speaking')) RX.voice(.6); }catch(e){} };
  const _meter = meter;
  meter = function(l){ _meter.apply(this, arguments); try{ RX.voice(l); }catch(e){} };
}

/* ---------- EVELYN-FOCUS-v1: la plancia segue la conversazione ----------
   Dalla domanda (mentre Evelyn pensa) e dalla risposta (mentre la dice) si riconoscono gli argomenti — paesi, agenti, traffico,
   consegne, coda, telefoni e SIM, sistema — e la telecamera della lente li inquadra uno dopo l'altro nell'ordine in cui vengono
   nominati, al ritmo della voce; un riquadro li spiega con i numeri veri e il pannello corrispondente si illumina. Finita la
   risposta resta qualche secondo sull'ultimo, poi torna la vista intera. Un tocco sul reattore la riporta subito alla vista intera. */
const FOC = { timers:[], panel:null, on:false, holdT:null, ci:0 };
const regionName = (() => { try{ const dn = new Intl.DisplayNames(['it'], { type:'region' }); return iso => { try{ return dn.of(iso === 'UK' ? 'GB' : iso); }catch(e){ return iso; } }; }catch(e){ return iso => iso; } })();
const focusOn = () => store.get('hudFocus', true) !== false;
const ALIAS = { GB:['regno unito', 'inghilterra', 'gran bretagna', 'uk', 'inglesi?'], NL:['olanda', 'paesi bassi', 'olandes[ei]'], DE:['germania', 'tedesc[ahie]'],
  IE:['irlanda', 'irlandes[ei]'], IT:['italia', 'italian[aeio]'], BE:['belgio', 'belg[ae]'], CH:['svizzera', 'svizzer[aeio]'], FI:['finlandia'], NO:['norvegia'],
  AT:['austria'], FR:['francia'], ES:['spagna'], PT:['portogallo'], GR:['grecia'], BG:['bulgaria'], CZ:['repubblica ceca'], PL:['polonia'], SE:['svezia'], DK:['danimarca'] };
const T_RE = [
  [/consegn|delivr|percentual|\b\d+[,.]?\d*\s?%/i, 'arc'],
  [/sms al minuto|al minuto|ritmo|traffic|inviat|partit|velocit/i, 'ring'],
  [/\bcod[ae]\b|in attesa|trattenut|held/i, 'queue'],
  [/telefon|\bsim\b|esim|duck|chip/i, 'sims'],
  [/servizi|carico della macchina|postgres|\bcpu\b|disco|memoria|rilasci/i, 'system'],
  [/urgent|allarm|da guardare|problem/i, 'watch'],
];
const sceneOf = {
  ring(d){ const f = d.flusso && d.flusso.minuti || []; if (!f.length) return null;
    const last = f[f.length - 1], avg = f.reduce((s, m) => s + m.sent, 0) / f.length, peak = f.reduce((a, m) => m.sent > a.sent ? m : a, f[0]);
    return { target:'ring', z:1.7, panel:'hpSys', k:'Traffico, ultimi 60 minuti', big:`${nf(last.sent)} SMS/min`,
      lines:[`media ${nf(avg)} · picco ${nf(peak.sent)} alle ${hm(peak.ts)}`, last.fail >= .5 ? `${nf(last.fail, 1)} falliti al minuto · ${nf(last.sims)} SIM attive` : `${nf(last.sims)} SIM attive`] }; },
  arc(d){ const o = d.oggi || {}; if (o.pct == null) return null;
    return { target:'arc', z:1.8, panel:'hpOggi', k:'Consegne di oggi', big:`${nf(o.pct, 1)}%`, lines:[`${kf(o.consegnati)} consegnati su ${kf(o.sms)} SMS`, `${nf(o.falliti)} falliti · margine ${eur(o.margine)}`] }; },
  country(d, iso){ const p = (d.rete && d.rete.paesi || []).find(x => x.iso === iso || (iso === 'GB' && x.iso === 'UK')); if (!p) return null;
    const eta = p.eta_min ? (p.eta_min >= 90 ? `si svuota in ~${nf(p.eta_min / 60, 1)} h` : `si svuota in ~${Math.round(p.eta_min)} min`) : (p.coda && !p.al_min ? 'fermo: non parte niente' : '');
    return { target:'country:' + p.iso, z:2.1, panel:'hpPaesi', k:`${p.flag || ''} ${regionName(p.iso)}`.trim(), big:p.coda ? `${kf(p.coda)} in coda` : 'niente in coda',
      lines:[`${nf(p.pronte)} SIM pronte · ${p.al_min ? nf(p.al_min, 1) + ' al minuto' : 'nessun invio'}`, eta].filter(Boolean) }; },
  queue(d){ const ps = (d.rete && d.rete.paesi || []).filter(p => p.coda > 0).sort((a, b) => b.coda - a.coda); return ps.length ? sceneOf.country(d, ps[0].iso) : null; },
  agent(d, id){ const a = (d.squadra || []).find(x => x.id === id); if (!a) return null;
    return { target:'agent:' + a.id, z:2.3, panel:'hpTeam', k:`${a.nome} · ${a.ruolo || ''}`.replace(/ · $/, ''),
      big:a.lavora ? 'Al lavoro' : ({ ok:'Tutto bene', warn:'Da guardare', bad:'Problema' }[a.stato] || 'In attesa'), lines:[a.lavora ? a.lavora : (a.sintesi || 'In attesa del primo giro.')] }; },
  sims(d){ const f = d.flusso && d.flusso.minuti || [], l = f[f.length - 1] || {}, t = d.telefoni || {}, r = d.rete || {};
    return { target:'core', z:1, panel:'hpFleet', k:'Telefoni e SIM', big:`${nf(l.sims != null ? l.sims : r.sim_pronte)} SIM attive`,
      lines:[`${nf(t.online)} telefoni online · ${nf(t.offline)} spenti`, r.sim_tot ? `${nf(r.sim_pronte)} pronte su ${nf(r.sim_tot)}` : ''].filter(Boolean) }; },
  system(d){ const f = d.flusso && d.flusso.minuti || [], f1 = f[f.length - 1] || {}, sv = d.servizi || {}, giu = Object.entries(sv).filter(([, x]) => x !== 'active').map(([u]) => u);
    return { target:'core', z:1, panel:'hpSys', k:'Sistema', big:giu.length ? `${giu.length} ${giu.length === 1 ? 'servizio fermo' : 'servizi fermi'}` : 'Servizi attivi',
      lines:[f1.load != null ? `carico ${nf(f1.load, 1)} su ${nf(d.flusso.ncpu)} CPU · Postgres ${nf(f1.pg)} query` : '', giu.join(', ')].filter(Boolean), col:giu.length ? ST_RGB.bad : null }; },
  watch(d){ const g = d.guardare || []; if (!g.length) return null; const urg = g.filter(x => x.prio === 0);
    return { target:'core', z:1, panel:'hpWatch', k:urg.length ? 'Urgente' : 'Da guardare', big:`${g.length} ${g.length === 1 ? 'cosa' : 'cose'}`, lines:[(urg[0] || g[0]).testo], col:urg.length ? ST_RGB.bad : ST_RGB.warn }; },
};
/* argomenti nominati nel testo, in ordine di comparsa: [{pos, scene}] (al massimo 4, senza ripetere lo stesso dettaglio di fila) */
function topics(text, d){
  const t = ' ' + String(text || '').toLowerCase() + ' ', hits = [];
  if (!d) return [];
  for (const p of (d.rete && d.rete.paesi || [])){
    const iso = p.iso === 'UK' ? 'GB' : p.iso, esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const names = [esc(regionName(iso).toLowerCase()), ...(ALIAS[iso] || [])];   // gli alias sono già espressioni (inglesi?, olandes[ei])
    const re = new RegExp('(?:^|[^a-zà-ù])(' + names.join('|') + ')(?![a-zà-ù])', 'i');
    const m = re.exec(t); if (m) hits.push({ pos:m.index, key:'country:' + p.iso, scene:() => sceneOf.country(d, p.iso) });
  }
  for (const a of (d.squadra || [])){ const i = t.indexOf(a.nome.toLowerCase()); if (i >= 0) hits.push({ pos:i, key:'agent:' + a.id, scene:() => sceneOf.agent(d, a.id) }); }
  for (const [re, k] of T_RE){ const m = re.exec(t); if (m) hits.push({ pos:m.index, key:k, scene:() => sceneOf[k](d) }); }
  hits.sort((x, y) => x.pos - y.pos);
  const out = [];
  for (const h of hits){
    if (h.key === 'queue' && hits.some(x => x.key.startsWith('country:'))) continue;   // «coda» con un paese nominato: basta il paese
    const sc = h.scene(); if (!sc) continue;
    if (out.length && out[out.length - 1].sc.target === sc.target) continue;
    out.push({ pos:h.pos, sc }); if (out.length >= 5) break;
  }
  return out;
}
function scramble(node, text){
  if (reduce){ node.textContent = text; return; }
  const G = '0123456789ABCDEF#%/<>·', t0 = performance.now(), dur = 520;
  const step = now => { if (node.dataset.t !== text) return; const k = Math.min(1, (now - t0) / dur), n = Math.floor(text.length * k);
    node.textContent = text.slice(0, n) + [...text.slice(n)].map(ch => ch === ' ' ? ' ' : G[Math.floor(Math.random() * G.length)]).join('');
    if (k < 1) requestAnimationFrame(step); else node.textContent = text; };
  node.dataset.t = text; requestAnimationFrame(step);
}
function callout(sc){
  const el = $('#rxCall'); if (!el) return;
  if (!sc){ el.classList.remove('on'); setTimeout(() => { if (!el.classList.contains('on')) el.hidden = true; }, 260); return; }
  el.hidden = false; el.classList.remove('on'); void el.offsetWidth;
  el.style.setProperty('--cc', sc.col ? `rgb(${sc.col.join(',')})` : 'var(--cyan)');
  el.querySelector('.k').textContent = sc.k; el.querySelector('p').textContent = sc.lines.join('\n');
  scramble(el.querySelector('b'), sc.big);
  const rx = $('#rx'), card = el.querySelector('.rx-cc'), lead = el.querySelector('.rx-lead');   // linea dal riquadro al centro della lente
  requestAnimationFrame(() => { const top = card.getBoundingClientRect().top - rx.getBoundingClientRect().top; lead.style.height = Math.max(0, top - rx.clientHeight * .5 - 18) + 'px';
    el.classList.add('on'); });
}
function focusPanel(id){
  if (FOC.panel && $('#' + FOC.panel)) $('#' + FOC.panel).classList.remove('focus');
  if (id && TABBED[id] && innerWidth >= 1100){ FOC.panel = null; flash(id); return; }   // HUD-RP-v1: la scheda si accende, la conversazione resta
  FOC.panel = id || null;
  if (id && $('#' + id)){ $('#' + id).classList.add('focus'); flash(id); }
}
function showScene(sc){
  if (!sc || D.view !== 'hud') return;
  FOC.on = true; document.body.classList.add('touring');
  RX.focus({ target:sc.target, z:sc.z }); callout(sc); focusPanel(sc.panel);
}
function clearFocus(){
  FOC.timers.forEach(clearTimeout); FOC.timers = []; clearTimeout(FOC.holdT);
  if (!FOC.on) return;
  FOC.on = false; document.body.classList.remove('touring'); RX.focus(null); callout(null); focusPanel(null);
}
/* la domanda: mentre Evelyn pensa si inquadra subito il primo argomento */
function focusQuestion(text){
  if (!focusOn() || D.view !== 'hud' || !D.data) return;
  const pick = fxPick(text, D.data);
  if (pick && pick.kind === 'coda' && QM.take(pick.hint)){ QM.keep(60000); return; }    // EVELYN-QUEUE-v1: da PC la coda va in modalità coda (chiude da sola se non arriva risposta)
  if (pick && openFx(pick.kind, pick.hint)) return;   // EVELYN-FX-v1: primo piano su quello che si chiede
  FOC.timers.forEach(clearTimeout); FOC.timers = []; clearTimeout(FOC.holdT);
  const tp = topics(text, D.data); if (tp.length){ showScene(tp[0].sc); FOC.holdT = setTimeout(clearFocus, 30000); }   // senza risposta: vista intera dopo 30 s
}
/* la risposta: gli argomenti uno dopo l'altro al ritmo della voce (o della scrittura se la voce è spenta) */
function focusAnswer(text){
  if (!focusOn() || D.view !== 'hud' || !D.data) return;
  if (!$('#fx').hidden){ fxAutoClose(Math.min(90000, 25000 + String(text).length * 90)); return; }   // il primo piano resta: si chiude da solo più tardi
  const pick = fxPick(text, D.data), hold = Math.min(90000, 25000 + String(text).length * 90);
  const paesi = fxPick.hints.filter(h => h.kind === 'coda').sort((x, y) => x.pos - y.pos).map(h => ({ pos:h.pos, iso:h.hint }));
  if ((QM.on() && (!pick || pick.kind === 'coda' || paesi.length)) || (pick && pick.kind === 'coda' && QM.take(null))){   // EVELYN-QUEUE-v1
    if (paesi.length) QM.tour(paesi, text); QM.keep(hold); return; }
  QM.keep(6000);                                                                            // a richiesta e la risposta parla d'altro: si chiude presto
  if (pick && openFx(pick.kind, pick.hint)){ fxAutoClose(hold); return; }
  const tp = topics(text, D.data);
  FOC.timers.forEach(clearTimeout); FOC.timers = []; clearTimeout(FOC.holdT);
  if (!tp.length){ if (FOC.on) FOC.holdT = setTimeout(clearFocus, 6000); return; }
  const len = Math.max(1, String(text).length), voice = settings.speak && !(tts && tts.mutedTurn);
  const total = voice ? len / (13.5 * (settings.rate || 1)) * 1000 : Math.min(9000, 2400 + len * 25);
  tp.forEach((b, i) => { const at = i === 0 ? 0 : Math.max(i * 2200, b.pos / len * total); FOC.timers.push(setTimeout(() => showScene(b.sc), at)); });
  const lastAt = tp.length > 1 ? Math.max((tp.length - 1) * 2200, tp[tp.length - 1].pos / len * total) : 0;
  FOC.holdT = setTimeout(clearFocus, Math.max(total, lastAt + 3000) + 3500);
}
function focusSetting(){   // interruttore nelle impostazioni, accanto alla plancia
  const near = $('#sPlancia'); if (!near || $('#sHudFocus')) return;
  const lab = mk('label', 'check'); const inp = mk('input'); inp.type = 'checkbox'; inp.id = 'sHudFocus'; inp.checked = focusOn();
  lab.append(inp, ' La plancia inquadra quello di cui parla Evelyn');
  inp.onchange = () => { store.set('hudFocus', inp.checked); if (!inp.checked) clearFocus(); };
  near.closest('label').after(lab);
  const lq = mk('label', 'check'), iq = mk('input'); iq.type = 'checkbox'; iq.id = 'sHudQueue'; iq.checked = store.get('hudQueue', true) !== false;   // EVELYN-QUEUE-v1
  lq.append(iq, ' Da PC, con la coda su più paesi la plancia mette in primo piano i paesi in coda');
  iq.onchange = () => { store.set('hudQueue', iq.checked); if (!iq.checked) QM.leave(); else if (D.data) QM.update(D.data); };
  lab.after(lq);
  const ls = mk('label', 'check'), is_ = mk('input'); is_.type = 'checkbox'; is_.id = 'sHudSpot'; is_.checked = store.get('hudSpot', true) !== false;   // HUD-SPOT-v1
  ls.append(is_, ' Da PC, quando non succede niente, la plancia porta al centro a turno oggi, flotta e paesi');
  is_.onchange = () => { store.set('hudSpot', is_.checked); if (!is_.checked) SPOT.stop(); };
  lq.after(ls);
}

/* ---------- EVELYN-FX-v1: primo piano su quello che si chiede ----------
   Richiesta dell'utente (02/12): «deve essere tutto su una schermata; se chiedo la coda deve chiudere tutte le altre e focalizzarsi,
   ingrandirsi con lo sfondo dietro, solo su quello che ho chiesto: es. coda → pannello con bandiere, paese e % o SMS in coda».
   Dalla domanda (o dalla risposta, se la domanda non basta) si sceglie una vista — coda, oggi, traffico, squadra, telefoni,
   sistema, da guardare, attività — che si apre sopra la plancia sfocata e scurita; i sottotitoli di Evelyn si spostano dentro.
   Si apre anche toccando gli angoli del reattore e il verdetto; si chiude toccando fuori, con la X o con Esc. */
const FX = { kind:null, hint:null, home:null, autoT:null };
const FX_TITLE = { coda:'Coda per paese', oggi:'Oggi', traffico:'Traffico', squadra:'Squadra', telefoni:'Telefoni e SIM', sistema:'Sistema',
  guardare:'Da guardare', attivita:'Attività' };
const FX_RE = [   // dalla parola alla vista (la prima che compare nel testo vince)
  [/\bcod[ae]\b|in attesa|trattenut|smaltisc|capacit/i, 'coda'],
  [/telefon|\bsim\b|esim|duck|chip|offline|online/i, 'telefoni'],
  [/squadra|agent[ei]|mission/i, 'squadra'],
  [/al minuto|ritmo|traffic|velocit|partono|inviat/i, 'traffico'],
  [/oggi|consegn|margin|ricav|incass|ieri/i, 'oggi'],
  [/servizi|server|carico|postgres|\bcpu\b|disco|memoria|sistema/i, 'sistema'],
  [/situazion|guardar|allarm|problem|urgent|tutto (ok|bene|a posto)/i, 'guardare'],
  [/attivit|successo|novit/i, 'attivita'],
];
/* {kind, hint} dal testo: un paese nominato → coda con quel paese, un agente → squadra con quell'agente, poi le parole chiave */
function fxPick(text, d){
  const t = ' ' + String(text || '').toLowerCase() + ' ';
  if (!d) return null;
  let best = null;
  fxPick.hints = [];
  const take = (pos, kind, hint) => { if (pos < 0) return; if (hint) fxPick.hints.push({ pos, kind, hint }); if (!best || pos < best.pos) best = { pos, kind, hint }; };
  for (const p of (d.rete && d.rete.paesi || [])){
    const iso = p.iso === 'UK' ? 'GB' : p.iso, esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp('(?:^|[^a-zà-ù])(' + [esc(regionName(iso).toLowerCase()), ...(ALIAS[iso] || [])].join('|') + ')(?![a-zà-ù])', 'i');
    const m = re.exec(t); if (m) take(m.index, 'coda', p.iso);
  }
  for (const a of (d.squadra || [])) take(t.indexOf(a.nome.toLowerCase()), 'squadra', a.id);
  for (const [re, k] of FX_RE){ const m = re.exec(t); if (m) take(m.index, k, null); }
  if (best && !best.hint){   // la vista dalla prima parola, l'evidenza da un paese o un agente nominati in qualunque punto
    const c = best.kind === 'coda' || best.kind === 'telefoni' ? 'coda' : best.kind === 'squadra' ? 'squadra' : null;
    const any = c && fxPick.hints.filter(h => h.kind === c).sort((a, b) => a.pos - b.pos)[0];
    if (any) best.hint = any.hint;
  }
  return best;
}
fxPick.hints = [];
const fxEta = m => m ? (m >= 90 ? `~${nf(m / 60, 1)} h` : `~${Math.round(m)} min`) : '';
const FXV = {
  coda(d, hint){
    const ps = (d.rete && d.rete.paesi || []).filter(p => p.coda > 0).sort((a, b) => b.coda - a.coda), tot = ps.reduce((x, p) => x + p.coda, 0) || 1, r = d.rete || {};
    const h = mk('div', 'fx-coda');
    h.appendChild(fxHead(`${kf(tot)} SMS in coda`, [`${ps.length} ${ps.length === 1 ? 'paese' : 'paesi'}`, r.cap_min ? `capacità ${nf(r.cap_min)}/min` : '', r.sim_tot ? `${nf(r.sim_pronte)} SIM pronte su ${nf(r.sim_tot)}` : ''].filter(Boolean).join(' · ')));
    if (!ps.length){ h.appendChild(mk('p', 'fx-empty', 'Niente in coda adesso.')); return h; }
    const list = mk('div', 'fx-rows');
    ps.slice(0, 10).forEach((p, i) => {
      const pc = p.coda * 100 / tot, row = mk('div', 'fx-row' + (hint && (p.iso === hint || (hint === 'GB' && p.iso === 'UK')) ? ' hit' : '') + (p.coda && !p.al_min ? ' stop' : p.eta_min > 120 ? ' slow' : ''));
      row.style.setProperty('--i', i);
      row.innerHTML = `<span class="fx-flag"></span><span class="fx-name"><b></b><small></small></span><span class="fx-num"><b></b><small></small></span>
        <span class="fx-bar"><i></i></span><span class="fx-meta"></span>`;
      row.querySelector('.fx-flag').textContent = p.flag || p.iso;
      row.querySelector('.fx-name b').textContent = regionName(p.iso === 'UK' ? 'GB' : p.iso); row.querySelector('.fx-name small').textContent = p.iso;
      roll(row.querySelector('.fx-num b'), kf(p.coda)); row.querySelector('.fx-num small').textContent = nf(pc, pc < 10 ? 1 : 0) + '%';
      row.querySelector('.fx-meta').textContent = [`${nf(p.pronte)} SIM pronte`, p.al_min ? `${nf(p.al_min, 1)}/min` : 'fermo', fxEta(p.eta_min)].filter(Boolean).join(' · ');
      const bar = row.querySelector('.fx-bar i'); requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = Math.max(1.5, pc) + '%'; }));
      row.onclick = () => handleUser(`Com'è la coda verso ${p.iso}?`, [], { quick:true });
      list.appendChild(row);
    });
    h.appendChild(list); return h;
  },
  oggi(d){
    const o = d.oggi || {}, h = mk('div', 'fx-oggi'), hr = d.ore;
    let vs = ''; if (hr){ const ie = hr.ieri.slice(0, hr.ora + 1).reduce((a, b) => a + b, 0); if (ie) vs = `${o.sms >= ie ? '+' : ''}${Math.round((o.sms - ie) * 100 / ie)}% su ieri a quest'ora`; }
    h.appendChild(fxHead(`${kf(o.sms)} SMS oggi`, vs));
    h.appendChild(fxBig([['Consegnati', o.pct != null ? nf(o.pct, 1) + '%' : '—', `${kf(o.consegnati)} SMS`], ['Falliti', nf(o.falliti), ''], ['Margine', eur(o.margine), `ricavo ${eur(o.ricavo)}`]]));
    if (hr){ const box = mk('div', 'fx-hrs'), mx = Math.max(1, ...hr.oggi, ...hr.ieri);
      for (let i = 0; i < 24; i++){ const b = mk('i', i === hr.ora ? 'now' : i > hr.ora ? 'fut' : ''); const y = mk('span', 'y'), t = mk('span', 't'); b.append(y, t); b.style.setProperty('--i', i);
        b.title = `${String(i).padStart(2, '0')}:00 · oggi ${nf(hr.oggi[i])} · ieri ${nf(hr.ieri[i])}`;
        requestAnimationFrame(() => requestAnimationFrame(() => { y.style.height = (hr.ieri[i] / mx * 100) + '%'; t.style.height = (hr.oggi[i] / mx * 100) + '%'; })); box.appendChild(b); }
      h.appendChild(box); h.appendChild(mk('div', 'fx-axis', '00 · 06 · 12 · 18 · 24 UTC — chiaro oggi, scuro ieri')); }
    return h;
  },
  traffico(d){
    const f = d.flusso, h = mk('div', 'fx-traffico');
    if (!f){ h.appendChild(mk('p', 'fx-empty', 'Telemetria del traffico non disponibile.')); return h; }
    const m = f.minuti, last = m[m.length - 1], avg = m.reduce((a, x) => a + x.sent, 0) / m.length, peak = m.reduce((a, x) => x.sent > a.sent ? x : a, m[0]);
    h.appendChild(fxHead(`${nf(last.sent)} SMS al minuto`, `media ${nf(avg)} · picco ${nf(peak.sent)} alle ${hm(peak.ts)} · ultimi 60 minuti`));
    const cv = mk('canvas', 'fx-spark'); h.appendChild(cv); requestAnimationFrame(() => spark(cv, m.map(x => x.sent), accent()));
    h.appendChild(fxBig([['Falliti', nf(last.fail, 1) + '/min', ''], ['SIM attive', nf(last.sims), ''], ['In coda', kf(last.held), '']]));
    return h;
  },
  squadra(d, hint){
    const h = mk('div', 'fx-squadra'), sq = d.squadra || [], lav = sq.filter(a => a.lavora).length;
    h.appendChild(fxHead(`${sq.length} agenti`, lav ? `${lav} al lavoro su una missione` : 'nessuna missione in corso'));
    const list = mk('div', 'fx-rows');
    sq.forEach((a, i) => { const r = mk('div', 'fx-ag ' + (a.stato || 'idle') + (a.lavora ? ' run' : '') + (hint === a.id ? ' hit' : '')); r.style.setProperty('--i', i);
      r.innerHTML = '<span class="av"></span><span class="tx"><b></b><small></small><span class="sy"></span><span class="ms"></span></span>';
      r.querySelector('.av').textContent = a.nome.charAt(0); r.querySelector('b').textContent = a.nome; r.querySelector('small').textContent = (a.ruolo || '') + (a.ts ? ' · ' + ago(a.ts) : '');
      r.querySelector('.sy').textContent = a.sintesi || 'In attesa del primo giro.'; r.querySelector('.ms').textContent = a.lavora ? 'Al lavoro: ' + a.lavora : (a.prossima ? 'In coda: ' + a.prossima : '');
      r.onclick = () => handleUser(`Cosa dice ${a.nome}?`, [], { quick:false }); list.appendChild(r); });
    h.appendChild(list); return h;
  },
  telefoni(d){
    const h = mk('div', 'fx-telefoni'), t = d.telefoni || {}, r = d.rete || {}, f = d.flusso && d.flusso.minuti || [], l = f[f.length - 1] || {};
    h.appendChild(fxHead(`${nf(t.online)} telefoni online`, `${nf(t.offline)} spenti negli ultimi 3 giorni`));
    h.appendChild(fxBig([['SIM che mandano', nf(l.sims), 'negli ultimi 5 minuti'], ['SIM pronte', nf(r.sim_pronte), r.sim_tot ? `su ${nf(r.sim_tot)}` : ''], ['Capacità', r.cap_min ? nf(r.cap_min) + '/min' : '—', '']]));
    const ps = (r.paesi || []).filter(p => p.pronte).sort((a, b) => b.pronte - a.pronte).slice(0, 8);
    if (ps.length){ const list = mk('div', 'fx-chips'); ps.forEach((p, i) => { const c = mk('span'); c.style.setProperty('--i', i); c.textContent = `${p.flag || ''} ${p.iso} · ${nf(p.pronte)} SIM`; list.appendChild(c); }); h.appendChild(list); }
    return h;
  },
  sistema(d){
    const h = mk('div', 'fx-sistema'), sv = d.servizi || {}, giu = Object.entries(sv).filter(([, x]) => x !== 'active');
    h.appendChild(fxHead(giu.length ? `${giu.length} ${giu.length === 1 ? 'servizio fermo' : 'servizi fermi'}` : 'Servizi attivi', d.flusso ? 'ultimi 60 minuti' : ''));
    if (d.flusso){ const g = mk('div', 'fx-sys'); const m = d.flusso.minuti, last = m[m.length - 1] || {};
      SYS.forEach(([k, lab, fmt, col], i) => { const c = mk('div', 'sp'); c.style.setProperty('--i', i); const hd = mk('header'); hd.append(mk('span', '', lab), mk('b', '', last[k] == null ? '—' : fmt(last[k])));
        const cv = mk('canvas'); c.append(hd, cv); g.appendChild(c); requestAnimationFrame(() => spark(cv, m.map(x => x[k]), col === 'accent' ? accent() : col, k === 'load' ? { line:d.flusso.ncpu, max:d.flusso.ncpu * 1.1 } : {})); });
      h.appendChild(g); }
    const svc = mk('div', 'svc'); Object.entries(sv).forEach(([u, x]) => { const e = mk('span', x === 'active' ? '' : 'down'); e.append(mk('i'), u + (x === 'active' ? '' : ` (${x})`)); svc.appendChild(e); }); h.appendChild(svc);
    return h;
  },
  guardare(d){
    const h = mk('div', 'fx-guardare'), g = d.guardare || [];
    h.appendChild(fxHead(g.length ? `${g.length} ${g.length === 1 ? 'cosa' : 'cose'} da guardare` : 'Tutto in ordine', ''));
    const ul = mk('ul', 'wl'); if (!g.length){ const li = mk('li', 'none'); li.textContent = '✓ Niente da guardare adesso'; ul.appendChild(li); }
    g.forEach((v, i) => { const li = mk('li', 'p' + v.prio); li.style.setProperty('--i', i); li.append(mk('i'), mk('span', '', v.testo)); li.onclick = () => handleUser(`Spiegami: ${v.testo}`, [], { quick:false }); ul.appendChild(li); });
    h.appendChild(ul); return h;
  },
  attivita(d){
    const h = mk('div', 'fx-attivita'), ev = (d.attivita || []).slice(0, 14);
    h.appendChild(fxHead('Ultime 6 ore', `${ev.length} eventi`));
    const ul = mk('ul', 'fd'); ev.forEach((x, i) => { const li = mk('li', x.livello || 'info'); li.style.setProperty('--i', i); li.append(mk('time', '', hm(x.ts)), mk('span', 'dt'));
      const tx = mk('span', 'tx'); tx.append(mk('b', '', x.chi), x.testo); li.appendChild(tx); ul.appendChild(li); });
    h.appendChild(ul); return h;
  },
};
function fxHead(big, sub){ const h = mk('div', 'fx-head'); const b = mk('b'); if (FX.calm) b.textContent = big; else scramble(b, big); h.appendChild(b); if (sub) h.appendChild(mk('small', '', sub)); return h; }
function fxBig(items){ const g = mk('div', 'fx-big'); items.forEach(([lab, val, sub], i) => { const c = mk('div'); c.style.setProperty('--i', i); c.append(mk('span', '', lab)); const b = mk('b'); roll(b, val); c.appendChild(b); if (sub) c.appendChild(mk('small', '', sub)); g.appendChild(c); }); return g; }
function fxRender(refresh){
  const el = $('#fx'); if (!el || !FX.kind || !D.data) return;
  el.querySelector('.fx-title').textContent = FX_TITLE[FX.kind] || '';
  const body = el.querySelector('.fx-body'), keep = body.scrollTop;
  FX.calm = !!refresh; body.classList.toggle('calm', !!refresh);   // aggiornamento dei dati: valori nuovi senza rifare le entrate
  body.innerHTML = ''; body.appendChild(FXV[FX.kind](D.data, FX.hint)); body.scrollTop = keep; FX.calm = false;
  const hit = body.querySelector('.hit'); if (hit && !FX.scrolled){ FX.scrolled = true; hit.scrollIntoView({ block:'nearest' }); }
}
function openFx(kind, hint){
  if (!FXV[kind] || D.view !== 'hud' || !D.data) return false;
  const el = $('#fx'), same = FX.kind === kind && FX.hint === hint && !el.hidden;
  FX.kind = kind; FX.hint = hint || null; FX.scrolled = false; clearTimeout(FX.autoT);
  if (!same) fxRender();
  if (el.hidden){
    clearFocus();                                                      // niente lente dietro: tutto il resto si spegne
    const cap = $('#cap'); FX.home = cap.parentElement; el.querySelector('.fx-say').appendChild(cap);   // i sottotitoli dentro il pannello
    el.hidden = false; void el.offsetWidth; document.body.classList.add('fx-open'); el.classList.add('on');
  } else if (!same){ const c = el.querySelector('.fx-card'); c.classList.remove('swap'); void c.offsetWidth; c.classList.add('swap'); }
  return true;
}
function closeFx(){
  const el = $('#fx'); if (!el || el.hidden) return;
  clearTimeout(FX.autoT); el.classList.remove('on'); document.body.classList.remove('fx-open');
  const cap = $('#cap'); if (FX.home && cap.parentElement !== FX.home) FX.home.insertBefore(cap, FX.home.querySelector('.hp') || null);
  FX.kind = null; FX.hint = null;
  setTimeout(() => { if (!el.classList.contains('on')) el.hidden = true; }, reduce ? 0 : 220);
}
function fxAutoClose(ms){ clearTimeout(FX.autoT); FX.autoT = setTimeout(closeFx, ms); }
function buildFx(){
  const el = mk('div', 'fx'); el.id = 'fx'; el.hidden = true;
  el.innerHTML = `<div class="fx-back"></div><section class="fx-card" role="dialog" aria-modal="false" aria-label="Primo piano">
    <header class="fx-top"><span class="fx-title"></span><button type="button" class="fx-x" aria-label="Chiudi">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
    <div class="fx-body"></div><div class="fx-say"></div></section>`;
  document.body.appendChild(el);
  el.querySelector('.fx-back').onclick = closeFx; el.querySelector('.fx-x').onclick = closeFx;
  el.querySelector('.fx-card').addEventListener('pointerdown', () => clearTimeout(FX.autoT), { passive:true });
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('#fx').hidden) closeFx(); else if (QM.on()){ const a = document.activeElement; if (!a || a === document.body || $('#hudC').contains(a)) QM.dismiss(); } });
  const corner = (sel, kind) => { const c = document.querySelector(sel); if (!c) return; c.classList.add('tap'); c.setAttribute('role', 'button'); c.tabIndex = 0;
    const go = () => (kind === 'coda' && QM.take(null)) || openFx(kind);
    c.onclick = go; c.onkeydown = e => { if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); go(); } }; };
  corner('.rx-c.tl', 'traffico'); corner('.rx-c.tr', 'sistema'); corner('.rx-c.bl', 'coda'); corner('.rx-c.br', 'telefoni');
}

/* ---------- EVELYN-QUEUE-v1 (08/12): da PC, con la coda su più paesi la plancia passa in «modalità coda» ----------
   Richiesta dell'utente: «ora che c'è coda su diverse cose sarebbe carino che la schermata principale abbia in focus solo le code»;
   disposizione scelta: «Bersagli in orbita». Ogni paese con coda è un bersaglio agganciato attorno al reattore: SMS in coda, quota
   del totale (arco), ritmo, tempo per svuotarsi e messaggio più vecchio; l'anello tratteggiato gira alla velocità vera degli invii
   (fermo e rosso se non parte niente) e dal reattore parte un punto di luce per ogni SMS inviato verso quel paese. Le colonne
   laterali arretrano ai bordi, spente, e si riaccendono al passaggio del mouse. Entra da sola con almeno 2 paesi sopra 300 SMS,
   esce quando ne restano meno di 2 sopra 150; «Vista intera» la chiude per 20 minuti (rientra prima se la coda sparisce e torna);
   chiedendo la coda a Evelyn si apre anche con un paese solo. Solo da 1100 px in su: sul telefono resta il primo piano (FX). */
const QM = (() => {
  const MIN = 300, KEEP = 150, MAXT = 6, SNOOZE = 20 * 60e3, PAUSE = 5 * 60e3, CAP = 62, DMIN = 84;
  const desk = matchMedia('(min-width:1100px)');
  const S = { on:false, manual:false, auto:false, armed:true, snooze:0, closeT:null, hitT:null, tour:[], els:new Map(), geo:new Map(),
    rows:[], sub:[], t0:0, raf:0, last:0, parts:[], ticks:[], W:0, H:0, cx:0, cy:0, rr:0, rate:0 };
  const SPR = new Map();
  let layer, head, cv, ctx, live;
  const enabled = () => store.get('hudQueue', true) !== false;
  const rowsOf = d => (d && d.rete && d.rete.paesi || []).filter(p => p.coda > 0).sort((a, b) => b.coda - a.coda);
  const iso2 = iso => iso === 'UK' ? 'GB' : iso;
  const hmin = m => { m = Math.max(1, Math.round(m)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
  const isStop = p => p.coda > 0 && p.al_min === 0;                       // fermo davvero: ritmo misurato zero (null = non si sa)
  const known = p => p.al_min != null && isFinite(p.al_min);
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  function sprite(c){
    const k = c.join(','); let s = SPR.get(k); if (s) return s;
    s = document.createElement('canvas'); s.width = s.height = 48; const x = s.getContext('2d'), g = x.createRadialGradient(24, 24, 0, 24, 24, 24);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, `rgba(${k},.95)`); g.addColorStop(.45, `rgba(${k},.28)`); g.addColorStop(1, `rgba(${k},0)`);
    x.fillStyle = g; x.fillRect(0, 0, 48, 48); SPR.set(k, s); return s;
  }
  const glow = (c, x, y, r, a = 1) => { ctx.globalAlpha = a; ctx.drawImage(sprite(c), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; };

  function init(){
    layer = $('#qm'); head = $('#qmHead'); cv = $('#qmfx'); if (!layer) return;
    ctx = cv.getContext('2d');
    live = mk('div', 'qm-live'); live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite'); document.body.appendChild(live);
    $('#qmX').onclick = dismiss;
    const ro = new ResizeObserver(() => { if (S.on) layout(); }); ro.observe($('#hudC')); ro.observe($('#rx')); ro.observe($('#verdict'));
    desk.addEventListener('change', () => update(D.data));
    document.addEventListener('visibilitychange', run);
  }
  /* chiamata a ogni aggiornamento della telemetria (render) */
  function update(d){
    if (!layer || !d) return;
    const rows = rowsOf(d), can = desk.matches && D.view === 'hud' && enabled(), snoozed = Date.now() < S.snooze;
    const over = th => rows.filter(p => p.coda >= th).length;
    S.auto = can && over(S.on && !S.manual ? KEEP : MIN) >= 2;
    if (over(KEEP) < 2) S.armed = true;                                    // la coda è davvero scesa: la prossima rientra da sola anche dopo «Vista intera»
    if (!can || !rows.length){ leave(); return; }
    if (!S.on && S.auto && (S.armed || !snoozed)){ S.manual = false; enter(); }
    else if (S.on && !S.auto && !S.manual){ leave(); return; }
    if (S.on){ if (S.auto && !snoozed) S.manual = false; paint(rows); }
  }
  /* chiesta la coda (domanda, angolo «In coda»): si apre anche con un paese solo; durante la pausa di «Vista intera» resta «a richiesta» */
  function take(hint){
    if (!layer || !desk.matches || D.view !== 'hud' || !enabled() || !D.data) return false;
    const rows = rowsOf(D.data); if (!rows.length) return false;
    clearTimeout(S.closeT);
    if (!S.on){ S.manual = !S.auto || Date.now() < S.snooze; enter(); paint(rows); }
    if (hint) hit(hint);
    return true;
  }
  function keep(ms){ clearTimeout(S.closeT); if (S.manual) S.closeT = setTimeout(() => { if (S.manual) leave(); }, ms); }
  function snooze(ms){ S.snooze = Date.now() + ms; S.armed = false; leave(); }
  function dismiss(){ snooze(SNOOZE); }

  function enter(){
    if (S.on) return;
    S.on = true; S.t0 = performance.now(); S.parts = []; S.ticks = [];
    clearFocus();                                                          // la lente torna intera
    const rx = $('#rx'), w0 = rx.getBoundingClientRect().width;
    head.hidden = false; layer.hidden = false; layer.classList.remove('out'); head.classList.remove('out');
    document.body.classList.add('qmode'); RX.queueMode(true);
    const w1 = rx.getBoundingClientRect().width;
    if (!reduce && w0 && w1){ rx.style.setProperty('--qz', (w0 / w1).toFixed(3)); rx.classList.remove('qm-in'); void rx.offsetWidth; rx.classList.add('qm-in');
      setTimeout(() => rx.classList.remove('qm-in'), 900); }
    S.announce = true;
    run();
  }
  function leave(){
    if (!S.on) return;
    S.on = false; S.manual = false; clearTimeout(S.closeT); clearTimeout(S.hitT); S.tour.forEach(clearTimeout); S.tour = [];
    const done = () => { if (S.on) return; document.body.classList.remove('qmode'); RX.queueMode(false); head.hidden = true; layer.hidden = true;
      S.els.forEach(e => e.remove()); S.els.clear(); S.geo.clear(); S.parts = []; S.ticks = []; run(); dispatchEvent(new Event('resize')); };
    if (reduce){ done(); return; }
    layer.classList.add('out'); head.classList.add('out'); setTimeout(done, 260);    // uscita più rapida dell'entrata
  }

  function target(p){
    const b = mk('button', 'qt new'); b.type = 'button'; b.dataset.iso = p.iso;
    b.innerHTML = `<span class="qt-r"><svg viewBox="0 0 100 100" aria-hidden="true">
        <circle class="qt-tk" cx="50" cy="50" r="47.5" pathLength="100"/><circle class="qt-tr" cx="50" cy="50" r="42"/>
        <circle class="qt-sh" cx="50" cy="50" r="42" pathLength="100"/><g class="qt-sp"><circle cx="50" cy="50" r="36" pathLength="100"/></g></svg>
        <i class="qt-b tl"></i><i class="qt-b tr"></i><i class="qt-b bl"></i><i class="qt-b br"></i>
        <span class="qt-in"><em class="qt-iso"></em><b class="qt-n"></b><small class="qt-p"></small></span></span>
      <span class="qt-c"><b class="qt-name"></b><span class="qt-f"><span><small>ritmo</small><b class="f1"></b></span><span><small>fine tra</small><b class="f2"></b></span><span><small>attesa max</small><b class="f3"></b></span></span></span>`;
    b.onclick = () => { hit(p.iso); handleUser(`Com'è la coda verso ${p.iso}?`, [], { quick:true }); };
    setTimeout(() => b.classList.remove('new'), 2000);
    return b;
  }
  function fill(e, p, tot, i, mx){
    const share = p.coda * 100 / tot, stop = isStop(p), kn = known(p), slow = !stop && kn && p.eta_min > 120, name = regionName(iso2(p.iso));
    e.classList.toggle('stop', stop); e.classList.toggle('slow', slow); e.classList.toggle('unk', !kn);
    e.style.setProperty('--k', i);
    e.style.setProperty('--spin', stop || !kn ? '0s' : Math.max(3, Math.min(60, 900 / Math.max(.1, p.al_min))).toFixed(1) + 's');   // un giro: più veloce se partono più SMS
    const sh = e.querySelector('.qt-sh'), off = (100 - Math.max(.8, share)).toFixed(2);
    if (e.classList.contains('new') && !reduce){ sh.style.strokeDashoffset = '100'; requestAnimationFrame(() => requestAnimationFrame(() => { sh.style.strokeDashoffset = off; })); }
    else sh.style.strokeDashoffset = off;
    e.querySelector('.qt-iso').textContent = iso2(p.iso);
    roll(e.querySelector('.qt-n'), p.coda >= 100000 ? kf(p.coda) : nf(p.coda));
    e.querySelector('.qt-p').textContent = `${nf(share, share < 10 ? 1 : 0)}% del totale`;
    e.querySelector('.qt-name').textContent = name;
    const f1 = stop ? '0/min' : kn ? nf(p.al_min, p.al_min < 10 ? 1 : 0) + '/min' : '—';
    const f2 = stop ? 'fermo' : kn && p.eta_min ? hmin(p.eta_min) : '—', f3 = p.vecchio ? hmin(p.vecchio / 60) : '—';
    e.querySelector('.f1').textContent = f1; e.querySelector('.f2').textContent = f2; e.querySelector('.f3').textContent = f3;
    const how = stop ? 'non parte niente' : kn ? `${f1.replace('/min', '')} al minuto${p.eta_min ? `, si svuota in ${f2}` : ''}` : 'ritmo non noto';
    e.setAttribute('aria-label', `${name}: ${nf(p.coda)} SMS in coda, ${how}${p.vecchio ? `, il più vecchio aspetta da ${f3}` : ''}. Chiedi a Evelyn.`);
    e.dataset.rank = i; e._p = p; e._rel = p.coda / mx;
  }
  function paint(rows){
    S.rows = rows;
    const tot = rows.reduce((s, p) => s + p.coda, 0), rate = rows.reduce((s, p) => s + (known(p) ? p.al_min : 0), 0);
    const ferme = rows.filter(isStop).length, eta = Math.max(0, ...rows.map(p => known(p) && p.al_min ? p.eta_min || 0 : 0));
    S.rate = rate;
    roll($('#qmTot'), nf(tot));
    const end = !ferme && eta ? new Date(Date.now() + eta * 60e3).toISOString().slice(11, 16) : null;
    S.sub = [rate ? `${nf(rate)} SMS al minuto` : 'non parte niente',
      ferme ? `${ferme} ${ferme === 1 ? 'paese fermo' : 'paesi fermi'}: nessuna fine prevista` : end ? `fine prevista alle ${end} UTC, tra ${hmin(eta)}` : ''];
    const show = rows.slice(0, MAXT), mx = show[0].coda, keepIso = new Set();
    show.forEach((p, i) => { let e = S.els.get(p.iso); if (!e){ e = target(p); S.els.set(p.iso, e); layer.appendChild(e); } keepIso.add(p.iso); fill(e, p, tot, i, mx); });
    S.els.forEach((e, iso) => { if (!keepIso.has(iso)){ e.remove(); S.els.delete(iso); S.geo.delete(iso); } });
    const want = show.map(p => S.els.get(p.iso)), now = [...layer.querySelectorAll('.qt')];   // ordine del tasto Tab = ordine di coda (solo se cambia)
    if (want.some((e, i) => now[i] !== e)) want.forEach(e => layer.appendChild(e));
    layout();
    if (S.announce){ S.announce = false; live.textContent = `Modalità coda: ${nf(tot)} SMS in coda in ${rows.length} ${rows.length === 1 ? 'paese' : 'paesi'}.`; }
  }
  /* bersagli in due colonne ad arco ai lati del reattore: 1º a sinistra in alto, 2º a destra in alto, 3º a sinistra sotto…;
     il diametro segue la coda (radice della quota rispetto al più grande); ne entrano quanti ci stanno senza sovrapporsi */
  function layout(){
    if (!S.on || !layer) return;
    const host = layer.getBoundingClientRect(), W = host.width, H = host.height; if (!W || !H) return;
    const rx = $('#rx').getBoundingClientRect(), cx = rx.left - host.left + rx.width / 2, cy = rx.top - host.top + rx.height / 2, rr = rx.width / 2;
    const v = $('#verdict'), cp = $('#cap').getBoundingClientRect(), vr = !v.hidden ? v.getBoundingClientRect() : cp;
    const low = vr.top - host.top - 16, mid = [Math.min(vr.left, cp.left) - host.left, Math.max(vr.right, cp.right) - host.left];   // verdetto e sottotitoli
    const top = Math.max(0, head.getBoundingClientRect().bottom - host.top + 14);
    const all = [...S.els.values()].sort((a, b) => a.dataset.rank - b.dataset.rank);
    const gap = 30, room = Math.min(cx, W - cx) - rr;                        // spazio a lato del reattore
    const capH = Math.max(CAP, ...all.map(e => e.querySelector('.qt-c').offsetHeight + 10));   // didascalia sotto l'anello (misurata)
    const place = (bot, list) => { const out = [], cols = [[], []];
      list.forEach((e, i) => cols[i % 2].push(e));
      cols.forEach((col, ci) => {
        const k = col.length; if (!k) return;
        const slot = (bot - top) / k, dmax = Math.max(DMIN, Math.min(236, room - gap - 6, slot - capH - 14)), dmin = Math.max(DMIN, dmax * .68);
        col.forEach((e, j) => {
          const d = Math.round(dmin + (dmax - dmin) * Math.sqrt(e._rel || 0)), y = top + slot * (j + .5) - capH / 2;
          const bend = Math.min(1, Math.abs(y - cy) / Math.max(1, (bot - top) / 2));
          const dx = rr + Math.max(gap + dmax / 2, room * .5) - bend * bend * Math.min(40, dmax * .22);   // a metà dello spazio: fasci lunghi; agli estremi un po' più vicini (l'orbita)
          const half = Math.max(d / 2 + 14, e.querySelector('.qt-c').offsetWidth / 2 + 4);
          const x = Math.max(half, Math.min(W - half, ci === 0 ? cx - dx : cx + dx));
          out.push({ e, x, y, d, half });
        });
      });
      return out; };
    const fit = bot => Math.max(1, 2 * Math.floor((bot - top) / (DMIN + capH + 14)));   // quanti bersagli entrano interi nella fascia
    const pick = n => { const fermi = all.filter(e => e._p && isStop(e._p)), out = new Set(fermi.slice(0, n));   // un paese fermo si vede sempre, anche se piccolo
      for (const e of all){ if (out.size >= n) break; out.add(e); } return all.filter(e => out.has(e)); };
    /* prima prova fino in fondo; se un bersaglio finisce sopra verdetto o sottotitoli, la fascia si ferma sopra di loro */
    let bot = H - 8, list = pick(fit(bot)), pos = place(bot, list);
    if (pos.some(q => q.y + q.d / 2 + capH > low && q.x + q.half > mid[0] && q.x - q.half < mid[1])){
      bot = Math.max(cy + rr, Math.min(H, low)); list = pick(fit(bot)); pos = place(bot, list); }
    const shown = new Set(list);
    all.forEach(e => { const off = !shown.has(e); e.hidden = off; if (off) S.geo.delete(e.dataset.iso); });
    pos.forEach(({ e, x, y, d }) => {
      const first = !e._placed; if (first){ e.style.transition = 'none'; e._placed = true; }   // il primo posto senza scivolare dall'angolo
      e.classList.toggle('sm', d < 168);
      e.style.setProperty('--d', d + 'px'); e.style.left = (x - d / 2) + 'px'; e.style.top = (y - d / 2) + 'px';
      e.style.setProperty('--fx', (cx - x).toFixed(0) + 'px'); e.style.setProperty('--fy', (cy - y).toFixed(0) + 'px');
      if (first){ void e.offsetWidth; e.style.transition = ''; }
      const g = S.geo.get(e.dataset.iso) || { e, x, y, acc:0 };
      Object.assign(g, { e, tx:x, ty:y, r:d / 2 }); S.geo.set(e.dataset.iso, g);
    });
    const hid = S.rows.length - list.length, n = S.rows.length;
    $('#qmSub').textContent = [`${n} ${n === 1 ? 'paese' : 'paesi'}${hid > 0 ? ` (${hid} non ${hid === 1 ? 'mostrato' : 'mostrati'})` : ''}`, ...S.sub].filter(Boolean).join(' · ');
    S.W = W; S.H = H; S.cx = cx; S.cy = cy; S.rr = rr;
    const dpr = Math.min(2, devicePixelRatio || 1), cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if (cv.width !== cw || cv.height !== ch){ cv.width = cw; cv.height = ch; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!S.raf) draw(performance.now(), true);
  }
  /* fasci dal bordo del reattore al bersaglio, leggermente curvi; un punto di luce per ogni SMS inviato verso quel paese */
  function bez(g){
    const an = Math.atan2(g.y - S.cy, g.x - S.cx), sx = S.cx + Math.cos(an) * S.rr * .97, sy = S.cy + Math.sin(an) * S.rr * .97;
    const ex = g.x - Math.cos(an) * (g.r + 8), ey = g.y - Math.sin(an) * (g.r + 8), L = Math.hypot(ex - sx, ey - sy);
    const nx = -(ey - sy) / (L || 1), ny = (ex - sx) / (L || 1), side = (g.y < S.cy ? 1 : -1) * (g.x < S.cx ? -1 : 1);
    const mx = (sx + ex) / 2 + nx * L * .1 * side, my = (sy + ey) / 2 + ny * L * .1 * side;
    return t => { const u = 1 - t; return [u * u * sx + 2 * u * t * mx + t * t * ex, u * u * sy + 2 * u * t * my + t * t * ey]; };
  }
  function draw(now, still){
    if (!ctx || !S.W) return;
    const dt = Math.min(64, now - (S.last || now)) / 1000, time = now / 1000; S.last = now;
    ctx.clearRect(0, 0, S.W, S.H);
    const a = accent(), geos = [...S.geo.values()];
    for (const g of geos){ const k = reduce || still ? 1 : Math.min(1, dt * 5); g.x += (g.tx - g.x) * k; g.y += (g.ty - g.y) * k; }
    if (geos.length){   // l'orbita su cui stanno i bersagli: i trattini scorrono col ritmo totale degli invii (fermi se non parte niente)
      const ax = Math.max(...geos.map(g => Math.abs(g.x - S.cx))), ay = Math.max(S.rr * 1.06, ...geos.map(g => Math.abs(g.y - S.cy) + g.r * .3));
      ctx.setLineDash([2, 9]); ctx.lineDashOffset = reduce || still ? 0 : -time * Math.min(24, S.rate * .05); ctx.strokeStyle = rgba(a, .13); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(S.cx, S.cy, ax, ay, 0, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const g of geos){
      const p = g.e._p; if (!p) continue;
      const stop = isStop(p), kn = known(p), col = stop ? ST_RGB.bad : (kn && p.eta_min > 120 ? ST_RGB.warn : a), hot = g.e.classList.contains('hit') || g.e.matches(':hover');
      const t0 = S.t0 + 250 + (+g.e.dataset.rank || 0) * 90, pr = reduce || still ? 1 : Math.max(0, Math.min(1, (now - t0) / 750)), e = 1 - Math.pow(1 - pr, 3);
      const B = bez(g), N = 28, upto = Math.max(1, Math.round(N * e));
      const path = () => { ctx.beginPath(); for (let i = 0; i <= upto; i++){ const [x, y] = B(i / N); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } };
      ctx.lineWidth = hot ? 1.6 : 1.1; ctx.strokeStyle = rgba(col, hot ? .42 : .26); path(); ctx.stroke();
      if (pr >= 1){
        const flow = !stop && kn && p.al_min > 0;
        ctx.setLineDash(stop ? [4, 6] : [3, 12]); ctx.lineDashOffset = !flow || reduce || still ? 0 : -time * (18 + Math.min(70, p.al_min * .45));
        ctx.strokeStyle = rgba(col, stop ? .6 : .5); path(); ctx.stroke(); ctx.setLineDash([]);
      } else if (e > 0){ const [hx, hy] = B(e); glow(col, hx, hy, 7, 1); }
      if (pr >= 1 && !stop && kn && p.al_min > 0 && !reduce && !still){   // un punto per SMS: al_min è il ritmo del paese
        g.acc = (g.acc || 0) + dt * Math.min(8, p.al_min / 60);
        while (g.acc >= 1 && S.parts.length < 140){ g.acc -= 1; S.parts.push({ g, t:0, v:.75 + Math.random() * .4 }); }
      }
    }
    S.parts = S.parts.filter(q => {
      q.t += dt * q.v / 1.25; if (!S.geo.has(q.g.e.dataset.iso)) return false;
      const B = bez(q.g);
      if (q.t >= 1){ if (S.ticks.length < 40) S.ticks.push({ g:q.g, t:0 }); return false; }
      const [x, y] = B(q.t), [x2, y2] = B(Math.max(0, q.t - .07)), c = q.g.e._p && known(q.g.e._p) && q.g.e._p.eta_min > 120 ? ST_RGB.warn : a;
      ctx.strokeStyle = rgba(c, .45); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x, y); ctx.stroke();
      glow(c, x, y, 5.5, .95); return true;
    });
    S.ticks = S.ticks.filter(k => {   // l'SMS arriva: un trattino di luce sul bordo del bersaglio, dove entra il fascio
      k.t += dt * 2.2; if (k.t >= 1 || !S.geo.has(k.g.e.dataset.iso)) return false;
      const g = k.g, an = Math.atan2(S.cy - g.y, S.cx - g.x), r = g.r + 3;
      ctx.strokeStyle = rgba(a, (1 - k.t) * .8); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(g.x, g.y, r, an - .12 - k.t * .1, an + .12 + k.t * .1); ctx.stroke(); return true;
    });
    ctx.globalCompositeOperation = 'source-over';
  }
  function run(){
    const want = S.on && !reduce && D.view === 'hud' && document.visibilityState === 'visible';
    if (want && !S.raf){ S.last = 0; let lastDraw = 0;   // HUD-FLUID-v1: stesso tetto del reattore, ferma dietro un pannello grande
      const f = now => { S.raf = 0; if (!(S.on && D.view === 'hud' && document.visibilityState === 'visible')) return;
        const bg = bgState(); if (bg < 2 && now - lastDraw >= (bg ? BG_MS : FRAME_MS)){ lastDraw = now; draw(now, false); } else if (bg === 2) S.last = 0;
        S.raf = requestAnimationFrame(f); };
      S.raf = requestAnimationFrame(f); }
    else if (!want && S.raf){ cancelAnimationFrame(S.raf); S.raf = 0; }
    if (S.on && !want) draw(performance.now(), true);
  }
  /* il paese di cui si parla: mirino stretto, fascio acceso; gli altri restano */
  function hit(iso, ms = 16000){
    const key = [...S.els.keys()].find(k => k === iso || (iso === 'GB' && k === 'UK') || (iso === 'UK' && k === 'GB'));
    S.els.forEach((e, k) => e.classList.toggle('hit', k === key));
    clearTimeout(S.hitT); if (key) S.hitT = setTimeout(() => S.els.forEach(e => e.classList.remove('hit')), ms);
    return !!key;
  }
  /* la risposta nomina più paesi: il mirino passa dall'uno all'altro al ritmo della voce (stessi tempi della lente) */
  function tour(isos, text){
    S.tour.forEach(clearTimeout); S.tour = [];
    const len = Math.max(1, String(text).length), voice = settings.speak && !(tts && tts.mutedTurn);
    const total = voice ? len / (13.5 * (settings.rate || 1)) * 1000 : Math.min(9000, 2400 + len * 25);
    isos.forEach((h, i) => S.tour.push(setTimeout(() => hit(h.iso, i === isos.length - 1 ? 16000 : 60000), i === 0 ? 0 : Math.max(i * 2200, h.pos / len * total))));
  }
  function flash(){ S.els.forEach(e => { e.classList.remove('ping'); void e.offsetWidth; e.classList.add('ping'); }); }
  return { init, update, take, keep, dismiss, snooze, leave, hit, tour, flash, layout, run, on:() => S.on, manual:() => S.on && S.manual, desk:() => desk.matches, PAUSE };
})();

let unlockedFocus = false;
function start(){
  build(); RX.init(); hook(); buildFx(); QM.init(); RP.init(); SPOT.init();
  let rzT = 0; addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if (D.data){ try{ renderFleet(D.data); }catch(e){} } fitFade(); }, 200); });
  setTimeout(() => { unlockedFocus = true; }, 1500);
  // l'app scrive document.body.className in più punti (stato, dettatura): la classe della vista si rimette subito
  new MutationObserver(() => { const b = document.body.classList; if (!b.contains('v-hud') && !b.contains('v-chat')){ b.add(D.view === 'hud' ? 'v-hud' : 'v-chat'); RX.run(); }
    if (QM.on() && !b.contains('qmode')) b.add('qmode'); })
    .observe(document.body, { attributes:true, attributeFilter:['class'] });
  const v = store.get('hudView', 'hud');
  setView(hookBase() ? v : 'chat');
  if (!hookBase()) $('#btnView').hidden = true;
  clock(); setInterval(() => { if (D.view === 'hud' && document.visibilityState === 'visible') clock(); }, 1000);
  document.addEventListener('visibilitychange', () => { RX.run(); if (document.visibilityState === 'visible' && D.view === 'hud') tick(); });
  lastBot();
  if (!reduce && typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function' && store.get('gyroAsk', '') !== 'denied')
    document.addEventListener('pointerup', () => { DeviceOrientationEvent.requestPermission().then(r => store.set('gyroAsk', r)).catch(() => {}); }, { once:true });
  $('#rxfx').addEventListener('pointerdown', () => { if (FOC.on) clearFocus(); }, { passive:true });   // un tocco sul reattore: vista intera
  focusSetting();
  window.HUD = { tick, setView, render, D, RX, QM, RP, SPOT, focusQuestion, focusAnswer, clearFocus, openFx, closeFx };
}
start();
})();
