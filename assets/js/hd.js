(function(){
  const root = document.documentElement;
  const reduce = false;

  let lenis = null;
  const tune = { wheel:0.8, duration:1.15, fillStart:60, fillEnd:90 };
  const touch = matchMedia('(hover: none), (pointer: coarse)').matches;
  if (!reduce && !touch && window.Lenis){
    lenis = new Lenis({ duration:tune.duration, wheelMultiplier:tune.wheel, easing:t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel:true });
    gsap.ticker.add(time => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute('href'), target = id.length > 1 ? document.getElementById(id.slice(1)) : null;
      if (!target && id !== '#top') return;
      e.preventDefault();
      lenis.scrollTo(target || 0);
    });
  }

  const bar = document.getElementById('top-bar');
  if (bar){
    let lastY = scrollY;
    const onScroll = () => {
      const y = scrollY;
      bar.classList.toggle('is-solid', y > 0);
      if (!root.classList.contains('is-menu')){
        if (y > lastY){ if (y > 1) bar.classList.add('is-up'); }
        else bar.classList.remove('is-up');
      }
      lastY = y;
    };
    addEventListener('scroll', onScroll, { passive:true });
    bar.classList.toggle('is-solid', scrollY > 0);
  }

  const menuBtn = document.querySelector('.menu-btn'), menu = document.getElementById('site-menu');
  if (menuBtn && menu){
    const theme = document.querySelector('meta[name="theme-color"]'), themeBase = theme && theme.content;
    const set = open => {
      if (theme) theme.content = open ? '#000000' : themeBase;
      root.classList.toggle('is-menu', open);
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      menuBtn.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
      menu.setAttribute('aria-hidden', open ? 'false' : 'true');
      if (lenis) open ? lenis.stop() : lenis.start();
      if (open && bar) bar.classList.remove('is-up');
    };
    menuBtn.addEventListener('click', () => set(!root.classList.contains('is-menu')));
    menu.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('is-menu')) set(false); });
  }

  window.NW = { root, reduce, lenis, tune };
})();
