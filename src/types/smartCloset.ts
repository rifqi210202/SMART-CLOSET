export type BidetMode = 'off' | 'rear' | 'feminine';

export type KnobModeIndex = 0 | 1 | 2 | 3 | 4;

export type CameraPresetId =
  | 'hero'
  | 'front'
  | 'top'
  | 'left'
  | 'right'
  | 'rear'
  | 'nozzle'
  | 'led'
  | 'knob'
  | 'foot'
  | 'remote';

export type DockTabId = 'controls' | 'cameras' | 'voice' | 'export';

export type WallRemoteButtonId =
  | 'flush'
  | 'bidet'
  | 'massage'
  | 'dryer'
  | 'stop'
  | 'night_lid'
  | 'temp';

export interface SmartClosetState {
  lidOpen: boolean;
  seatOpen: boolean;
  userPresent: boolean;
  autoRadarEnabled: boolean;
  autoFlushEnabled: boolean;
  bidetMode: BidetMode;
  bidetOscillate: boolean;
  waterPressure: 1 | 2 | 3;
  nozzlePosition: 1 | 2 | 3;
  dryerActive: boolean;
  dryerTempLevel: 1 | 2 | 3;
  seatTempLevel: 0 | 1 | 2 | 3;
  waterTempLevel: 0 | 1 | 2 | 3;
  flushActive: boolean;
  flushCount: number;
  nightLight: boolean;
  ecoMode: boolean;
  knobIndex: KnobModeIndex;
  footSensorPulseId: number;
  remotePressButton: WallRemoteButtonId | null;
  remotePressId: number;
  lastActionLabel: string;
}

export type SmartClosetAction =
  | { type: 'SET_LID'; open: boolean; source?: string }
  | { type: 'TOGGLE_LID'; source?: string }
  | { type: 'SET_SEAT'; open: boolean; source?: string }
  | { type: 'TOGGLE_SEAT'; source?: string }
  | { type: 'TRIGGER_RADAR_APPROACH' }
  | { type: 'TRIGGER_RADAR_LEAVE' }
  | { type: 'TOGGLE_AUTO_RADAR' }
  | { type: 'TRIGGER_FOOT_KICK' }
  | { type: 'SET_BIDET'; mode: BidetMode; source?: string }
  | { type: 'TOGGLE_BIDET_OSCILLATE' }
  | { type: 'CYCLE_WATER_PRESSURE' }
  | { type: 'CYCLE_NOZZLE_POSITION' }
  | { type: 'SET_DRYER'; active: boolean; source?: string }
  | { type: 'CYCLE_DRYER_TEMP' }
  | { type: 'CYCLE_SEAT_TEMP' }
  | { type: 'SET_SEAT_TEMP'; level: 0 | 1 | 2 | 3 }
  | { type: 'CYCLE_WATER_TEMP' }
  | { type: 'TRIGGER_FLUSH'; source?: string }
  | { type: 'FINISH_FLUSH' }
  | { type: 'STOP_ALL'; source?: string }
  | { type: 'TOGGLE_NIGHT_LIGHT' }
  | { type: 'TOGGLE_ECO_MODE' }
  | { type: 'ROTATE_KNOB'; delta: 1 | -1 }
  | { type: 'SET_KNOB_INDEX'; index: KnobModeIndex }
  | { type: 'PRESS_REMOTE_BUTTON'; button: WallRemoteButtonId };

export interface VoiceParseResult {
  matched: boolean;
  action?: SmartClosetAction;
  cameraPreset?: CameraPresetId;
  spokenFeedback: string;
  intentLabel: string;
}

export interface CameraPresetConfig {
  id: CameraPresetId;
  label: string;
  shortLabel: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface GlbExportOptions {
  includeWallRemote: boolean;
  includeAnimations: boolean;
  binary: boolean;
}

export interface GlbExportResult {
  fileName: string;
  byteLength: number;
  meshCount: number;
  animationNames: string[];
}
