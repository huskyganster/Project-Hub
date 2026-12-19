/* PROJECT//HUB v4 — interface layer: data, HUD, cursor, text effects, sound.
   The 3D world lives in world.js; the boot/hack/crash intro lives in boot.js. */
(() => {
  'use strict';
  const q = (s, r = document) => r.querySelector(s);
  const qa = (s, r = document) => [...r.querySelectorAll(s)];
  const body = document.body, site = q('#site');
  const projects = Array.isArray(window.HUB_PROJECTS) ? window.HUB_PROJECTS : [];
  const config = window.HUB_CONFIG || {};
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const html = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeURL = v => { try { const u = new URL(v); return ['http:', 'https:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } };
  const safeImage = v => typeof v === 'string' && /^(?:images|assets)\/[a-z0-9/_-]+\.(?:png|webp|jpe?g|avif)$/i.test(v) && !v.includes('..') ? v : '';
  const status = p => ['live', 'development', 'upcoming'].includes(p.status) ? p.status : 'upcoming';
  const statusName = { live: 'LIVE', development: 'IN DEVELOPMENT', upcoming: 'COMING SOON' };
  const statusColor = { live: '#c5fa55', development: '#3ff3d0', upcoming: '#8fa29c' };
  const num = p => String(Math.max(0, projects.indexOf(p)) + 1).padStart(3, '0');
  const year = d => /^\d{4}/.test(d || '') ? d.slice(0, 4) : '—';
  const setText = (id, v) => { const el = q('#' + id); if (el) el.textContent = v; };
  const world = () => window.HUB_WORLD;

  /* ---------- data ---------- */
  const y = new Date().getFullYear();
  setText('issue-year', y); setText('footer-year', y);
  setText('item-count', String(projects.length).padStart(3, '0'));
  if (config.about) { setText('about-description', config.about); setText('manifesto-text', config.about); }

  // Order: live first (newest release first), then development, then upcoming.
  const rank = { live: 0, development: 1, upcoming: 2 };
  const ordered = [...projects].sort((a, b) => rank[status(a)] - rank[status(b)] || (b.releaseDate || '').localeCompare(a.releaseDate || ''));
  const list = q('#work-list');
  list.innerHTML = ordered.length ? ordered.map(p => {
    const s = status(p), img = safeImage(p.thumbnail);
    return `<li class="work-item reveal"><button class="work-row" type="button" data-id="${html(p.id)}" data-img="${html(img)}" aria-label="${html(p.title)} — view details">
      <span class="work-num">${num(p)}</span>
      <span class="work-title">${html(p.title)}</span>
      <span class="work-right"><span class="work-meta"><span class="work-status" style="--sc:${statusColor[s]}"><i></i>${statusName[s]}</span><span>${html((p.category || 'Website').toUpperCase())}</span><span>${year(p.releaseDate)}</span></span><span class="work-arrow" aria-hidden="true">↗</span></span>
      ${img ? `<span class="work-thumb"><img src="${html(img)}" alt="" loading="lazy"></span>` : ''}
      <span class="work-tags">${(Array.isArray(p.tags) ? p.tags : []).map(t => `<span>${html(t)}</span>`).join('')}</span>
    </button></li>`;
  }).join('') : '<li class="work-empty">THE ARCHIVE IS EMPTY — THE NEXT PROJECTS ARE ON THEIR WAY</li>';

  const roadmap = projects.filter(p => status(p) !== 'live');
  q('#roadmap-list').innerHTML = roadmap.length ? roadmap.map((p, i) => {
    const prog = Math.max(0, Math.min(100, Number(p.progress) || 0));
    return `<article class="road-card reveal"><span class="road-idx">${String(i + 1).padStart(2, '0')}</span><div><h3>${html(p.title)}</h3><p>${html(p.description || '')}</p></div><span class="road-tag">${status(p) === 'development' ? 'IN DEVELOPMENT' : 'UPCOMING'}</span>${status(p) === 'development' ? `<div class="road-bar"><span style="width:${prog}%"></span></div>` : ''}</article>`;
  }).join('') : `<div class="road-empty reveal"><div class="road-empty-left"><span>NO SIGNAL / 000</span><h3>Something is<br>being built.</h3></div><p>Nothing announced yet. When the next thing starts taking shape, it shows up here first.</p><div class="signal" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div>`;

  /* ---------- modal ---------- */
  const modal = q('#project-modal');
  function openProject(id) {
    const p = projects.find(x => x.id === id); if (!p) return;
    const img = safeImage(p.thumbnail), url = safeURL(p.url);
    q('#modal-content').innerHTML = `${img ? `<div class="modal-image"><img src="${html(img)}" alt="Preview of ${html(p.title)}"></div>` : ''}<div class="modal-copy"><div class="modal-label">PROJECT / ${num(p)} &nbsp;·&nbsp; ${statusName[status(p)]} &nbsp;·&nbsp; ${html((p.category || '').toUpperCase())}</div><h2 id="modal-title">${html(p.title)}</h2><p>${html(p.longDescription || p.description)}</p><div class="tags">${(p.tags || []).map(t => `<span>${html(t)}</span>`).join('')}</div>${status(p) === 'live' && url ? `<a class="glass-btn" data-magnetic href="${html(url)}" target="_blank" rel="noopener noreferrer"><span class="glass-btn-glow" aria-hidden="true"></span><span>ENTER EXPERIENCE</span><b aria-hidden="true">↗</b></a>` : ''}</div>`;
    if (typeof modal.showModal === 'function') modal.showModal(); else modal.setAttribute('open', '');
    sfx.whoosh(); world()?.pulse?.(0.6);
  }
  list.addEventListener('click', e => { const row = e.target.closest('.work-row'); if (row) openProject(row.dataset.id); });
  q('#modal-close').addEventListener('click', () => modal.close());
  modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });

  /* ---------- top / discord ---------- */
  qa('a[href="#top"]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault(); scrollTo({ top: 0, behavior: reduce ? 'instant' : 'smooth' });
    try { if (location.origin !== 'null') history.replaceState(null, '', location.pathname + location.search); } catch { }
  }));
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-discord-user]'); if (!a) return;
    if (!/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)) return;
    e.preventDefault();
    const web = a.href, id = a.dataset.discordUser;
    if (!/^\d+$/.test(id)) { location.href = web; return; }
    let left = false; const onHidden = () => { if (document.hidden) left = true; };
    document.addEventListener('visibilitychange', onHidden);
    location.href = 'discord://-/users/' + id;
    setTimeout(() => { document.removeEventListener('visibilitychange', onHidden); if (!left && !document.hidden) location.href = web; }, 1150);
  });

  /* ---------- text scramble ---------- */
  const glyphs = '!<>-_\\/[]{}—=+*^?#ABCDEFGHJKLMNPRSTUVWXYZ0123456789';
  function scramble(el, duration = 700) {
    if (reduce || el._scr) return;
    const target = el.dataset.text || (el.dataset.text = el.textContent);
    if (el.children.length) return; // only plain-text nodes
    el._scr = true;
    const start = performance.now();
    // Safety net: if animation frames stall (background tab etc.), always land on the real text.
    setTimeout(() => { if (el._scr) { el.textContent = target; el._scr = false; } }, duration + 400);
    const tick = now => {
      const t = Math.min(1, (now - start) / duration);
      const reveal = Math.floor(t * target.length);
      let out = '';
      for (let i = 0; i < target.length; i++) {
        const ch = target[i];
        out += i < reveal || ch === ' ' ? ch : glyphs[(Math.random() * glyphs.length) | 0];
      }
      if (!el._scr) return; // safety net already finished it
      el.textContent = out;
      if (t < 1) requestAnimationFrame(tick); else { el.textContent = target; el._scr = false; }
    };
    requestAnimationFrame(tick);
  }
  qa('[data-scramble]').forEach(el => {
    const target = el.matches('a,button') && !el.children.length ? el : el;
    (el.closest('a,button') || el).addEventListener('mouseenter', () => { scramble(target); sfx.tick(); });
  });

  /* ---------- manifesto: word-by-word light-up on scroll ---------- */
  const mText = q('#manifesto-text');
  const hotWords = /^(websites|games|experiments|shipped|imagining|interactive)/i;
  mText.innerHTML = mText.textContent.trim().split(/\s+/).map(w => `<span class="w${hotWords.test(w) ? ' hot-able' : ''}">${html(w)}</span>`).join(' ');
  const words = qa('.w', mText);
  const manifesto = q('.manifesto');

  /* ---------- reveal ---------- */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(rs => rs.forEach(r => {
    if (r.isIntersecting) { r.target.classList.add('in'); io.unobserve(r.target); qa('[data-scramble-auto]', r.target).forEach(el => scramble(el, 900)); }
  }), { threshold: .12, rootMargin: '0px 0px -6% 0px' }) : null;
  qa('.reveal').forEach(el => io ? io.observe(el) : el.classList.add('in'));

  /* ---------- HUD: section indicator, progress, nav state ---------- */
  const sections = qa('main>section[data-scene]');
  const navLinks = qa('.pill-nav a');
  const fill = q('#hud-progress-fill');
  let currentIdx = -1;
  function onScroll() {
    const vh = innerHeight, max = Math.max(1, document.documentElement.scrollHeight - vh);
    const p = Math.min(1, Math.max(0, scrollY / max));
    fill.style.transform = `scaleY(${p})`;
    let idx = 0;
    sections.forEach((s, i) => { if (s.getBoundingClientRect().top < vh * .5) idx = i; });
    if (idx !== currentIdx) {
      currentIdx = idx;
      const s = sections[idx];
      const ix = q('#hud-index'), nm = q('#hud-name');
      ix.textContent = String(idx).padStart(2, '0'); nm.textContent = s.dataset.name;
      nm.dataset.text = s.dataset.name; scramble(nm, 600);
      navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + s.id));
    }
    // manifesto words
    const r = manifesto.getBoundingClientRect();
    const mp = Math.min(1, Math.max(0, (vh * .75 - r.top) / (r.height * .75)));
    const lit = Math.floor(mp * words.length * 1.05);
    words.forEach((w, i) => { const on = i < lit; w.classList.toggle('lit', on); w.classList.toggle('hot', on && w.classList.contains('hot-able')); });
  }
  let scrollQueued = false;
  const queueScroll = () => { if (scrollQueued) return; scrollQueued = true; requestAnimationFrame(() => { scrollQueued = false; onScroll(); }); };
  addEventListener('scroll', queueScroll, { passive: true });
  addEventListener('resize', queueScroll, { passive: true });
  onScroll();

  /* ---------- cursor, magnetic, hover preview ---------- */
  const cursor = q('#cursor'), label = q('#cursor-label');
  const preview = q('#hover-preview'), pImg = q('#hover-preview-img');
  const mouse = { x: innerWidth / 2, y: innerHeight / 2 }, ring = { x: mouse.x, y: mouse.y }, prev = { x: mouse.x, y: mouse.y };
  if (finePointer && !reduce) {
    body.classList.add('has-cursor');
    addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
    addEventListener('pointerdown', () => cursor.classList.add('down'));
    addEventListener('pointerup', () => cursor.classList.remove('down'));
    document.addEventListener('pointerover', e => {
      const work = e.target.closest('.work-row');
      const inter = e.target.closest('a,button,[role=button]');
      cursor.classList.toggle('view', !!work);
      cursor.classList.toggle('hover', !!inter && !work);
      label.textContent = work ? 'VIEW' : '';
      if (work && work.dataset.img) { pImg.src = work.dataset.img; preview.classList.add('show'); }
      else preview.classList.remove('show');
      world()?.setEnergy?.(inter ? 1 : 0);
    });
    const dot = q('.cursor-dot', cursor), ringEl = q('.cursor-ring', cursor);
    const loop = () => {
      ring.x += (mouse.x - ring.x) * .18; ring.y += (mouse.y - ring.y) * .18;
      prev.x += (mouse.x - prev.x) * .1; prev.y += (mouse.y - prev.y) * .1;
      dot.style.transform = `translate3d(${mouse.x}px,${mouse.y}px,0)`;
      ringEl.style.transform = `translate3d(${ring.x}px,${ring.y}px,0)`;
      label.style.left = ring.x + 'px'; label.style.top = ring.y + 'px';
      const vx = mouse.x - prev.x;
      preview.style.transform = `translate3d(${prev.x}px,${prev.y}px,0) translate(-50%,-50%) rotate(${Math.max(-12, Math.min(12, vx * .12))}deg)`;
      requestAnimationFrame(loop);
    };
    loop();
    // magnetic elements
    qa('[data-magnetic]').forEach(bindMagnet);
    new MutationObserver(() => qa('[data-magnetic]:not([data-mag-bound])').forEach(bindMagnet)).observe(document.body, { childList: true, subtree: true });
  }
  function bindMagnet(el) {
    el.dataset.magBound = '1';
    el.addEventListener('pointermove', e => {
      const b = el.getBoundingClientRect();
      const x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2;
      el.style.transform = `translate(${x * .22}px,${y * .3}px)`;
      el.style.setProperty('--gx', (e.clientX - b.left) + 'px'); el.style.setProperty('--gy', (e.clientY - b.top) + 'px');
    });
    el.addEventListener('pointerleave', () => { el.style.transition = 'transform .7s cubic-bezier(.16,1,.3,1)'; el.style.transform = ''; setTimeout(() => el.style.transition = '', 700); });
  }

  /* ---------- click empty space → pulse the core ---------- */
  document.addEventListener('pointerdown', e => {
    if (body.classList.contains('boot-locked')) return;
    if (e.target.closest('a,button,input,dialog,.boot,[role=button]')) return;
    world()?.pulse?.(1, e.clientX / innerWidth, e.clientY / innerHeight);
    sfx.thump();
  });

  /* ---------- sound (WebAudio, generated — no files) ---------- */
  const sfx = (() => {
    let ctx, master, on = false, drone;
    const ensure = () => {
      if (ctx) return;
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 380; filter.Q.value = 6; filter.connect(master);
      const lfo = ctx.createOscillator(), lfoGain = ctx.createGain(); lfo.frequency.value = .07; lfoGain.gain.value = 220; lfo.connect(lfoGain); lfoGain.connect(filter.frequency); lfo.start();
      drone = [55, 55.35, 82.4, 110.2].map((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = i < 2 ? 'sawtooth' : 'sine'; o.frequency.value = f; g.gain.value = i < 2 ? .05 : .035; o.connect(g); g.connect(filter); o.start(); return o; });
    };
    const blip = (freq, dur, type = 'sine', gain = .03, slide) => {
      if (!on || !ctx) return;
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + .02);
    };
    return {
      toggle() {
        ensure(); on = !on;
        if (ctx.state === 'suspended') ctx.resume();
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(on ? .55 : 0, ctx.currentTime, .6);
        if (on) blip(880, .25, 'sine', .04, 1320);
        return on;
      },
      tick: () => blip(2400 + Math.random() * 400, .04, 'sine', .012),
      thump: () => { blip(140, .5, 'sine', .12, 38); blip(1800, .15, 'triangle', .015, 900); },
      whoosh: () => blip(320, .4, 'sine', .04, 900)
    };
  })();
  const st = q('#sound-toggle');
  st.addEventListener('click', () => {
    const on = sfx.toggle();
    st.classList.toggle('on', on); st.setAttribute('aria-pressed', String(on));
    setText('sound-label', on ? 'SOUND ON' : 'SOUND OFF');
  });

  /* ---------- preloader + ready state ---------- */
  const pre = q('#preloader'), arc = q('#pre-arc'), count = q('#pre-count');
  let worldDone = false;
  const setProgress = v => { arc.style.strokeDashoffset = String(339.3 * (1 - v)); count.textContent = String(Math.round(v * 100)).padStart(2, '0'); };
  function worldFinished() {
    if (worldDone) return; worldDone = true; setProgress(1);
    setTimeout(() => { pre.classList.add('done'); checkReady(); }, 350);
  }
  addEventListener('world:progress', e => setProgress(e.detail || 0));
  addEventListener('world:ready', worldFinished);
  addEventListener('world:fail', worldFinished);
  if (window.HUB_WORLD_READY) worldFinished();
  setTimeout(worldFinished, 9000); // never block the site

  function checkReady() {
    const visible = !site.classList.contains('is-hidden') && !body.classList.contains('boot-locked');
    if (visible && worldDone) {
      if (!body.classList.contains('is-ready')) {
        body.classList.add('is-ready');
        world()?.intro?.();
        qa('.hero [data-scramble-auto]').forEach((el, i) => setTimeout(() => scramble(el, 1000), 400 + i * 200));
      }
    } else if (!visible && body.classList.contains('is-ready')) body.classList.remove('is-ready'); // guard: classList.remove always re-sets the attribute → would re-trigger the observer forever
  }
  new MutationObserver(checkReady).observe(site, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(checkReady).observe(body, { attributes: true, attributeFilter: ['class'] });
  checkReady();
})();
