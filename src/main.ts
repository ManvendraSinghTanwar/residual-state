import p5 from 'p5';
import { CONFIG } from './config';
import { getState, updateState, applyFeedbackStress, applyPreset, addStress } from './state';
import { initInput, updateInput } from './input';
import { initVisuals, updateVisuals, renderVisuals, getEntityCount, setAudioMetrics } from './visuals';
import { initAudio, startAudio, isAudioInitialized, updateTempo, toggleMute, getAudioMetrics, setVisualDensity, getAudioStream } from './audio';
import { initCollapse, updateCollapse } from './collapse';

// ===== Main Application =====

let lastFrameTime = performance.now();
let audioStarted = false;
let canvasElement: HTMLCanvasElement | null = null;
let entropyHistory: number[] = [];
const ENTROPY_HISTORY_MAX = 120;
let entropyCtx: CanvasRenderingContext2D | null = null;
let mediaRecorder: MediaRecorder | null = null;
let recordedChunks: Blob[] = [];
let isRecording = false;

/**
 * p5.js sketch
 */
const sketch = (p: p5) => {
  p.setup = () => {
    // Create canvas
    const canvas = p.createCanvas(CONFIG.WIDTH, CONFIG.HEIGHT);
    canvas.parent('canvas-container');
    canvasElement = canvas.elt as HTMLCanvasElement;
    
    // Initialize systems
    initVisuals(p);
    initInput(canvas.elt as HTMLCanvasElement);
    
    // Get UI elements
    const collapseText = document.getElementById('collapse-text');
    if (collapseText) {
      initCollapse(collapseText);
    }

    // Hide all buttons except start initially
    const muteBtn = document.getElementById('mute-btn');
    const recordBtn = document.getElementById('record-btn');
    if (muteBtn) muteBtn.style.display = 'none';
    if (recordBtn) recordBtn.style.display = 'none';

    // Audio init on first interaction
    const startButton = document.getElementById('start-btn');
    if (startButton) {
      startButton.addEventListener('click', async () => {
        if (!audioStarted) {
          await initAudio();
          startAudio();
          audioStarted = true;
          startButton.style.display = 'none';
          // Show other buttons
          if (muteBtn) muteBtn.style.display = 'inline-block';
          if (recordBtn) recordBtn.style.display = 'inline-block';
        }
      });
    }

    // Mute button
    const muteButton = document.getElementById('mute-btn');
    if (muteButton) {
      muteButton.addEventListener('click', () => {
        const muted: boolean = toggleMute();
        muteButton.textContent = muted ? '🔇 Unmute' : '🔊 Mute';
      });
    }

    // Preset buttons
    const presetButtons = document.querySelectorAll<HTMLButtonElement>('.preset-btn');
    presetButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.preset as 'calm' | 'fracture' | 'chaos' | undefined;
        if (preset) applyPreset(preset);
      });
    });

    // Entropy chart
    const entropyCanvas = document.getElementById('entropy-chart') as HTMLCanvasElement | null;
    if (entropyCanvas) {
      entropyCtx = entropyCanvas.getContext('2d');
    }

    // Record button (user-controlled, captures canvas + audio)
    const recordButton = document.getElementById('record-btn');
    if (recordButton) {
      recordButton.addEventListener('click', async () => {
        if (!canvasElement) return;

        if (isRecording) {
          // stop recording
          if (mediaRecorder && mediaRecorder.state === 'recording') mediaRecorder.stop();
          return;
        }

        if (!('MediaRecorder' in window)) {
          recordButton.textContent = 'Recording not supported';
          return;
        }

        // Ensure audio is initialized so Tone.js audio can be captured
        if (!audioStarted) {
          try {
            await initAudio();
            startAudio();
            audioStarted = true;
            // show mute button if hidden
            const muteBtn = document.getElementById('mute-btn');
            if (muteBtn) muteBtn.style.display = 'inline-block';
          } catch (e) {
            // Audio init may fail; proceed with canvas-only recording
            console.warn('Audio init failed for recording:', e);
          }
        }

        // capture canvas video
        const canvasStream = canvasElement.captureStream(60);

        // capture audio stream from Tone.js (if available)
        const audioStream = getAudioStream();

        // merge streams (video + audio) when audio available
        let combined: MediaStream;
        if (audioStream) {
          const tracks: MediaStreamTrack[] = [];
          canvasStream.getVideoTracks().forEach(t => tracks.push(t));
          audioStream.getAudioTracks().forEach(t => tracks.push(t));
          combined = new MediaStream(tracks);
        } else {
          combined = canvasStream; // fallback to canvas-only
        }

        recordedChunks = [];
        try {
          const options: MediaRecorderOptions = { mimeType: 'video/webm;codecs=vp9,opus' };
          mediaRecorder = new MediaRecorder(combined, options);
        } catch (e) {
          try {
            mediaRecorder = new MediaRecorder(combined);
          } catch (err) {
            recordButton.textContent = 'Recording failed';
            return;
          }
        }

        mediaRecorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) recordedChunks.push(event.data);
        };

        mediaRecorder.onstop = () => {
          const blob = new Blob(recordedChunks, { type: 'video/webm' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `residual-clip-${Date.now()}.webm`;
          a.click();
          URL.revokeObjectURL(url);
          recordButton.textContent = '⏺ Record';
          isRecording = false;
          mediaRecorder = null;
        };

        mediaRecorder.start();
        isRecording = true;
        recordButton.textContent = '■ Stop Recording';
      });
    }

    console.log('🎨 Residual State initialized');

    // Keyboard controls
    p.keyPressed = () => {
      if (p.key === ' ') {
        // Trigger manual collapse
        addStress(30);
        return false;
      }
      return true;
    };
  };

  p.draw = () => {
    // Calculate delta time
    const now = performance.now();
    const deltaTime = (now - lastFrameTime) / 1000;
    lastFrameTime = now;

    // Update systems
    updateInput(deltaTime);
    updateState(deltaTime);
    updateVisuals(deltaTime);
    updateCollapse();

    // Apply feedback stress
    const entityCount = getEntityCount();
    applyFeedbackStress(entityCount, deltaTime);
    setVisualDensity(entityCount);

    // Update tempo based on state
    if (isAudioInitialized()) {
      updateTempo();
      setAudioMetrics(getAudioMetrics());
    }

    // Render
    renderVisuals();

    // Update UI
    updateUI();
  };
};

/**
 * Update UI elements
 */
function updateUI(): void {
  const state = getState();

  // Stress bar
  const stressBar = document.getElementById('stress-fill');
  if (stressBar) {
    const stressPercent = (state.stress / CONFIG.COLLAPSE_THRESHOLD) * 100;
    stressBar.style.height = `${Math.min(stressPercent, 100)}%`;
    
    // Color shift as stress increases
    if (stressPercent > 80) {
      stressBar.style.background = 'linear-gradient(to top, #ff4444, #ff6666)';
    } else if (stressPercent > 50) {
      stressBar.style.background = 'linear-gradient(to top, #ffaa44, #ffcc66)';
    } else {
      stressBar.style.background = 'linear-gradient(to top, #44aaff, #66ccff)';
    }
  }

  // Cycle count
  const cycleCount = document.getElementById('cycle-count');
  if (cycleCount) {
    cycleCount.textContent = `Cycle ${state.cycleCount}: ${state.cycleId}`;
  }

  // Entropy display
  const entropyDisplay = document.getElementById('entropy-display');
  if (entropyDisplay) {
    entropyDisplay.textContent = `Entropy: ${state.entropy.toFixed(2)}`;
  }

  // Mutations display
  const mutationsDisplay = document.getElementById('mutations-display');
  if (mutationsDisplay) {
    const activeMutations = [
      state.mutationSeed.tempoBias !== 0 ? `🔥 Tempo ${state.mutationSeed.tempoBias > 0 ? '+' : ''}${state.mutationSeed.tempoBias}` : null,
      state.mutationSeed.colorBias !== 0 ? `🎨 Color shift` : null,
      state.mutationSeed.motionBias !== 0 ? `🌀 Motion bias` : null,
      state.mutationSeed.scaleMask.filter(v => !v).length > 0 ? `❄️ Notes removed: ${state.mutationSeed.scaleMask.filter(v => !v).length}` : null,
      state.minEntropyFloor > 0 ? `📊 Floor: ${state.minEntropyFloor.toFixed(2)}` : null,
    ].filter(Boolean);

    if (activeMutations.length > 0) {
      mutationsDisplay.textContent = `Mutations: ${activeMutations.join('  ')}`;
    } else {
      mutationsDisplay.textContent = 'No mutations yet';
    }
  }

  // Rule mode display
  const ruleModeDisplay = document.getElementById('rule-mode');
  if (ruleModeDisplay) {
    ruleModeDisplay.textContent = `Rule: ${state.ruleMode}`;
  }

  // Rule log
  const ruleLog = document.getElementById('rule-log');
  if (ruleLog) {
    ruleLog.innerHTML = state.ruleLog.map((entry) => `<div>${entry}</div>`).join('');
  }

  updateEntropyChart(state.entropy);
}

function updateEntropyChart(entropy: number): void {
  if (!entropyCtx) return;

  const ctx = entropyCtx;

  entropyHistory.push(entropy);
  if (entropyHistory.length > ENTROPY_HISTORY_MAX) {
    entropyHistory.shift();
  }

  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  ctx.clearRect(0, 0, width, height);

  // Grid
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1;
  for (let y = 0; y <= height; y += 20) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Line
  ctx.strokeStyle = '#44aaff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  entropyHistory.forEach((value, i) => {
    const x = (i / (ENTROPY_HISTORY_MAX - 1)) * width;
    const y = height - value * height;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Fill
  ctx.fillStyle = 'rgba(68, 170, 255, 0.2)';
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();
}

/**
 * Bootstrap the application
 */
new p5(sketch);
