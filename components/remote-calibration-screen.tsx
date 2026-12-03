'use client';

import { ArrowLeft, Bluetooth, CheckCircle2, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { copy } from '../copy';
import {
  CALIBRATION_SAMPLES_PER_ACTION, EMPTY_CALIBRATION_SAMPLES,
  REMOTE_MODEL_ID, deriveRemoteThresholds,
  type CalibrationAction, type CalibrationSamples,
} from '../lib/remote-calibration';
import type { RemoteGestureSample, RemoteGestureThresholds } from '../lib/remote-input';
import { AppFooter } from './app-footer';

const STEPS: CalibrationAction[] = ['swipe', 'center', 'top-round'];
const DEVICE_ID_KEY = 'padel-mate-device-id';

type ActiveContact = { pointerId: number; x: number; y: number; time: number };
type CalibrationResponse = { profile?: RemoteGestureThresholds | null; error?: string };

export default function RemoteCalibrationScreen() {
  const [deviceId] = useState(() => {
    if (typeof window === 'undefined') return '';
    let value = window.localStorage.getItem(DEVICE_ID_KEY);
    if (!value) {
      value = crypto.randomUUID();
      window.localStorage.setItem(DEVICE_ID_KEY, value);
    }
    return value;
  });
  const [selected, setSelected] = useState(false);
  const [recording, setRecording] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [samples, setSamples] = useState<CalibrationSamples>(EMPTY_CALIBRATION_SAMPLES);
  const [profile, setProfile] = useState<RemoteGestureThresholds | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [lastInput, setLastInput] = useState<{ type: string; length: number; duration: number } | null>(null);
  const [unsupported, setUnsupported] = useState('');
  const contact = useRef<ActiveContact | null>(null);
  const clickSuppression = useRef(0);

  useEffect(() => {
    if (!selected || !deviceId) return;
    const controller = new AbortController();
    fetch('/api/remote-calibration?' + new URLSearchParams({ deviceId, modelId: REMOTE_MODEL_ID }), {
      cache: 'no-store', signal: controller.signal,
    }).then(async (response) => {
      const data = await response.json() as CalibrationResponse;
      if (!response.ok) throw new Error(data.error ?? copy.calibration.fetchFailed);
      setProfile(data.profile ?? null);
    }).catch((caught: unknown) => {
      if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : copy.calibration.fetchFailed);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [selected, deviceId]);

  const current = STEPS[stepIndex];
  const collected = samples[current].length;
  const full = collected >= CALIBRATION_SAMPLES_PER_ACTION;
  const title = current === 'swipe'
    ? copy.calibration.swipeTitle
    : current === 'center' ? copy.calibration.centerTitle : copy.calibration.topTitle;
  const description = current === 'swipe'
    ? copy.calibration.swipeDescription
    : current === 'center' ? copy.calibration.centerDescription : copy.calibration.topDescription;

  // Trusted pen-pointer samples are the only inputs allowed into saved thresholds.
  // We observe touch/mouse for diagnostics only, never as calibration samples.
  useEffect(() => {
    if (!recording) return;
    const down = (event: PointerEvent) => {
      if (!event.isTrusted) return;
      if (event.pointerType !== 'pen') {
        setUnsupported(event.pointerType);
        return;
      }
      contact.current = {
        pointerId: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now(),
      };
      setUnsupported('');
      event.preventDefault();
    };
    const move = (event: PointerEvent) => {
      if (contact.current?.pointerId === event.pointerId) event.preventDefault();
    };
    const up = (event: PointerEvent) => {
      const active = contact.current;
      if (!active || active.pointerId !== event.pointerId) return;
      contact.current = null;
      const durationMs = performance.now() - active.time;
      const dx = event.clientX - active.x;
      const dy = event.clientY - active.y;
      clickSuppression.current = performance.now() + 450;
      event.preventDefault();
      setLastInput({ type: event.pointerType, length: Math.hypot(dx, dy), duration: durationMs });
      const sample: RemoteGestureSample = { dx, dy, durationMs };
      setSamples((previous) => {
        const action = STEPS[stepIndex];
        if (previous[action].length >= CALIBRATION_SAMPLES_PER_ACTION) return previous;
        return { ...previous, [action]: [...previous[action], sample] };
      });
    };
    const cancel = (event: PointerEvent) => {
      if (contact.current?.pointerId === event.pointerId) contact.current = null;
    };
    const click = (event: MouseEvent) => {
      if (performance.now() <= clickSuppression.current) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener('pointerdown', down, { capture: true });
    window.addEventListener('pointermove', move, { capture: true });
    window.addEventListener('pointerup', up, { capture: true });
    window.addEventListener('pointercancel', cancel, { capture: true });
    window.addEventListener('click', click, { capture: true });
    return () => {
      contact.current = null;
      window.removeEventListener('pointerdown', down, { capture: true });
      window.removeEventListener('pointermove', move, { capture: true });
      window.removeEventListener('pointerup', up, { capture: true });
      window.removeEventListener('pointercancel', cancel, { capture: true });
      window.removeEventListener('click', click, { capture: true });
    };
  }, [recording, stepIndex]);

  const begin = () => {
    setSamples(EMPTY_CALIBRATION_SAMPLES());
    setStepIndex(0);
    setRecording(true);
    setLastInput(null);
    setUnsupported('');
    setError('');
    setSuccess(false);
  };

  const finish = async () => {
    const thresholds = deriveRemoteThresholds(samples);
    if (!thresholds) {
      setError(copy.calibration.invalid);
      setRecording(false);
      return;
    }
    setSaving(true);
    setError('');
    setRecording(false);
    try {
      const response = await fetch('/api/remote-calibration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId, modelId: REMOTE_MODEL_ID, thresholds }),
      });
      const body = await response.json() as CalibrationResponse;
      if (!response.ok) throw new Error(body.error ?? copy.errors.saveFailed);
      setProfile(body.profile ?? thresholds);
      setSuccess(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : copy.errors.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="app-shell">
      <main className="page-content narrow-page calibration-page">
        {/* Full navigation preserves Worker route transitions, matching the admin screen. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="back-button" href="/"><ArrowLeft size={16} /> {copy.calibration.back}</a>
        <section className="page-heading">
          <div>
            <span className="eyebrow">{copy.calibration.eyebrow}</span>
            <h1>{copy.calibration.title}</h1>
            <p>{copy.calibration.intro}</p>
          </div>
        </section>
        <h2>{copy.calibration.chooseModel}</h2>
        <button type="button" className={'calibration-model ' + (selected ? 'selected' : '')}
          onClick={() => {
            if (!selected) {
              setLoading(true);
              setError('');
              setSelected(true);
            }
          }} aria-pressed={selected}>
          <span className="calibration-model-icon"><Bluetooth size={34} /></span>
          <span><strong>{copy.calibration.modelName}</strong>
            <small>{copy.calibration.modelDescription}</small>
            <small>{copy.calibration.modelArtwork}</small>
          </span>
          <span className="calibration-model-choice">{selected ? copy.calibration.selected : copy.calibration.selectModel}</span>
        </button>
        {selected && (
          <section className="calibration-panel" aria-live="polite">
            <h2>{copy.calibration.currentDevice}</h2>
            {loading ? <p>{copy.calibration.loading}</p> : (
              <p>{profile ? copy.calibration.savedProfile : copy.calibration.noProfile}</p>
            )}
            {success && <p className="calibration-success"><CheckCircle2 size={17} /> {copy.calibration.saved}</p>}
            {error && <p className="sign-in-error" role="alert">{error}</p>}
            {!recording && (
              <button className="primary-button" type="button" disabled={!deviceId || loading || saving}
                onClick={begin}>
                <RotateCcw size={16} />
                {profile ? copy.calibration.retrain : copy.calibration.begin}
              </button>
            )}
            {recording && (
              <div className="calibration-recording">
                <span className="eyebrow">{copy.calibration.stepTitle(stepIndex + 1, STEPS.length)}</span>
                <h3>{title}</h3>
                <p>{description}</p>
                <strong>{copy.calibration.progress(collected, CALIBRATION_SAMPLES_PER_ACTION)}</strong>
                <p>{copy.calibration.waiting}</p>
                {lastInput && <p>{copy.calibration.observed(lastInput.type, lastInput.length, lastInput.duration)}</p>}
                {unsupported && <p className="sign-in-error" role="status">{copy.calibration.unsupported(unsupported)}</p>}
                <div className="calibration-actions">
                  {stepIndex < STEPS.length - 1 ? (
                    <button className="primary-button" disabled={!full} onClick={() => { setStepIndex(stepIndex + 1); setLastInput(null); }}>
                      {copy.calibration.next}
                    </button>
                  ) : (
                    <button className="primary-button" disabled={!full || saving} onClick={() => void finish()}>
                      {saving ? copy.calibration.saving : copy.calibration.save}
                    </button>
                  )}
                  <button className="secondary-button" onClick={begin} type="button">{copy.calibration.retry}</button>
                </div>
              </div>
            )}
            <p className="calibration-footnote">{copy.calibration.securityNote}</p>
            <p className="calibration-footnote">{copy.calibration.deviceNote}</p>
          </section>
        )}
      </main>
      <AppFooter />
    </div>
  );
}
