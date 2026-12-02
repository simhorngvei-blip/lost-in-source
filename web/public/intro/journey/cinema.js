/* Lost In motion pass. Native canvas; no animation runtime dependency. */
(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const state = {animSpeed:1, swirlColors:['#0284c7','#ffffff','#f97316'], isTransitioning:false, introRunning:false};
  let autoScrollRaf = null, introRafId = null;
  const updateStoryboardPills = n => { document.getElementById('shot-label').textContent = ['','01 / THE IDEA','02 / THE LEAP','03 / THE ARRIVAL'][n]; };
  const renderApp = () => window.dispatchEvent(new Event('lost-in:intro-finished'));
  const timelines = new Set();
  const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
  const smooth = n => { n = clamp(n); return n * n * n * (n * (n * 6 - 15) + 10); };
  const cubic = n => n < .5 ? 4 * n ** 3 : 1 - (-2 * n + 2) ** 3 / 2;
  const mix = (a, b, t) => a + (b - a) * t;
  let introTimeline = null;
  let wipeTimeline = null;
  let latestTarget = null;
  let introDeparture = null;
  let introGeneration = 0;
  let activeFilm = null;
  let resizeTimer;

  function timeline(duration, draw, done) {
    let raf = 0, start = performance.now(), pausedAt = document.hidden ? start : 0, cancelled = false;
    const job = {
      pause() { if (!pausedAt) pausedAt = performance.now(); cancelAnimationFrame(raf); },
      resume() { if (cancelled || !pausedAt) return; start += performance.now() - pausedAt; pausedAt = 0; raf = requestAnimationFrame(tick); },
      cancel() { cancelled = true; cancelAnimationFrame(raf); timelines.delete(job); }
    };
    function tick(now) {
      if (cancelled || pausedAt) return;
      const progress = clamp((now - start) / duration);
      const holdLastFrame = draw(progress) === false;
      if (cancelled) return;
      if (progress < 1 || holdLastFrame) raf = requestAnimationFrame(tick);
      else { job.cancel(); done?.(); }
    }
    timelines.add(job);
    if (!pausedAt) raf = requestAnimationFrame(tick);
    return job;
  }

  function surface(canvas) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    let ctx;
    try { ctx = canvas.getContext('2d'); } catch (_) { return null; }
    if (!ctx) return null;
    const dpr = Math.min(devicePixelRatio || 1, 3, Math.sqrt(8000000 / (rect.width * rect.height)));
    const width = Math.round(rect.width * dpr), height = Math.round(rect.height * dpr);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, rect.width, rect.height);
    return { ctx, W: rect.width, H: rect.height };
  }

  function rounded(ctx, x, y, w, h, radius, fill, stroke) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, radius);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  }

  function label(ctx, text, x, y, size = 11, color = '#355460', weight = 500, mono = false) {
    ctx.fillStyle = color; ctx.font = `${weight} ${size}px ${mono ? '"JetBrains Mono",monospace' : '"Plus Jakarta Sans",sans-serif'}`;
    ctx.fillText(text, x, y);
  }

  let landPath;
  function land(ctx, x, y, w, h, color) {
    if (!landPath) {
      landPath = new Path2D();
      for (const ring of window.LOST_IN_LAND || []) {
        ring.forEach(([lon, lat], index) => {
          const px = (lon + 180) / 360, py = (90 - lat) / 180;
          if (!index) landPath.moveTo(px, py); else landPath.lineTo(px, py);
        });
        landPath.closePath();
      }
    }
    ctx.save(); ctx.translate(x, y); ctx.scale(w, h); ctx.fillStyle = color; ctx.fill(landPath); ctx.restore();
  }

  function person(ctx, x, y, coat, skin, hair, arm = null, lean = 0) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(lean);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#25414f'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(-9, -35); ctx.lineTo(-12, 8); ctx.moveTo(10, -35); ctx.lineTo(17, 8); ctx.stroke();
    ctx.strokeStyle = '#1b303b'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(-14, 10); ctx.lineTo(-4, 10); ctx.moveTo(15, 10); ctx.lineTo(25, 10); ctx.stroke();
    rounded(ctx, -23, -87, 45, 58, 15, coat);
    ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(0, -105, 15, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(-2, -114, 16, 13, -.15, Math.PI * .8, Math.PI * 2.1); ctx.fill();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(14, -104, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = coat; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.moveTo(-15, -76); ctx.quadraticCurveTo(-29, -58, -19, -44); ctx.stroke();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(-19, -43, 6, 0, Math.PI * 2); ctx.fill();
    const a = arm ?? .9;
    ctx.beginPath(); ctx.moveTo(13, -77); ctx.lineTo(13 + Math.cos(a) * 36, -77 + Math.sin(a) * 36); ctx.stroke();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(13 + Math.cos(a) * 43, -77 + Math.sin(a) * 43, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-5, -78); ctx.lineTo(-5, -37); ctx.stroke();
    ctx.restore();
  }

  function room(ctx, g, time, arm) {
    const { width: W, height: H, board, group } = g;
    const wall = ctx.createLinearGradient(0, 0, W, H);
    wall.addColorStop(0, '#eef3ee'); wall.addColorStop(.65, '#dce9e9'); wall.addColorStop(1, '#c5dadd');
    ctx.fillStyle = wall; ctx.fillRect(-W, -H, W * 3, H * 3);
    ctx.fillStyle = '#d0dcd8'; ctx.fillRect(-W, H * .79, W * 3, H * 2);
    ctx.strokeStyle = '#b8ccca'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-W, H * .79); ctx.lineTo(W * 2, H * .79); ctx.stroke();
    // Daylight and window anchor the scene without a decorative grid.
    rounded(ctx, g.portrait ? -65 : 25, 86, 205, 245, 70, '#c8dfe2', '#b5d1d5');
    ctx.save(); ctx.globalAlpha = .55;
    rounded(ctx, g.portrait ? -48 : 42, 103, 171, 210, 58, '#f4f6ed'); ctx.restore();
    ctx.strokeStyle = '#bdcfcf'; ctx.lineWidth = 3;
    ctx.beginPath(); const wx = g.portrait ? 36 : 127; ctx.moveTo(wx, 103); ctx.lineTo(wx, 313); ctx.moveTo(wx - 85, 205); ctx.lineTo(wx + 85, 205); ctx.stroke();
    ctx.save(); ctx.shadowColor = 'rgba(37,74,80,.14)'; ctx.shadowBlur = 28; ctx.shadowOffsetY = 12;
    rounded(ctx, board.x - 13, board.y - 38, board.w + 26, board.h + 66, 13, '#fbfcf4', '#bdcdcc'); ctx.restore();
    rounded(ctx, board.x, board.y, board.w, board.h, 5, '#dcebed');
    ctx.save(); ctx.beginPath(); ctx.roundRect(board.x, board.y, board.w, board.h, 5); ctx.clip();
    ctx.strokeStyle = '#c6dddf'; ctx.lineWidth = .6;
    for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(board.x, board.y + board.h * i / 6); ctx.lineTo(board.x + board.w, board.y + board.h * i / 6); ctx.stroke(); }
    for (let i = 1; i < 12; i++) { ctx.beginPath(); ctx.moveTo(board.x + board.w * i / 12, board.y); ctx.lineTo(board.x + board.w * i / 12, board.y + board.h); ctx.stroke(); }
    land(ctx, board.x + 8, board.y + 5, board.w - 16, board.h - 10, '#7baeb6');
    ctx.restore();
    label(ctx, 'WHERE TO NEXT?', board.x, board.y - 15, 10, '#52747c', 500, true);
    label(ctx, 'A WORLD OF POSSIBILITIES', board.x + 8, board.y + board.h + 18, 7, '#769097', 500, true);
    // Floor shadow and four distinct friends.
    ctx.fillStyle = 'rgba(71,100,100,.10)'; ctx.beginPath(); ctx.ellipse(group.x, group.y + 22, 190, 24, 0, 0, Math.PI * 2); ctx.fill();
    person(ctx, group.x - 94, group.y + 16, '#155978', '#a97150', '#183744', null, -.04);
    person(ctx, group.x - 35, group.y - 10, '#f9f8ee', '#d7a27a', '#48362e', null, .03);
    person(ctx, group.x + 34, group.y + 28, '#5896a8', '#8a583e', '#182e33', null, -.025);
    person(ctx, group.x + 105, group.y, '#e57539', '#d69b70', '#3e302b', arm);
    // Planning table: overlapping maps, itinerary, mugs and a little suitcase.
    ctx.strokeStyle = '#789697'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(group.x - 112, group.y + 5); ctx.lineTo(group.x - 123, group.y + 70); ctx.moveTo(group.x + 47, group.y + 5); ctx.lineTo(group.x + 57, group.y + 70); ctx.stroke();
    ctx.fillStyle = '#c3ac8b'; ctx.beginPath(); ctx.ellipse(group.x - 34, group.y - 3, 135, 24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e9d6b4'; ctx.beginPath(); ctx.ellipse(group.x - 34, group.y - 8, 135, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(group.x - 60, group.y - 12); ctx.rotate(-.08); rounded(ctx, -33, -8, 73, 22, 2, '#f8f8ec');
    ctx.strokeStyle = '#84adb3'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-27, 3); ctx.bezierCurveTo(-8, -10, 8, 17, 31, 0); ctx.stroke(); ctx.restore();
    rounded(ctx, group.x + 10, group.y - 18, 23, 17, 2, '#d3e6e7');
    ctx.fillStyle = '#fffdf5'; ctx.beginPath(); ctx.ellipse(group.x - 112, group.y - 18, 6, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fffdf5'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(group.x - 104, group.y - 17, 4, -1.5, 1.5); ctx.stroke();
    rounded(ctx, group.x + 150, group.y + 17, 30, 43, 6, '#176786');
    rounded(ctx, group.x + 159, group.y + 9, 12, 13, 3, null, '#315b65');
    ctx.fillStyle = '#244650'; for (const x of [155, 174]) { ctx.beginPath(); ctx.arc(group.x + x, group.y + 63, 3, 0, Math.PI * 2); ctx.fill(); }
  }

  function bezier(points, t) {
    const u = 1 - t;
    return { x: u ** 3 * points[0].x + 3 * u ** 2 * t * points[1].x + 3 * u * t ** 2 * points[2].x + t ** 3 * points[3].x,
      y: u ** 3 * points[0].y + 3 * u ** 2 * t * points[1].y + 3 * u * t ** 2 * points[2].y + t ** 3 * points[3].y };
  }
  function tangent(points, t) {
    const u = 1 - t;
    return Math.atan2(3 * u * u * (points[1].y - points[0].y) + 6 * u * t * (points[2].y - points[1].y) + 3 * t * t * (points[3].y - points[2].y),
      3 * u * u * (points[1].x - points[0].x) + 6 * u * t * (points[2].x - points[1].x) + 3 * t * t * (points[3].x - points[2].x));
  }

  function dart(ctx, x, y, angle, alpha = 1) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#466b78'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(11, 0); ctx.stroke();
    ctx.fillStyle = '#f9fbf5'; ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(8, -2.8); ctx.lineTo(8, 2.8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ed793d'; ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(-23, -7); ctx.lineTo(-20, 0); ctx.lineTo(-23, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawIntro(progress) {
    const frame = surface(document.getElementById('intro-canvas'));
    if (!frame) { finishIntro(); return; }
    const { ctx, W, H } = frame;
    if (activeFilm || window.LostInIllustratedFilm) {
      const shot = (activeFilm || window.LostInIllustratedFilm).draw(ctx, W, H, progress);
      introDeparture = shot.origin;
      document.querySelector('.cinema-copy').style.opacity = String(shot.copyOpacity);
      document.querySelector('.film-progress i').style.transform = `scaleX(${Math.min(1,shot.progress)})`;
      document.getElementById('shot-label').textContent = shot.shot.toUpperCase();
      document.getElementById('intro-caption-text').textContent = shot.caption || (progress < .4 ? 'It only takes one wild idea.' : progress < .77 ? 'A little courage. A whole world.' : 'Where will your story begin?');
      document.getElementById('intro-overlay').dataset.shot = shot.shot;
      return;
    }
    const portrait = W / H < .9;
    const g = { portrait, width: portrait ? 600 : 1000, height: portrait ? 860 : 660,
      board: portrait ? { x: 55, y: 145, w: 490, h: 300 } : { x: 490, y: 115, w: 460, h: 300 },
      group: portrait ? { x: 230, y: 650 } : { x: 210, y: 490 } };
    const target = { x: g.board.x + 8 + (139.69 + 180) / 360 * (g.board.w - 16), y: g.board.y + 5 + (90 - 35.68) / 180 * (g.board.h - 10) };
    const aim = smooth(progress / .22);
    const flight = clamp((progress - .22) / .39);
    const impact = clamp((progress - .61) / .18);
    const arm = mix(-1.6, -.7, aim);
    const origin = { x: g.group.x + 118 + Math.cos(-.7) * 43, y: g.group.y - 77 + Math.sin(-.7) * 43 };
    const points = [origin, { x: origin.x + (portrait ? 10 : 155), y: origin.y - 200 }, { x: target.x - 125, y: target.y - 125 }, target];
    const point = bezier(points, smooth(flight));
    // Establish the group, push toward the thrower, then track the dart to impact.
    const anticipation = smooth(progress / .22);
    const tracking = smooth((progress - .22) / .39);
    const arrival = smooth((progress - .61) / .18);
    const closeX = mix(g.width / 2, origin.x - 38, anticipation * .55);
    const closeY = mix(g.height / 2, origin.y + 18, anticipation * .55);
    const followX = mix(closeX, point.x - (portrait ? 0 : 30), tracking);
    const followY = mix(closeY, point.y + 14, tracking);
    const zoom = progress < .22 ? mix(1, 1.28, anticipation) : mix(1.28, portrait ? 2.45 : 2.55, tracking);
    const cx = mix(followX, target.x - (portrait ? 0 : 25), arrival);
    const cy = mix(followY, target.y + 10, arrival);
    const scale = Math.min(W / g.width, H / g.height);
    ctx.fillStyle = '#dce8e7'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(scale * zoom, scale * zoom); ctx.translate(-cx, -cy);
    room(ctx, g, progress, arm);
    ctx.fillStyle = '#ed793d'; ctx.beginPath(); ctx.arc(target.x, target.y, 4, 0, Math.PI * 2); ctx.fill();
    label(ctx, 'TOKYO', target.x - 13, target.y - 11, 7, '#31535d', 500, true);
    if (flight > 0 && flight < 1) {
      const t = smooth(flight);
      for (let i = 0; i < 20; i++) {
        const a = bezier(points, Math.max(0, t - .16 + i * .008));
        const b = bezier(points, Math.max(0, t - .16 + (i + 1) * .008));
        ctx.strokeStyle = `rgba(237,121,61,${i / 40})`; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      dart(ctx, point.x, point.y, tangent(points, t));
    } else if (progress < .22) {
      dart(ctx, g.group.x + 118 + Math.cos(arm) * 43, g.group.y - 77 + Math.sin(arm) * 43, arm);
    } else {
      dart(ctx, target.x, target.y, tangent(points, 1), 1 - smooth(impact));
      for (let i = 0; i < 2; i++) {
        const pulse = clamp(impact * 1.5 - i * .25);
        ctx.strokeStyle = `rgba(229,111,52,${(1 - pulse) * .65})`; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(target.x, target.y, 5 + pulse * 35, 0, Math.PI * 2); ctx.stroke();
      }
      if (impact > .4 && progress < .79) {
        const lift = smooth((impact - .4) / .6);
        window.drawStylizedAirplane(ctx, target.x + lift * 75, target.y - lift * 65, -.65, .35 + lift * .3, '#ffffff', state.swirlColors[0]);
        introDeparture = { x: (W / 2 + (target.x + lift * 75 - cx) * scale * zoom) / W, y: (H / 2 + (target.y - lift * 65 - cy) * scale * zoom) / H };
      }
    }
    ctx.restore();
    const light = ctx.createLinearGradient(0, 0, W, H);
    light.addColorStop(0, 'rgba(255,211,144,.19)'); light.addColorStop(.55, 'rgba(255,236,203,0)'); light.addColorStop(1, 'rgba(12,40,49,.16)');
    ctx.fillStyle = light; ctx.fillRect(0,0,W,H);
    const vignette = ctx.createRadialGradient(W*.52,H*.48,Math.min(W,H)*.2,W*.5,H*.5,Math.max(W,H)*.72);
    vignette.addColorStop(0,'rgba(12,30,38,0)'); vignette.addColorStop(1,'rgba(12,30,38,.28)');
    ctx.fillStyle=vignette; ctx.fillRect(0,0,W,H);
    document.querySelector('.film-progress i').style.transform = `scaleX(${Math.min(1,progress/.85)})`;
    const copy = document.querySelector('.cinema-copy'); if (copy) copy.style.opacity = String(1 - smooth((progress - .18) / .2));
    const chapter = progress < .22 ? 1 : progress < .61 ? 2 : 3;
    updateStoryboardPills(chapter);
    const captions = ['A good trip starts with a wild idea.', 'Pick a place. Follow the feeling.', 'Where will your story begin?'];
    document.getElementById('intro-caption-text').textContent = captions[chapter - 1];
  }

  function stopAutoScroll() {
    state.autoScrollRunning = false;
    if (autoScrollRaf) cancelAnimationFrame(autoScrollRaf);
    autoScrollRaf = null;
    const button = document.getElementById('auto-scroll-btn');
    if (button) { button.textContent = 'Play story'; button.setAttribute('aria-pressed', 'false'); }
  }

  function finishIntro() {
    introGeneration++;
    document.getElementById('intro-overlay').classList.remove('anime-loading');
    introTimeline?.cancel(); introTimeline = null;
    if (introRafId) cancelAnimationFrame(introRafId);
    document.getElementById('intro-overlay').classList.add('hidden');
    state.introRunning = false; updateStoryboardPills(0);
    state.activePage = 'home'; renderApp();

  }

  window.playFullIntroSequence = function ({ automatic = false } = {}) {
    if (automatic && state.introRunning) return;
    if (reduced.matches) { finishIntro(); return; }
    stopAutoScroll(); introTimeline?.cancel(); wipeTimeline?.cancel();
    wipeTimeline = null; latestTarget = null; state.isTransitioning = false;
    if (introRafId) cancelAnimationFrame(introRafId);
    document.getElementById('swirl-canvas').classList.add('hidden');
    const overlay = document.getElementById('intro-overlay'); overlay.classList.remove('hidden', 'opacity-0');
    state.introRunning = true;
    const generation=++introGeneration;
    function begin(film){
      if(generation!==introGeneration||!state.introRunning)return;
      activeFilm=film;
      overlay.classList.remove('anime-loading');
      overlay.classList.toggle('anime-art',film===window.LostInAnimeFilm);
      overlay.dataset.art=film===window.LostInAnimeFilm?'approved-anime':'illustration-fallback';
      let launched = false;
      drawIntro(0);
      if (!state.introRunning) return;
      introTimeline = timeline((film?.duration || 7000) / state.animSpeed, progress => {
        drawIntro(progress);
        if (progress >= (film?.handoff || .79) && !launched) {
          launched = true;
          introTimeline?.cancel();
          flyOutAndReturn(introDeparture);
        }
      }, () => { if (!launched) finishIntro(); });
    }
    if(window.LostInAnimeFilm){
      overlay.classList.add('anime-art','anime-loading');
      window.LostInAnimeFilm.prepare().then(ok=>begin(ok?window.LostInAnimeFilm:window.LostInIllustratedFilm)).catch(()=>begin(window.LostInIllustratedFilm));
    }else begin(window.LostInIllustratedFilm);
  };

  window.skipIntroToFrontPage = function () {
    wipeTimeline?.cancel(); wipeTimeline = null;
    document.getElementById('swirl-canvas').classList.add('hidden');
    state.isTransitioning = false; latestTarget = null; finishIntro();
  };

  window.drawStylizedAirplane = function (ctx, x, y, angle, size = 1, body = '#fff', accent = '#0284c7') {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(size, size);
    ctx.shadowColor = 'rgba(15,63,84,.2)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.moveTo(3, 0); ctx.lineTo(-12, -25); ctx.quadraticCurveTo(-14, -28, -21, -25); ctx.lineTo(-10, 0); ctx.lineTo(-21, 25); ctx.quadraticCurveTo(-14, 28, -12, 25); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-32, -11); ctx.lineTo(-36, -10); ctx.lineTo(-29, 0); ctx.lineTo(-36, 10); ctx.lineTo(-32, 11); ctx.closePath(); ctx.fill();
    const paint = ctx.createLinearGradient(0, -5, 0, 6); paint.addColorStop(0, body); paint.addColorStop(.55, '#fff'); paint.addColorStop(1, '#c1dce7');
    ctx.fillStyle = paint; ctx.beginPath(); ctx.moveTo(31, 0); ctx.bezierCurveTo(23, -7, -9, -5, -29, -3); ctx.lineTo(-34, 0); ctx.lineTo(-29, 3); ctx.bezierCurveTo(-9, 5, 23, 7, 31, 0); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = '#124b69';
    ctx.beginPath(); ctx.ellipse(18, 0, 4, 2.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f97316'; for (const yy of [-25, 25]) { rounded(ctx, -19, yy - 1, 7, 2.5, 1, '#f97316'); }
    ctx.restore();
  };

  window.setAnimationSpeed = function (speed) {
    state.animSpeed = clamp(Number(speed) || 1, .2, 1);
    for (const [id, active, activeClass] of [['speed-normal-btn', state.animSpeed === 1, 'bg-sky-600'], ['speed-slow-btn', state.animSpeed !== 1, 'bg-orange-500']]) {
      const button = document.getElementById(id);
      button.classList.toggle(activeClass, active);
      button.setAttribute('aria-pressed', String(active));
    }
  };

  // First leave the frame completely. The returning pass alone carries the wipe.
  function flyOutAndReturn(origin) {
    const canvas=document.getElementById('swirl-canvas');canvas.classList.remove('hidden');
    state.isTransitioning=true;canvas.dataset.direction='out-right';
    const depart=origin||{x:.6,y:.45,size:1};
    document.getElementById('intro-caption-text').textContent='A little further from ordinary.';
    wipeTimeline=timeline(1050,progress=>{
      const f=surface(canvas);if(!f)return;
      const t=clamp(progress/.78),x=mix(depart.x,1.25,t*t),y=depart.y-.10*Math.sin(t*Math.PI/2);
      canvas.dataset.flightX=x.toFixed(3);canvas.dataset.flightY=y.toFixed(3);
      if(t<1)window.drawStylizedAirplane(f.ctx,x*f.W,y*f.H,mix(-.65,-.06,smooth(t)),mix(depart.size||1,1.7,smooth(t)));
    },()=>{
      state.isTransitioning=false;
      window.playAirplaneSwirlTransition({direction:'left',onPeakSwap:finishIntro,onComplete:()=>{state.introRunning=false;}});
    });
  }

  function drawWipe(progress, origin, direction='right') {
    const frame = surface(document.getElementById('swirl-canvas'));
    if (!frame) return false;
    const {ctx}=frame;
    let W=frame.W,H=frame.H;
    ctx.save();
    if(direction==='left'){ctx.translate(W,0);ctx.scale(-1,1);}
    if(direction==='up'){ctx.translate(0,H);ctx.rotate(-Math.PI/2);[W,H]=[H,W];}
    const baseline = origin ? mix(origin.y + .13 * Math.sin(origin.x * Math.PI) - .035 * Math.sin(origin.x * Math.PI * 2), .51, smooth(progress / .55)) : .51;
    const center = x => H * (baseline - .13 * Math.sin((x / W) * Math.PI) + .035 * Math.sin(x / W * Math.PI * 2));
    const headAt = t => W * mix(origin ? origin.x : -.22, 1.48, cubic(clamp(t / .68)));
    for (let layer = 0; layer < 3; layer++) {
      const t = clamp((progress - layer * .035) / (1 - layer * .035));
      const head = headAt(t);
      const tail = W * (-1.5 + 3.05 * cubic(clamp((t - .24) / .76)));
      const half = H * (1.46 - layer * .115) * (origin ? smooth(progress / .35) : 1);
      const point = (i, side) => {
        const x = mix(tail, head, i / 64);
        const q = clamp((head - x) / (W * .31));
        const taper = Math.sqrt(Math.max(0, 1 - (1 - q) ** 2));
        return [x, center(x) + side * half * taper];
      };
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) { const [x, y] = point(i, -1); if (!i) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      for (let i = 64; i >= 0; i--) { const [x, y] = point(i, 1); ctx.lineTo(x, y); }
      ctx.closePath(); ctx.fillStyle = state.swirlColors[layer]; ctx.fill();
    }
    const head = headAt(progress);
    const derivative = (center(head + 1) - center(head - 1)) / 2;
    const angle = origin ? mix(-.65, Math.atan(derivative), smooth(progress / .35)) : Math.atan(derivative);
    const planeSize = origin?.size ? mix(origin.size, W < 500 ? .85 : 1.15, smooth(progress / .35)) : W < 500 ? .85 : 1.15;
    window.drawStylizedAirplane(ctx, head + (origin ? 0 : 10), center(head), angle, planeSize, '#fff', state.swirlColors[0]);
    ctx.restore();
    const canvas=document.getElementById('swirl-canvas');
    canvas.dataset.flightX=(direction==='left'?1-head/W:direction==='up'?center(head)/H:head/W).toFixed(3);
    canvas.dataset.flightY=(direction==='up'?1-head/W:center(head)/H).toFixed(3);
    return true;
  }

  window.playAirplaneSwirlTransition = function ({ origin, direction='right', onPeakSwap, onComplete } = {}) {
    if (state.isTransitioning) return;
    stopAutoScroll();
    if (reduced.matches) { onPeakSwap?.(); onComplete?.(); return; }
    const canvas = document.getElementById('swirl-canvas'); canvas.classList.remove('hidden');
    canvas.dataset.direction=direction;
    state.isTransitioning = true;
    let swapped = false;
    function complete() {
      canvas.classList.add('hidden'); state.isTransitioning = false; wipeTimeline = null;
      onComplete?.();
      if (latestTarget && latestTarget !== state.activePage && !state.introRunning) window.navigateWithSwirl(latestTarget);
      else latestTarget = null;
    }
    if (!drawWipe(0, origin, direction)) { onPeakSwap?.(); complete(); return; }
    wipeTimeline = timeline((direction==='up'?1150:950) / state.animSpeed, progress => {
      if (progress >= .52 && !swapped) {
        // Paint the actual covered frame even if an occluded/slow device skips it.
        drawWipe(.52, origin, direction); swapped = true; onPeakSwap?.();
        if (progress >= 1) return false;
      } else drawWipe(progress, origin, direction);
    }, complete);
  };


  document.addEventListener('visibilitychange', () => { for (const job of timelines) document.hidden ? job.pause() : job.resume(); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape' && state.introRunning) window.skipIntroToFrontPage(); });
  reduced.addEventListener('change', () => { if(reduced.matches && state.introRunning) window.skipIntroToFrontPage(); });
  window.addEventListener('pagehide', () => { introGeneration++; for(const job of [...timelines]) job.cancel(); });
})();
