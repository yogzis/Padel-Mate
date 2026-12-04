import type { RemoteGesture } from './remote-input';

export function remotePlatform(userAgent: string): 'iphone' | 'android' | 'other' {
  if (/iPhone/i.test(userAgent)) return 'iphone';
  return /Android/i.test(userAgent) ? 'android' : 'other';
}

// Provisional signature from iPhone Chrome recordings (2026-12-04).
// Finger contacts measured 48.58 px; remote Center measured 84.40 px.
// This is not a hardware identity and is deliberately isolated from Android calibration.
export function isIphoneCenterCandidate(event: Pick<PointerEvent, 'pointerType' | 'isPrimary' | 'width' | 'height'>): boolean {
  return event.pointerType === 'touch' && event.isPrimary
    && event.width >= 82 && event.width <= 87 && event.height >= 82 && event.height <= 87;
}

/** Install only while the live scoreboard has an assigned, enabled remote. */
export function listenForIphoneRemote(
  target: Window,
  onGesture: (gesture: RemoteGesture) => void,
  now: () => number = () => performance.now(),
): () => void {
  let contact: { id: number; x: number; y: number; started: number; moved: boolean } | null = null;
  let release: { id: number; x: number; y: number; until: number } | null = null;
  let wheel: { last: number; x: number; y: number; consumed: boolean } | null = null;
  const prevent = (event: Event) => { if (event.cancelable) event.preventDefault(); };
  const reset = () => { contact = null; release = null; wheel = null; };
  const down = (event: PointerEvent) => {
    if (!event.isTrusted) return;
    release = null;
    // A second contact or ordinary finger interaction cancels recognition.
    if (contact || !isIphoneCenterCandidate(event)) { contact = null; return; }
    contact = { id: event.pointerId, x: event.clientX, y: event.clientY, started: now(), moved: false };
    prevent(event);
  };
  const move = (event: PointerEvent) => {
    if (!event.isTrusted || !contact || event.pointerId !== contact.id) return;
    if (Math.hypot(event.clientX - contact.x, event.clientY - contact.y) > 12) contact.moved = true;
  };
  const up = (event: PointerEvent) => {
    if (!event.isTrusted || !contact || event.pointerId !== contact.id) return;
    const duration = now() - contact.started;
    const valid = !contact.moved && duration >= 50 && duration <= 350
      && Math.hypot(event.clientX - contact.x, event.clientY - contact.y) <= 12;
    contact = null;
    release = { id: event.pointerId, x: event.clientX, y: event.clientY, until: now() + 450 };
    prevent(event);
    if (valid) onGesture('center');
  };
  const cancel = (event: PointerEvent) => {
    if (event.isTrusted && contact?.id === event.pointerId) contact = null;
  };
  const touchStart = (event: TouchEvent) => {
    if (!event.isTrusted) return;
    if (event.touches.length !== 1) { contact = null; release = null; return; }
    if (contact) prevent(event);
    else release = null;
  };
  const click = (event: MouseEvent) => {
    if (!event.isTrusted || !release || now() > release.until) return;
    const matchesId = 'pointerId' in event && event.pointerId === release.id;
    const near = Math.hypot(event.clientX - release.x, event.clientY - release.y) <= 25;
    if (!matchesId && !near) return;
    prevent(event);
    event.stopImmediatePropagation();
  };
  const onWheel = (event: WheelEvent) => {
    if (!event.isTrusted || event.ctrlKey || event.deltaMode !== 0
      || !Number.isFinite(event.deltaX) || !Number.isFinite(event.deltaY)) return;
    if (!event.deltaX && !event.deltaY) return;
    prevent(event);
    const time = now();
    if (!wheel || time - wheel.last >= 250) wheel = { last: time, x: 0, y: 0, consumed: false };
    wheel.last = time;
    wheel.x += event.deltaX;
    wheel.y += event.deltaY;
    if (!wheel.consumed && Math.max(Math.abs(wheel.x), Math.abs(wheel.y)) >= 20) {
      // Consume before dispatch, including busy/grace-period rejection. The tail
      // must never become a new point or confirmation when React state changes.
      wheel.consumed = true;
      onGesture('swipe');
    }
  };
  target.addEventListener('pointerdown', down, true);
  target.addEventListener('pointermove', move, true);
  target.addEventListener('pointerup', up, true);
  target.addEventListener('pointercancel', cancel, true);
  target.addEventListener('touchstart', touchStart, { capture: true, passive: false });
  target.addEventListener('wheel', onWheel, { capture: true, passive: false });
  target.addEventListener('click', click, true);
  target.addEventListener('mousedown', click, true);
  target.addEventListener('mouseup', click, true);
  target.addEventListener('blur', reset);
  target.addEventListener('pagehide', reset);
  return () => {
    reset();
    target.removeEventListener('pointerdown', down, true);
    target.removeEventListener('pointermove', move, true);
    target.removeEventListener('pointerup', up, true);
    target.removeEventListener('pointercancel', cancel, true);
    target.removeEventListener('touchstart', touchStart, true);
    target.removeEventListener('wheel', onWheel, true);
    target.removeEventListener('click', click, true);
    target.removeEventListener('mousedown', click, true);
    target.removeEventListener('mouseup', click, true);
    target.removeEventListener('blur', reset);
    target.removeEventListener('pagehide', reset);
  };
}
