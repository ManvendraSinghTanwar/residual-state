# Residual State

An interactive audiovisual system where one global state drives all behavior. As stress accumulates, collapse becomes inevitable. Each collapse permanently mutates the system rules, creating emergent complexity through irreversible change.

Watch the demo video: https://youtu.be/4ML-Z1zVNGE

## Overview

Residual State demonstrates a system that **remembers its collapse**. Unlike traditional interactive art that resets after each interaction, this system maintains permanent mutations that accumulate with each cycle. The more it fails, the stranger it becomes.

**Core Loop:**
1. User input (mouse movement) → injects **stress**
2. Stress drives **entity count** and **audio tempo**
3. Stress ≥ threshold → **COLLAPSE**
4. Collapse applies **ONE permanent mutation**
5. System resets but **never fully recovers**
6. New cycle begins with new rules

## Features

✅ **Single Global State** — One source of truth drives all systems  
✅ **Inevitable Collapse** — Stress leads to unavoidable failure  
✅ **Permanent Mutations** — Rules change after each collapse  
✅ **Audiovisual Sync** — Sound and visuals fail together  
✅ **Residual Memory** — System never fully recovers  
✅ **Interactive Controls** — Mouse/keyboard control  
✅ **Adaptive Rules** — System difficulty increases over time  
✅ **Procedural Visuals** — 8 entity shapes × 8 movement patterns  

## Getting Started

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

Open your browser to `http://localhost:5173`

### Build for Production

```bash
npm run build
```

Output in `dist/` folder ready for deployment.

## How to Use

1. **Click ▶ Start System** — Initialize audio and begin
2. **Move mouse over canvas** — Inject stress into the system
3. **Hold mouse** — Accelerate stress buildup
4. **Watch the collapse** — When stress reaches 100, the system breaks
5. **See mutations** — New cycle begins with permanent changes

### Controls

- **Mouse Movement** — Inject stress (proximity-based)
- **Mouse Hold** — Accelerate stress
- **Preset Buttons** — Instantly change system state (Calm/Fracture/Chaos)
- **Mute Button** — Toggle audio on/off
- **Record Button** — Capture 12-second video

## Tech Stack

- **TypeScript** — Type-safe development
- **Vite** — Fast build tool and dev server
- **p5.js** — Canvas rendering and visuals
- **Tone.js** — Web Audio API synthesis

## Architecture

### Modular Systems

- **state.ts** — Global state management and mutations
- **audio.ts** — Tone.js synthesis with stress feedback
- **visuals.ts** — p5.js rendering with procedural patterns
- **input.ts** — Mouse tracking and interaction
- **collapse.ts** — Collapse animation and reset logic
- **config.ts** — Tunable constants

### Single State Flow

```
User Input
    ↓
State (stress, entropy, mutations)
    ↓
Audio System ↔ Visual System (feedback loops)
    ↓
Collapse Trigger
    ↓
Apply Permanent Mutation
    ↓
Reset & Repeat with New Rules
```

## Key Mechanics

### Stress System
- Increases with mouse proximity
- Drives entity count and audio tempo
- Threshold at 100 triggers collapse

### Mutation Engine
After each collapse, ONE permanent mutation applies:
- Remove a note from the scale
- Increase minimum entropy floor
- Bias tempo upward
- Shift motion direction
- Adjust color palette

### Audio Design
- **Pentatonic scale** base (C, E, G, B, D)
- **Tempo increases** with stress
- **Collapse sound** — dramatic bass drop + glitch cascade
- **Reverb tail** creates spacious atmosphere

### Visual Patterns
**8 Entity Shapes:**
Circle, Square, Triangle, Diamond, Star, Hexagon, Cross, Pentagon

**8 Movement Modes:**
Text, Orbit, Wave, Spiral, Fibonacci, Gravity, Lissajous, Noise

## Performance

- **FPS Target:** 60fps on modern browsers
- **Bundle Size:** ~1.3MB (339KB gzipped)
- **Build Time:** ~4-5 seconds
- **Memory:** ~50-100MB typical

## Browser Support

- Chrome/Edge (recommended)
- Firefox
- Safari (requires WebGL)

## License

MIT

---

**Made with p5.js, Tone.js, and TypeScript**
