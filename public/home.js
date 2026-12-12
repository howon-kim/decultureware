'use strict';
(() => {
  const dock = document.querySelector('.dock'), footer = document.querySelector('.home-footer');
  const marks = [...document.querySelectorAll('.mark')], links = [...dock.querySelectorAll('a')];
  const canHover = matchMedia('(hover: hover)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Pointing at an app in the opening sentence turns the first screen its colour.
  for (const link of document.querySelectorAll('.hero a')) {
    const on = () => { for (const name of ['--bg', '--fg']) document.body.style.setProperty(name, getComputedStyle(link).getPropertyValue(name)); };
    const off = () => { document.body.style.removeProperty('--bg'); document.body.style.removeProperty('--fg'); };
    if (canHover) { link.addEventListener('mouseenter', on); link.addEventListener('mouseleave', off); }
    link.addEventListener('focus', () => link.matches(':focus-visible') && on());
    link.addEventListener('blur', off);
  }

  // Mark the app on screen. The dock leaves when the footer arrives, so it never covers text.
  let queued = 0;
  const sync = () => {
    queued = 0;
    let current = -1;
    marks.forEach((mark, i) => { if (mark.getBoundingClientRect().top < innerHeight * .5) current = i; });
    dock.classList.toggle('on', current >= 0 && footer.getBoundingClientRect().top > innerHeight - 60);
    if (current >= 0) dock.style.color = getComputedStyle(marks[current].nextElementSibling).color;
    links.forEach((link, i) => i === current ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current'));
  };
  addEventListener('scroll', () => { queued ||= requestAnimationFrame(sync); }, { passive: true });
  addEventListener('resize', sync);
  new MutationObserver(sync).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  sync();

  // Opening an app: name the parts its page shares with the panel, so the browser moves them into place.
  const share = event => {
    const url = event.type === 'pageswap' ? event.activation?.entry?.url : window.navigation?.activation?.from?.url;
    const slug = event.viewTransition && url && new URL(url).pathname.match(/\/apps\/([^/.]+)/)?.[1];
    const panel = slug && document.getElementById(slug)?.nextElementSibling;
    if (!panel) return;
    const parts = [panel.querySelector('.ic'), panel.querySelector('h2 a'), ...panel.querySelectorAll('.pics img')].filter(part => part.offsetWidth);
    const names = ['app-icon', 'app-name', 'app-shot-1', 'app-shot-2'];
    parts.forEach((part, i) => { part.style.viewTransitionName = names[i]; });
    const clear = () => parts.forEach(part => { part.style.viewTransitionName = ''; });
    event.viewTransition.finished.then(clear, clear);
  };
  addEventListener('pageswap', share);
  addEventListener('pagereveal', share);

  // Magnification: icons swell around the pointer and the bar widens with them.
  if (!canHover || calm) return;
  const UNIT = 62, GAP = 13, RANGE = UNIT * 2.6;
  const split = links.findIndex(link => link.previousElementSibling?.className === 'sep');
  const scale = links.map(() => 1);
  let pointer = null, running = 0;
  const tick = () => {
    const left = innerWidth / 2 - (links.length * UNIT + GAP) / 2;
    let moving = false;
    links.forEach((link, i) => {
      const center = left + (i + .5) * UNIT + (i >= split ? GAP : 0);
      const distance = pointer === null ? RANGE : Math.min(RANGE, Math.abs(pointer - center));
      const target = 1 + .62 * (1 + Math.cos(Math.PI * distance / RANGE)) / 2;
      scale[i] += (target - scale[i]) * .28;
      if (Math.abs(target - scale[i]) > .002) moving = true; else scale[i] = target;
      link.style.setProperty('--k', scale[i].toFixed(3));
    });
    running = moving ? requestAnimationFrame(tick) : 0;
  };
  const move = x => { pointer = x; running ||= requestAnimationFrame(tick); };
  dock.addEventListener('pointermove', event => { if (event.pointerType === 'mouse' && innerWidth > 800) move(event.clientX); });
  dock.addEventListener('pointerleave', () => move(null));
})();
