// ===== Tunable Constants =====

export const CONFIG = {
  // Canvas
  WIDTH: 800,
  HEIGHT: 600,

  // State thresholds
  COLLAPSE_THRESHOLD: 100,
  MAX_STRESS: 150,
  MAX_ENTROPY: 1.0,

  // Stress dynamics
  STRESS_DECAY_RATE: 0.2, // per second
  STRESS_FEEDBACK_MULTIPLIER: 0.01, // entity count → stress
  ENTROPY_GROWTH_RATE: 0.005, // per stress point per second
  ENTROPY_LOGISTIC_RATE: 0.8, // logistic growth factor
  ENTROPY_CARRYING_CAP: 1.0,

  // Input mapping
  MOVEMENT_STRESS_MULTIPLIER: 0.1,
  HOLD_STRESS_MULTIPLIER: 5.0, // per second
  MAX_POINTER_SPEED: 50, // pixels per frame

  // Visual
  BASE_ENTITY_COUNT: 3,
  ENTITY_COUNT_PER_STRESS: 0.2,
  MAX_ENTITY_COUNT: 30,
  ENTITY_SIZE: 20,
  BASE_MOTION_SPEED: 1.0,
  COLOR_DRIFT_RATE: 0.5,
  GHOST_TRAIL_MAX: 120,
  GHOST_TRAIL_FADE: 0.92,
  GHOST_INFLUENCE: 0.15,
  AUDIO_MOTION_REACTIVITY: 0.25,
  AUDIO_COLOR_REACTIVITY: 0.35,
  MOTION_TRAIL_LENGTH: 15,
  MOTION_TRAIL_ALPHA: 0.2,
  
  // Particles
  PARTICLE_COUNT: 50,
  PARTICLE_LIFETIME: 2000, // milliseconds
  PARTICLE_SPEED: 5,
  SCREEN_SHAKE_DURATION: 500,
  SCREEN_SHAKE_INTENSITY: 15,

  // Audio
  BASE_TEMPO: 60, // BPM
  TEMPO_STRESS_MULTIPLIER: 0.8,
  MAX_TEMPO: 180,
  BASE_NOTE_DENSITY: 4, // notes per bar
  DETUNE_ENTROPY_MULTIPLIER: 100, // cents
  DENSITY_TO_SCALE_MASK: 0.2,

  // Collapse
  COLLAPSE_DURATION: 3000, // milliseconds
  RESET_DELAY: 1000, // milliseconds after collapse

  // Mutation
  MIN_ENTROPY_FLOOR_INCREMENT: 0.05,
  TEMPO_BIAS_INCREMENT: 5,
  COLOR_BIAS_INCREMENT: 0.1,
  MOTION_BIAS_INCREMENT: 0.2,
  RULE_MODES: ['linear', 'exponential', 'logistic'] as const,
  RULE_LOG_MAX: 6,
} as const;

export const AUDIO_CONFIG = {
  // Musical scale (minor pentatonic - 5 notes)
  SCALE: ['C4', 'Eb4', 'F4', 'G4', 'Bb4'],
  
  // Synth settings
  SYNTH_ATTACK: 0.01,
  SYNTH_RELEASE: 0.3,
  NOISE_VOLUME: -20,
} as const;
