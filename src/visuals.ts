import type p5 from 'p5';
import { CONFIG } from './config';
import { getState } from './state';
import { lerp, clamp, map } from './utils';

// ===== Visual Entities =====

interface Entity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hue: number;
  size: number;
  phase: number; // for oscillation
}

interface GhostPoint {
  x: number;
  y: number;
  alpha: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  hue: number;
  size: number;
}

type ParticleShape = 'circle' | 'square' | 'triangle' | 'diamond';
type EntityShape = 'circle' | 'square' | 'triangle' | 'diamond' | 'star' | 'hexagon' | 'cross' | 'pentagon';
type PatternMode = 'text' | 'orbit' | 'wave' | 'spiral' | 'fibonacci' | 'gravity' | 'lissajous' | 'noise';

let entities: Entity[] = [];
let particles: Particle[] = [];
let trails: { x: number; y: number }[][] = [];
let screenShake = { x: 0, y: 0, intensity: 0, startTime: 0 };
let particleStyle = { shape: 'circle' as ParticleShape, minSize: 3, maxSize: 8 };
let entityStyle = { shape: 'circle' as EntityShape, sizeScale: 1 };
let patternMode: PatternMode = 'text';
let patternPool: { x: number; y: number }[] = [];
let patternTargets: { x: number; y: number }[] = [];
const patternStrength = 0.35;
let collapseFlash = { intensity: 0, startTime: 0 };
let glitchIntensity = 0;
let p: p5;
let collapseProgress = 0; // 0 to 1 during collapse
let ghostPoints: GhostPoint[] = [];
let audioMetrics: { tempo: number; detune: number; pulse: number } = {
  tempo: CONFIG.BASE_TEMPO,
  detune: 0,
  pulse: 0,
};

/**
 * Initialize visual system
 */
export function initVisuals(p5Instance: p5): void {
  p = p5Instance;
  p.colorMode(p.HSB, 360, 100, 100, 100);
  resetEntities();
}

/**
 * Reset entities to initial positions
 */
function resetEntities(): void {
  entities = [];
  for (let i = 0; i < CONFIG.BASE_ENTITY_COUNT; i++) {
    entities.push(createEntity());
  }
}

/**
 * Create a new entity
 */
function createEntity(): Entity {
  return {
    x: p.random(CONFIG.WIDTH),
    y: p.random(CONFIG.HEIGHT),
    vx: p.random(-1, 1),
    vy: p.random(-1, 1),
    hue: p.random(360),
    size: CONFIG.ENTITY_SIZE * entityStyle.sizeScale,
    phase: p.random(p.TWO_PI),
  };
}

function updateEntityStyle(): void {
  const cycle = getState().cycleCount;
  const shapes: EntityShape[] = ['circle', 'square', 'triangle', 'diamond', 'star', 'hexagon', 'cross', 'pentagon'];
  entityStyle.shape = shapes[cycle % shapes.length];
  entityStyle.sizeScale = 0.8 + ((cycle % 5) * 0.1);
}

function drawShape(shape: EntityShape, size: number): void {
  switch (shape) {
    case 'star': {
      p.beginShape();
      for (let i = 0; i < 10; i++) {
        const angle = (i * p.PI) / 5;
        const r = i % 2 === 0 ? size * 0.6 : size * 0.2;
        p.vertex(Math.cos(angle - p.PI / 2) * r, Math.sin(angle - p.PI / 2) * r);
      }
      p.endShape(p.CLOSE);
      break;
    }
    case 'hexagon': {
      p.beginShape();
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * p.TWO_PI;
        p.vertex(Math.cos(angle) * size * 0.5, Math.sin(angle) * size * 0.5);
      }
      p.endShape(p.CLOSE);
      break;
    }
    case 'cross': {
      const w = size * 0.2;
      p.rect(-w, -size * 0.5, w * 2, size);
      p.rect(-size * 0.5, -w, size, w * 2);
      break;
    }
    case 'pentagon': {
      p.beginShape();
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * p.TWO_PI - p.PI / 2;
        p.vertex(Math.cos(angle) * size * 0.5, Math.sin(angle) * size * 0.5);
      }
      p.endShape(p.CLOSE);
      break;
    }
    case 'square':
      p.rectMode(p.CENTER);
      p.square(0, 0, size);
      break;
    case 'triangle':
      p.triangle(0, -size * 0.6, -size * 0.6, size * 0.6, size * 0.6, size * 0.6);
      break;
    case 'diamond':
      p.rotate(p.PI / 4);
      p.rectMode(p.CENTER);
      p.square(0, 0, size);
      break;
    default:
      p.circle(0, 0, size);
      break;
  }
}

function updatePatternForCycle(): void {
  const cycle = getState().cycleCount;
  const modes: PatternMode[] = ['text', 'orbit', 'wave', 'spiral', 'fibonacci', 'gravity', 'lissajous', 'noise'];
  patternMode = modes[cycle % modes.length];
  patternPool = generatePatternPool(patternMode);
  assignPatternTargets();
}

function assignPatternTargets(): void {
  if (patternPool.length === 0) return;
  patternTargets = Array.from({ length: entities.length }, (_, i) => {
    return patternPool[i % patternPool.length];
  });
}

function generatePatternPool(mode: PatternMode): { x: number; y: number }[] {
  if (!p) return [];

  if (mode === 'orbit') {
    const points: { x: number; y: number }[] = [];
    const radius = Math.min(CONFIG.WIDTH, CONFIG.HEIGHT) * 0.3;
    const count = Math.max(entities.length, 30);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * p.TWO_PI;
      points.push({
        x: CONFIG.WIDTH / 2 + Math.cos(angle) * radius,
        y: CONFIG.HEIGHT / 2 + Math.sin(angle) * radius,
      });
    }
    return points;
  }

  if (mode === 'wave') {
    const points: { x: number; y: number }[] = [];
    const count = Math.max(entities.length, 40);
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const x = t * CONFIG.WIDTH;
      const y = CONFIG.HEIGHT / 2 + Math.sin(t * p.TWO_PI * 2) * (CONFIG.HEIGHT * 0.2);
      points.push({ x, y });
    }
    return points;
  }

  if (mode === 'spiral') {
    const points: { x: number; y: number }[] = [];
    const count = Math.max(entities.length, 50);
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const angle = t * p.TWO_PI * 4;
      const radius = t * Math.min(CONFIG.WIDTH, CONFIG.HEIGHT) * 0.35;
      points.push({
        x: CONFIG.WIDTH / 2 + Math.cos(angle) * radius,
        y: CONFIG.HEIGHT / 2 + Math.sin(angle) * radius,
      });
    }
    return points;
  }

  if (mode === 'fibonacci') {
    const points: { x: number; y: number }[] = [];
    const count = Math.max(entities.length, 60);
    const golden = (1 + Math.sqrt(5)) / 2;
    for (let i = 0; i < count; i++) {
      const angle = i * (2 * p.PI / (golden * golden));
      const radius = Math.sqrt(i) * (Math.min(CONFIG.WIDTH, CONFIG.HEIGHT) * 0.25 / Math.sqrt(count));
      points.push({
        x: CONFIG.WIDTH / 2 + Math.cos(angle) * radius,
        y: CONFIG.HEIGHT / 2 + Math.sin(angle) * radius,
      });
    }
    return points;
  }

  if (mode === 'gravity') {
    const points: { x: number; y: number }[] = [];
    const count = Math.max(entities.length, 40);
    const wells = 4;
    for (let i = 0; i < count; i++) {
      const well = Math.floor((i / count) * wells);
      const angle = (2 * p.PI / wells) * well + Math.random() * 0.5;
      const r = 80 + Math.random() * 60;
      points.push({
        x: CONFIG.WIDTH / 2 + Math.cos(angle) * r,
        y: CONFIG.HEIGHT / 2 + Math.sin(angle) * r,
      });
    }
    return points;
  }

  if (mode === 'lissajous') {
    const points: { x: number; y: number }[] = [];
    const count = Math.max(entities.length, 50);
    for (let i = 0; i < count; i++) {
      const t = (i / count) * p.TWO_PI;
      const x = CONFIG.WIDTH / 2 + Math.sin(t * 3) * (CONFIG.WIDTH * 0.35);
      const y = CONFIG.HEIGHT / 2 + Math.sin(t * 5) * (CONFIG.HEIGHT * 0.35);
      points.push({ x, y });
    }
    return points;
  }

  if (mode === 'noise') {
    const points: { x: number; y: number }[] = [];
    const count = Math.max(entities.length, 40);
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const x = CONFIG.WIDTH / 2 + p.noise(t * 10, 0) * CONFIG.WIDTH * 0.4 - CONFIG.WIDTH * 0.2;
      const y = CONFIG.HEIGHT / 2 + p.noise(t * 10, 100) * CONFIG.HEIGHT * 0.4 - CONFIG.HEIGHT * 0.2;
      points.push({ x, y });
    }
    return points;
  }

  // text mode
  const g = p.createGraphics(CONFIG.WIDTH, CONFIG.HEIGHT);
  g.pixelDensity(1);
  g.background(0);
  g.fill(255);
  g.textAlign(p.CENTER, p.CENTER);

  const label = getState().cycleId.replace(/-/g, ' ');
  const words = label.split(' ');
  const line1 = words.slice(0, 2).join(' ');
  const line2 = words.slice(2).join(' ');
  const text = line2 ? `${line1}\n${line2}` : line1;

  const size = label.length > 18 ? 26 : 32;
  g.textSize(size);
  g.textLeading(size + 4);
  g.text(text, CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2);
  g.loadPixels();

  const points: { x: number; y: number }[] = [];
  const step = 6;
  for (let y = 0; y < g.height; y += step) {
    for (let x = 0; x < g.width; x += step) {
      const idx = 4 * (y * g.width + x);
      if (g.pixels[idx] > 10) {
        points.push({ x, y });
      }
    }
  }

  return points.length > 0 ? points : [{ x: CONFIG.WIDTH / 2, y: CONFIG.HEIGHT / 2 }];
}

/**
 * Spawn particles at position
 */
function spawnParticles(x: number, y: number, count: number, hue: number): void {
  for (let i = 0; i < count; i++) {
    const angle = p.random(p.TWO_PI);
    const speed = p.random(1, CONFIG.PARTICLE_SPEED);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: CONFIG.PARTICLE_LIFETIME,
      maxLife: CONFIG.PARTICLE_LIFETIME,
      hue,
      size: p.random(particleStyle.minSize, particleStyle.maxSize),
    });
  }
}

function updateParticleStyle(): void {
  const cycle = getState().cycleCount;
  const shapes: ParticleShape[] = ['circle', 'square', 'triangle', 'diamond'];
  particleStyle.shape = shapes[cycle % shapes.length];

  const sizeBase = 3 + (cycle % 5);
  const sizeSpread = 5 + (cycle % 4);
  particleStyle.minSize = sizeBase;
  particleStyle.maxSize = sizeBase + sizeSpread;
}

/**
 * Trigger screen shake
 */
export function triggerScreenShake(): void {
  screenShake = {
    x: 0,
    y: 0,
    intensity: CONFIG.SCREEN_SHAKE_INTENSITY,
    startTime: performance.now(),
  };
}

/**
 * Spawn explosion particles
 */
export function spawnExplosion(): void {
  updateParticleStyle();
  entities.forEach(entity => {
    spawnParticles(entity.x, entity.y, Math.floor(CONFIG.PARTICLE_COUNT / entities.length), entity.hue);
  });
  triggerScreenShake();
}

/**
 * Update visual system (call from main loop)
 */
export function updateVisuals(deltaTime: number): void {
  const state = getState();

  // Calculate desired entity count based on stress
  const targetEntityCount = Math.floor(
    CONFIG.BASE_ENTITY_COUNT + state.stress * CONFIG.ENTITY_COUNT_PER_STRESS
  );
  const desiredCount = clamp(targetEntityCount, CONFIG.BASE_ENTITY_COUNT, CONFIG.MAX_ENTITY_COUNT);

  // Add or remove entities
  while (entities.length < desiredCount) {
    entities.push(createEntity());
    trails.push([]);
  }
  while (entities.length > desiredCount) {
    entities.pop();
    trails.pop();
  }

  if (patternTargets.length !== entities.length) {
    assignPatternTargets();
  }

  // Initialize trails array if needed
  while (trails.length < entities.length) {
    trails.push([]);
  }

  // Update each entity
  const tempoFactor = (audioMetrics.tempo - CONFIG.BASE_TEMPO) / CONFIG.BASE_TEMPO;
  const motionSpeed = CONFIG.BASE_MOTION_SPEED * (1 + state.entropy) * (1 + tempoFactor * CONFIG.AUDIO_MOTION_REACTIVITY);
  const motionBias = state.mutationSeed.motionBias;

  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];

    // Apply motion bias from mutations
    e.vx += motionBias * deltaTime * 0.1;

    // Pattern attraction (post-collapse patterns)
    const target = patternTargets[i];
    if (target) {
      const dx = target.x - e.x;
      const dy = target.y - e.y;
      e.vx += dx * patternStrength * deltaTime;
      e.vy += dy * patternStrength * deltaTime;
    }

    // Movement
    e.x += e.vx * motionSpeed * 60 * deltaTime;
    e.y += e.vy * motionSpeed * 60 * deltaTime;

    // Bounce off edges
    if (e.x < 0 || e.x > CONFIG.WIDTH) e.vx *= -1;
    if (e.y < 0 || e.y > CONFIG.HEIGHT) e.vy *= -1;

    // Keep in bounds
    e.x = clamp(e.x, 0, CONFIG.WIDTH);
    e.y = clamp(e.y, 0, CONFIG.HEIGHT);

    // Color drift (audio detune adds jitter)
    const detuneFactor = Math.min(1, Math.abs(audioMetrics.detune) / CONFIG.DETUNE_ENTROPY_MULTIPLIER);
    e.hue += (CONFIG.COLOR_DRIFT_RATE * state.entropy + detuneFactor * CONFIG.AUDIO_COLOR_REACTIVITY) * deltaTime * 60;
    if (e.hue > 360) e.hue -= 360;

    // Phase for oscillation
    e.phase += deltaTime;

    // Update trails
    if (!trails[i]) trails[i] = [];
    trails[i].push({ x: e.x, y: e.y });
    if (trails[i].length > CONFIG.MOTION_TRAIL_LENGTH) {
      trails[i].shift();
    }

    // Ghost influence (memory artifacts)
    if (ghostPoints.length > 0) {
      let nearest: GhostPoint | null = null;
      let nearestDist = Infinity;
      for (let g = 0; g < ghostPoints.length; g++) {
        const gp = ghostPoints[g];
        const dx = gp.x - e.x;
        const dy = gp.y - e.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < nearestDist) {
          nearestDist = distSq;
          nearest = gp;
        }
      }

      if (nearest) {
        const dx = nearest.x - e.x;
        const dy = nearest.y - e.y;
        e.vx += (dx / (Math.sqrt(nearestDist) + 1)) * CONFIG.GHOST_INFLUENCE * deltaTime;
        e.vy += (dy / (Math.sqrt(nearestDist) + 1)) * CONFIG.GHOST_INFLUENCE * deltaTime;
      }
    }
  }

  // Update particles
  particles = particles.filter(particle => {
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.vy += 0.2; // gravity
    particle.life -= deltaTime * 1000;
    return particle.life > 0;
  });

  // Update screen shake
  if (screenShake.intensity > 0) {
    const elapsed = performance.now() - screenShake.startTime;
    const progress = elapsed / CONFIG.SCREEN_SHAKE_DURATION;
    if (progress < 1) {
      const fade = 1 - progress;
      screenShake.x = (Math.random() - 0.5) * screenShake.intensity * fade;
      screenShake.y = (Math.random() - 0.5) * screenShake.intensity * fade;
    } else {
      screenShake = { x: 0, y: 0, intensity: 0, startTime: 0 };
    }
  }

  // Fade ghost points
  ghostPoints = ghostPoints
    .map((g) => ({ ...g, alpha: g.alpha * CONFIG.GHOST_TRAIL_FADE }))
    .filter((g) => g.alpha > 1);
}

/**
 * Render visual system
 */
export function renderVisuals(): void {
  const state = getState();

  // Apply screen shake
  p.translate(screenShake.x, screenShake.y);

  // Background with trail fade
  p.fill(0, 0, 5, 80);
  p.noStroke();
  p.rect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

  // Render ghost memory artifacts
  if (ghostPoints.length > 0) {
    p.noStroke();
    for (let i = 0; i < ghostPoints.length; i++) {
      const gp = ghostPoints[i];
      p.fill(200, 10, 80, gp.alpha);
      p.circle(gp.x, gp.y, CONFIG.ENTITY_SIZE * 0.6);
    }
  }

  // Render trails
  trails.forEach((trail, idx) => {
    if (trail.length > 1 && entities[idx]) {
      p.noFill();
      for (let i = 1; i < trail.length; i++) {
        const alpha = (i / trail.length) * CONFIG.MOTION_TRAIL_ALPHA * 100;
        p.stroke(entities[idx].hue, 80, 90, alpha);
        p.strokeWeight(2);
        p.line(trail[i - 1].x, trail[i - 1].y, trail[i].x, trail[i].y);
      }
    }
  });

  // Render particles
  particles.forEach(particle => {
    const alpha = (particle.life / particle.maxLife) * 100;
    p.fill(particle.hue, 80, 100, alpha);
    p.noStroke();
    p.push();
    p.translate(particle.x, particle.y);
    switch (particleStyle.shape) {
      case 'square':
        p.rectMode(p.CENTER);
        p.square(0, 0, particle.size);
        break;
      case 'triangle':
        p.triangle(
          0,
          -particle.size * 0.6,
          -particle.size * 0.6,
          particle.size * 0.6,
          particle.size * 0.6,
          particle.size * 0.6
        );
        break;
      case 'diamond':
        p.rotate(p.PI / 4);
        p.rectMode(p.CENTER);
        p.square(0, 0, particle.size);
        break;
      default:
        p.circle(0, 0, particle.size);
        break;
    }
    p.pop();
  });

  // Render each entity
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];

    // Apply color bias from mutations
    const hueBias = state.mutationSeed.colorBias * 100;
    const finalHue = (e.hue + hueBias) % 360;

    // Saturation decreases with entropy
    const saturation = map(state.entropy, 0, CONFIG.MAX_ENTROPY, 80, 20);

    // Brightness oscillates
    const pulseBoost = audioMetrics.pulse * 15;
    const brightness = lerp(50, 90, (Math.sin(e.phase) + 1) / 2) + pulseBoost;

    // Apply collapse fragmentation
    if (collapseProgress > 0) {
      p.push();
      p.translate(e.x, e.y);
      
      // Fragment into pieces
      const fragments = 4;
      for (let j = 0; j < fragments; j++) {
        const angle = (j / fragments) * p.TWO_PI;
        const offset = collapseProgress * 50;
        const fx = Math.cos(angle) * offset;
        const fy = Math.sin(angle) * offset;
        
        p.noStroke();
        p.fill(finalHue, saturation, brightness, 100 - collapseProgress * 80);
        p.circle(fx, fy, e.size / 2);
      }
      
      p.pop();
    } else {
      // Normal rendering
      p.noStroke();
      p.fill(finalHue, saturation, brightness);
      p.push();
      p.translate(e.x, e.y);
      drawShape(entityStyle.shape, e.size);
      p.pop();

      // Stress glow
      if (state.stress > CONFIG.COLLAPSE_THRESHOLD * 0.5) {
        const glowAlpha = map(state.stress, CONFIG.COLLAPSE_THRESHOLD * 0.5, CONFIG.COLLAPSE_THRESHOLD, 0, 50);
        p.fill(0, 100, 100, glowAlpha);
        p.circle(e.x, e.y, e.size * 1.5);
      }
    }
  }

  // Render collapse flash (white screen flash)
  const flashAlpha = Math.max(0, 100 - (performance.now() - collapseFlash.startTime) / 4);
  if (flashAlpha > 0) {
    p.fill(0, 0, 100, flashAlpha * 0.8);
    p.noStroke();
    p.rect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  }

  // Apply glitch offset
  if (glitchIntensity > 0) {
    const offsetX = (Math.random() - 0.5) * 30 * glitchIntensity;
    const offsetY = (Math.random() - 0.5) * 20 * glitchIntensity;
    p.translate(offsetX, offsetY);

    // Chromatic aberration effect (red/cyan split)
    p.fill(0, 100, 100, 30);
    p.rect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  }
}

/**
 * Update collapse visual effect
 */
export function updateCollapseVisual(progress: number): void {
  collapseProgress = progress;
  if (progress < 0.1) {
    collapseFlash = { intensity: 100, startTime: performance.now() };
    glitchIntensity = 1;
  }
  glitchIntensity = Math.max(0, glitchIntensity - 0.02);
}

/**
 * Reset visuals after collapse
 */
export function resetVisuals(): void {
  collapseProgress = 0;
  ghostPoints = [];
  particles = [];
  trails = [];
  screenShake = { x: 0, y: 0, intensity: 0, startTime: 0 };
  updateEntityStyle();
  resetEntities();
  updatePatternForCycle();
}

/**
 * Get current entity count (for feedback)
 */
export function getEntityCount(): number {
  return entities.length;
}

/**
 * Capture current entity positions as ghost memory
 */
export function captureGhosts(): void {
  const snapshot = entities.slice(0, Math.min(CONFIG.GHOST_TRAIL_MAX, entities.length));
  ghostPoints = snapshot.map((e) => ({ x: e.x, y: e.y, alpha: 30 }));
}

/**
 * Update audio metrics for visual reactivity
 */
export function setAudioMetrics(metrics: { tempo: number; detune: number; pulse: number }): void {
  audioMetrics = metrics;
}
