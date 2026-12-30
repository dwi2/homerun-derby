// Clicks on menus and buttons are never swings.
export function isSwingEvent(event) {
  if (event.target?.closest?.('button, .panel')) return false;
  if (event.type === 'pointerdown') return event.button === 0 && event.isPrimary;
  return event.code === 'Space' && !event.repeat;
}

// Fingers and styluses can't hover like a mouse.
const isTouch = (event) => event.pointerType === 'touch' || event.pointerType === 'pen';

// start: where the pointer counts as being until it first moves.
// aims(): whether a finger places the bat (drag, then lift to swing) or just swings.
export function createInput(target, { onSwing, onPause, onMute, onMove, aims, onDrag, onRelease }, start) {
  let { x: clientX, y: clientY } = start;
  let drag = null; // the finger moving the bat, and where it last was

  function touchDown(event) {
    if (drag || event.target?.closest?.('button, .panel')) return;
    if (aims()) drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    else onSwing(event.timeStamp, event.clientX, event.clientY);
  }

  function touchMove(event) {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (dx || dy) onDrag(dx, dy);
  }

  function track(event) {
    clientX = event.clientX;
    clientY = event.clientY;
    onMove?.(clientX, clientY);
  }

  target.addEventListener('pointermove', (event) => (isTouch(event) ? touchMove(event) : track(event)));
  target.addEventListener('pointerup', (event) => {
    if (!isTouch(event) || drag?.id !== event.pointerId) return;
    touchMove(event);
    drag = null;
    onRelease(event.timeStamp);
  });
  // The phone took the finger over, for example for a system gesture.
  target.addEventListener('pointercancel', (event) => {
    if (drag?.id === event.pointerId) drag = null;
  });
  target.addEventListener('pointerdown', (event) => {
    if (isTouch(event)) {
      touchDown(event);
      return;
    }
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

  return {
    // Forgets the finger on the screen, so lifting it won't swing.
    cancelDrag() {
      drag = null;
    },
  };
}
