import { CONFIG } from './config';
import {
  getState,
  shouldCollapse,
  triggerCollapse,
  applyMutation,
  incrementEntropyFloor,
  resetSystem,
  setLastMutation,
  updateCycleId,
} from './state';
import { disableInput } from './input';
import { updateCollapseVisual, resetVisuals, captureGhosts, spawnExplosion } from './visuals';
import { triggerCollapseAudio, stopAudio, resumeAudio } from './audio';
import { SeededRandom } from './utils';
import { generateCollapseText } from './ai.js';

// ===== Collapse Management =====

let collapseStartTime = 0;
let isCollapsing = false;
let collapseTextElement: HTMLElement | null = null;

/**
 * Initialize collapse system
 */
export function initCollapse(textElement: HTMLElement): void {
  collapseTextElement = textElement;
}

/**
 * Update collapse system (call from main loop)
 */
export function updateCollapse(): void {
  // Check if collapse should start
  if (shouldCollapse() && !isCollapsing) {
    startCollapse();
  }

  // Update collapse progress
  if (isCollapsing) {
    const elapsed = performance.now() - collapseStartTime;
    const progress = Math.min(elapsed / CONFIG.COLLAPSE_DURATION, 1);

    // Update visual collapse effect
    updateCollapseVisual(progress);

    // Check if collapse is complete
    if (elapsed >= CONFIG.COLLAPSE_DURATION) {
      finishCollapse();
    }
  }
}

/**
 * Start the collapse sequence
 */
function startCollapse(): void {
  isCollapsing = true;
  collapseStartTime = performance.now();

  // Trigger state collapse
  triggerCollapse();

  // Disable input
  disableInput();

  // Trigger audio breakdown
  triggerCollapseAudio();

  // Spawn explosion particles and shake
  spawnExplosion();

  // Generate collapse text (AI)
  generateAndDisplayCollapseText();

  console.log('🔴 COLLAPSE INITIATED');
}

/**
 * Finish collapse and apply mutations
 */
function finishCollapse(): void {
  const state = getState();

  // Stop audio
  stopAudio();

  // Apply ONE permanent mutation
  const mutationDescription = applyRandomMutation(state.cycleCount);
  if (mutationDescription) {
    setLastMutation(mutationDescription);
  }

  console.log(`🧬 MUTATION APPLIED (Cycle ${state.cycleCount + 1})`);

  // Schedule reset
  setTimeout(() => {
    performReset();
  }, CONFIG.RESET_DELAY);
}

/**
 * Apply a random permanent mutation
 */
function applyRandomMutation(cycleCount: number): string {
  const state = getState();
  const rng = new SeededRandom(cycleCount);

  // Mutation pool - pick ONE
  const mutations: Array<() => string> = [
    // Remove a note from scale
    () => {
      const availableIndices = state.mutationSeed.scaleMask
        .map((v, i) => (v ? i : -1))
        .filter((i) => i !== -1);
      
      if (availableIndices.length > 1) {
        const removeIndex = availableIndices[rng.int(0, availableIndices.length - 1)];
        const newMask = [...state.mutationSeed.scaleMask];
        newMask[removeIndex] = false;
        applyMutation({ scaleMask: newMask });
        return `Removed note index ${removeIndex}`;
      }
      return 'No note removed';
    },

    // Increase entropy floor
    () => {
      incrementEntropyFloor();
      return `Entropy floor +${CONFIG.MIN_ENTROPY_FLOOR_INCREMENT.toFixed(2)}`;
    },

    // Bias tempo upward
    () => {
      applyMutation({ tempoBias: CONFIG.TEMPO_BIAS_INCREMENT });
      return `Tempo bias +${CONFIG.TEMPO_BIAS_INCREMENT}`;
    },

    // Bias motion direction
    () => {
      const bias = rng.next() > 0.5 ? CONFIG.MOTION_BIAS_INCREMENT : -CONFIG.MOTION_BIAS_INCREMENT;
      applyMutation({ motionBias: bias });
      return `Motion bias ${bias > 0 ? '+' : ''}${bias.toFixed(2)}`;
    },

    // Shift color palette
    () => {
      applyMutation({ colorBias: CONFIG.COLOR_BIAS_INCREMENT });
      return `Color shift +${CONFIG.COLOR_BIAS_INCREMENT}`;
    },
  ];

  // Select and apply ONE mutation
  const mutation = mutations[rng.int(0, mutations.length - 1)];
  return mutation();
}

/**
 * Reset the system after collapse
 */
function performReset(): void {
  // Update cycle ID for new cycle
  updateCycleId();

  // Capture ghosts before reset
  captureGhosts();

  // Reset state
  resetSystem();

  // Reset visuals
  resetVisuals();

  // Resume audio
  resumeAudio();

  // Clear collapse text after a delay (let it be visible)
  setTimeout(() => {
    if (collapseTextElement) {
      collapseTextElement.textContent = '';
    }
  }, 2000);

  isCollapsing = false;

  console.log(`🔄 RESET COMPLETE (Cycle ${getState().cycleCount})`);
}

/**
 * Generate and display collapse text using AI
 */
async function generateAndDisplayCollapseText(): Promise<void> {
  if (!collapseTextElement) return;

  collapseTextElement.textContent = 'SYSTEM COLLAPSE...';

  try {
    const state = getState();
    const notesRemoved = state.mutationSeed.scaleMask.filter((v) => !v).length;
    const text = await generateCollapseText({
      cycleCount: state.cycleCount,
      entropy: state.entropy,
      stress: state.stress,
      tempoBias: state.mutationSeed.tempoBias,
      colorBias: state.mutationSeed.colorBias,
      motionBias: state.mutationSeed.motionBias,
      notesRemoved,
      ruleMode: state.ruleMode,
      lastMutation: state.lastMutation,
      lastRuleChange: state.lastRuleChange,
    });
    if (text && collapseTextElement) {
      collapseTextElement.textContent = text;
      
      // Keep the text visible for longer (clear on reset, not immediately)
      setTimeout(() => {
        if (collapseTextElement && !getState().isCollapsed) {
          // Only clear if not in a new collapse
        }
      }, CONFIG.COLLAPSE_DURATION + 1000);
    }
  } catch (error) {
    console.warn('AI text generation failed (system continues normally)', error);
  }
}

/**
 * Check if currently collapsing
 */
export function isCurrentlyCollapsing(): boolean {
  return isCollapsing;
}
