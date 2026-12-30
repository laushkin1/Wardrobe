const handleSelector = '.reorder-handle';
const itemSelector = '[data-reorder-item]';
const listSelector = '[data-reorder-list]';

export function enableOutfitReordering(moveItem) {
  let selectedHandle;
  let drag;
  let dragged = false;

  function selectHandle(handle) {
    selectedHandle?.setAttribute('aria-pressed', 'false');
    selectedHandle = handle;
    selectedHandle?.setAttribute('aria-pressed', 'true');
  }

  function placeItem(handle, target) {
    const item = handle.closest(itemSelector);
    if (!item || !target || item === target || item.parentElement !== target.parentElement) return;
    selectHandle();
    moveItem(item.dataset.reorderItem, target.dataset.reorderItem);
    handle.focus({ preventScroll: true });
  }

  function highlightTarget() {
    const target = document.elementFromPoint(drag.x, drag.y)?.closest(itemSelector);
    const next = target?.parentElement === drag.list && target !== drag.item ? target : null;
    if (drag.target === next) return;
    drag.target?.classList.remove('reorder-target');
    next?.classList.add('reorder-target');
    drag.target = next;
  }

  function scrollDuringDrag() {
    if (!drag?.active || !drag.list.isConnected) return;
    const tray = drag.list.classList.contains('draft-thumbnails');
    const area = tray ? drag.list.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
    const edge = Math.min(48, (area.bottom - area.top) / 4);
    if (drag.y >= area.top && drag.y <= area.bottom) {
      const scroller = tray ? drag.list : document.scrollingElement;
      if (drag.y < area.top + edge) scroller.scrollTop -= 12;
      if (drag.y > area.bottom - edge) scroller.scrollTop += 12;
    }
    highlightTarget();
    drag.frame = requestAnimationFrame(scrollDuringDrag);
  }

  function finishDrag(drop = false) {
    if (!drag) return;
    const { handle, item, target, frame, active } = drag;
    drag = undefined;
    if (!active) return;
    cancelAnimationFrame(frame);
    item.classList.remove('reorder-source');
    target?.classList.remove('reorder-target');
    dragged = true;
    if (drop) placeItem(handle, target);
  }

  document.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary) return;
    if (drag && !drag.handle.isConnected) finishDrag();
    dragged = false;
    const handle = event.target.closest(handleSelector);
    if (!handle || event.button !== 0 || drag) return;
    const item = handle.closest(itemSelector);
    const list = item.closest(listSelector);
    drag = {
      handle, item, list, pointerId: event.pointerId,
      startX: event.clientX, startY: event.clientY,
    };
    handle.setPointerCapture(event.pointerId);
  });

  document.addEventListener('pointermove', (event) => {
    if (event.pointerId !== drag?.pointerId) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (drag.active || Math.hypot(drag.x - drag.startX, drag.y - drag.startY) < 6) return;
    drag.active = true;
    selectHandle();
    drag.item.classList.add('reorder-source');
    scrollDuringDrag();
  });

  document.addEventListener('pointerup', (event) => {
    if (event.pointerId !== drag?.pointerId) return;
    if (drag.active) {
      drag.x = event.clientX;
      drag.y = event.clientY;
      highlightTarget();
    }
    finishDrag(true);
  });

  for (const type of ['pointercancel', 'lostpointercapture']) {
    document.addEventListener(type, (event) => {
      if (event.pointerId === drag?.pointerId) finishDrag();
    });
  }

  document.addEventListener('click', (event) => {
    if (dragged && event.detail) {
      dragged = false;
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    const handle = event.target.closest(handleSelector);
    if (!handle) return selectHandle();
    const selected = selectedHandle?.closest(itemSelector);
    const target = handle.closest(itemSelector);
    if (selectedHandle === handle) selectHandle();
    else if (selected?.parentElement === target.parentElement) placeItem(selectedHandle, target);
    else selectHandle(handle);
  }, true);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (drag) finishDrag();
      selectHandle();
      return;
    }
    const handle = event.target.closest(handleSelector);
    if (!handle) return;
    const item = handle.closest(itemSelector);
    const previous = ['ArrowUp', 'ArrowLeft'].includes(event.key);
    if (!previous && !['ArrowDown', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const target = previous ? item.previousElementSibling : item.nextElementSibling;
    if (!target) return;
    placeItem(handle, target);
    handle.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
}
