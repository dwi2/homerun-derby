// Clicks on menus and buttons are never swings.
export function isSwingEvent(event) {
  if (event.target?.closest?.('button, .panel')) return false;
  if (event.type === 'pointerdown') return event.button === 0 && event.isPrimary;
  return event.code === 'Space' && !event.repeat;
}

// start: where the pointer counts as being until it first moves.
export function createInput(target, { onSwing, onPause, onMute, onMove }, start) {
  let { x: clientX, y: clientY } = start;

  function track(event) {
    clientX = event.clientX;
    clientY = event.clientY;
    onMove?.(clientX, clientY);
  }

  target.addEventListener('pointermove', track);
  target.addEventListener('pointerdown', (event) => {
    track(event);
    if (isSwingEvent(event)) onSwing(event.timeStamp, clientX, clientY);
  });
  target.addEventListener('keydown', (event) => {
    if (isSwingEvent(event)) {
      event.preventDefault(); // Space would scroll the page
      onSwing(event.timeStamp, clientX, clientY);
    } else if (event.repeat) {
      return;
    } else if (event.code === 'Escape') {
      onPause();
    } else if (event.code === 'KeyM') {
      onMute?.();
    }
  });
}
