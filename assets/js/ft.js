(function(){
  const { reduce } = window.NW;

  ['pointerenter', 'pointerleave'].forEach(type => document.addEventListener(type, e => {
    const b = e.target instanceof Element && e.target.matches('.faq-btn, .cta, .cf-btn') ? e.target : null;
    if (!b) return;
    const r = b.getBoundingClientRect();
    b.style.setProperty('--x', (e.clientX - r.left) + 'px');
    b.style.setProperty('--y', (e.clientY - r.top) + 'px');
  }, true));

  (function footerFill(){
    const ft = document.getElementById('ft'), word = ft && ft.querySelector('.ft-cta-text span');
    if (!word) return;
    const st = { v:0 }, put = () => { word.style.backgroundPositionY = st.v.toFixed(2) + '%'; };
    const to = window.gsap && !reduce ? gsap.quickTo(st, 'v', { duration:1, ease:'power3.out', onUpdate:put }) : v => { st.v = v; put(); };
    const update = () => {
      const top = ft.getBoundingClientRect().top, h = word.offsetHeight;
      const p = !ft.classList.contains('is-flow') ? (word.getBoundingClientRect().bottom - top) / h
        : (innerHeight * 0.9 - word.getBoundingClientRect().top) / (innerHeight * 0.35);
      to(Math.min(1, Math.max(0, p)) * 100);
    };
    const fix = ft.querySelector('.ft-fix');
    const room = () => {
      ft.classList.remove('is-flow');
      const fh = fix ? fix.offsetHeight : 0;
      const flow = !fh || fh > innerHeight;
      ft.classList.toggle('is-flow', flow);
      ft.style.height = flow ? '' : fh + 'px';
      update();
    };
    addEventListener('scroll', update, { passive:true });
    addEventListener('resize', room);
    room();
  })();

  (function soonPop(){
    const pop = document.getElementById('soon-pop');
    if (!pop) return;
    const lenis = () => window.NW && window.NW.lenis;
    let lastFocus = null;
    const open = () => {
      lastFocus = document.activeElement;
      pop.hidden = false;
      requestAnimationFrame(() => pop.classList.add('is-open'));
      if (lenis()) lenis().stop();
      document.documentElement.classList.add('is-pop');
      pop.querySelector('.soon-btn').focus({ preventScroll:true });
    };
    const close = () => {
      pop.classList.remove('is-open');
      if (lenis()) lenis().start();
      document.documentElement.classList.remove('is-pop');
      setTimeout(() => { pop.hidden = true; }, 350);
      if (lastFocus) lastFocus.focus({ preventScroll:true });
    };
    document.addEventListener('click', e => {
      const t = e.target instanceof Element ? e.target : null;
      if (t && t.closest('[data-soon]')){ e.preventDefault(); open(); return; }
      if (t && t.closest('[data-soon-close]')) close();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) close(); });
  })();

  (function mouseDot(){
    if (!matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    const dot = document.createElement('div');
    dot.className = 'cursor'; dot.setAttribute('aria-hidden', 'true');
    dot.innerHTML = '<span class="cursor-label"><svg viewBox="0 0 8 13"><path d="M6.5 1.5L1.5 6.5l5 5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>DRAG<svg viewBox="0 0 8 13"><path d="M1.5 1.5l5 5-5 5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
    document.body.append(dot);
    document.querySelectorAll('.about-figure, .ring-stage, .faq-slider').forEach(el => el.classList.add('has-cursor'));
    const EASE = reduce ? 1 : 0.1;
    const to = { x:0, y:0 }, at = { x:0, y:0 };
    let seen = false;
    const frame = () => {
      at.x += (to.x - at.x) * EASE; at.y += (to.y - at.y) * EASE;
      dot.style.transform = 'translate3d(' + at.x.toFixed(1) + 'px,' + at.y.toFixed(1) + 'px,0) translate(-50%,-50%)';
      requestAnimationFrame(frame);
    };
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      to.x = e.clientX; to.y = e.clientY;
      if (!seen){ seen = true; at.x = to.x; at.y = to.y; requestAnimationFrame(frame); }
      dot.classList.add('is-on');
      const t = e.target instanceof Element ? e.target : null;
      const drag = !!(t && (t.closest('.ring-card, .ring-stage.is-dragging, .faq-slider') || (t.closest('.about-figure') && !t.closest('.mv-nav'))));
      dot.classList.toggle('is-drag', drag);
      const gone = !drag && !!(t && t.closest('.faq-btn:not(:disabled), .cta, .contact-form'));
      dot.classList.toggle('is-gone', gone);
      dot.classList.toggle('is-hover', !drag && !gone && !!(t && t.closest('a, button, [role="button"], label, select, summary')));
    }, { passive:true });
    document.documentElement.addEventListener('pointerleave', () => dot.classList.remove('is-on'));
    addEventListener('pointerdown', () => dot.classList.add('is-down'));
    addEventListener('pointerup', () => dot.classList.remove('is-down'));
  })();

  (function policyPop(){
    const base = (window.NW && window.NW.base) || (location.origin + '/');
    const cache = {};
    let open = null, from = null;
    const load = async name => {
      let el = document.getElementById('pop_' + name);
      if (el) return el;
      if (!cache[name]) cache[name] = fetch(base + 'inc/popup.php?name=' + encodeURIComponent(name), { credentials:'same-origin' }).then(r => (r.ok ? r.text() : '')).catch(() => '');
      const html = await cache[name];
      if (!html){ delete cache[name]; return null; }
      const tpl = document.createElement('template');
      tpl.innerHTML = html.trim();
      el = tpl.content.querySelector('.policy_pop');
      if (el) document.body.appendChild(el);
      return el;
    };
    const lenis = () => window.NW && window.NW.lenis;
    const close = () => {
      if (!open) return;
      const el = open;
      open = null;
      el.classList.remove('is-open');
      document.documentElement.classList.remove('is-pop');
      if (lenis()) lenis().start();
      el._rm = setTimeout(() => el.remove(), 300);
      if (from) from.focus();
    };
    const show = async (name, link) => {
      const el = await load(name);
      if (!el) return;
      clearTimeout(el._rm);
      if (open === el) return;
      close();
      open = el; from = link;
      if (link && link.dataset.popAgree) el.querySelectorAll('.policy_btn[data-pop-close]').forEach(b => { b.dataset.popAgree = link.dataset.popAgree; });
      el.hidden = false;
      void el.offsetWidth;
      el.classList.add('is-open');
      document.documentElement.classList.add('is-pop');
      if (lenis()) lenis().stop();
      const body = el.querySelector('.policy_body');
      if (body) body.scrollTop = 0;
      const btn = el.querySelector('.policy_close');
      if (btn) btn.focus();
    };
    document.addEventListener('click', e => {
      const o = e.target.closest('[data-pop-open]');
      if (o){ e.preventDefault(); return show(o.dataset.popOpen, o); }
      const c = e.target.closest('[data-pop-close]');
      if (c && open){
        const agree = c.dataset.popAgree && document.getElementById(c.dataset.popAgree);
        if (agree && !agree.checked){ agree.checked = true; agree.dispatchEvent(new Event('change', { bubbles:true })); }
        close();
      }
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  })();
})();
