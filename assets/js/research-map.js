(() => {
  const root = document.getElementById('jw-atlas');
  const find = selector => root.querySelector(selector);
  const map = find('.map');
  const routes = find('.routes');
  const context = routes.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tour = find('.tour');
  const tabs = root.querySelectorAll('.mobile-areas button');
  const groups = Array.from(root.querySelectorAll('.topic'), (area, i) => ({
    area,
    mobile: tabs[i],
    point: area.dataset.point.split(',').map(Number),
    papers: area.querySelectorAll('.paper')
  }));

  let activeGroup;
  let motion = 0;
  let advance = 0;

  // Canvas coordinates follow the actual image and headings at every breakpoint.
  function trace(animated) {
    cancelAnimationFrame(motion);
    const box = map.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const image = find('.figure').getBoundingClientRect();
    const compact = find('.mobile-areas').offsetWidth > 0;
    const dpi = Math.max(1.5, window.devicePixelRatio || 1);
    routes.width = Math.round(box.width * dpi);
    routes.height = Math.round(box.height * dpi);
    context.setTransform(dpi, 0, 0, dpi, 0, 0);
    const hot = getComputedStyle(find('.source')).color;
    const neutral = getComputedStyle(find('.caption')).color;
    const paths = groups.map(group => {
      const left = group.area.parentElement.classList.contains('west');
      const rect = group.area.querySelector('h3').getBoundingClientRect();
      const tx = image.left - box.left + image.width * group.point[0];
      const ty = image.top - box.top + image.height * group.point[1];
      const x = (left ? rect.right + 3 : rect.left - 3) - box.left;
      const y = rect.top - box.top + rect.height / 2;
      const bend = x + (tx - x) * 0.35;
      return {group, tx, ty, x, y, bend};
    });
    const start = performance.now();
    function paint(now) {
      const progress = animated && !reduced.matches ? Math.max(0, Math.min(1, (now - start) / 950)) : 1;
      context.clearRect(0, 0, box.width, box.height);
      for (const {group, tx, ty, x, y, bend} of paths) {
        const active = group === activeGroup;
        if (compact && !active) continue;
        const ink = active ? hot : neutral;
        context.strokeStyle = ink;
        context.fillStyle = ink;
        context.globalAlpha = active ? 1 : 0.51;
        context.lineWidth = active ? 1.55 : 0.85;
        context.lineJoin = 'round';
        if (!compact) {
          context.beginPath();
          context.moveTo(x, y);
          context.lineTo(bend, y);
          context.lineTo(tx, ty);
          context.stroke();
        }
        context.globalAlpha = active ? 1 : 0.85;
        context.beginPath();
        context.arc(tx, ty, active ? 5 : 3.1, 0, Math.PI * 2);
        context.fill();
        context.lineWidth = 1.4;
        context.strokeStyle = '#fff';
        context.stroke();
        if (!active) continue;
        context.strokeStyle = ink;
        context.globalAlpha = .85;
        context.beginPath();
        context.arc(tx, ty, 10 + 8 * Math.sin(progress * Math.PI), 0, Math.PI * 2);
        context.stroke();
        if (progress < 1 && !compact) {
          const u = 1 - Math.pow(1 - progress, 3);
          const pointX = u < .35 ? x + (bend - x) * u / .35 : bend + (tx - bend) * (u - .35) / .65;
          const pointY = u < .35 ? y : y + (ty - y) * (u - .35) / .65;
          context.beginPath();
          context.arc(pointX, pointY, 3.6, 0, Math.PI * 2);
          context.fill();
        }
      }
      context.globalAlpha = 1;
      motion = progress < 1 ? requestAnimationFrame(paint) : 0;
    }
    paint(start);
  }

  function show(group, paper, animate = true) {
    activeGroup = group;
    for (const item of groups) {
      item.area.classList.toggle('chosen', item === group);
      item.mobile.setAttribute('aria-pressed', String(item === group));
    }
    find('.paper[aria-current]')?.removeAttribute('aria-current');
    paper.setAttribute('aria-current', 'true');
    find('.source').textContent = paper.dataset.venue + ' · ' + paper.querySelector('time').textContent;
    find('.title').textContent = paper.dataset.title;
    find('.destination').href = paper.href;
    find('.destination span').textContent = paper.dataset.label;
    trace(animate);
  }

  function stopTour() {
    clearTimeout(advance);
    advance = 0;
    tour.querySelector('i').className = 'fas fa-play';
    tour.querySelector('span').textContent = reduced.matches ? 'Next topic' : 'Play tour';
  }

  for (const group of groups) {
    const select = (paper = group.papers[0]) => {
      stopTour();
      show(group, paper);
    };
    group.area.querySelector('h3 button').addEventListener('click', () => select());
    group.mobile.addEventListener('click', () => select());
    for (const paper of group.papers) {
      paper.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        select(paper);
      });
    }
  }

  // Walk from data collection through perception, reasoning and action to navigation and systems.
  const order = [1, 0, 3, 4, 2, 5].map(index => groups[index]);
  tour.addEventListener('click', () => {
    if (advance) return stopTour();
    let index = order.indexOf(activeGroup);
    let remaining = reduced.matches ? 1 : order.length;
    function next() {
      index = (index + 1) % order.length;
      show(order[index], order[index].papers[0]);
      if (--remaining === 0) return stopTour();
      tour.querySelector('span').textContent = 'Stop tour';
      tour.querySelector('i').className = 'fas fa-stop';
      advance = setTimeout(next, 3200);
    }
    next();
  });

  root.classList.add('ready');
  tour.hidden = false;
  find('.readout').hidden = false;
  stopTour();
  show(order[0], order[0].papers[0], false);
  const redraw = () => trace(false);
  // Keep the pulse visible if a new topic changes the mobile list height.
  const resize = new ResizeObserver(() => trace(Boolean(motion && tabs[0].offsetWidth)));
  resize.observe(map);
  resize.observe(find('.figure'));
  new MutationObserver(redraw).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  reduced.addEventListener('change', () => {
    stopTour();
    redraw();
  });
  document.fonts.ready.then(redraw);
})();
