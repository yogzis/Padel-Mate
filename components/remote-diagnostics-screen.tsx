'use client';

import { ArrowLeft, Download, RotateCcw, Radio } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { copy } from '../copy';
import { AppFooter } from './app-footer';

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

const BUTTONS: ButtonId[] = ['up', 'down', 'left', 'right', 'center', 'top-round'];
const MAX_EVENTS = 5000;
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
  const summary = useMemo(() => BUTTONS.map((button) => ({
    button,
    tests: runs.filter((run) => run.button === button).length,
    eventCount: events.filter((event) => event.button === button).length,
  })), [runs, events]);

  useEffect(() => {
    if (!activeRun) return;
    const started = performance.now();
    const observe = (event: Event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (!event.type.startsWith('key') && target?.closest('[data-diagnostic-ui]')) return;
      const entry: RecordedEvent = {
        runId: activeRun.id, button: activeRun.button,
        eventType: event.type, elapsedMs: Math.round((performance.now() - started) * 100) / 100,
        isTrusted: event.isTrusted, details: details(event),
      };
      setEvents((current) => {
        if (current.length >= MAX_EVENTS) {
          setTruncated(true);
          return current;
        }
        return [...current, entry];
      });
    };
    for (const eventName of EVENTS) {
      window.addEventListener(eventName, observe, { capture: true, passive: true });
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
        if (previous && current !== previous && pads.length) {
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
    };
  }, [activeRun]);

  const start = () => {
    if (activeRun) return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const run: TestRun = {
      id: crypto.randomUUID(), button: selectedButton,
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
    <div className="app-shell">
      <main className="page-content narrow-page diagnostics-page">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="back-button" href="/"><ArrowLeft size={16} /> {copy.remoteDiagnostics.back}</a>
        <div className="page-heading">
          <div>
            <span className="eyebrow">{copy.remoteDiagnostics.eyebrow}</span>
            <h1>{copy.remoteDiagnostics.title}</h1>
            <p>{copy.remoteDiagnostics.intro}</p>
          </div>
        </div>
        <section className="diagnostics-panel">
          <h2>{copy.remoteDiagnostics.chooseButton}</h2>
          <div className="diagnostics-button-grid" data-diagnostic-ui>
            {BUTTONS.map((button) => (
              <button type="button" key={button}
                className={selectedButton === button ? 'secondary-button selected' : 'secondary-button'}
                disabled={activeRun !== null} aria-pressed={selectedButton === button}
                onClick={() => setSelectedButton(button)}>
                {copy.remoteDiagnostics.buttonNames[button]}
              </button>
            ))}
          </div>
          <div className="diagnostics-recording" data-diagnostic-ui>
            <Radio size={20} />
            <div>
              <strong>{activeRun
                ? copy.remoteDiagnostics.recording(copy.remoteDiagnostics.buttonNames[activeRun.button])
                : copy.remoteDiagnostics.ready(copy.remoteDiagnostics.buttonNames[selectedButton])}</strong>
              <p>{activeRun ? copy.remoteDiagnostics.pressSeveralTimes : copy.remoteDiagnostics.tapStart}</p>
            </div>
          </div>
          <div className="diagnostics-actions" data-diagnostic-ui>
            {activeRun ? (
              <button className="primary-button" type="button" onClick={stop}>{copy.remoteDiagnostics.stop}</button>
            ) : (
              <button className="primary-button" type="button" onClick={start}>{copy.remoteDiagnostics.start}</button>
            )}
            <button className="secondary-button" type="button" disabled={activeRun !== null || runs.length === 0}
              onClick={exportJson}><Download size={17} /> {copy.remoteDiagnostics.export}</button>
            <button className="quiet-button" type="button" disabled={activeRun !== null || runs.length === 0}
              onClick={reset}><RotateCcw size={16} /> {copy.remoteDiagnostics.clear}</button>
          </div>
          <p className="diagnostics-footnote">{copy.remoteDiagnostics.instructions}</p>
          <p className="diagnostics-footnote">{copy.remoteDiagnostics.localOnly}</p>
          {truncated && <p className="sign-in-error">{copy.remoteDiagnostics.limitReached(MAX_EVENTS)}</p>}
        </section>
        <section className="diagnostics-panel">
          <h2>{copy.remoteDiagnostics.results}</h2>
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
        </section>
      </main>
      <AppFooter />
    </div>
  );
}
