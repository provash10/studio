# Image to Animated GIF Studio (Browser-based & 100% Client-Side)

An ultra-responsive, browser-based Animated GIF creation studio built with Next.js App Router, TypeScript, Tailwind CSS, HTML Canvas 2D, and `gifenc` running in a dedicated Web Worker.

## Key Features

1. **100% Client-Side Rendering**
   - No backend rendering bottlenecks or server crashes.
   - All effects rendered via HTML Canvas 2D using deterministic, seamless `t`-based mathematics (`0.0` to `1.0`).
   - OffscreenCanvas / Worker frame capture keeps the UI buttery smooth at 60 FPS.

2. **gifenc Web Worker Pipeline**
   - High-performance GIF encoding off-thread using `gifenc`.
   - Floyd-Steinberg dithering to eliminate color banding on glows and gradients.
   - Color quantization with global palette sampling (64, 128, or 256 colors) for optimal file size.
   - Real-time progress bar (Rendering frames -> Worker encoding).
   - Instant download and > 8MB warning indicator.

3. **Modular Effect Engine**
   All presets implement the standard interface:
   `render(ctx, image, t, settings)` where `t` is `0..1` loop progress:
   - **Rainbow Radial Burst**: Iconic viral PicMix 360-degree rainbow sparkler beams shooting outward behind the subject on deep black background with bright glowing particle tips.
   - **Pulsing Aura**: Smooth breathing divine halo and rotating volumetric sunbeams.
   - **Sparkle & Glitter**: 4-point diamond cross sparkles and twinkling celestial glints.
   - **Divine Light Rays**: Rotating God ray beam shafts.
   - **Fire & Rising Embers**: Warm glowing campfire embers drifting upward.
   - **Snow / Falling Petals**: Ambient drifting snowflakes and rose petals.
   - **Neon Outline**: Animated pulsing cyber edge glow.
   - **Lightning & Electric Arcs**: High-voltage crackling plasma arcs.
   - **Zoom Pulse & Shake**: Beat-synced camera zoom and punchy shake.
   - **Glitch / RGB Split**: Chromatic aberration and scanline shifts.
   - **Floating Hearts / Bokeh**: Romantic floating heart bokeh.

4. **AI Background Removal Toggle**
   - Integrated optional background removal powered by `@imgly/background-removal`.
   - Easily isolate subjects with a single click or use the feathered halo cutout mode.

5. **JSON Preset Import & Export**
   - Save your custom configurations and share them with a single click.
   - Includes two pre-bundled viral presets in `public/presets/`:
     - `rainbow_burst_viral.json`: Authentic viral PicMix rainbow sparkler starburst.
     - `divine_aura_gold.json`: Majestic breathing golden celestial halo.

---

## Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Run the Development Server
```bash
npm run dev
```
Open [http://localhost:3000/gif-studio](http://localhost:3000/gif-studio) or [http://localhost:3000/community](http://localhost:3000/community) in your browser.

### 3. Production Build
```bash
npm run build
npm start
```

### 4. Build Desktop Executable (Windows)
```bash
npm run build:exe
```
This compiles `Studio.exe` using Microsoft .NET CSC compiler.
