import { CONFIG } from './config';
import { clamp } from './utils';

// ===== Cycle ID Generator =====

const ADJECTIVES = ['Residual', 'Fractured', 'Liminal', 'Collapsed', 'Mutant', 'Decayed', 'Phantom', 'Broken'];
const NOUNS = ['State', 'Echo', 'Fragment', 'Memory', 'Pulse', 'Void', 'Signal', 'Pattern'];
const SUFFIXES = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Theta', 'Sigma', 'Omega', 'Zeta'];

function generateCycleId(cycle: number): string {
  const adj = ADJECTIVES[cycle % ADJECTIVES.length];
  const noun = NOUNS[Math.floor(cycle / ADJECTIVES.length) % NOUNS.length];
  const suffix = SUFFIXES[Math.floor(cycle / (ADJECTIVES.length * NOUNS.length)) % SUFFIXES.length];
  const num = cycle.toString().padStart(2, '0');
  return `${adj}-${noun}-${suffix}-${num}`;
}

// ===== Global State Interface =====

export interface MutationSeed {
  tempoBias: number;
  colorBias: number;
  motionBias: number;
  scaleMask: boolean[]; // true = note available, false = removed
}

export type RuleMode = (typeof CONFIG.RULE_MODES)[number];

export interface GlobalState {
  stress: number;
  entropy: number;
  cycleCount: number;
  cycleId: string;
  isCollapsed: boolean;
  
  // Permanent mutations that accumulate
  mutationSeed: MutationSeed;
  
  // Minimum entropy floor (increases with mutations)
  minEntropyFloor: number;

  // Adaptive rule mode (changes after each collapse)
  ruleMode: RuleMode;

  // Log of rule shifts and mutations
  ruleLog: string[];
  lastMutation: string;
  lastRuleChange: string;
}

// ===== State Management =====

let state: GlobalState = createInitialState();

/**
 * Create the initial state
 */
function createInitialState(): GlobalState {
  return {
    stress: 0,
    entropy: 0,
    cycleCount: 0,
    cycleId: generateCycleId(0),
    isCollapsed: false,
    mutationSeed: {
      tempoBias: 0,
      colorBias: 0,
      motionBias: 0,
      scaleMask: [true, true, true, true, true], // all notes available initially
    },
    minEntropyFloor: 0,
    ruleMode: 'linear',
    ruleLog: ['Rule: linear decay, linear entropy'],
    lastMutation: 'None',
    lastRuleChange: 'Initial: linear',
  };
}

/**
 * Get the current state (read-only)
 */
export function getState(): Readonly<GlobalState> {
  return state;
}

/**
 * Add stress to the system
 */
export function addStress(amount: number): void {
  if (state.isCollapsed) return;
  
  state.stress = clamp(state.stress + amount, 0, CONFIG.MAX_STRESS);
}

/**
 * Update state per frame (call from main loop)
 */
export function updateState(deltaTime: number): void {
  if (state.isCollapsed) return;

  // Stress decay
  if (state.stress > 0) {
    if (state.ruleMode === 'exponential') {
      const decay = CONFIG.STRESS_DECAY_RATE * (1 + state.stress / CONFIG.COLLAPSE_THRESHOLD);
      state.stress = Math.max(0, state.stress - decay * deltaTime);
    } else {
      state.stress = Math.max(0, state.stress - CONFIG.STRESS_DECAY_RATE * deltaTime);
    }
  }

  // Entropy growth based on stress
  if (state.stress > 0) {
    const entropyGrowth = state.ruleMode === 'logistic'
      ? CONFIG.ENTROPY_LOGISTIC_RATE * state.entropy * (1 - state.entropy / CONFIG.ENTROPY_CARRYING_CAP) * deltaTime
      : CONFIG.ENTROPY_GROWTH_RATE * state.stress * deltaTime;
    state.entropy = clamp(
      state.entropy + entropyGrowth,
      state.minEntropyFloor,
      CONFIG.MAX_ENTROPY
    );
  }
}

/**
 * Add feedback stress based on entity count
 */
export function applyFeedbackStress(entityCount: number, deltaTime: number): void {
  if (state.isCollapsed) return;
  
  const feedbackStress = entityCount * CONFIG.STRESS_FEEDBACK_MULTIPLIER * deltaTime;
  addStress(feedbackStress);
}

/**
 * Check if collapse should occur
 */
export function shouldCollapse(): boolean {
  return !state.isCollapsed && state.stress >= CONFIG.COLLAPSE_THRESHOLD;
}

/**
 * Trigger collapse
 */
export function triggerCollapse(): void {
  state.isCollapsed = true;
}

/**
 * Apply a permanent mutation to the state
 */
export function applyMutation(mutation: Partial<MutationSeed>): void {
  if (mutation.tempoBias !== undefined) {
    state.mutationSeed.tempoBias += mutation.tempoBias;
  }
  if (mutation.colorBias !== undefined) {
    state.mutationSeed.colorBias += mutation.colorBias;
  }
  if (mutation.motionBias !== undefined) {
    state.mutationSeed.motionBias += mutation.motionBias;
  }
  if (mutation.scaleMask) {
    state.mutationSeed.scaleMask = mutation.scaleMask;
  }
}

/**
 * Increase minimum entropy floor
 */
export function incrementEntropyFloor(): void {
  state.minEntropyFloor = Math.min(
    CONFIG.MAX_ENTROPY * 0.8,
    state.minEntropyFloor + CONFIG.MIN_ENTROPY_FLOOR_INCREMENT
  );
}

/**
 * Reset the system after collapse (keeps mutations)
 */
export function resetSystem(): void {
  state.stress = 0;
  state.entropy = Math.max(state.entropy * 0.3, state.minEntropyFloor); // partial recovery only
  state.isCollapsed = false;
  state.cycleCount++;

  applyRuleShift(state.cycleCount);
}

/**
 * Get available notes based on scale mask
 */
export function getAvailableNotes(baseScale: string[]): string[] {
  return baseScale.filter((_, index) => state.mutationSeed.scaleMask[index]);
}

/**
 * Apply a rule shift based on cycle count
 */
export function applyRuleShift(cycleCount: number): void {
  const mode = CONFIG.RULE_MODES[cycleCount % CONFIG.RULE_MODES.length];
  state.ruleMode = mode;
  state.lastRuleChange = `Rule: ${mode}`;
  appendRuleLog(`Cycle ${cycleCount}: ${state.lastRuleChange}`);
}

function createScaleMask(removedCount: number): boolean[] {
  const mask = [true, true, true, true, true];
  let removed = 0;
  while (removed < removedCount) {
    const idx = Math.floor(Math.random() * mask.length);
    if (mask[idx]) {
      mask[idx] = false;
      removed++;
    }
  }
  return mask;
}

export type PresetMode = 'calm' | 'fracture' | 'chaos';

/**
 * Apply a preset mode for quick demo ranges
 */
export function applyPreset(mode: PresetMode): void {
  if (state.isCollapsed) return;

  if (mode === 'calm') {
    state.stress = clamp(10, 0, CONFIG.MAX_STRESS);
    state.entropy = clamp(0.1, state.minEntropyFloor, CONFIG.MAX_ENTROPY);
    state.mutationSeed = {
      tempoBias: 0,
      colorBias: 0,
      motionBias: 0,
      scaleMask: [true, true, true, true, true],
    };
    state.minEntropyFloor = 0;
    state.ruleMode = 'linear';
    state.lastRuleChange = 'Preset: calm';
  }

  if (mode === 'fracture') {
    state.stress = clamp(60, 0, CONFIG.MAX_STRESS);
    state.entropy = clamp(0.4, state.minEntropyFloor, CONFIG.MAX_ENTROPY);
    state.mutationSeed = {
      tempoBias: 5,
      colorBias: 0.2,
      motionBias: 0.2,
      scaleMask: createScaleMask(1),
    };
    state.minEntropyFloor = 0.1;
    state.ruleMode = 'exponential';
    state.lastRuleChange = 'Preset: fracture';
  }

  if (mode === 'chaos') {
    state.stress = clamp(90, 0, CONFIG.MAX_STRESS);
    state.entropy = clamp(0.8, state.minEntropyFloor, CONFIG.MAX_ENTROPY);
    state.mutationSeed = {
      tempoBias: 10,
      colorBias: 0.4,
      motionBias: 0.6,
      scaleMask: createScaleMask(2),
    };
    state.minEntropyFloor = 0.2;
    state.ruleMode = 'logistic';
    state.lastRuleChange = 'Preset: chaos';
  }

  appendRuleLog(state.lastRuleChange);
}

/**
 * Append a line to the rule log
 */
export function appendRuleLog(entry: string): void {
  state.ruleLog.unshift(entry);
  if (state.ruleLog.length > CONFIG.RULE_LOG_MAX) {
    state.ruleLog = state.ruleLog.slice(0, CONFIG.RULE_LOG_MAX);
  }
}

/**
 * Update last mutation description
 */
export function setLastMutation(description: string): void {
  state.lastMutation = description;
  appendRuleLog(`Mutation: ${description}`);
}

/**
 * Update cycle ID for new cycle
 */
export function updateCycleId(): void {
  state.cycleId = generateCycleId(state.cycleCount);
}

/**
 * Export state as JSON
 */
export function exportState(): string {
  return JSON.stringify(state, null, 2);
}

/**
 * Get cycle ID
 */
export function getCycleId(): string {
  return state.cycleId;
}
