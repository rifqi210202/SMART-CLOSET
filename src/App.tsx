import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Download, Images, Mic, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from './audio/soundEngine';
import { ControlDock } from './components/ControlDock';
import { ReferenceGalleryModal } from './components/ReferenceGalleryModal';
import { useVoiceControl } from './hooks/useVoiceControl';
import {
  createInitialSmartClosetState,
  getDisplayTemperatureText,
  smartClosetReducer,
} from './logic/smartClosetState';
import {
  SmartClosetViewport,
  type SmartClosetViewportHandle,
} from './three/SmartClosetViewport';
import type {
  CameraPresetId,
  DockTabId,
  GlbExportOptions,
  GlbExportResult,
  SmartClosetAction,
} from './types/smartCloset';

export default function App() {
  const [state, rawDispatch] = useReducer(
    smartClosetReducer,
    undefined,
    createInitialSmartClosetState,
  );
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('hero');
  const [cameraPresetTrigger, setCameraPresetTrigger] = useState(0);
  const [activeTab, setActiveTab] = useState<DockTabId>('controls');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showReferences, setShowReferences] = useState(false);

  const [exportOptions, setExportOptions] = useState<GlbExportOptions>({
    includeWallRemote: true,
    includeAnimations: true,
    binary: true,
  });
  const [exporting, setExporting] = useState(false);
  const [exportResult, setExportResult] = useState<GlbExportResult | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const viewportRef = useRef<SmartClosetViewportHandle | null>(null);
  const flushTimerRef = useRef<number | null>(null);
  const prevStateRef = useRef(state);

  const dispatch = useCallback((action: SmartClosetAction) => {
    rawDispatch(action);
  }, []);

  const selectCamera = useCallback((preset: CameraPresetId) => {
    setCameraPreset(preset);
    setCameraPresetTrigger((n) => n + 1);
    // Automatically open lid when inspecting the internal Bidet Nozzle array
    if (preset === 'nozzle') {
      rawDispatch({
        type: 'SET_LID',
        open: true,
        source: 'Inspeksi Detail Nozzle · Tutup dibuka',
      });
    }
  }, []);

  const voice = useVoiceControl({
    dispatch,
    onCameraPreset: selectCamera,
  });

  // Synchronize Web Audio effects with real state transitions
  useEffect(() => {
    const prev = prevStateRef.current;

    if (state.lidOpen !== prev.lidOpen || state.seatOpen !== prev.seatOpen) {
      soundEngine.playServoMove(state.lidOpen || state.seatOpen);
    }

    if (state.footSensorPulseId !== prev.footSensorPulseId) {
      soundEngine.playFootSensorChime();
    }

    if (state.knobIndex !== prev.knobIndex) {
      soundEngine.playKnobClick();
    }

    if (state.remotePressId !== prev.remotePressId) {
      soundEngine.playBeep(1240, 0.055, 0.065);
    }

    if (state.flushActive && !prev.flushActive) {
      soundEngine.playFlushCycle();
      if (flushTimerRef.current) window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = window.setTimeout(() => {
        rawDispatch({ type: 'FINISH_FLUSH' });
      }, 3400);
    }

    if (state.bidetMode !== 'off' && (prev.bidetMode === 'off' || state.waterPressure !== prev.waterPressure)) {
      soundEngine.startBidetLoop(state.waterPressure);
    } else if (state.bidetMode === 'off' && prev.bidetMode !== 'off') {
      soundEngine.stopBidetLoop();
    }

    if (state.dryerActive && !prev.dryerActive) {
      soundEngine.startDryerLoop();
    } else if (!state.dryerActive && prev.dryerActive) {
      soundEngine.stopDryerLoop();
    }

    prevStateRef.current = state;
  }, [state]);

  useEffect(() => {
    return () => {
      if (flushTimerRef.current) window.clearTimeout(flushTimerRef.current);
      soundEngine.stopBidetLoop();
      soundEngine.stopDryerLoop();
    };
  }, []);

  // Keyboard shortcut H to toggle Cinema/Zen mode dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundEngine.setEnabled(next);
  };

  const handleExportGlb = async () => {
    if (!viewportRef.current || exporting) return;
    setExporting(true);
    setExportError(null);
    try {
      const res = await viewportRef.current.exportGlb(exportOptions);
      setExportResult(res);
      soundEngine.playBeep(1320, 0.08, 0.07);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Gagal mengekspor file GLB.',
      );
    } finally {
      setExporting(false);
    }
  };

  const ledInfo = getDisplayTemperatureText(state);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#edf0f4] select-none">
      {/* 100% Unobstructed Interactive 3D Viewport */}
      <SmartClosetViewport
        ref={viewportRef}
        state={state}
        cameraPreset={cameraPreset}
        cameraPresetTrigger={cameraPresetTrigger}
        dispatch={dispatch}
      />

      {/* Minimal Top Bar — 3 Clean Zones, Zero Clutter */}
      <header className="fixed top-0 left-0 right-0 z-20 flex items-center justify-between gap-2 sm:gap-6 px-3 sm:px-5 py-3 sm:py-3.5 pointer-events-none">
        {/* Zone 1: Single-line Brand Title */}
        <div className="pointer-events-auto flex items-center gap-2 min-w-0">
          <h1 className="text-xs sm:text-base font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
            Smart Closet 3D Studio
          </h1>
        </div>

        {/* Zone 2: Clean Unboxed Live Telemetry Metadata (desktop) */}
        <div className="hidden lg:flex items-center gap-2.5 text-xs font-medium text-slate-600 pointer-events-auto">
          <span className="font-mono-tabular font-semibold text-slate-900">
            {ledInfo.mainValue}
            {ledInfo.unit}
          </span>
          <span aria-hidden="true">·</span>
          <span>{state.lidOpen ? 'Tutup Terbuka' : 'Tutup Tertutup'}</span>
          <span aria-hidden="true">·</span>
          <span>
            {state.bidetMode !== 'off'
              ? state.bidetMode === 'rear'
                ? 'Bidet Belakang Aktif'
                : 'Bidet Wanita Aktif'
              : state.dryerActive
                ? 'Pengering Hangat Aktif'
                : state.flushActive
                  ? 'Cyclone Flush Aktif'
                  : 'Mode Siaga'}
          </span>
        </div>

        {/* Zone 3: Compact Utility Icons + Primary GLB Download CTA */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('voice');
              setDockCollapsed(false);
              voice.toggleListening();
            }}
            aria-label={voice.isListening ? 'Matikan mikrofon kontrol suara' : 'Aktifkan kontrol suara real-time'}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              voice.isListening
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-white/95 text-slate-700 border-slate-200 hover:bg-white'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {voice.isListening ? 'Suara Aktif' : 'Suara'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowReferences(true)}
            aria-label="Lihat referensi gambar 2D"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs font-medium bg-white/95 text-slate-700 border border-slate-200 hover:bg-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Images className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Referensi</span>
          </button>

          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={soundEnabled ? 'Bisukan efek suara' : 'Aktifkan efek suara'}
            className="p-2 rounded-lg bg-white/95 text-slate-700 border border-slate-200 hover:bg-white transition-colors cursor-pointer shrink-0"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={handleExportGlb}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="sm:hidden">{exporting ? '...' : 'GLB'}</span>
            <span className="hidden sm:inline">{exporting ? 'Mengekspor...' : 'Unduh .GLB'}</span>
          </button>
        </div>
      </header>

      {/* Unified Collapsible Bottom Control Dock */}
      <ControlDock
        state={state}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((c) => !c)}
        cameraPreset={cameraPreset}
        onSelectCamera={selectCamera}
        dispatch={dispatch}
        voice={voice}
        exportState={{
          exporting,
          options: exportOptions,
          setOptions: setExportOptions,
          lastResult: exportResult,
          error: exportError,
          onExport: handleExportGlb,
        }}
      />

      {/* Side-by-side 2D Mockup Reference Gallery Modal */}
      <ReferenceGalleryModal
        open={showReferences}
        onClose={() => setShowReferences(false)}
        onInspectView={selectCamera}
      />
    </main>
  );
}
