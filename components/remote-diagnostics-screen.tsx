'use client';

import { ArrowLeft, Download, RotateCcw, Radio, Menu, X, Check, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState, useRef } from 'react';
import { copy } from '../copy';

type ButtonId = 'up' | 'down' | 'left' | 'right' | 'center' | 'top-round';
type TestRun = { id: string; button: ButtonId; startedAt: string; endedAt: string | null };
type RecordedEvent = {
  runId: string;
  button: ButtonId;
  eventType: string;
  elapsedMs: number;
  isTrusted: boolean;
  details: Record<string, unknown>;
};

const BUTTONS: ButtonId[] = ['up', 'down', 'left', 'right', 'center'];
const MAX_EVENTS = 5000;
const SESSION_KEY = 'padel-mate-remote-diagnostics-v2';
const EVENTS = [
  'pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerrawupdate',
  'touchstart', 'touchmove', 'touchend', 'touchcancel',
  'mousedown', 'mousemove', 'mouseup', 'click', 'auxclick', 'dblclick', 'contextmenu',
  'keydown', 'keyup', 'keypress', 'wheel', 'scroll',
  'beforeinput', 'input', 'gamepadconnected', 'gamepaddisconnected',
] as const;

function details(event: Event): Record<string, unknown> {
  const result: Record<string, unknown> = { cancelable: event.cancelable, defaultPrevented: event.defaultPrevented };
  if (typeof PointerEvent !== 'undefined' && event instanceof PointerEvent) {
    Object.assign(result, {
      pointerType: event.pointerType, pointerId: event.pointerId,
      clientX: event.clientX, clientY: event.clientY,
      movementX: event.movementX, movementY: event.movementY,
      pressure: event.pressure, tiltX: event.tiltX, tiltY: event.tiltY,
      width: event.width, height: event.height,
      buttons: event.buttons, button: event.button, isPrimary: event.isPrimary,
    });
  } else if (typeof TouchEvent !== 'undefined' && event instanceof TouchEvent) {
    result.changedTouches = Array.from(event.changedTouches).map((touch) => ({
      identifier: touch.identifier, clientX: touch.clientX, clientY: touch.clientY,
      force: touch.force,
    }));
    result.touchCount = event.touches.length;
  } else if (event instanceof KeyboardEvent) {
    Object.assign(result, {
      key: event.key, code: event.code, location: event.location,
      repeat: event.repeat, ctrlKey: event.ctrlKey, shiftKey: event.shiftKey,
      altKey: event.altKey, metaKey: event.metaKey,
    });
  } else if (typeof WheelEvent !== 'undefined' && event instanceof WheelEvent) {
    Object.assign(result, { deltaX: event.deltaX, deltaY: event.deltaY,
      deltaZ: event.deltaZ, deltaMode: event.deltaMode,
      clientX: event.clientX, clientY: event.clientY });
  } else if (event instanceof MouseEvent) {
    Object.assign(result, { clientX: event.clientX, clientY: event.clientY,
      movementX: event.movementX, movementY: event.movementY,
      button: event.button, buttons: event.buttons, detail: event.detail });
  } else if (typeof InputEvent !== 'undefined' && event instanceof InputEvent) {
    result.inputType = event.inputType;
  } else if (event.type === 'scroll') {
    result.scrollX = window.scrollX;
    result.scrollY = window.scrollY;
  }
  if (event.type === 'gamepadconnected' || event.type === 'gamepaddisconnected') {
    const pad = (event as GamepadEvent).gamepad;
    result.gamepad = { index: pad?.index, id: pad?.id, mapping: pad?.mapping };
  }
  return result;
}

function environment() {
  return {
    userAgent: navigator.userAgent, platform: navigator.platform,
    language: navigator.language, maxTouchPoints: navigator.maxTouchPoints,
    viewport: { width: window.innerWidth, height: window.innerHeight },
    screen: { width: window.screen.width, height: window.screen.height },
    devicePixelRatio: window.devicePixelRatio,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    secureContext: window.isSecureContext,
  };
}

export default function RemoteDiagnosticsScreen() {
  const [selectedButton, setSelectedButton] = useState<ButtonId>('up');
  const [activeRun, setActiveRun] = useState<TestRun | null>(null);
  const [runs, setRuns] = useState<TestRun[]>([]);
  const [events, setEvents] = useState<RecordedEvent[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [restored, setRestored] = useState(false);
  const eventsRef = useRef(events);
  const [singleButtonMode, setSingleButtonMode] = useState(false);
  useEffect(() => { eventsRef.current = events; }, [events]);

  // A remote contact must never activate navigation, Stop, or clear controls.
  // Keep this guard installed even after the last sample completes.
  useEffect(() => {
    let penUntil = 0;
    const guard = (event: Event) => {
      const pointer = event as PointerEvent;
      if (event.type === 'pointerdown' && pointer.pointerType !== 'pen') penUntil = 0;
      if (pointer.pointerType === 'pen') penUntil = performance.now() + 700;
      if (['click', 'auxclick', 'dblclick', 'contextmenu'].includes(event.type)
        && (pointer.pointerType === 'pen' || performance.now() < penUntil)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    const names = ['pointerdown', 'pointerup', 'click', 'auxclick', 'dblclick', 'contextmenu'];
    names.forEach((name) => window.addEventListener(name, guard, true));
    return () => names.forEach((name) => window.removeEventListener(name, guard, true));
  }, []);

  // Recover sessions following browser refresh or Android navigation gestures.
  // Defer restoration until after mount to keep server/client hydration identical.
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const raw = window.sessionStorage.getItem(SESSION_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as {
            runs?: TestRun[]; events?: RecordedEvent[]; truncated?: boolean; selectedButton?: ButtonId;
          };
          const now = new Date().toISOString();
          if (Array.isArray(saved.runs)) {
            setRuns(saved.runs.map((run) => ({ ...run, endedAt: run.endedAt || now })));
          }
          if (Array.isArray(saved.events)) setEvents(saved.events.slice(0, MAX_EVENTS));
          if (saved.truncated === true) setTruncated(true);
          if (saved.selectedButton && BUTTONS.includes(saved.selectedButton)) {
            setSelectedButton(saved.selectedButton);
          }
        }
      } catch {
        // Private browsing or full storage quota can disable sessionStorage.
      }
      setRestored(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!restored) return;
    const snapshot = () => {
      try {
        window.sessionStorage.setItem(SESSION_KEY, JSON.stringify({
          runs, events, truncated, selectedButton,
        }));
      } catch {
        // Diagnostics remain usable in memory and can still be exported.
      }
    };
    snapshot();
    window.addEventListener('pagehide', snapshot);
    return () => window.removeEventListener('pagehide', snapshot);
  }, [restored, runs, events, truncated, selectedButton]);

  // Confine the diagnostics page to the visible viewport. Do not alter scoring pages.
  useEffect(() => {
    const oldBodyOverflow = document.body.style.overflow;
    const oldHtmlOverflow = document.documentElement.style.overflow;
    const oldOverscroll = document.documentElement.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehavior = 'none';
    return () => {
      document.body.style.overflow = oldBodyOverflow;
      document.documentElement.style.overflow = oldHtmlOverflow;
      document.documentElement.style.overscrollBehavior = oldOverscroll;
    };
  }, []);
  const summary = useMemo(() => BUTTONS.map((button) => ({
    button,
    tests: runs.filter((run) => run.button === button).length,
    eventCount: events.filter((event) => event.button === button).length,
  })), [runs, events]);

  useEffect(() => {
    if (!activeRun) return;
    const started = performance.now();
    let settle = 0;
    let received = false;
    let finishedContact = false;
    let count = eventsRef.current.length;
    let closed = false;
    const finish = () => {
      if (closed) return;
      closed = true;
      const endedAt = new Date().toISOString();
      setRuns((current) => current.map((run) => run.id === activeRun.id ? { ...run, endedAt } : run));
      const next = singleButtonMode ? undefined : BUTTONS.find((button) =>
        button !== activeRun.button && !eventsRef.current.some((event) => event.button === button));
      if (!next || count >= MAX_EVENTS) { setActiveRun(null); return; }
      const run: TestRun = { id: crypto.randomUUID(), button: next, startedAt: endedAt, endedAt: null };
      setSelectedButton(next);
      setRuns((current) => [...current, run]);
      setActiveRun(run);
    };
    const schedule = () => {
      window.clearTimeout(settle);
      if (finishedContact || count >= MAX_EVENTS) settle = window.setTimeout(finish, 450);
    };
    const observe = (event: Event) => {
      const target = event.target instanceof Element ? event.target : null;
      const isKeyboard = event instanceof KeyboardEvent;
      const isPen = typeof PointerEvent !== 'undefined'
        && event instanceof PointerEvent && event.pointerType === 'pen';
      const onControls = Boolean(target?.closest('[data-diagnostic-ui]'));
      const inEditable = Boolean(target?.closest('input, textarea, select, [contenteditable="true"]'));

      // UI finger taps (including Start/Stop) must never contaminate the dataset.
      // Pen-originated pointer events on top of controls are still useful diagnostics.
      const record = !inEditable && (isPen || isKeyboard || !onControls)
        && !(event.type === 'mousemove' && !(event as MouseEvent).buttons && !received);
      if (isKeyboard && onControls) (document.activeElement as HTMLElement | null)?.blur();
      if (record && count < MAX_EVENTS) {
        count += 1;
        if (count >= MAX_EVENTS) { setTruncated(true); }
        if (['pointerdown', 'mousedown', 'touchstart', 'keydown', 'wheel', 'input'].includes(event.type)) received = true;
        if (received && ['pointerup', 'mouseup', 'touchend', 'keyup', 'wheel', 'input'].includes(event.type)) finishedContact = true;
        if (['pointerdown', 'mousedown', 'touchstart', 'keydown'].includes(event.type)) finishedContact = false;
        schedule();
        const entry: RecordedEvent = {
          runId: activeRun.id, button: activeRun.button,
          eventType: event.type,
          elapsedMs: Math.round((performance.now() - started) * 100) / 100,
          isTrusted: event.isTrusted,
          // Capture original measurements before suppressing the browser's default.
          details: details(event),
        };
        setEvents((current) => {
          if (current.length >= MAX_EVENTS) {
            setTruncated(true);
            return current;
          }
          return [...current, entry];
        });
      }

      // Directional keyboard presses and remote swipe gestures must not scroll
      // the page or trigger pull-to-refresh during an active measurement.
      const scrollKey = isKeyboard && event.type === 'keydown'
        && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
          'PageUp', 'PageDown', 'Home', 'End', ' ', 'Spacebar'].includes(event.key);
      const scrollGesture = event.type === 'wheel' || event.type === 'touchmove';
      const penGesture = isPen && (event.type === 'pointerdown' || event.type === 'pointermove');
      if ((isKeyboard || scrollKey || scrollGesture || penGesture) && event.cancelable) {
        event.preventDefault();
      }
    };
    for (const eventName of EVENTS) {
      window.addEventListener(eventName, observe, { capture: true, passive: false });
    }
    // Gamepad buttons emit no ordinary pointer/keyboard events; sample changed states.
    let frame = 0;
    let previous = '';
    const poll = () => {
      if (typeof navigator.getGamepads === 'function') {
        const pads = Array.from(navigator.getGamepads()).filter((pad): pad is Gamepad => pad !== null)
          .map((pad) => ({
            index: pad.index, id: pad.id,
            buttons: pad.buttons.map((button) => ({ pressed: button.pressed, value: button.value })),
            axes: pad.axes.map((axis) => Math.round(axis * 1000) / 1000),
          }));
        const current = JSON.stringify(pads);
        if (previous && current !== previous && pads.length && count < MAX_EVENTS) {
          count += 1;
          if (pads.some((pad) => pad.buttons.some((button) => button.pressed) || pad.axes.some((axis) => Math.abs(axis) > 0.2))) received = true;
          finishedContact = received && pads.every((pad) => pad.buttons.every((button) => !button.pressed) && pad.axes.every((axis) => Math.abs(axis) <= 0.2));
          schedule();
          const entry: RecordedEvent = {
            runId: activeRun.id, button: activeRun.button, eventType: 'gamepad-state',
            elapsedMs: Math.round((performance.now() - started) * 100) / 100,
            isTrusted: true, details: { gamepads: pads },
          };
          setEvents((items) => {
            if (items.length >= MAX_EVENTS) {
              setTruncated(true);
              return items;
            }
            return [...items, entry];
          });
        }
        previous = current;
      }
      frame = window.requestAnimationFrame(poll);
    };
    frame = window.requestAnimationFrame(poll);
    return () => {
      for (const eventName of EVENTS) {
        window.removeEventListener(eventName, observe, { capture: true });
      }
      window.cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      closed = true;
    };
  }, [activeRun, singleButtonMode]);

  const start = (specific?: ButtonId) => {
    if (activeRun) return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const button = specific ?? BUTTONS.find((button) => !events.some((event) => event.button === button));
    if (!button || events.length >= MAX_EVENTS) return;
    setSingleButtonMode(Boolean(specific));
    setSelectedButton(button);
    setMenuOpen(false);
    const run: TestRun = {
      id: crypto.randomUUID(), button,
      startedAt: new Date().toISOString(), endedAt: null,
    };
    setRuns((current) => [...current, run]);
    setActiveRun(run);
  };
  const stop = () => {
    if (!activeRun) return;
    const endedAt = new Date().toISOString();
    setRuns((current) => current.map((run) => run.id === activeRun.id ? { ...run, endedAt } : run));
    setActiveRun(null);
  };
  const clearButton = (button: ButtonId) => {
    if (activeRun) return;
    setRuns((current) => current.filter((run) => run.button !== button));
    setEvents((current) => current.filter((event) => event.button !== button));
  };
  const reset = () => {
    if (activeRun) return;
    setRuns([]);
    setEvents([]);
    setTruncated(false);
  };
  const exportJson = () => {
    if (!runs.length) return;
    const payload = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      environment: environment(),
      runs: runs.map((run) => ({
        ...run, eventCount: events.filter((event) => event.runId === run.id).length,
      })),
      events,
      truncated,
      note: copy.remoteDiagnostics.exportNote,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'padel-mate-remote-events-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  return (
    <div className="diagnostics-viewport">
      <header className="diagnostics-topbar" data-diagnostic-ui>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="diagnostics-back" href="/"><ArrowLeft size={17} /> {copy.remoteDiagnostics.back}</a>
        <button type="button" className="secondary-button diagnostics-menu-button"
          disabled={activeRun !== null} onClick={() => setMenuOpen(true)}>
          <Menu size={19} /> {copy.remoteDiagnostics.menu}
        </button>
      </header>
      <main className="diagnostics-workspace">
        <div className="diagnostics-brief">
          <span className="eyebrow">{copy.remoteDiagnostics.eyebrow}</span>
          <h1>{copy.remoteDiagnostics.title}</h1>
          <p>{copy.remoteDiagnostics.compactIntro}</p>
        </div>
        <section className="diagnostics-guided" aria-label={copy.remoteDiagnostics.chooseButton}>
          <div className="diagnostics-remote-stage" data-diagnostic-ui>
            <div className="diagnostics-remote-photo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/diagnostics-remote.png" alt={copy.remoteDiagnostics.remoteImage} draggable={false} />
              <span className="diagnostics-unsafe" aria-hidden="true">×</span>
              {BUTTONS.map((button) => <button key={button} type="button"
                className={`diagnostics-hotspot hotspot-${button} ${selectedButton === button ? 'selected' : ''} ${activeRun?.button === button ? 'pulsing' : ''}`}
                aria-label={copy.remoteDiagnostics.buttonNames[button]} aria-pressed={selectedButton === button}
                disabled={Boolean(activeRun)} onClick={() => setSelectedButton(button)}>
                {events.some((event) => event.button === button) && <Check size={16} />}
              </button>)}
            </div>
          </div>
          <div className="diagnostics-guide" data-diagnostic-ui>
            <span className="eyebrow">{copy.remoteDiagnostics.progress(summary.filter((item) => item.eventCount > 0).length)}</span>
            <div className="diagnostics-status" role="status" aria-live="polite">
              <Radio size={22} />
              <h2>{activeRun ? copy.remoteDiagnostics.recording(copy.remoteDiagnostics.buttonNames[activeRun.button])
                : summary.every((item) => item.eventCount > 0) ? copy.remoteDiagnostics.complete
                : copy.remoteDiagnostics.ready(copy.remoteDiagnostics.buttonNames[selectedButton])}</h2>
              <p>{activeRun ? (singleButtonMode ? copy.remoteDiagnostics.pressSingle : copy.remoteDiagnostics.pressOnce) : summary.every((item) => item.eventCount > 0) ? copy.remoteDiagnostics.finishedHint : copy.remoteDiagnostics.tapStart}</p>
            </div>
            <div className="diagnostics-button-list">
              {summary.map(({ button, eventCount }) => <button type="button" key={button}
                className={selectedButton === button ? 'selected' : ''} disabled={Boolean(activeRun)}
                aria-pressed={selectedButton === button} onClick={() => setSelectedButton(button)}>
                <span>{copy.remoteDiagnostics.buttonNames[button]}</span>
                <span>{eventCount > 0 ? <Check size={16} aria-label={copy.remoteDiagnostics.recorded} /> : <span className="diagnostics-empty-dot" />}</span>
              </button>)}
            </div>
            <div className="diagnostics-selection-actions">
              <button className="quiet-button" disabled={Boolean(activeRun) || !restored || events.length >= MAX_EVENTS}
                onClick={() => start(selectedButton)}>{copy.remoteDiagnostics.recordSelected(copy.remoteDiagnostics.buttonNames[selectedButton])}</button>
              <button className="quiet-button" disabled={Boolean(activeRun) || !runs.some((run) => run.button === selectedButton)}
                aria-label={copy.remoteDiagnostics.clearSelected(copy.remoteDiagnostics.buttonNames[selectedButton])}
                onClick={() => clearButton(selectedButton)}><Trash2 size={17} /></button>
            </div>
          </div>
        </section>
        <p className="diagnostics-warning">{copy.remoteDiagnostics.unsafe}</p>
        {truncated && <p className="diagnostics-footnote">{copy.remoteDiagnostics.limitReached(MAX_EVENTS)}</p>}
      </main>
      <footer className="diagnostics-toolbar" data-diagnostic-ui>
        {activeRun ? (
          <button className="primary-button" type="button" onClick={stop}>{copy.remoteDiagnostics.stop}</button>
        ) : (
          <button className="primary-button" type="button" onClick={() => start()}
            disabled={!restored || events.length >= MAX_EVENTS || summary.every((item) => item.eventCount > 0)}>{copy.remoteDiagnostics.start}</button>
        )}
        <button className="secondary-button" type="button"
          disabled={activeRun !== null} onClick={() => setMenuOpen(true)}>
          <Menu size={17} /> {copy.remoteDiagnostics.resultsAndExport}
        </button>
      </footer>
      {menuOpen && !activeRun && (
        <div className="diagnostics-dialog-backdrop" data-diagnostic-ui>
          <section className="diagnostics-dialog" role="dialog" aria-modal="true"
            aria-label={copy.remoteDiagnostics.resultsAndExport}>
            <div className="diagnostics-dialog-head">
              <h2>{copy.remoteDiagnostics.resultsAndExport}</h2>
              <button className="quiet-button" type="button" onClick={() => setMenuOpen(false)}
                aria-label={copy.remoteDiagnostics.closeMenu}><X size={22} /></button>
            </div>
            <div className="diagnostics-dialog-content">
              <p className="diagnostics-footnote">{copy.remoteDiagnostics.localOnly}</p>
              <div className="diagnostics-results">
                {summary.map(({ button, tests, eventCount }) => (
                  <div key={button}>
                    <strong>{copy.remoteDiagnostics.buttonNames[button]}</strong>
                    <span>{copy.remoteDiagnostics.summary(tests, eventCount)}</span>
                  </div>
                ))}
              </div>
              <h3>{copy.remoteDiagnostics.recentEvents}</h3>
              {events.length === 0
                ? <p>{copy.remoteDiagnostics.noEvents}</p>
                : <ol className="diagnostics-event-list">{events.slice(-8).reverse().map((event, index) => (
                  <li key={event.runId + ':' + event.elapsedMs + ':' + index}>
                    <strong>{copy.remoteDiagnostics.buttonNames[event.button]}</strong>
                    {' · '}{event.eventType}{' · '}{event.elapsedMs}{' ms'}
                  </li>
                ))}</ol>}
              <p className="diagnostics-footnote">{copy.remoteDiagnostics.instructions}</p>
            </div>
            <div className="diagnostics-dialog-actions">
              <button className="primary-button" type="button" disabled={!runs.length}
                onClick={exportJson}><Download size={17} /> {copy.remoteDiagnostics.export}</button>
              <button className="secondary-button" type="button" disabled={!runs.length}
                onClick={() => { reset(); setMenuOpen(false); }}>
                <RotateCcw size={16} /> {copy.remoteDiagnostics.clear}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
