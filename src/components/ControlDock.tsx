import { useState, type FormEvent } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Droplets,
  Flame,
  Footprints,
  Mic,
  MicOff,
  Moon,
  Power,
  Radar,
  RotateCcw,
  RotateCw,
  Sliders,
  Sparkles,
  Thermometer,
  Wind,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  DRYER_TEMPS_C,
  getDisplayTemperatureText,
  KNOB_MODES,
  SEAT_TEMPS_C,
} from '../logic/smartClosetState';
import type { VoiceHistoryEntry } from '../hooks/useVoiceControl';
import type {
  CameraPresetId,
  DockTabId,
  GlbExportOptions,
  GlbExportResult,
  SmartClosetAction,
  SmartClosetState,
} from '../types/smartCloset';

interface ControlDockProps {
  state: SmartClosetState;
  activeTab: DockTabId;
  onTabChange: (tab: DockTabId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  cameraPreset: CameraPresetId;
  onSelectCamera: (preset: CameraPresetId) => void;
  dispatch: (action: SmartClosetAction) => void;
  voice: {
    isListening: boolean;
    supported: boolean;
    language: 'id-ID' | 'en-US';
    setLanguage: (lang: 'id-ID' | 'en-US') => void;
    interimTranscript: string;
    lastFeedback: string;
    history: VoiceHistoryEntry[];
    toggleListening: () => void;
    executeVoiceText: (text: string, speakResponse?: boolean) => void;
  };
  exportState: {
    exporting: boolean;
    options: GlbExportOptions;
    setOptions: (opts: GlbExportOptions) => void;
    lastResult: GlbExportResult | null;
    error: string | null;
    onExport: () => void;
  };
}

const QUICK_VOICE_PHRASES = [
  'Buka closet',
  'Nyalakan bidet',
  'Bidet wanita',
  'Pengering hangat',
  'Flush otomatis',
  'Ubah suhu pemanas',
  'Sensor kaki',
  'Tampak belakang',
];

export function ControlDock({
  state,
  activeTab,
  onTabChange,
  collapsed,
  onToggleCollapse,
  cameraPreset,
  onSelectCamera,
  dispatch,
  voice,
  exportState,
}: ControlDockProps) {
  const [voiceInput, setVoiceInput] = useState('');
  const ledInfo = getDisplayTemperatureText(state);
  const seatTempC = SEAT_TEMPS_C[state.seatTempLevel];
  const dryerTempC = DRYER_TEMPS_C[state.dryerTempLevel - 1];
  const knobMeta = KNOB_MODES[state.knobIndex];

  const handleVoiceSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!voiceInput.trim()) return;
    voice.executeVoiceText(voiceInput, true);
    setVoiceInput('');
  };

  return (
    <section
      aria-label="Panel Kontrol Smart Closet"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(940px,95vw)] flex flex-col items-center pointer-events-none"
    >
      {/* Collapse / Expand Drawer Handle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white/95 hover:bg-white border border-slate-200 rounded-t-lg rounded-b-lg shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        <span>{collapsed ? 'Tampilkan Kontrol' : 'Sembunyikan Kontrol'}</span>
      </button>

      {/* Main Dock Container — Solid/translucent fill without backdrop-filter for crisp WebGL FPS */}
      {!collapsed && (
        <div className="pointer-events-auto w-full bg-white/96 border border-slate-200/90 rounded-2xl shadow-xl overflow-hidden">
          {/* Top Tab Bar + Live Unboxed Status Strip */}
          <div className="flex items-center justify-between gap-3 px-3 sm:px-4 py-2.5 border-b border-slate-100 bg-slate-50/90">
            <div
              role="tablist"
              aria-label="Kategori Kontrol"
              className="flex items-center gap-1 overflow-x-auto studio-scroll max-w-full"
            >
              {(
                [
                  { id: 'controls', label: 'Remote & Sensor', icon: Sliders },
                  { id: 'cameras', label: 'Sudut Kamera', icon: Camera },
                  { id: 'voice', label: 'Kontrol Suara', icon: Mic },
                  { id: 'export', label: 'Ekspor GLB', icon: Download },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onTabChange(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Clean Unboxed Status Metadata (Zero pills, zero pulsing dots) */}
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 font-medium truncate max-w-[380px]">
              <span className="font-mono-tabular font-semibold text-sky-700">
                LED {ledInfo.mainValue}
                {ledInfo.unit} {ledInfo.subLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate text-slate-600">{state.lastActionLabel}</span>
            </div>
          </div>

          {/* Tab Panel Content */}
          <div className="p-3.5 max-h-[270px] overflow-y-auto studio-scroll">
            {/* TAB 1: WALL REMOTE, SENSORS, KNOB, HEATED SEAT & DRYER */}
            {activeTab === 'controls' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                {/* Wall Remote Replica (Left 6 columns) */}
                <div className="lg:col-span-6 flex flex-col justify-between bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-slate-800">
                      Wall Remote Control
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Sinkron 3D & Layar LED
                    </span>
                  </div>

                  {/* 5 Circular Buttons matching exact reference layout */}
                  <div className="grid grid-cols-5 gap-1.5">
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'PRESS_REMOTE_BUTTON', button: 'flush' })}
                      className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer ${
                        state.flushActive
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <Droplets className="w-4 h-4 mb-1" />
                      <span>Flush</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'PRESS_REMOTE_BUTTON', button: 'bidet' })}
                      className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer ${
                        state.bidetMode !== 'off'
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <Sparkles className="w-4 h-4 mb-1" />
                      <span>
                        {state.bidetMode === 'feminine'
                          ? 'Lady'
                          : state.bidetMode === 'rear'
                            ? 'Rear'
                            : 'Bidet'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'PRESS_REMOTE_BUTTON', button: 'massage' })}
                      className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer ${
                        state.bidetOscillate
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <RotateCw className="w-4 h-4 mb-1" />
                      <span>Pijat</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'PRESS_REMOTE_BUTTON', button: 'dryer' })}
                      className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer ${
                        state.dryerActive
                          ? 'bg-amber-500 text-white border-amber-500'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <Wind className="w-4 h-4 mb-1" />
                      <span>Dryer</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'PRESS_REMOTE_BUTTON', button: 'stop' })}
                      className="flex flex-col items-center justify-center py-2 px-1 rounded-xl border bg-white text-slate-700 border-slate-200 hover:border-rose-300 hover:text-rose-700 hover:bg-rose-50 text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      <Power className="w-4 h-4 mb-1" />
                      <span>Stop</span>
                    </button>
                  </div>

                  {/* Bottom row: 2 pill buttons matching remote + Night Light / ECO */}
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'TOGGLE_NIGHT_LIGHT' })}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                          state.nightLight
                            ? 'bg-sky-50 border-sky-200 text-sky-800'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Moon className="w-3.5 h-3.5" />
                        <span>Lampu Malam</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'TOGGLE_ECO_MODE' })}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                          state.ecoMode
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        ECO
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          dispatch({ type: 'PRESS_REMOTE_BUTTON', button: 'night_lid' })
                        }
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                          state.lidOpen
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {state.lidOpen ? 'Tutup Lid' : 'Buka Lid'}
                      </button>

                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'PRESS_REMOTE_BUTTON', button: 'temp' })}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap font-mono-tabular ${
                          seatTempC > 0
                            ? 'bg-amber-50 text-amber-800 border-amber-300'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <Thermometer className="w-3.5 h-3.5" />
                        <span>{seatTempC === 0 ? 'Seat OFF' : `Seat ${seatTempC}°C`}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Sensors, Rotary Knob, Thermal Seat & Warm Air Controls (Right 6 columns) */}
                <div className="lg:col-span-6 grid grid-cols-2 gap-2.5">
                  {/* Auto Radar & Foot Kick Sensors */}
                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5 flex flex-col justify-between">
                    <div className="text-xs font-semibold text-slate-800 mb-1.5">
                      Sensor Otomatis
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          dispatch({
                            type: state.userPresent
                              ? 'TRIGGER_RADAR_LEAVE'
                              : 'TRIGGER_RADAR_APPROACH',
                          })
                        }
                        className={`w-full inline-flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          state.userPresent
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Radar className="w-3.5 h-3.5" />
                          <span>
                            {state.userPresent
                              ? 'Menjauh (Auto Flush)'
                              : 'Mendekat (Auto Buka)'}
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'TRIGGER_FOOT_KICK' })}
                        className="w-full inline-flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white text-slate-800 border border-slate-200 hover:border-sky-300 hover:bg-sky-50 transition-colors cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Footprints className="w-3.5 h-3.5 text-sky-600" />
                          <span>Aktifkan Sensor Kaki</span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'TOGGLE_SEAT' })}
                        className={`w-full inline-flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                          state.seatOpen
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <span>{state.seatOpen ? 'Turunkan Dudukan' : 'Angkat Dudukan'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Side Rotary Dial + Heated Seat + Dryer Temp */}
                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-semibold text-slate-800">
                          Side Rotary Knob
                        </span>
                        <span className="text-[11px] font-medium text-sky-700 truncate max-w-[100px]">
                          {knobMeta.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 mb-2">
                        <button
                          type="button"
                          aria-label="Putar Rotary Knob ke Kiri"
                          onClick={() => dispatch({ type: 'ROTATE_KNOB', delta: -1 })}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Kiri</span>
                        </button>
                        <button
                          type="button"
                          aria-label="Putar Rotary Knob ke Kanan"
                          onClick={() => dispatch({ type: 'ROTATE_KNOB', delta: 1 })}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          <span>Kanan</span>
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1.5 border-t border-slate-200/70">
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'CYCLE_SEAT_TEMP' })}
                        className="w-full flex items-center justify-between px-2 py-1 rounded-md bg-white border border-slate-200 hover:border-amber-300 text-[11px] cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                          <Flame className="w-3 h-3 text-amber-500" />
                          <span>Pemanas Dudukan</span>
                        </span>
                        <span className="font-mono-tabular font-semibold text-amber-700">
                          {seatTempC === 0 ? 'OFF' : `${seatTempC}°C`}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'CYCLE_DRYER_TEMP' })}
                        className="w-full flex items-center justify-between px-2 py-1 rounded-md bg-white border border-slate-200 hover:border-orange-300 text-[11px] cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                          <Wind className="w-3 h-3 text-orange-500" />
                          <span>Suhu Pengering</span>
                        </span>
                        <span className="font-mono-tabular font-semibold text-orange-700">
                          {dryerTempC}°C
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: CAMERA INSPECTION PRESETS MATCHING ALL USER MOCKUP VIEWS */}
            {activeTab === 'cameras' && (
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-semibold text-slate-800">
                    Pilih Sudut Inspeksi (Sesuai Semua Gambar Mockup)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Drag untuk orbit bebas · Scroll untuk zoom
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                  {CAMERA_PRESETS.map((preset) => {
                    const isActive = cameraPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onSelectCamera(preset.id)}
                        className={`px-3 py-2 rounded-xl text-xs font-medium border text-left transition-colors cursor-pointer truncate ${
                          isActive
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white hover:border-slate-300'
                        }`}
                      >
                        {preset.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 3: REAL-TIME VOICE CONTROL SYSTEM */}
            {activeTab === 'voice' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                <div className="lg:col-span-7 flex flex-col justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={voice.toggleListening}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        voice.isListening
                          ? 'bg-rose-600 text-white hover:bg-rose-700'
                          : 'bg-slate-900 text-white hover:bg-slate-800'
                      }`}
                    >
                      {voice.isListening ? (
                        <MicOff className="w-4 h-4" />
                      ) : (
                        <Mic className="w-4 h-4" />
                      )}
                      <span>
                        {voice.isListening ? 'Matikan Mikrofon' : 'Aktifkan Kontrol Suara'}
                      </span>
                    </button>

                    <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                      <button
                        type="button"
                        onClick={() => voice.setLanguage('id-ID')}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                          voice.language === 'id-ID'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        ID
                      </button>
                      <button
                        type="button"
                        onClick={() => voice.setLanguage('en-US')}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                          voice.language === 'en-US'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        EN
                      </button>
                    </div>

                    <span className="text-[11px] text-slate-500">
                      {voice.isListening
                        ? 'Mendengarkan secara real-time...'
                        : voice.supported
                          ? 'Web Speech API siap'
                          : 'Gunakan perintah teks di bawah'}
                    </span>
                  </div>

                  {/* Direct voice command input (great for instant testing or devices without mic) */}
                  <form onSubmit={handleVoiceSubmit} className="flex items-center gap-2">
                    <label htmlFor="voice-cmd-input" className="sr-only">
                      Ketik perintah suara untuk simulasi real-time
                    </label>
                    <input
                      id="voice-cmd-input"
                      type="text"
                      value={voiceInput}
                      onChange={(e) => setVoiceInput(e.target.value)}
                      placeholder='Ucapkan atau ketik perintah: "Buka closet", "Nyalakan bidet", "Flush"...'
                      className="flex-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-500"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      Jalankan
                    </button>
                  </form>

                  {/* Quick Voice Command Triggers */}
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_VOICE_PHRASES.map((phrase) => (
                      <button
                        key={phrase}
                        type="button"
                        onClick={() => voice.executeVoiceText(phrase, true)}
                        className="px-2.5 py-1 text-[11px] font-medium bg-slate-100 hover:bg-sky-50 hover:text-sky-800 text-slate-700 rounded-lg border border-slate-200/80 transition-colors cursor-pointer"
                      >
                        “{phrase}”
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Transcript & Feedback */}
                <div className="lg:col-span-5 bg-slate-50 border border-slate-200/80 rounded-xl p-3 flex flex-col justify-between">
                  <div>
                    <div className="text-xs font-semibold text-slate-800 mb-1">
                      Respon Suara Real-Time
                    </div>
                    <p
                      data-testid="voice-feedback-text"
                      className="text-xs text-slate-600 leading-relaxed"
                    >
                      {voice.interimTranscript
                        ? `Mendengar: "${voice.interimTranscript}"`
                        : voice.lastFeedback}
                    </p>
                  </div>

                  {voice.history.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-slate-200 space-y-1 max-h-[80px] overflow-y-auto studio-scroll">
                      {voice.history.slice(0, 3).map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="truncate text-slate-700 font-medium">
                            “{item.transcript}”
                          </span>
                          <span
                            className={`shrink-0 font-mono-tabular ${
                              item.matched ? 'text-sky-700' : 'text-slate-400'
                            }`}
                          >
                            {item.intentLabel}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: BINARY .GLB 3D EXPORT */}
            {activeTab === 'export' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-7 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-800">
                    Pengaturan Ekspor Model 3D Smart Closet (.GLB / glTF 2.0)
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={exportState.options.includeWallRemote}
                        onChange={(e) =>
                          exportState.setOptions({
                            ...exportState.options,
                            includeWallRemote: e.target.checked,
                          })
                        }
                        className="rounded border-slate-300 text-sky-600"
                      />
                      <span>Sertakan Wall Remote & Cradle</span>
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={exportState.options.includeAnimations}
                        onChange={(e) =>
                          exportState.setOptions({
                            ...exportState.options,
                            includeAnimations: e.target.checked,
                          })
                        }
                        className="rounded border-slate-300 text-sky-600"
                      />
                      <span>Sertakan 4 Klip Animasi (Lid, Seat, Bidet, Knob)</span>
                    </label>
                  </div>

                  <p className="text-[11px] text-slate-500">
                    Kompatibel langsung dengan Blender, Unity, Unreal Engine, Three.js, dan glTF
                    Viewer. Mencakup seluruh bagian depan, atas, samping, detail belakang teknis
                    (kabel daya, selang braided, siphon), nozzle bidet ganda, layar LED, rotary
                    dial, dan sensor kaki.
                  </p>
                </div>

                <div className="md:col-span-5 flex flex-col items-stretch md:items-end gap-2">
                  <button
                    type="button"
                    disabled={exportState.exporting}
                    onClick={exportState.onExport}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>
                      {exportState.exporting
                        ? 'Mengekspor Model GLB...'
                        : 'Unduh Model 3D (.GLB)'}
                    </span>
                  </button>

                  {exportState.error && (
                    <p className="text-[11px] text-rose-600 font-medium">{exportState.error}</p>
                  )}

                  {exportState.lastResult && (
                    <div
                      data-testid="glb-export-result"
                      className="text-[11px] text-slate-600 font-mono-tabular text-right"
                    >
                      {exportState.lastResult.fileName} ·{' '}
                      {(exportState.lastResult.byteLength / 1024).toFixed(1)} KB ·{' '}
                      {exportState.lastResult.meshCount} mesh ·{' '}
                      {exportState.lastResult.animationNames.length} animasi
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
