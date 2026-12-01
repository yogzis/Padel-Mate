export type SoundCue = 'point' | 'undo' | 'rejected';

export const SCORE_SOUND_MUTE_KEY = 'padel-mate-sound-muted';

type AudioContextConstructor = typeof AudioContext;

let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (sharedAudioContext) return sharedAudioContext;
  const AudioCtx = (
    window.AudioContext
    ?? (window as Window & { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext
  );
  if (!AudioCtx) return null;
  try {
    sharedAudioContext = new AudioCtx();
    return sharedAudioContext;
  } catch {
    return null;
  }
}

export function loadSoundMuted(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(SCORE_SOUND_MUTE_KEY) === 'true';
}

export function saveSoundMuted(isMuted: boolean): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SCORE_SOUND_MUTE_KEY, isMuted ? 'true' : 'false');
}

function scheduleTone(
  context: AudioContext,
  options: {
    frequency: number;
    startOffset: number;
    duration: number;
    gain: number;
    type: OscillatorType;
  },
): void {
  const start = context.currentTime + options.startOffset;
  const end = start + options.duration;
  const oscillator = context.createOscillator();
  const gainNode = context.createGain();
  oscillator.type = options.type;
  oscillator.frequency.setValueAtTime(options.frequency, start);

  gainNode.gain.setValueAtTime(0.0001, start);
  gainNode.gain.exponentialRampToValueAtTime(options.gain, start + 0.012);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, end);

  oscillator.connect(gainNode);
  gainNode.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(end + 0.01);
}

export function playScoreSound(cue: SoundCue, isMuted: boolean): void {
  if (isMuted) return;
  const context = getAudioContext();
  if (!context) return;

  const play = () => {
    try {
      if (cue === 'point') {
        scheduleTone(context, { frequency: 660, startOffset: 0, duration: 0.075, gain: 0.14, type: 'sine' });
        scheduleTone(context, { frequency: 880, startOffset: 0.065, duration: 0.11, gain: 0.16, type: 'sine' });
        return;
      }
      if (cue === 'undo') {
        scheduleTone(context, { frequency: 520, startOffset: 0, duration: 0.08, gain: 0.14, type: 'sine' });
        scheduleTone(context, { frequency: 360, startOffset: 0.075, duration: 0.11, gain: 0.14, type: 'sine' });
        return;
      }
      scheduleTone(context, { frequency: 220, startOffset: 0, duration: 0.07, gain: 0.09, type: 'triangle' });
      scheduleTone(context, { frequency: 185, startOffset: 0.08, duration: 0.09, gain: 0.08, type: 'triangle' });
    } catch {
      // Audio feedback is non-critical; ignore browser audio restrictions.
    }
  };

  if (context.state === 'suspended') {
    context.resume().then(play).catch(() => undefined);
    return;
  }
  play();
}
