import * as Tone from 'tone';
import { CONFIG, AUDIO_CONFIG } from './config';
import { getState, getAvailableNotes } from './state';
import { clamp, map } from './utils';

// ===== Audio System =====

let synth: Tone.MonoSynth | null = null;
let noiseSynth: Tone.NoiseSynth | null = null;
let bassSynth: Tone.MonoSynth | null = null;
let reverb: Tone.Reverb | null = null;
let loop: Tone.Loop | null = null;
let isInitialized = false;
let isMuted = false;
let collapseActive = false;
let lastEntityCount = 0;
let currentTempo: number = CONFIG.BASE_TEMPO;
let currentDetune = 0;
let lastPulseIntensity = 0;
let _mediaStreamDestination: MediaStreamAudioDestinationNode | null = null;

/**
 * Initialize audio system (must be called after user interaction)
 */
export async function initAudio(): Promise<void> {
  if (isInitialized) return;

  await Tone.start();

  // Create melody synth
  synth = new Tone.MonoSynth({
    oscillator: { type: 'sine' },
    envelope: {
      attack: AUDIO_CONFIG.SYNTH_ATTACK,
      decay: 0.2,
      sustain: 0.3,
      release: AUDIO_CONFIG.SYNTH_RELEASE,
    },
  }).toDestination();

  // Create a MediaStream destination so we can capture audio for recording
  try {
    const rawCtx = Tone.getContext().rawContext as AudioContext;
    _mediaStreamDestination = rawCtx.createMediaStreamDestination();
  } catch (e) {
    _mediaStreamDestination = null;
  }

  // Also connect synths/reverb to mediaStreamDestination when available
  if (_mediaStreamDestination) {
    synth.connect(_mediaStreamDestination);
  }

  // Create noise synth for pulse
  noiseSynth = new Tone.NoiseSynth({
    noise: { type: 'white' },
    envelope: {
      attack: 0.001,
      decay: 0.1,
      sustain: 0,
    },
  }).toDestination();

  noiseSynth.volume.value = AUDIO_CONFIG.NOISE_VOLUME;
  if (_mediaStreamDestination) noiseSynth.connect(_mediaStreamDestination);

  // Create reverb for atmosphere
  reverb = new Tone.Reverb({
    decay: 2.5,
  }).toDestination();

  synth.connect(reverb);
  noiseSynth.connect(reverb);
  if (_mediaStreamDestination && reverb) reverb.connect(_mediaStreamDestination);

  // Create bass synth for collapse rumble
  bassSynth = new Tone.MonoSynth({
    oscillator: { type: 'sine' },
    envelope: {
      attack: 0.05,
      decay: 0.5,
      sustain: 0.2,
      release: 1.0,
    },
  }).toDestination();

  bassSynth.volume.value = -8;
  if (_mediaStreamDestination) bassSynth.connect(_mediaStreamDestination);

  isInitialized = true;
}

/**
 * Return a MediaStream of the audio output (if available).
 */
export function getAudioStream(): MediaStream | null {
  return _mediaStreamDestination ? _mediaStreamDestination.stream : null;
}

/**
 * Start the audio loop
 */
export function startAudio(): void {
  if (!isInitialized || loop) return;

  // Create a loop that triggers notes
  loop = new Tone.Loop((time) => {
    if (isMuted || collapseActive) return;

    const state = getState();
    const availableNotesBase = getAvailableNotes([...AUDIO_CONFIG.SCALE]);

    // Visual density reduces available notes (temporary, not permanent)
    const removeCount = Math.min(
      availableNotesBase.length - 1,
      Math.max(0, Math.floor(lastEntityCount * CONFIG.DENSITY_TO_SCALE_MASK))
    );
    const availableNotes = availableNotesBase.slice(0, Math.max(1, availableNotesBase.length - removeCount));

    if (availableNotes.length === 0) return;

    // Select note based on entity count
    const noteIndex = Math.floor(Math.random() * availableNotes.length);
    const note = availableNotes[noteIndex];

    // Apply detune based on entropy
    const detune = state.entropy * CONFIG.DETUNE_ENTROPY_MULTIPLIER;
    currentDetune = detune;
    
    if (synth) {
      synth.detune.value = detune;
      synth.triggerAttackRelease(note, '8n', time);
    }

    // Pulse noise on stressed beats
    if (state.stress > CONFIG.COLLAPSE_THRESHOLD * 0.3 && noiseSynth) {
      noiseSynth.triggerAttackRelease('16n', time);
      lastPulseIntensity = Math.min(1, state.stress / CONFIG.COLLAPSE_THRESHOLD);
    }

    // Decay pulse intensity over time
    lastPulseIntensity *= 0.9;
  }, '4n'); // quarter note interval

  updateTempo();
  loop.start(0);
  Tone.Transport.start();
}

/**
 * Update tempo based on state
 */
export function updateTempo(): void {
  if (!isInitialized) return;

  const state = getState();
  
  // Calculate tempo: base + stress + mutation bias
  const stressTempo = state.stress * CONFIG.TEMPO_STRESS_MULTIPLIER;
  const mutationTempo = state.mutationSeed.tempoBias;
  const finalTempo = clamp(
    CONFIG.BASE_TEMPO + stressTempo + mutationTempo,
    CONFIG.BASE_TEMPO,
    CONFIG.MAX_TEMPO
  );

  currentTempo = finalTempo;
  Tone.Transport.bpm.value = finalTempo;
}

/**
 * Trigger collapse sound breakdown
 */
export function triggerCollapseAudio(): void {
  collapseActive = true;

  if (!isInitialized || !synth || !noiseSynth || !bassSynth) return;

  const now = Tone.now();
  
  // MASSIVE bass drop (very low, loud rumble)
  bassSynth.volume.value = 0; // Louder for impact
  bassSynth.triggerAttackRelease('C1', '2n', now);
  bassSynth.frequency.exponentialRampToValueAtTime(15, now + 0.8); // Deeper drop
  
  // Harsh noise explosion (simulate crash)
  noiseSynth.volume.value = -5; // Much louder
  noiseSynth.triggerAttackRelease('4n', now);
  noiseSynth.triggerAttackRelease('16n', now + 0.2);
  noiseSynth.triggerAttackRelease('16n', now + 0.4);

  // Rapid descending glitch cascade (system breaking apart)
  for (let i = 0; i < 16; i++) {
    const time = now + i * 0.04; // Faster cascade
    const note = AUDIO_CONFIG.SCALE[Math.floor(Math.random() * AUDIO_CONFIG.SCALE.length)];
    const detune = -i * 200 - Math.random() * 100; // More chaotic
    
    synth.volume.value = -10 + i * 0.5; // Fade in slightly
    synth.detune.value = detune;
    synth.triggerAttackRelease(note, '64n', time);
  }
  
  // Distorted high-frequency screech (system failure)
  setTimeout(() => {
    if (synth) {
      synth.volume.value = -8;
      synth.detune.value = 0;
      synth.frequency.value = 3000;
      synth.triggerAttackRelease('32n', Tone.now());
      synth.frequency.value = 2200;
      synth.triggerAttackRelease('32n', Tone.now() + 0.05);
      synth.frequency.value = 1800;
      synth.triggerAttackRelease('32n', Tone.now() + 0.1);
    }
  }, 400);
  
  // Final impact boom
  setTimeout(() => {
    if (bassSynth) {
      bassSynth.triggerAttackRelease('C0', '8n', Tone.now());
    }
  }, 600);
  
  // Reset volumes after collapse
  setTimeout(() => {
    if (bassSynth) bassSynth.volume.value = -8;
    if (noiseSynth) noiseSynth.volume.value = AUDIO_CONFIG.NOISE_VOLUME;
    if (synth) synth.volume.value = 0;
  }, 1000);
}

/**
 * Stop audio after collapse
 */
export function stopAudio(): void {
  // Keep loop intact; just stop transport for silence
  Tone.Transport.stop();
  collapseActive = false;
}

/**
 * Resume audio after reset
 */
export function resumeAudio(): void {
  if (!isInitialized || !synth) return;
  
  collapseActive = false;
  
  // Brief harmonic resolution (beauty before chaos)
  const now = Tone.now();
  synth.triggerAttackRelease('C4', '0.5', now);
  synth.triggerAttackRelease('E4', '0.5', now + 0.1);
  synth.triggerAttackRelease('G4', '0.5', now + 0.2);
  
  if (loop && !isMuted) {
    updateTempo();
    loop.start(0);
    Tone.Transport.start();
  }
}

/**
 * Toggle mute
 */
export function toggleMute(): boolean {
  isMuted = !isMuted;
  
  if (isMuted) {
    Tone.Transport.stop();
  } else if (loop && isInitialized && !collapseActive) {
    Tone.Transport.start();
  }
  
  return isMuted;
}

/**
 * Get mute state
 */
export function getIsMuted(): boolean {
  return isMuted;
}

/**
 * Check if audio is initialized
 */
export function isAudioInitialized(): boolean {
  return isInitialized;
}

/**
 * Provide visuals with audio metrics
 */
export function getAudioMetrics(): { tempo: number; detune: number; pulse: number } {
  return {
    tempo: currentTempo,
    detune: currentDetune,
    pulse: lastPulseIntensity,
  };
}

/**
 * Update audio with current visual density
 */
export function setVisualDensity(count: number): void {
  lastEntityCount = count;
}
