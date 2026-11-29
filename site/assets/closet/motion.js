(() => {
  const root = document.getElementById('ramsey-closet');
  const scene = root.querySelector('.closet-scene');
  const detail = root.querySelector('.closet-detail');
  const title = detail.querySelector('h1');
  const notesLink = root.querySelector('.closet-notes-callout a');
  const notesDescription = notesLink.getAttribute('aria-describedby');
  const closetTitle = document.title;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobileLayout = matchMedia('(max-width: 560px)');
  const mobileHits = [...scene.querySelectorAll('.closet-hotspots-mobile .closet-hit')];
  const viewport = window.visualViewport;
  const projects = new Map(Array.from(scene.querySelectorAll('[data-swing]'), (element) => {
    const project = element.querySelector('[data-project]');
    const [x, y] = element.dataset.pin.split(' ').map(Number);
    return [project, {
      element, project, x, y,
      length: Number(element.dataset.depth),
      limit: Number(element.dataset.limit),
      stiffness: Number(element.dataset.stiffness),
      idleSway: Number(element.dataset.idleSway || 0),
      idlePeriod: Number(element.dataset.idlePeriod),
      mobile: element.ownerSVGElement.classList.contains('closet-hotspots-mobile'),
      angle: 0,
      velocity: 0
    }];
  }));

  const swinging = new Set();
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
  let frame = 0;
  let lastFrame = 0;
  let hovered;
  let gesture;
  let lastDrag;
  let showingDetail;

  function updateMobileGestures() {
    const top = viewport?.offsetTop ?? 0;
    const bottom = top + (viewport?.height ?? window.innerHeight);
    const allInView = mobileLayout.matches && !scene.hidden && mobileHits.every(element => {
      const bounds = element.getBoundingClientRect();
      return bounds.height > 0 && bounds.top >= top && bounds.bottom <= bottom;
    });
    scene.toggleAttribute('data-projects-in-view', allInView);
  }

  new ResizeObserver(updateMobileGestures).observe(scene);
  mobileLayout.addEventListener('change', updateMobileGestures);
  window.addEventListener('scroll', updateMobileGestures, { passive: true });
  window.addEventListener('resize', updateMobileGestures);
  viewport?.addEventListener('scroll', updateMobileGestures, { passive: true });
  viewport?.addEventListener('resize', updateMobileGestures);

  function rotate(piece, angle) {
    const nextAngle = clamp(angle, -piece.limit, piece.limit);
    if (nextAngle === piece.angle) return;
    piece.angle = nextAngle;
    if (piece.angle) {
      piece.element.setAttribute('transform', 'rotate(' + piece.angle.toFixed(3) + ' ' + piece.x + ' ' + piece.y + ')');
    } else {
      piece.element.removeAttribute('transform');
    }
  }

  function animate(now) {
    const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 1 / 30) : 1 / 60;
    lastFrame = now;
    let keepAnimating = false;
    for (const piece of projects.values()) {
      const swaysAtRest = piece.idleSway !== 0 && piece.mobile === mobileLayout.matches;
      if (!swaysAtRest && !swinging.has(piece)) continue;
      if (gesture?.piece === piece) {
        keepAnimating = true;
        continue;
      }
      const restingAngle = swaysAtRest
        ? piece.idleSway * Math.sin(2 * Math.PI * now / piece.idlePeriod)
        : 0;
      piece.velocity -= (piece.stiffness * (piece.angle - restingAngle) + 5.3 * piece.velocity) * dt;
      const next = piece.angle + piece.velocity * dt;
      if (Math.abs(next) > piece.limit) piece.velocity *= -.18;
      if (!swaysAtRest && Math.abs(next) < .04 && Math.abs(piece.velocity) < .3) {
        rotate(piece, 0);
        piece.velocity = 0;
        swinging.delete(piece);
      } else {
        rotate(piece, next);
        keepAnimating = true;
      }
    }
    frame = keepAnimating ? requestAnimationFrame(animate) : 0;
    if (!frame) lastFrame = 0;
  }

  function updateMotion() {
    if (!scene.hidden && !document.hidden && !reduceMotion.matches) {
      if (!frame) frame = requestAnimationFrame(animate);
      return;
    }
    cancelAnimationFrame(frame);
    frame = 0;
    lastFrame = 0;
    swinging.clear();
    for (const piece of projects.values()) {
      rotate(piece, 0);
      piece.velocity = 0;
    }
  }

  function release(piece, velocity) {
    if (scene.hidden || document.hidden || reduceMotion.matches) return;
    piece.velocity = clamp(velocity, -105, 105);
    swinging.add(piece);
    if (!frame) frame = requestAnimationFrame(animate);
  }

  function swayOnLoad() {
    if (scene.hidden || reduceMotion.matches) return;
    for (const piece of projects.values()) {
      const velocity = Number(piece.element.dataset.loadSway);
      const visible = piece.element.ownerSVGElement.getClientRects().length > 0;
      if (visible && velocity && gesture?.piece !== piece && !swinging.has(piece)) {
        release(piece, velocity);
      }
    }
  }

  scene.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    const project = event.target.closest('[data-project]');
    const piece = projects.get(project);
    if (!piece) return;
    const svg = piece.element.ownerSVGElement;
    const scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
    gesture = {
      piece,
      id: event.pointerId,
      touch: event.pointerType === 'touch',
      startX: event.clientX,
      startY: event.clientY,
      locksScroll: event.pointerType === 'touch' && scene.hasAttribute('data-projects-in-view'),
      angle: piece.angle,
      velocity: 0,
      sampled: event.timeStamp,
      pixelsPerDegree: Math.max(2, scale * piece.length * Math.PI / 180),
      dragged: false
    };
  });

  scene.addEventListener('pointermove', (event) => {
    if (gesture?.id === event.pointerId) {
      const { piece } = gesture;
      const dx = event.clientX - gesture.startX;
      const distance = gesture.locksScroll ? Math.hypot(dx, event.clientY - gesture.startY) : Math.abs(dx);
      if (!gesture.dragged && distance < 5) return;
      if (!gesture.dragged) {
        gesture.dragged = true;
        piece.element.dataset.held = '';
        piece.project.setPointerCapture(event.pointerId);
        swinging.delete(piece);
      }
      if (!reduceMotion.matches) {
        const previous = piece.angle;
        rotate(piece, gesture.angle - dx / gesture.pixelsPerDegree);
        const elapsed = Math.max((event.timeStamp - gesture.sampled) / 1000, .008);
        gesture.velocity = .35 * gesture.velocity + .65 * (piece.angle - previous) / elapsed;
        gesture.sampled = event.timeStamp;
      }
      return;
    }
    if (event.pointerType === 'touch') return;
    const project = event.target.closest('[data-project]');
    const piece = projects.get(project);
    if (!piece) {
      hovered = null;
      return;
    }
    if (hovered !== project) {
      hovered = project;
      release(piece, piece.velocity + (event.movementX < 0 ? 30 : -30));
    }
  });

  function finishPointer(event) {
    if (gesture?.id !== event.pointerId) return;
    const finished = gesture;
    const { piece } = finished;
    const cancelled = event.type === 'pointercancel';
    gesture = null;
    delete piece.element.dataset.held;
    if (finished.dragged) {
      const velocity = event.timeStamp - finished.sampled < 90 ? finished.velocity : 0;
      release(piece, cancelled ? 0 : velocity);
    } else if (finished.touch && !cancelled) {
      release(piece, piece.velocity - 42);
    }
    if (cancelled) return;
    lastDrag = finished.dragged ? { project: piece.project, at: performance.now() } : null;
  }
  window.addEventListener('pointerup', finishPointer);
  window.addEventListener('pointercancel', finishPointer);
  scene.addEventListener('click', (event) => {
    const project = event.target.closest('[data-project]');
    if (!lastDrag || !event.detail || performance.now() - lastDrag.at > 700 || lastDrag.project !== project) return;
    event.preventDefault();
    lastDrag = null;
  });
  scene.addEventListener('pointerleave', () => {
    hovered = null;
  });

  function showPage() {
    const next = location.hash === '#skull-cap';
    if (showingDetail === next) return;
    const initial = showingDetail === undefined;
    showingDetail = next;
    detail.hidden = !next;
    scene.hidden = next;
    document.title = next ? `${title.textContent.trim()} — ramsey hatoum` : closetTitle;
    if (next) {
      notesLink.removeAttribute('aria-describedby');
      root.dispatchEvent(new Event('pouch:open'));
      if (!initial) title.focus({ preventScroll: true });
    } else {
      notesLink.setAttribute('aria-describedby', notesDescription);
      root.dispatchEvent(new Event('pouch:close'));
    }
    if (!initial) window.scrollTo(0, 0);
    updateMobileGestures();
    updateMotion();
  }
  window.addEventListener('hashchange', showPage);
  document.addEventListener('visibilitychange', updateMotion);
  reduceMotion.addEventListener('change', updateMotion);
  showPage();
  if (document.readyState === 'complete') {
    swayOnLoad();
  } else {
    window.addEventListener('load', swayOnLoad, { once: true });
  }
})();
