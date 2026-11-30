'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Upload,
  Play,
  Pause,
  Download,
  Sparkles,
  Sliders,
  Palette,
  Layers,
  Settings,
  Scissors,
  FileJson,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Eye,
  Zap,
} from 'lucide-react';
import {
  AVAILABLE_EFFECTS,
  getEffectById,
  EffectSettings,
  EffectSettingsSchema,
  EffectModule,
  PresetData,
} from '../lib/effects';
import { exportGif, ExportResult } from '../lib/gif/encoder';

const SAMPLE_IMAGES = [
  { id: 'jesus_picmix', name: 'PicMix Jesus', url: '/community/divine_jesus_aura.jpg' },
  { id: 'jesus_sample', name: 'Classic Jesus', url: '/community/sample_jesus.jpg' },
];

export default function GifStudio() {
  // Image state
  const [imageSrc, setImageSrc] = useState<string>('/community/divine_jesus_aura.jpg');
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [isRemovingBg, setIsRemovingBg] = useState(false);
  const [bgRemoved, setBgRemoved] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Effect & Settings state
  const [selectedEffectId, setSelectedEffectId] = useState<string>('rainbow-burst');
  const [settings, setSettings] = useState<EffectSettings>({
    size: 512,
    fps: 15,
    duration: 2,
    bgType: 'black',
    bgColor: '#000000',
    intensity: 85,
    speed: 1.0,
    glowSize: 60,
    glowColor: '#ffffff',
    particleCount: 160,
    palette: 'rainbow',
    dither: true,
    maxColors: 128,
    originX: 0.5,
    originY: 0.48,
    subjectScale: 0.85,
    featherEdge: true,
    removeDarkBg: true,
    lumaThreshold: 35,
    featherRadius: 80,
    showBanner: false,
    bannerText: 'ONE LIKE ❤️',
  });

  // Preview & Animation state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const animFrameRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(performance.now());

  // Export State
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<{ stage: string; percent: number }>({
    stage: '',
    percent: 0,
  });
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  // Calculate canvas dimensions dynamically based on image's natural aspect ratio
  const imgW = loadedImage?.naturalWidth || 512;
  const imgH = loadedImage?.naturalHeight || 512;
  const aspect = imgW / imgH;

  let canvasW = settings.size;
  let canvasH = settings.size;
  if (aspect >= 1) {
    canvasW = settings.size;
    canvasH = Math.round(settings.size / aspect);
  } else {
    canvasH = settings.size;
    canvasW = Math.round(settings.size * aspect);
  }
  canvasW = Math.max(64, canvasW - (canvasW % 2));
  canvasH = Math.max(64, canvasH - (canvasH % 2));

  // Load image element
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      setLoadedImage(img);
    };
    img.src = imageSrc;
  }, [imageSrc]);

  // Main real-time preview animation loop
  useEffect(() => {
    if (!canvasRef.current || !loadedImage) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let active = true;

    const renderLoop = (now: number) => {
      if (!active) return;

      if (isPlaying) {
        const loopDurationMs = settings.duration * 1000;
        const elapsed = (now - startTimeRef.current) % loopDurationMs;
        const t = elapsed / loopDurationMs; // 0..1 seamless loop

        const effect = getEffectById(selectedEffectId);
        effect.render(ctx, loadedImage, t, settings);
      }

      animFrameRef.current = requestAnimationFrame(renderLoop);
    };

    animFrameRef.current = requestAnimationFrame(renderLoop);

    return () => {
      active = false;
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [loadedImage, selectedEffectId, settings, isPlaying]);

  // Handle Preset Selection
  const handleSelectEffect = (effect: EffectModule) => {
    setSelectedEffectId(effect.id);
    if (effect.defaultSettings) {
      setSettings((prev) => ({
        ...prev,
        ...effect.defaultSettings,
      }));
    }
  };

  // Image Upload handler
  const handleFileUpload = (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      alert('File size exceeds 10MB limit.');
      return;
    }
    const url = URL.createObjectURL(file);
    setImageSrc(url);
    setBgRemoved(false);
  };

  // Background removal handler
  const handleRemoveBackground = async () => {
    if (bgRemoved) {
      // Toggle back to original
      setImageSrc('/community/divine_jesus_aura.jpg');
      setBgRemoved(false);
      return;
    }

    try {
      setIsRemovingBg(true);
      const imgly: any = await import('@imgly/background-removal');
      const removeFn = imgly.removeBackground || imgly.default || imgly;
      const blob = await removeFn(imageSrc);
      const url = URL.createObjectURL(blob);
      setImageSrc(url);
      setBgRemoved(true);
    } catch (err: any) {
      console.error('BG removal failed:', err);
      alert('Background removal failed or was canceled. You can continue with standard feathered mode.');
    } finally {
      setIsRemovingBg(false);
    }
  };

  // Export GIF
  const handleExport = async () => {
    if (!loadedImage) return;
    setIsExporting(true);
    setExportError(null);
    setExportResult(null);

    try {
      const effect = getEffectById(selectedEffectId);
      const result = await exportGif(loadedImage, effect, settings, (p) => {
        setExportProgress({
          stage: p.stage === 'rendering' ? 'Rendering canvas frames...' : 'Encoding GIF in Web Worker...',
          percent: p.percent,
        });
      });
      setExportResult(result);
    } catch (err: any) {
      console.error('Export error:', err);
      setExportError(err?.message || 'Failed to export GIF');
    } finally {
      setIsExporting(false);
    }
  };

  // Export Preset JSON
  const handleExportPreset = () => {
    const presetData: PresetData = {
      id: `preset-${Date.now()}`,
      name: `Custom Preset (${selectedEffectId})`,
      description: 'Exported from Animated GIF Studio',
      effectId: selectedEffectId,
      settings,
      version: '1.0.0',
    };
    const blob = new Blob([JSON.stringify(presetData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedEffectId}-preset.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Import Preset JSON
  const handleImportPreset = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (json.settings) {
          const parsed = EffectSettingsSchema.safeParse(json.settings);
          if (parsed.success) {
            setSettings(parsed.data);
            if (json.effectId) {
              setSelectedEffectId(json.effectId);
            }
            alert('Preset imported successfully!');
          } else {
            alert('Invalid preset settings schema.');
          }
        }
      } catch (err) {
        alert('Invalid preset JSON file.');
      }
    };
    reader.readAsText(file);
  };

  // Load Bundled Preset
  const loadBundledPreset = async (filename: string) => {
    try {
      const res = await fetch(`/presets/${filename}`);
      const json = await res.json();
      if (json.settings) {
        setSettings(json.settings);
        if (json.effectId) setSelectedEffectId(json.effectId);
      }
    } catch (e) {
      console.error('Failed to load preset:', e);
    }
  };

  return (
    <div className="w-full bg-[#0d0e12] text-slate-100 min-h-screen flex flex-col font-sans">
      {/* Top Banner Bar */}
      <div className="bg-[#16171d] border-b border-[#242731] px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-rose-500 to-amber-400 flex items-center justify-center text-black font-black text-sm shadow-lg shadow-rose-500/20">
            GIF
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white flex items-center gap-2">
              Image to Animated GIF Studio
              <span className="text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/30 px-2 py-0.5 rounded-full font-semibold">
                100% Client-Side Engine
              </span>
            </h1>
            <p className="text-[11px] text-slate-400">
              HTML Canvas 2D + gifenc Web Worker with seamless t-based math loops
            </p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => loadBundledPreset('rainbow_burst_viral.json')}
            className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-md flex items-center gap-1.5 transition"
          >
            🌈 PicMix Burst
          </button>
          <button
            onClick={() => loadBundledPreset('divine_aura_gold.json')}
            className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-md flex items-center gap-1.5 transition"
          >
            ☀️ Golden Aura
          </button>
          <label className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-md flex items-center gap-1.5 cursor-pointer transition">
            <FileJson className="w-3.5 h-3.5 text-amber-400" />
            Import Preset
            <input type="file" accept=".json" onChange={handleImportPreset} className="hidden" />
          </label>
          <button
            onClick={handleExportPreset}
            className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-md flex items-center gap-1.5 transition"
          >
            Save Preset
          </button>
        </div>
      </div>

      {/* Main Workspace Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0 overflow-hidden">
        {/* Left Column: Image & Effect Gallery (3 cols) */}
        <div className="lg:col-span-3 border-r border-[#242731] bg-[#121318] p-4 flex flex-col gap-4 overflow-y-auto max-h-[calc(100vh-50px)]">
          {/* Section: Upload Image */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-rose-400" /> Source Image
            </h2>

            {/* Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files?.[0]) {
                  handleFileUpload(e.dataTransfer.files[0]);
                }
              }}
              className={`border-2 border-dashed rounded-lg p-3 text-center transition cursor-pointer flex flex-col items-center justify-center gap-1.5 ${
                isDragging
                  ? 'border-rose-500 bg-rose-500/10'
                  : 'border-[#2d313e] hover:border-slate-500 bg-[#16171f]'
              }`}
            >
              <label className="cursor-pointer w-full flex flex-col items-center">
                <Upload className="w-6 h-6 text-slate-400 mb-1" />
                <span className="text-xs font-medium text-slate-200">Drag & Drop or Click to Upload</span>
                <span className="text-[10px] text-slate-500">PNG, JPG, WEBP (Max 10MB)</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                  className="hidden"
                />
              </label>
            </div>

            {/* Sample Image selector */}
            <div className="mt-2.5 flex items-center gap-2">
              <span className="text-[11px] text-slate-400">Samples:</span>
              {SAMPLE_IMAGES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setImageSrc(s.url);
                    setBgRemoved(false);
                  }}
                  className={`text-[11px] px-2 py-1 rounded border transition ${
                    imageSrc === s.url
                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>

            {/* AI Background Removal Toggle */}
            <div className="mt-3">
              <button
                onClick={handleRemoveBackground}
                disabled={isRemovingBg}
                className={`w-full text-xs font-medium py-2 px-3 rounded-lg border flex items-center justify-center gap-2 transition ${
                  bgRemoved
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : 'bg-[#1b1d26] hover:bg-[#222531] text-slate-200 border-[#2d313e]'
                }`}
              >
                <Scissors className={`w-3.5 h-3.5 ${isRemovingBg ? 'animate-spin' : ''}`} />
                {isRemovingBg
                  ? 'Removing Background (AI)...'
                  : bgRemoved
                  ? 'Background Cutout Active (Click to reset)'
                  : 'AI Remove Background (Toggle)'}
              </button>
            </div>
          </div>

          <div className="h-px bg-[#242731] my-1" />

          {/* Section: Effect Presets Gallery */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Effect Presets ({AVAILABLE_EFFECTS.length})
            </h2>

            <div className="grid grid-cols-1 gap-2">
              {AVAILABLE_EFFECTS.map((eff) => {
                const isSelected = selectedEffectId === eff.id;
                return (
                  <button
                    key={eff.id}
                    onClick={() => handleSelectEffect(eff)}
                    className={`text-left p-2.5 rounded-lg border transition flex flex-col gap-1 ${
                      isSelected
                        ? 'bg-rose-500/15 border-rose-500/60 shadow-lg shadow-rose-500/10'
                        : 'bg-[#16171f] border-[#252834] hover:border-slate-600 hover:bg-[#1a1c25]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-bold ${isSelected ? 'text-rose-400' : 'text-slate-200'}`}>
                        {eff.name}
                      </span>
                      <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-mono">
                        {eff.category}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 line-clamp-2 leading-tight">
                      {eff.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Center Column: Live Canvas Preview & Export Bar (5 cols) */}
        <div className="lg:col-span-5 bg-[#0a0b0e] p-5 flex flex-col items-center justify-between border-r border-[#242731]">
          {/* Preview Header & Controls */}
          <div className="w-full flex items-center justify-between mb-3 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-medium text-slate-200">Live Canvas 2D Preview</span>
              <span className="font-mono text-[10px] text-slate-500">
                ({canvasW}x{canvasH}px @ {settings.fps}fps • Natural Aspect)
              </span>
            </div>

            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className="px-2.5 py-1 rounded bg-[#1c1e27] hover:bg-[#252835] text-slate-200 border border-[#2d313f] flex items-center gap-1.5 transition text-xs"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3 h-3 text-amber-400" /> Pause
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 text-emerald-400" /> Play
                </>
              )}
            </button>
          </div>

          {/* Canvas Preview Container (Natural Image Aspect Ratio, Strict Border) */}
          <div
            className="relative w-full max-w-[440px] max-h-[460px] rounded-xl overflow-hidden border-2 border-[#363b4e] bg-black shadow-2xl flex items-center justify-center"
            style={{ aspectRatio: `${canvasW} / ${canvasH}` }}
          >
            <canvas
              ref={canvasRef}
              width={canvasW}
              height={canvasH}
              className="w-full h-full object-contain"
            />
          </div>

          {/* Export Action Card */}
          <div className="w-full max-w-[440px] mt-4 bg-[#14151c] border border-[#252836] rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-400" /> GIF Web Worker Exporter
                </h3>
                <p className="text-[11px] text-slate-400">
                  Total frames: {Math.round(settings.duration * settings.fps)} | Loop:{' '}
                  {settings.duration}s
                </p>
              </div>

              <button
                onClick={handleExport}
                disabled={isExporting}
                className="px-5 py-2 rounded-lg bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-600 hover:to-amber-600 text-white font-bold text-xs shadow-lg shadow-rose-500/20 disabled:opacity-50 transition flex items-center gap-2"
              >
                {isExporting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    Export GIF
                  </>
                )}
              </button>
            </div>

            {/* Export Progress Bar */}
            {isExporting && (
              <div className="w-full bg-[#1e202b] rounded-lg p-2.5 border border-[#2c3040]">
                <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1.5">
                  <span>{exportProgress.stage}</span>
                  <span className="font-mono font-bold text-rose-400">{exportProgress.percent}%</span>
                </div>
                <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-150"
                    style={{ width: `${exportProgress.percent}%` }}
                  />
                </div>
              </div>
            )}

            {/* Export Result */}
            {exportResult && (
              <div className="w-full bg-emerald-950/30 border border-emerald-500/40 rounded-lg p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold">
                    <CheckCircle2 className="w-4 h-4" /> GIF Generated Successfully!
                  </div>
                  <span className="text-xs font-mono text-slate-300">
                    {(exportResult.size / (1024 * 1024)).toFixed(2)} MB
                  </span>
                </div>

                {/* Warning if > 8MB */}
                {exportResult.size > 8 * 1024 * 1024 && (
                  <div className="flex items-center gap-1.5 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1.5 rounded">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    File exceeds 8MB. Recommended to reduce FPS (12-15) or colors (128) for Discord/Web.
                  </div>
                )}

                <div className="flex items-center gap-2 mt-1">
                  <a
                    href={exportResult.url}
                    download={`${selectedEffectId}-animation.gif`}
                    className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded flex items-center justify-center gap-1.5 transition"
                  >
                    <Download className="w-3.5 h-3.5" /> Download .GIF
                  </a>
                  <a
                    href={exportResult.url}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded flex items-center justify-center gap-1 transition"
                  >
                    <Eye className="w-3.5 h-3.5" /> View
                  </a>
                </div>
              </div>
            )}

            {exportError && (
              <div className="text-[11px] text-rose-400 bg-rose-500/10 border border-rose-500/30 p-2.5 rounded">
                {exportError}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Customization Controls & Sliders (4 cols) */}
        <div className="lg:col-span-4 bg-[#121318] p-4 flex flex-col gap-4 overflow-y-auto max-h-[calc(100vh-50px)]">
          {/* Sliders: Effect Dynamics */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-rose-400" /> Dynamics & Tuning
            </h2>

            <div className="space-y-3">
              {/* Particle Count */}
              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1">
                  <span>Particle / Beam Count</span>
                  <span className="font-mono text-rose-400">{settings.particleCount}</span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="300"
                  step="5"
                  value={settings.particleCount}
                  onChange={(e) => setSettings({ ...settings, particleCount: Number(e.target.value) })}
                  className="w-full accent-rose-500"
                />
              </div>

              {/* Speed */}
              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1">
                  <span>Loop Speed</span>
                  <span className="font-mono text-rose-400">{settings.speed.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min="0.3"
                  max="3.0"
                  step="0.1"
                  value={settings.speed}
                  onChange={(e) => setSettings({ ...settings, speed: Number(e.target.value) })}
                  className="w-full accent-rose-500"
                />
              </div>

              {/* Intensity */}
              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1">
                  <span>Effect Intensity</span>
                  <span className="font-mono text-rose-400">{settings.intensity}%</span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="100"
                  step="5"
                  value={settings.intensity}
                  onChange={(e) => setSettings({ ...settings, intensity: Number(e.target.value) })}
                  className="w-full accent-rose-500"
                />
              </div>

              {/* Glow Size */}
              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1">
                  <span>Aura Halo Glow Radius</span>
                  <span className="font-mono text-rose-400">{settings.glowSize}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={settings.glowSize}
                  onChange={(e) => setSettings({ ...settings, glowSize: Number(e.target.value) })}
                  className="w-full accent-rose-500"
                />
              </div>

              {/* Subject Scale */}
              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1">
                  <span>Subject Scale</span>
                  <span className="font-mono text-rose-400">{Math.round(settings.subjectScale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.4"
                  max="1.1"
                  step="0.02"
                  value={settings.subjectScale}
                  onChange={(e) => setSettings({ ...settings, subjectScale: Number(e.target.value) })}
                  className="w-full accent-rose-500"
                />
              </div>

              {/* Origin Y Position */}
              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1">
                  <span>Origin Center Y (Head/Heart)</span>
                  <span className="font-mono text-rose-400">{Math.round(settings.originY * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="0.8"
                  step="0.02"
                  value={settings.originY}
                  onChange={(e) => setSettings({ ...settings, originY: Number(e.target.value) })}
                  className="w-full accent-rose-500"
                />
              </div>

              {/* Natural Image Shape & Background Blend Controls */}
              <div className="bg-[#181a24] p-2.5 rounded-lg border border-[#2b2f3e] space-y-2 mt-2">
                <div className="text-[11px] font-bold text-slate-200 flex items-center justify-between">
                  <span>Image Frame & Background Blend</span>
                  <span className="text-[9px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded font-mono">
                    ORIGINAL BORDER
                  </span>
                </div>

                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={settings.removeDarkBg}
                    onChange={(e) => setSettings({ ...settings, removeDarkBg: e.target.checked })}
                    className="rounded accent-rose-500"
                  />
                  <span>Cut Dark Background (Rays appear behind subject)</span>
                </label>

                {settings.removeDarkBg && (
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
                      <span>Cutout Sensitivity (Threshold)</span>
                      <span className="font-mono text-rose-400">{settings.lumaThreshold}%</span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="70"
                      step="2"
                      value={settings.lumaThreshold}
                      onChange={(e) => setSettings({ ...settings, lumaThreshold: Number(e.target.value) })}
                      className="w-full accent-rose-500"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="h-px bg-[#242731] my-1" />

          {/* Palette & Background */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-amber-400" /> Palette & Background
            </h2>

            <div className="space-y-3">
              {/* Color Palette */}
              <div>
                <label className="text-[11px] text-slate-400 mb-1 block">Color Palette</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['rainbow', 'gold', 'neon', 'divine', 'fire', 'ice'] as const).map((pal) => (
                    <button
                      key={pal}
                      onClick={() => setSettings({ ...settings, palette: pal })}
                      className={`text-[11px] py-1.5 rounded capitalize font-medium border transition ${
                        settings.palette === pal
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/50'
                          : 'bg-[#181922] text-slate-300 border-[#2b2e3c] hover:bg-[#20222e]'
                      }`}
                    >
                      {pal}
                    </button>
                  ))}
                </div>
              </div>

              {/* Background Type */}
              <div>
                <label className="text-[11px] text-slate-400 mb-1 block">Background Style</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['black', 'transparent', 'color', 'blur'] as const).map((bg) => (
                    <button
                      key={bg}
                      onClick={() => setSettings({ ...settings, bgType: bg })}
                      className={`text-[10px] py-1.5 rounded capitalize font-medium border transition ${
                        settings.bgType === bg
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/50'
                          : 'bg-[#181922] text-slate-300 border-[#2b2e3c] hover:bg-[#20222e]'
                      }`}
                    >
                      {bg}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="h-px bg-[#242731] my-1" />

          {/* Output GIF Settings */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
              <Settings className="w-3.5 h-3.5 text-slate-300" /> Export Specifications
            </h2>

            <div className="space-y-2.5">
              {/* Resolution */}
              <div>
                <label className="text-[11px] text-slate-400 mb-1 block">Resolution (Square)</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[256, 384, 512, 720].map((res) => (
                    <button
                      key={res}
                      onClick={() => setSettings({ ...settings, size: res })}
                      className={`text-[11px] py-1 rounded font-mono border transition ${
                        settings.size === res
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/50'
                          : 'bg-[#181922] text-slate-300 border-[#2b2e3c]'
                      }`}
                    >
                      {res}p
                    </button>
                  ))}
                </div>
              </div>

              {/* FPS & Duration */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Framerate</span>
                    <span className="font-mono text-rose-400">{settings.fps} FPS</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="30"
                    step="1"
                    value={settings.fps}
                    onChange={(e) => setSettings({ ...settings, fps: Number(e.target.value) })}
                    className="w-full accent-rose-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Duration</span>
                    <span className="font-mono text-rose-400">{settings.duration}s</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="5"
                    step="0.5"
                    value={settings.duration}
                    onChange={(e) => setSettings({ ...settings, duration: Number(e.target.value) })}
                    className="w-full accent-rose-500"
                  />
                </div>
              </div>

              {/* Dither & Max Colors */}
              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={settings.dither}
                    onChange={(e) => setSettings({ ...settings, dither: e.target.checked })}
                    className="rounded accent-rose-500"
                  />
                  <span>Floyd-Steinberg Dithering</span>
                </label>

                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-slate-400">Colors:</span>
                  {[64, 128, 256].map((cols) => (
                    <button
                      key={cols}
                      onClick={() => setSettings({ ...settings, maxColors: cols })}
                      className={`text-[10px] px-1.5 py-0.5 rounded font-mono border ${
                        settings.maxColors === cols
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/50'
                          : 'bg-[#181922] text-slate-400 border-[#2b2e3c]'
                      }`}
                    >
                      {cols}
                    </button>
                  ))}
                </div>
              </div>

              {/* Banner Text Option */}
              <div className="pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300 mb-1.5">
                  <input
                    type="checkbox"
                    checked={settings.showBanner}
                    onChange={(e) => setSettings({ ...settings, showBanner: e.target.checked })}
                    className="rounded accent-rose-500"
                  />
                  <span>Top Viral Banner ("ONE LIKE ❤️")</span>
                </label>
                {settings.showBanner && (
                  <input
                    type="text"
                    value={settings.bannerText}
                    onChange={(e) => setSettings({ ...settings, bannerText: e.target.value })}
                    className="w-full bg-[#181922] border border-[#2b2e3c] rounded px-2.5 py-1 text-xs text-white"
                    placeholder="ONE LIKE ❤️"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
