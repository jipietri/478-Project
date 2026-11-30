// Book mode: one page at a time, turned with Next/Back, arrow keys or a swipe.
// Ch.4's steps are pages of their own; main.js listens for 'book:step' and 'book:show'.
(function () {
  const root = document.querySelector('main.viz-root');
  const pages = [...root.querySelectorAll(':scope > header.hero, :scope > section.chapter, :scope > footer.chapter')];
  const book = document.createElement('div');
  book.className = 'book';
  pages[0].before(book);
  pages.forEach(p => { p.classList.add('page'); book.appendChild(p); });

  // one view per page, except pages with steps (Ch.4), which get one view per step
  const views = [];
  pages.forEach(p => {
    const steps = p.querySelectorAll('.step');
    if (steps.length) steps.forEach((s, i) => views.push({ p, step: i }));
    else views.push({ p });
  });
  const title = p => {
    if (p.classList.contains('hero')) return 'Cover';
    const h = p.querySelector('h2'), num = h.querySelector('.num');
    const t = [...h.childNodes].filter(n => n !== num).map(n => n.textContent).join('').replace(/\s+/g, ' ').trim();
    return num ? `Ch. ${num.textContent.trim()}: ${t}` : t;
  };

  // navigation bar
  const nav = document.createElement('nav');
  nav.className = 'book-nav';
  nav.setAttribute('aria-label', 'Pages');
  nav.innerHTML = '<button type="button" class="bn-prev" aria-label="Previous page">← Back</button>' +
    '<div class="bn-mid"><div class="bn-label" aria-live="polite"></div><div class="bn-bar"><i></i></div></div>' +
    '<button type="button" class="bn-next" aria-label="Next page">Next →</button>';
  document.body.appendChild(nav);
  const prevB = nav.querySelector('.bn-prev'), nextB = nav.querySelector('.bn-next');
  const label = nav.querySelector('.bn-label'), bar = nav.querySelector('.bn-bar i');

  // a start button on the cover
  const start = document.createElement('button');
  start.type = 'button'; start.className = 'book-start'; start.textContent = 'Start reading →';
  start.addEventListener('click', () => go(cur + 1));
  pages[0].appendChild(start);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cur = -1, busy = false;

  function show(i, dir) {
    const v = views[i], old = cur >= 0 ? views[cur] : null;
    cur = i;
    if (v.step != null) {
      v.p.dataset.step = v.step;
      v.p.querySelectorAll('.step').forEach((s, k) => s.classList.toggle('active', k === v.step));
      v.p.dispatchEvent(new CustomEvent('book:step', { detail: { step: v.step } }));
    }
    if (!old || old.p !== v.p) {
      window.scrollTo(0, 0);
      if (old && !reduce) {
        // the page on top turns around its left edge, like a book
        const top = dir > 0 ? old.p : v.p;
        busy = true;
        top.classList.add(dir > 0 ? 'turn-next' : 'turn-prev');
        if (dir < 0) { v.p.classList.add('current'); old.p.classList.add('under'); }
        else v.p.classList.add('current');
        old.p.classList.remove('current');
        top.addEventListener('animationend', () => {
          top.classList.remove('turn-next', 'turn-prev');
          old.p.classList.remove('under');
          busy = false;
        }, { once: true });
      } else {
        if (old) old.p.classList.remove('current');
        v.p.classList.add('current');
      }
      v.p.dispatchEvent(new CustomEvent('book:show'));
    }
    const sub = v.step != null ? ` · step ${v.step + 1} of ${v.p.querySelectorAll('.step').length}` : '';
    label.textContent = `${i + 1} / ${views.length} · ${title(v.p)}${sub}`;
    bar.style.width = ((i + 1) / views.length * 100) + '%';
    prevB.disabled = i === 0; nextB.disabled = i === views.length - 1;
    history.replaceState(null, '', '#p' + (i + 1));
  }
  function go(i) {
    if (busy || i < 0 || i >= views.length || i === cur) return;
    show(i, i > cur ? 1 : -1);
  }

  prevB.addEventListener('click', () => go(cur - 1));
  nextB.addEventListener('click', () => go(cur + 1));
  document.addEventListener('keydown', e => {
    if (e.target.closest('input, select, textarea, [contenteditable]') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(cur + 1); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(cur - 1); }
  });
  let tx = null, ty = 0;
  book.addEventListener('touchstart', e => {
    tx = e.target.closest('input, select') ? null : e.touches[0].clientX; ty = e.touches[0].clientY;
  }, { passive: true });
  book.addEventListener('touchend', e => {
    if (tx == null) return;
    const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(dy)) go(cur + (dx < 0 ? 1 : -1));
    tx = null;
  }, { passive: true });

  const m = /^#p(\d+)$/.exec(location.hash);
  show(m ? Math.min(views.length, Math.max(1, +m[1])) - 1 : 0, 1);
})();
