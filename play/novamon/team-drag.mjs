const dragThreshold = 6;
const scrollEdge = 64;

export function bindTeamDrag(screen, onMove) {
  let drag;
  let suppressClick = false;

  function start(event) {
    const handle = event.target.closest('.team-grip');
    if (!event.isPrimary || event.button !== 0 || drag) return;
    suppressClick = false;
    if (!handle) return;

    const rows = [...screen.querySelectorAll('[data-team-slot]')];
    const bounds = rows.map(row => row.getBoundingClientRect());
    const from = Number(handle.dataset.slot);
    const gap = bounds[1].top - bounds[0].bottom;
    drag = {
      handle, rows, bounds, from, to: from, step: bounds[from].height + gap,
      pointerId: event.pointerId, startY: event.clientY, y: event.clientY,
      startScroll: window.scrollY, active: false, frame: 0,
    };
    handle.setPointerCapture(event.pointerId);
  }

  function paint() {
    const { rows, bounds, from, y, startY, startScroll, step } = drag;
    const delta = y - startY + window.scrollY - startScroll;
    const midpoint = bounds[from].top + bounds[from].height / 2 + delta;
    const visualShift = Math.max(bounds[0].top - bounds[from].top,
      Math.min(bounds.at(-1).bottom - bounds[from].bottom, delta));
    // Measure against the rows' original centers so the moving preview cannot change the drop target.
    let to = 0;
    for (const [index, bound] of bounds.entries()) {
      if (index !== from && midpoint > bound.top + bound.height / 2) to++;
    }
    drag.to = to;
    for (const [i, row] of rows.entries()) {
      const shift = i === from ? visualShift : i > from && i <= to ? -step : i < from && i >= to ? step : 0;
      row.style.setProperty('--team-shift', shift + 'px');
    }
  }

  function scrollAndPaint() {
    const viewport = document.documentElement.clientHeight;
    const edge = Math.min(scrollEdge, viewport / 4);
    const nearTop = Math.max(0, edge - drag.y);
    const nearBottom = Math.max(0, drag.y - (viewport - edge));
    const scroll = Math.max(-edge, Math.min(edge, nearBottom - nearTop));
    if (scroll) window.scrollBy(0, scroll / 4);
    paint();
    drag.frame = requestAnimationFrame(scrollAndPaint);
  }

  function track(event) {
    if (event.pointerId !== drag?.pointerId) return;
    drag.y = event.clientY;
    if (drag.active || Math.abs(drag.y - drag.startY) < dragThreshold) return;
    drag.active = true;
    suppressClick = true;
    drag.rows[drag.from].classList.add('dragging');
    scrollAndPaint();
  }

  function cancel() {
    if (!drag) return;
    const { handle, pointerId, rows, from, frame } = drag;
    drag = undefined;
    cancelAnimationFrame(frame);
    rows[from].classList.remove('dragging');
    for (const row of rows) row.style.removeProperty('--team-shift');
    if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
  }

  function drop(event) {
    if (event.pointerId !== drag?.pointerId) return;
    if (drag.active) {
      drag.y = event.clientY;
      paint();
      const { from, to } = drag;
      cancel();
      if (from !== to) onMove(from, to);
    } else {
      cancel();
    }
  }

  screen.addEventListener('pointerdown', start);
  screen.addEventListener('pointermove', track);
  screen.addEventListener('pointerup', drop);
  for (const type of ['pointercancel', 'lostpointercapture']) {
    screen.addEventListener(type, event => {
      if (event.pointerId === drag?.pointerId) cancel();
    });
  }
  screen.addEventListener('click', event => {
    if (!suppressClick || event.detail === 0) return;
    suppressClick = false;
    event.stopImmediatePropagation();
    event.preventDefault();
  }, { capture: true });
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && drag) cancel();
  });
  window.addEventListener('blur', cancel);
  return { cancel };
}
