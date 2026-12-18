(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Theme toggle with a circular reveal from the click point.
  document.querySelector('.theme').addEventListener('click', e => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    const apply = () => {
      root.dataset.theme = next;
      localStorage.setItem('theme', next);
    };
    if (!document.startViewTransition || reduce) return apply();
    const x = e.clientX, y = e.clientY;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(apply).ready.then(() => root.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 550, easing: 'cubic-bezier(.2, .7, .2, 1)', pseudoElement: '::view-transition-new(root)' },
    ));
  });

  const desktopWidth = matchMedia('(min-width: 961px)');
  const desktopPointer = matchMedia('(hover: hover) and (pointer: fine)');
  const isMobileOrTablet =
    Boolean(navigator.userAgentData?.mobile) ||
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet|Silk|Kindle/i.test(
      navigator.userAgent,
    ) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ||
    matchMedia('(pointer: coarse)').matches ||
    matchMedia('(hover: none)').matches;

  // Colour photo reveals on true mouse hover (never sticky CSS :hover on
  // mobile) and only while actively pressed on touch devices.
  const photo = document.querySelector('.photo');
  let lastTouch = -Infinity;
  addEventListener('touchstart', () => { lastTouch = performance.now(); }, { passive: true, capture: true });
  if (photo) {
    const photoInner = photo.querySelector('.photo-in') || photo;
    const setSpot = e => {
      const box = photoInner.getBoundingClientRect();
      photo.style.setProperty('--x', `${e.clientX - box.left}px`);
      photo.style.setProperty('--y', `${e.clientY - box.top}px`);
    };
    const clearPhoto = () => photo.classList.remove('on');
    photo.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse' || isMobileOrTablet || performance.now() - lastTouch < 1000) return;
      setSpot(e);
      photo.classList.add('on');
    });
    photo.addEventListener('pointerleave', e => {
      clearPhoto();
    });
    photo.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      lastTouch = performance.now();
      setSpot(e);
      photo.classList.add('on');
    });
    addEventListener('pointerup', e => {
      if (e.pointerType !== 'mouse') clearPhoto();
    }, { passive: true, capture: true });
    addEventListener('pointercancel', clearPhoto, { passive: true, capture: true });
    addEventListener('touchend', () => {
      lastTouch = performance.now();
      clearPhoto();
    }, { passive: true, capture: true });
    addEventListener('touchcancel', () => {
      lastTouch = performance.now();
      clearPhoto();
    }, { passive: true, capture: true });
    addEventListener('scroll', () => {
      if (isMobileOrTablet) clearPhoto();
    }, { passive: true });
    addEventListener('blur', clearPhoto);
    document.addEventListener('visibilitychange', clearPhoto);
    photo.addEventListener('contextmenu', e => {
      if (isMobileOrTablet) e.preventDefault();
      clearPhoto();
    });
    photo.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      photo.classList.toggle('on');
    });
    photo.addEventListener('blur', clearPhoto);
  }

  // Open résumé PDF in a new tab on desktop viewports with a fine mouse
  // pointer, and always in the same tab on mobile, tablets, touch taps, or
  // narrow viewports.
  const pdfLinks = [...document.querySelectorAll('a[data-pdf]')];
  const shouldOpenPdfInNewTab = () =>
    !isMobileOrTablet &&
    desktopWidth.matches &&
    desktopPointer.matches &&
    performance.now() - lastTouch >= 1500;
  const setPdfTargets = newTab => {
    pdfLinks.forEach(a => {
      if (newTab) {
        a.target = '_blank';
        a.rel = 'noopener';
      } else {
        a.removeAttribute('target');
        a.removeAttribute('rel');
      }
    });
  };
  const syncPdfTargets = () => setPdfTargets(shouldOpenPdfInNewTab());
  syncPdfTargets();
  desktopWidth.addEventListener('change', syncPdfTargets);
  desktopPointer.addEventListener('change', syncPdfTargets);
  pdfLinks.forEach(a => {
    a.addEventListener('touchstart', () => setPdfTargets(false), { passive: true });
    a.addEventListener('pointerdown', e => {
      setPdfTargets(e.pointerType === 'mouse' && shouldOpenPdfInNewTab());
    });
    a.addEventListener('click', () => {
      if (!shouldOpenPdfInNewTab()) {
        a.removeAttribute('target');
        a.removeAttribute('rel');
      }
    });
  });

  // Click-to-copy email in the footer.
  const copyBtn = document.querySelector('[data-copy]');
  const copyStatus = document.querySelector('[data-copy-status]');
  if (copyBtn) {
    let timer = 0;
    const label = copyBtn.querySelector('.copy-label');
    const email = copyBtn.dataset.copy;
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(email);
      } catch {
        const tmp = document.createElement('textarea');
        tmp.value = email;
        tmp.style.position = 'fixed';
        tmp.style.opacity = '0';
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand('copy');
        tmp.remove();
      }
      copyBtn.classList.add('copied');
      label.textContent = 'Copied!';
      if (copyStatus) copyStatus.textContent = `Copied ${email} to clipboard`;
      clearTimeout(timer);
      timer = setTimeout(() => {
        copyBtn.classList.remove('copied');
        label.textContent = email;
        if (copyStatus) copyStatus.textContent = '';
      }, 2200);
    });
  }

  const countUp = el => {
    if (reduce) return;
    const raw = el.dataset.count, to = parseFloat(raw), span = el.querySelector('span');
    const dec = (raw.split('.')[1] || '').length;
    const t0 = performance.now(), duration = 1200;
    const step = t => {
      const k = Math.min((t - t0) / duration, 1);
      const v = to * (1 - Math.pow(1 - k, 3));
      span.textContent = dec ? v.toFixed(dec) : Math.round(v);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const reveal = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('in');
    reveal.unobserve(entry.target);
    const counter = entry.target.querySelector('[data-count]');
    if (counter) countUp(counter);
  }), { rootMargin: '0px 0px -10% 0px', threshold: .1 });
  document.querySelectorAll('[data-reveal]').forEach(el => reveal.observe(el));

  // Scrollspy for the side nav.
  const links = [...document.querySelectorAll('aside nav a')];
  const sections = [...document.querySelectorAll('main section')];
  const activate = id => links.forEach(a => a.classList.toggle('on', a.hash === `#${id}`));
  const spy = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) activate(entry.target.id);
  }), { rootMargin: '-35% 0px -60% 0px' });
  sections.forEach(s => spy.observe(s));

  // Reading progress and timeline fill.
  const timeline = document.querySelector('.timeline');
  const jobs = timeline ? [...timeline.querySelectorAll('.job')] : [];
  const onScroll = () => {
    const max = root.scrollHeight - innerHeight;
    root.style.setProperty('--sp', max > 0 ? scrollY / max : 0);
    if (max > 0 && scrollY >= max - 2 && sections.length) activate(sections[sections.length - 1].id);
    if (!timeline) return;
    const box = timeline.getBoundingClientRect(), mark = innerHeight * .6;
    timeline.style.setProperty('--p', Math.min(Math.max((mark - box.top) / box.height, 0), 1));
    jobs.forEach(job => job.classList.toggle('lit', job.getBoundingClientRect().top + 30 < mark));
  };
  let frame = 0;
  addEventListener('scroll', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(onScroll);
  }, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  onScroll();

  // Cursor spotlight on precise pointers only.
  if (matchMedia('(pointer: fine)').matches) {
    addEventListener('pointermove', e => {
      root.style.setProperty('--mx', `${e.clientX}px`);
      root.style.setProperty('--my', `${e.clientY}px`);
    }, { passive: true });
  }
})();
