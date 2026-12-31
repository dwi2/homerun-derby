import { CONFIG } from '../config.js';

// Clicks on menus and buttons are never swings.
export function isSwingEvent(event) {
  if (event.target?.closest?.('button, .panel')) return false;
  if (event.type === 'pointerdown') return event.button === 0 && event.isPrimary;
  return event.code === 'Space' && !event.repeat;
}

// Rather than a drag. Between pitches, only a tap swings.
function isTap(drag, liftedAt) {
  const { seconds, pixels } = CONFIG.touch.tap;
  return drag.strayed <= pixels && liftedAt - drag.startTime <= seconds * 1000;
}

// Fingers and styluses can't hover like a mouse.
const isTouch = (event) => event.pointerType === 'touch' || event.pointerType === 'pen';

// start: where the pointer counts as being until it first moves.
// aims(): whether a finger places the bat (drag, then lift to swing) or just swings.
// onRelease(time, tapped) is told whether the finger only tapped.
// onSwing and onRelease return whether that started a swing. If so, onHoldUp is
// called when the player lets go, or touches again after lifting to swing.
export function createInput(target, { onSwing, onPause, onMute, onMove, aims, onDrag, onRelease, onHoldUp }, start) {
  let { x: clientX, y: clientY } = start;
  let drag = null; // the finger moving the bat, and where it last was
  let swinging = null; // what started the last swing: a pointer's id, 'Space' or 'lift'

  function swing(by, event) {
    if (onSwing(event.timeStamp, clientX, clientY)) swinging = by;
  }

  function letGo(by, event) {
    if (swinging !== by) return;
    swinging = null;
    onHoldUp?.(event.timeStamp);
  }

  function touchDown(event) {
    if (drag || event.target?.closest?.('button, .panel')) return;
    letGo('lift', event);
    if (aims()) {
      const { pointerId: id, clientX: x, clientY: y, timeStamp: startTime } = event;
      drag = { id, x, y, startX: x, startY: y, startTime, strayed: 0 };
    }
    else swing(event.pointerId, event);
  }

  function touchMove(event) {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.strayed = Math.max(drag.strayed, Math.hypot(drag.x - drag.startX, drag.y - drag.startY));
    if (dx || dy) onDrag(dx, dy);
  }

  function track(event) {
    clientX = event.clientX;
    clientY = event.clientY;
    onMove?.(clientX, clientY);
  }

  target.addEventListener('pointermove', (event) => (isTouch(event) ? touchMove(event) : track(event)));
  target.addEventListener('pointerup', (event) => {
    letGo(event.pointerId, event);
    if (!isTouch(event) || drag?.id !== event.pointerId) return;
    touchMove(event);
    const tapped = isTap(drag, event.timeStamp);
    drag = null;
    if (onRelease(event.timeStamp, tapped)) swinging = 'lift';
  });
  // The phone took the finger over, for example for a system gesture.
  target.addEventListener('pointercancel', (event) => {
    if (drag?.id === event.pointerId) drag = null;
    if (swinging === event.pointerId) swinging = null;
  });
  target.addEventListener('pointerdown', (event) => {
    if (isTouch(event)) {
      touchDown(event);
      return;
    }
    track(event);
    if (isSwingEvent(event)) swing(event.pointerId, event);
  });
  target.addEventListener('keydown', (event) => {
    if (isSwingEvent(event)) {
      event.preventDefault(); // Space would scroll the page
      swing('Space', event);
    } else if (event.repeat) {
      return;
    } else if (event.code === 'Escape') {
      onPause();
    } else if (event.code === 'KeyM') {
      onMute?.();
    }
  });
  target.addEventListener('keyup', (event) => {
    if (event.code === 'Space') letGo('Space', event);
  });

  return {
    // Forgets the finger on the screen, so lifting it won't swing, and any swing
    // under way, so letting go won't hold it up.
    cancelDrag() {
      drag = null;
      swinging = null;
    },
  };
}
