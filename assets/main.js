(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const replay = (el, cls) => { el.classList.remove(cls); void el.getBoundingClientRect(); el.classList.add(cls); };

  /* Tap a letter and the food reacts */
  $$('.letter').forEach(l => l.addEventListener('click', () => { replay(l, 'go'); navigator.vibrate?.(12); }));

  /* Set the plates down once, as each category arrives */
  const serve = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('served'); serve.unobserve(e.target); }
  }), { rootMargin: '0px 0px -18% 0px' });
  $$('.dishes').forEach(d => serve.observe(d));

  /* ---------- Order slip ---------- */
  const dishes = new Map($$('.photo').map(b => [b.dataset.id, { name: b.dataset.name, price: +b.dataset.price, el: b }]));
  const KEY = 'flavings-order';
  let order = {};
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    for (const id in saved) if (dishes.has(id) && saved[id] > 0) order[id] = Math.min(99, Math.floor(saved[id]));
  } catch {}
  const slip = $('#slip'), lines = $('#slip-lines'), say = $('#say'), copy = $('#copy');
  const rows = () => Object.entries(order).map(([id, n]) => ({ id, n, ...dishes.get(id) }));
  const total = () => rows().reduce((s, r) => s + r.n * r.price, 0);

  const draw = () => {
    const rs = rows(), count = rs.reduce((s, r) => s + r.n, 0);
    try { localStorage.setItem(KEY, JSON.stringify(order)); } catch {}
    dishes.forEach((d, id) => {
      const n = order[id] || 0;
      d.el.classList.toggle('has', n > 0);
      $('.plus', d.el).textContent = n || '+';
      d.el.setAttribute('aria-label', `Add ${d.name}, ${d.price} taka${n ? `. ${n} in your order` : ''}`);
    });
    $$('[data-count]').forEach(e => { e.textContent = count ? `Order (${count})` : 'Order'; });
    $('#float-order').hidden = !count;
    $('#slip-full').hidden = !count;
    $('#slip-empty').hidden = !!count;
    $('#slip-total').textContent = `${total()} Tk`;
    copy.textContent = 'Copy order';
    lines.innerHTML = rs.map(r => `<li class="flex items-center gap-3 py-2">
      <span class="flex-1 leading-snug font-semibold">${r.name}</span>
      <span class="flex items-center">
        <button type="button" class="size-11 text-xl font-bold" data-step="-1" data-for="${r.id}" aria-label="Remove one ${r.name}">−</button>
        <span class="w-6 text-center tabular-nums">${r.n}</span>
        <button type="button" class="size-11 text-xl font-bold" data-step="1" data-for="${r.id}" aria-label="Add one ${r.name}">+</button>
      </span>
      <span class="w-14 text-right font-semibold tabular-nums">${r.n * r.price}</span></li>`).join('');
  };
  const change = (id, by) => {
    const n = clamp((order[id] || 0) + by, 0, 99);
    if (n) order[id] = n; else delete order[id];
    draw();
  };

  document.addEventListener('click', e => {
    const add = e.target.closest('[data-add]');
    if (add) {
      const id = add.dataset.add;
      change(id, 1);
      const b = dishes.get(id).el;
      replay(b, 'pop');
      $$('.order-btn').forEach(o => replay(o, 'bump'));
      say.textContent = `${dishes.get(id).name} added. Total ${total()} taka.`;
      navigator.vibrate?.(10);
      return;
    }
    if (e.target.closest('[data-order]')) return slip.showModal();
    if (e.target === slip || e.target.closest('[data-close]')) return slip.close();
    const step = e.target.closest('[data-step]');
    if (step) {
      const { for: id, step: by } = step.dataset;
      change(id, +by);
      ($(`[data-for="${id}"][data-step="${by}"]`, lines) || $('[data-close]', slip)).focus();
    }
  });

  copy.addEventListener('click', async () => {
    const branch = $('input[name=branch]:checked').value;
    const text = [`Flavings order, ${branch} branch`, ...rows().map(r => `${r.n} x ${r.name}: ${r.n * r.price} Tk`), `Total: ${total()} Tk`].join('\n');
    try { await navigator.clipboard.writeText(text); }
    catch {
      const t = Object.assign(document.createElement('textarea'), { value: text });
      slip.append(t); t.select(); document.execCommand('copy'); t.remove();
    }
    copy.textContent = 'Order copied';
  });
  draw();

  /* ---------- Menu tabs follow the scroll ---------- */
  const nav = $('#menu-nav'), cats = $$('.cat'), chips = $$('a', nav);
  let lit;
  const spy = () => {
    const on = cats.filter(c => c.getBoundingClientRect().top <= 120).pop()?.id;
    if (on === lit) return;
    lit = on;
    chips.forEach(a => {
      if (a.hash.slice(1) !== on) return a.removeAttribute('aria-current');
      a.setAttribute('aria-current', 'true');
      nav.scrollTo({ left: a.offsetLeft - nav.clientWidth / 2 + a.offsetWidth / 2, behavior: calm ? 'auto' : 'smooth' });
    });
  };

  /* ---------- Four pastas, then the cheese pull ---------- */
  const track = $('#pasta-track'), steps = $$('.step'), layers = $$('[data-on]');
  const fork = $('#fork'), pull = $('#pull');
  const NS = 'http://www.w3.org/2000/svg';
  // [x on the fork, x on the pasta, y on the pasta, how far it stretches before it snaps]
  const strands = [[250, 170, 442, .74], [266, 214, 424, .9], [282, 256, 412, 2], [297, 292, 408, 2], [312, 330, 410, .83], [327, 372, 420, 2], [343, 424, 438, .66]]
    .map(s => { const p = document.createElementNS(NS, 'path'); pull.append(p); return [...s, p]; });
  const REST = 400, TOP = 118;

  const stretch = q => {
    const ty = mix(REST, TOP, q);
    fork.setAttribute('transform', `translate(0 ${ty.toFixed(1)})`);
    for (const [tx, bx, by, snap, el] of strands) {
      const y0 = ty + 12, len = by - y0;
      if (q < .04 || len < 6) { el.setAttribute('d', ''); continue; }
      if (q < snap) {
        const w = mix(11, snap > 1 ? 2.6 : 1.2, clamp(q / Math.min(snap, 1))), a = 11, b = mix(10, 17, q);
        el.setAttribute('d', `M${tx - a} ${y0}C${tx - w} ${y0 + len * .35} ${bx - w} ${by - len * .4} ${bx - b} ${by}L${bx + b} ${by}C${bx + w} ${by - len * .4} ${tx + w} ${y0 + len * .35} ${tx + a} ${y0}Z`);
      } else {
        const k = clamp((q - snap) / .14), up = mix(len * .42, 34, k), dn = mix(len * .4, 12, k);
        el.setAttribute('d', `M${tx - 11} ${y0}Q${tx} ${y0 + up * .3} ${tx} ${y0 + up}Q${tx} ${y0 + up * .3} ${tx + 11} ${y0}ZM${bx - 16} ${by}Q${bx} ${by - dn * .2} ${bx} ${by - dn}Q${bx} ${by - dn * .2} ${bx + 16} ${by}Z`);
      }
    }
  };

  const rail = $('#rail'), cng = $('#cng'), wheels = $$('.wheel', cng);
  let step = -1, queued = false;
  const frame = () => {
    queued = false;
    const vh = innerHeight;
    spy();
    const t = track.getBoundingClientRect();
    if (t.top < vh && t.bottom > -vh) {
      const p = clamp(-t.top / (t.height - vh));
      const n = p < .16 ? 0 : p < .32 ? 1 : p < .48 ? 2 : 3;
      if (n !== step) {
        step = n;
        steps.forEach((s, i) => s.classList.toggle('on', i === n));
        layers.forEach(l => l.classList.toggle('in', l.dataset.on.includes(n)));
      }
      const dip = clamp((p - .5) / .08), q = clamp((p - .62) / .33);
      stretch(q);
      if (!q) fork.setAttribute('transform', `translate(0 ${mix(-620, REST, dip).toFixed(1)})`);
    }
    const r = rail.getBoundingClientRect();
    if (r.top < vh && r.bottom > 0) {
      const p = calm ? .5 : clamp((vh - r.top) / (vh + r.height));
      const w = cng.getBoundingClientRect().width;
      const x = -w + p * (rail.clientWidth + w);
      cng.style.transform = `translateX(${x.toFixed(1)}px)`;
      wheels.forEach(el => { el.style.transform = `rotate(${(x * 2).toFixed(0)}deg)`; });
    }
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  frame();
})();
