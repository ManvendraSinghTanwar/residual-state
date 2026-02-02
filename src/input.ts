import { CONFIG } from './config';
import { addStress } from './state';
import { distance } from './utils';

// ===== Input Tracking =====

interface InputState {
  isPointerDown: boolean;
  pointerX: number;
  pointerY: number;
  lastPointerX: number;
  lastPointerY: number;
  pointerSpeed: number;
  holdStartTime: number;
}

const inputState: InputState = {
  isPointerDown: false,
  pointerX: 0,
  pointerY: 0,
  lastPointerX: 0,
  lastPointerY: 0,
  pointerSpeed: 0,
  holdStartTime: 0,
};

/**
 * Initialize input listeners
 */
export function initInput(canvas: HTMLCanvasElement): void {
  // Mouse events
  canvas.addEventListener('mousedown', handlePointerDown);
  canvas.addEventListener('mouseup', handlePointerUp);
  canvas.addEventListener('mousemove', handlePointerMove);
  canvas.addEventListener('mouseleave', handlePointerUp);

  // Touch events
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    handlePointerDown(e.touches[0]);
  }, { passive: false });
  
  canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    handlePointerUp();
  }, { passive: false });
  
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    handlePointerMove(e.touches[0]);
  }, { passive: false });
}

function handlePointerDown(e: MouseEvent | Touch): void {
  inputState.isPointerDown = true;
  inputState.pointerX = e.clientX;
  inputState.pointerY = e.clientY;
  inputState.lastPointerX = e.clientX;
  inputState.lastPointerY = e.clientY;
  inputState.holdStartTime = performance.now();
}

function handlePointerUp(): void {
  inputState.isPointerDown = false;
  inputState.pointerSpeed = 0;
}

function handlePointerMove(e: MouseEvent | Touch): void {
  inputState.lastPointerX = inputState.pointerX;
  inputState.lastPointerY = inputState.pointerY;
  inputState.pointerX = e.clientX;
  inputState.pointerY = e.clientY;

  // Calculate pointer speed
  const dist = distance(
    inputState.pointerX,
    inputState.pointerY,
    inputState.lastPointerX,
    inputState.lastPointerY
  );
  inputState.pointerSpeed = Math.min(dist, CONFIG.MAX_POINTER_SPEED);
}

/**
 * Update input and inject stress (call from main loop)
 */
export function updateInput(deltaTime: number): void {
  // Movement stress
  if (inputState.pointerSpeed > 0) {
    const movementStress = inputState.pointerSpeed * CONFIG.MOVEMENT_STRESS_MULTIPLIER;
    addStress(movementStress * deltaTime);
  }

  // Hold stress (exponential)
  if (inputState.isPointerDown) {
    const holdDuration = (performance.now() - inputState.holdStartTime) / 1000;
    const holdStress = CONFIG.HOLD_STRESS_MULTIPLIER * Math.pow(1.2, holdDuration);
    addStress(holdStress * deltaTime);
  }

  // Decay pointer speed
  inputState.pointerSpeed *= 0.9;
}

/**
 * Get current pointer position
 */
export function getPointerPosition(): { x: number; y: number } {
  return {
    x: inputState.pointerX,
    y: inputState.pointerY,
  };
}

/**
 * Check if pointer is down
 */
export function isPointerDown(): boolean {
  return inputState.isPointerDown;
}

/**
 * Disable input (during collapse)
 */
export function disableInput(): void {
  inputState.isPointerDown = false;
  inputState.pointerSpeed = 0;
}
