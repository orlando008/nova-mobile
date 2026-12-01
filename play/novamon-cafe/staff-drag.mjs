export function bindStaffDrag(root, onDrop) {
  let drag;
  let suppressClick = false;

  function highlight() {
    const target = document.elementFromPoint(drag.x, drag.y)?.closest('[data-drop]:not(:disabled)');
    if (target === drag.target) return;
    drag.target?.classList.remove('drop-target');
    drag.target = target;
    target?.classList.add('drop-target');
  }

  function draw() {
    const viewport = document.documentElement.clientHeight;
    const edge = 95;
    const scroll = Math.max(0, drag.y - (viewport - edge)) - Math.max(0, edge - drag.y);
    if (scroll) window.scrollBy(0, Math.sign(scroll) * Math.min(Math.abs(scroll) / 4, 16));
    highlight();
    drag.ghost.style.left = drag.x + 'px';
    drag.ghost.style.top = drag.y + 'px';
    drag.frame = requestAnimationFrame(draw);
  }

  function cancel() {
    if (!drag) return;
    const { source, pointer, target, ghost, frame } = drag;
    drag = undefined;
    if (frame) cancelAnimationFrame(frame);
    target?.classList.remove('drop-target');
    ghost?.remove();
    if (source.hasPointerCapture(pointer)) source.releasePointerCapture(pointer);
  }

  root.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    suppressClick = false;
    const source = event.target.closest('.roster-mon');
    if (!source) return;
    drag = { source, pointer: event.pointerId, x: event.clientX, y: event.clientY, start: event.clientY };
    source.setPointerCapture(event.pointerId);
  });
  root.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.pointer) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (drag.ghost || Math.abs(drag.y - drag.start) < 6) return;
    suppressClick = true;
    drag.ghost = drag.source.querySelector('img').cloneNode();
    drag.ghost.classList.add('drag-portrait');
    document.body.append(drag.ghost);
    draw();
  });
  root.addEventListener('pointerup', event => {
    if (event.pointerId !== drag?.pointer) return;
    if (!drag.ghost) {
      cancel();
      return;
    }
    drag.x = event.clientX;
    drag.y = event.clientY;
    highlight();
    const mon = drag.source.dataset.mon;
    const target = drag.target?.dataset;
    cancel();
    if (target) onDrop(mon, target);
  });
  for (const event of ['pointercancel', 'lostpointercapture']) {
    root.addEventListener(event, e => { if (e.pointerId === drag?.pointer) cancel(); });
  }
  root.addEventListener('click', event => {
    if (!suppressClick || event.detail === 0) return;
    suppressClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  window.addEventListener('blur', cancel);
  return cancel;
}
