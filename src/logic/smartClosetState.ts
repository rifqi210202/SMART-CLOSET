import type {
  CameraPresetConfig,
  KnobModeIndex,
  SmartClosetAction,
  SmartClosetState,
  VoiceParseResult,
} from '../types/smartCloset';

export const SEAT_TEMPS_C = [0, 34, 38, 40] as const;
export const WATER_TEMPS_C = [0, 34, 37, 40] as const;
export const DRYER_TEMPS_C = [38, 45, 52] as const;

export const KNOB_MODES: ReadonlyArray<{
  index: KnobModeIndex;
  label: string;
  angleDeg: number;
  ledHex: string;
}> = [
  { index: 0, label: 'Siaga / Flush', angleDeg: -128, ledHex: '#38bdf8' },
  { index: 1, label: 'Bidet Belakang', angleDeg: -64, ledHex: '#0ea5e9' },
  { index: 2, label: 'Bidet Wanita', angleDeg: 0, ledHex: '#22d3ee' },
  { index: 3, label: 'Pemanas Dudukan', angleDeg: 64, ledHex: '#f59e0b' },
  { index: 4, label: 'Pengering Hangat', angleDeg: 128, ledHex: '#f97316' },
];

export const CAMERA_PRESETS: ReadonlyArray<CameraPresetConfig> = [
  {
    id: 'hero',
    label: 'Studio 3/4',
    shortLabel: 'Studio 3/4',
    position: [-1.42, 0.94, 1.56],
    target: [-0.14, 0.24, -0.02],
  },
  {
    id: 'front',
    label: 'Tampak Depan',
    shortLabel: 'Depan',
    position: [0.0, 0.56, 1.85],
    target: [0.0, 0.18, 0.0],
  },
  {
    id: 'top',
    label: 'Tampak Atas',
    shortLabel: 'Atas',
    position: [0.0, 1.82, 0.18],
    target: [0.0, 0.22, 0.12],
  },
  {
    id: 'left',
    label: 'Samping Kiri (Knob & Remote)',
    shortLabel: 'Samping Kiri',
    position: [-1.96, 0.62, 0.06],
    target: [0.0, 0.30, -0.04],
  },
  {
    id: 'right',
    label: 'Samping Kanan (Sensor Kaki)',
    shortLabel: 'Samping Kanan',
    position: [1.85, 0.46, 0.08],
    target: [0.0, 0.18, 0.0],
  },
  {
    id: 'rear',
    label: 'Tampak Belakang (Teknis)',
    shortLabel: 'Belakang',
    position: [0.0, 0.44, -1.78],
    target: [0.0, 0.16, -0.1],
  },
  {
    id: 'nozzle',
    label: 'Detail Nozzle & Sensor Dalam',
    shortLabel: 'Detail Nozzle',
    position: [0.22, 0.66, 0.46],
    target: [0.0, 0.26, -0.10],
  },
  {
    id: 'led',
    label: 'Detail Layar LED Digital',
    shortLabel: 'Layar LED',
    position: [-0.24, 0.88, 0.26],
    target: [0.0, 0.42, -0.20],
  },
  {
    id: 'knob',
    label: 'Detail Rotary Dial / Knob',
    shortLabel: 'Rotary Knob',
    position: [-0.72, 0.52, 0.12],
    target: [-0.20, 0.39, -0.19],
  },
  {
    id: 'foot',
    label: 'Detail Foot Kick Sensor',
    shortLabel: 'Sensor Kaki',
    position: [0.68, 0.24, 0.66],
    target: [0.16, 0.05, 0.17],
  },
  {
    id: 'remote',
    label: 'Detail Wall Remote Control',
    shortLabel: 'Wall Remote',
    position: [-0.52, 0.74, 0.42],
    target: [-0.52, 0.72, -0.35],
  },
];

export function createInitialSmartClosetState(): SmartClosetState {
  return {
    lidOpen: false,
    seatOpen: false,
    userPresent: false,
    autoRadarEnabled: true,
    autoFlushEnabled: true,
    bidetMode: 'off',
    bidetOscillate: false,
    waterPressure: 2,
    nozzlePosition: 2,
    dryerActive: false,
    dryerTempLevel: 2,
    seatTempLevel: 2, // 38°C default matching reference LED photo!
    waterTempLevel: 2, // 37°C
    flushActive: false,
    flushCount: 0,
    nightLight: true,
    ecoMode: false,
    knobIndex: 0,
    footSensorPulseId: 0,
    remotePressButton: null,
    remotePressId: 0,
    lastActionLabel: 'Siaga · Suhu dudukan 38°C',
  };
}

export function getDisplayTemperatureText(state: SmartClosetState): {
  mainValue: string;
  unit: string;
  subLabel: string;
} {
  if (state.flushActive) {
    return { mainValue: 'FL', unit: '', subLabel: 'FLUSH' };
  }
  if (state.dryerActive) {
    const temp = DRYER_TEMPS_C[state.dryerTempLevel - 1];
    return { mainValue: String(temp), unit: '°C', subLabel: 'DRYER' };
  }
  if (state.bidetMode !== 'off') {
    const temp = WATER_TEMPS_C[state.waterTempLevel];
    return {
      mainValue: temp === 0 ? '--' : String(temp),
      unit: temp === 0 ? '' : '°C',
      subLabel: state.bidetMode === 'rear' ? 'REAR' : 'LADY',
    };
  }
  const seatTemp = SEAT_TEMPS_C[state.seatTempLevel];
  return {
    mainValue: seatTemp === 0 ? '--' : String(seatTemp),
    unit: seatTemp === 0 ? '' : '°C',
    subLabel: state.ecoMode ? 'ECO' : 'AUTO',
  };
}

export function getKnobAccentHex(state: SmartClosetState): string {
  if (state.flushActive) return '#06b6d4';
  if (state.dryerActive) return '#f97316';
  if (state.bidetMode === 'feminine') return '#22d3ee';
  if (state.bidetMode === 'rear') return '#0ea5e9';
  return KNOB_MODES[state.knobIndex].ledHex;
}

export function smartClosetReducer(
  state: SmartClosetState,
  action: SmartClosetAction,
): SmartClosetState {
  switch (action.type) {
    case 'SET_LID': {
      if (action.open) {
        return {
          ...state,
          lidOpen: true,
          lastActionLabel: action.source ?? 'Tutup Smart Closet dibuka otomatis',
        };
      }
      return {
        ...state,
        lidOpen: false,
        seatOpen: false,
        bidetMode: 'off',
        bidetOscillate: false,
        dryerActive: false,
        lastActionLabel: action.source ?? 'Tutup Smart Closet ditutup otomatis',
      };
    }

    case 'TOGGLE_LID': {
      return smartClosetReducer(state, {
        type: 'SET_LID',
        open: !state.lidOpen,
        source: action.source,
      });
    }

    case 'SET_SEAT': {
      if (action.open) {
        return {
          ...state,
          lidOpen: true,
          seatOpen: true,
          bidetMode: 'off',
          bidetOscillate: false,
          dryerActive: false,
          lastActionLabel: action.source ?? 'Dudukan Smart Closet diangkat',
        };
      }
      return {
        ...state,
        seatOpen: false,
        lastActionLabel: action.source ?? 'Dudukan Smart Closet diturunkan',
      };
    }

    case 'TOGGLE_SEAT': {
      return smartClosetReducer(state, {
        type: 'SET_SEAT',
        open: !state.seatOpen,
        source: action.source,
      });
    }

    case 'TOGGLE_AUTO_RADAR': {
      const next = !state.autoRadarEnabled;
      return {
        ...state,
        autoRadarEnabled: next,
        lastActionLabel: next ? 'Sensor radar otomatis aktif' : 'Sensor radar otomatis nonaktif',
      };
    }

    case 'TRIGGER_RADAR_APPROACH': {
      return {
        ...state,
        userPresent: true,
        lidOpen: true,
        nightLight: true,
        lastActionLabel: 'Sensor radar mendeteksi pengguna · Tutup terbuka otomatis',
      };
    }

    case 'TRIGGER_RADAR_LEAVE': {
      const shouldFlush = state.autoFlushEnabled;
      return {
        ...state,
        userPresent: false,
        lidOpen: false,
        seatOpen: false,
        bidetMode: 'off',
        bidetOscillate: false,
        dryerActive: false,
        flushActive: shouldFlush,
        flushCount: shouldFlush ? state.flushCount + 1 : state.flushCount,
        lastActionLabel: shouldFlush
          ? 'Pengguna menjauh · Flush otomatis & tutup tertutup'
          : 'Pengguna menjauh · Tutup tertutup otomatis',
      };
    }

    case 'TRIGGER_FOOT_KICK': {
      const nextPulse = state.footSensorPulseId + 1;
      if (!state.lidOpen) {
        return {
          ...state,
          lidOpen: true,
          footSensorPulseId: nextPulse,
          lastActionLabel: 'Sensor Kaki aktif · Tutup terbuka otomatis',
        };
      }
      if (!state.seatOpen) {
        return {
          ...state,
          seatOpen: true,
          bidetMode: 'off',
          bidetOscillate: false,
          dryerActive: false,
          footSensorPulseId: nextPulse,
          lastActionLabel: 'Sensor Kaki aktif · Dudukan terangkat',
        };
      }
      return {
        ...state,
        lidOpen: false,
        seatOpen: false,
        bidetMode: 'off',
        bidetOscillate: false,
        dryerActive: false,
        flushActive: true,
        flushCount: state.flushCount + 1,
        footSensorPulseId: nextPulse,
        lastActionLabel: 'Sensor Kaki aktif · Flush otomatis & tutup tertutup',
      };
    }

    case 'SET_BIDET': {
      if (action.mode === 'off') {
        return {
          ...state,
          bidetMode: 'off',
          bidetOscillate: false,
          lastActionLabel: action.source ?? 'Nozzle bidet masuk & berhenti',
        };
      }
      return {
        ...state,
        lidOpen: true,
        seatOpen: false,
        dryerActive: false,
        flushActive: false,
        bidetMode: action.mode,
        knobIndex: action.mode === 'rear' ? 1 : 2,
        lastActionLabel:
          action.source ??
          (action.mode === 'rear'
            ? 'Bidet Rear Wash aktif · Nozzle keluar'
            : 'Bidet Feminine Wash aktif · Nozzle keluar'),
      };
    }

    case 'TOGGLE_BIDET_OSCILLATE': {
      const nextOsc = !state.bidetOscillate;
      const ensuredMode = state.bidetMode === 'off' ? 'rear' : state.bidetMode;
      return {
        ...state,
        lidOpen: true,
        seatOpen: false,
        dryerActive: false,
        bidetMode: ensuredMode,
        bidetOscillate: nextOsc,
        lastActionLabel: nextOsc
          ? 'Mode Pijat / Osilasi Bidet aktif'
          : 'Mode Pijat / Osilasi Bidet dimatikan',
      };
    }

    case 'CYCLE_WATER_PRESSURE': {
      const nextPressure = ((state.waterPressure % 3) + 1) as 1 | 2 | 3;
      return {
        ...state,
        waterPressure: nextPressure,
        lastActionLabel: `Tekanan air bidet: Level ${nextPressure}`,
      };
    }

    case 'CYCLE_NOZZLE_POSITION': {
      const nextPos = ((state.nozzlePosition % 3) + 1) as 1 | 2 | 3;
      return {
        ...state,
        nozzlePosition: nextPos,
        lastActionLabel: `Posisi nozzle bidet: Level ${nextPos}`,
      };
    }

    case 'SET_DRYER': {
      if (!action.active) {
        return {
          ...state,
          dryerActive: false,
          lastActionLabel: action.source ?? 'Pengering udara hangat dimatikan',
        };
      }
      const temp = DRYER_TEMPS_C[state.dryerTempLevel - 1];
      return {
        ...state,
        lidOpen: true,
        seatOpen: false,
        bidetMode: 'off',
        bidetOscillate: false,
        flushActive: false,
        dryerActive: true,
        knobIndex: 4,
        lastActionLabel: action.source ?? `Pengering udara hangat aktif (${temp}°C)`,
      };
    }

    case 'CYCLE_DRYER_TEMP': {
      const nextLevel = ((state.dryerTempLevel % 3) + 1) as 1 | 2 | 3;
      const temp = DRYER_TEMPS_C[nextLevel - 1];
      return {
        ...state,
        dryerTempLevel: nextLevel,
        lastActionLabel: `Suhu pengering udara: ${temp}°C`,
      };
    }

    case 'CYCLE_SEAT_TEMP': {
      const nextLevel = ((state.seatTempLevel + 1) % 4) as 0 | 1 | 2 | 3;
      const temp = SEAT_TEMPS_C[nextLevel];
      return {
        ...state,
        seatTempLevel: nextLevel,
        ecoMode: nextLevel === 0 ? state.ecoMode : false,
        lastActionLabel:
          temp === 0 ? 'Pemanas dudukan dimatikan' : `Pemanas dudukan disetel ke ${temp}°C`,
      };
    }

    case 'SET_SEAT_TEMP': {
      const temp = SEAT_TEMPS_C[action.level];
      return {
        ...state,
        seatTempLevel: action.level,
        ecoMode: action.level === 0 ? state.ecoMode : false,
        lastActionLabel:
          temp === 0 ? 'Pemanas dudukan dimatikan' : `Pemanas dudukan disetel ke ${temp}°C`,
      };
    }

    case 'CYCLE_WATER_TEMP': {
      const nextLevel = ((state.waterTempLevel + 1) % 4) as 0 | 1 | 2 | 3;
      const temp = WATER_TEMPS_C[nextLevel];
      return {
        ...state,
        waterTempLevel: nextLevel,
        lastActionLabel: temp === 0 ? 'Suhu air bidet: Normal' : `Suhu air bidet: ${temp}°C`,
      };
    }

    case 'TRIGGER_FLUSH': {
      return {
        ...state,
        bidetMode: 'off',
        bidetOscillate: false,
        dryerActive: false,
        flushActive: true,
        flushCount: state.flushCount + 1,
        knobIndex: 0,
        lastActionLabel: action.source ?? 'Cyclone Auto Flush aktif',
      };
    }

    case 'FINISH_FLUSH': {
      if (!state.flushActive) return state;
      return {
        ...state,
        flushActive: false,
        lastActionLabel: 'Siklus Flush selesai · Siaga',
      };
    }

    case 'STOP_ALL': {
      return {
        ...state,
        bidetMode: 'off',
        bidetOscillate: false,
        dryerActive: false,
        flushActive: false,
        lastActionLabel: action.source ?? 'Semua fungsi aktif dihentikan',
      };
    }

    case 'TOGGLE_NIGHT_LIGHT': {
      const next = !state.nightLight;
      return {
        ...state,
        nightLight: next,
        lastActionLabel: next ? 'Lampu malam LED bowl dinyalakan' : 'Lampu malam LED dimatikan',
      };
    }

    case 'TOGGLE_ECO_MODE': {
      const next = !state.ecoMode;
      return {
        ...state,
        ecoMode: next,
        seatTempLevel: next ? 1 : state.seatTempLevel,
        lastActionLabel: next ? 'Mode Hemat Energi (ECO) aktif' : 'Mode ECO dimatikan',
      };
    }

    case 'ROTATE_KNOB': {
      const nextIndex = (((state.knobIndex + action.delta) % 5) + 5) % 5 as KnobModeIndex;
      return smartClosetReducer(state, { type: 'SET_KNOB_INDEX', index: nextIndex });
    }

    case 'SET_KNOB_INDEX': {
      const idx = action.index;
      if (idx === 0) {
        return {
          ...state,
          knobIndex: 0,
          bidetMode: 'off',
          bidetOscillate: false,
          dryerActive: false,
          flushActive: true,
          flushCount: state.flushCount + 1,
          lastActionLabel: 'Rotary Knob → Flush Otomatis',
        };
      }
      if (idx === 1) {
        return {
          ...state,
          knobIndex: 1,
          lidOpen: true,
          seatOpen: false,
          dryerActive: false,
          flushActive: false,
          bidetMode: 'rear',
          lastActionLabel: 'Rotary Knob → Bidet Belakang',
        };
      }
      if (idx === 2) {
        return {
          ...state,
          knobIndex: 2,
          lidOpen: true,
          seatOpen: false,
          dryerActive: false,
          flushActive: false,
          bidetMode: 'feminine',
          lastActionLabel: 'Rotary Knob → Bidet Wanita',
        };
      }
      if (idx === 3) {
        const nextSeat = ((state.seatTempLevel + 1) % 4) as 0 | 1 | 2 | 3;
        const seatTemp = SEAT_TEMPS_C[nextSeat];
        return {
          ...state,
          knobIndex: 3,
          bidetMode: 'off',
          dryerActive: false,
          seatTempLevel: nextSeat,
          lastActionLabel:
            seatTemp === 0
              ? 'Rotary Knob → Pemanas Dudukan OFF'
              : `Rotary Knob → Pemanas Dudukan ${seatTemp}°C`,
        };
      }
      const dryerTemp = DRYER_TEMPS_C[state.dryerTempLevel - 1];
      return {
        ...state,
        knobIndex: 4,
        lidOpen: true,
        seatOpen: false,
        bidetMode: 'off',
        bidetOscillate: false,
        flushActive: false,
        dryerActive: true,
        lastActionLabel: `Rotary Knob → Pengering Hangat ${dryerTemp}°C`,
      };
    }

    case 'PRESS_REMOTE_BUTTON': {
      const nextPressId = state.remotePressId + 1;
      const base = {
        ...state,
        remotePressButton: action.button,
        remotePressId: nextPressId,
      };
      switch (action.button) {
        case 'flush':
          return smartClosetReducer(base, {
            type: 'TRIGGER_FLUSH',
            source: 'Remote Dinding → Flush',
          });
        case 'bidet':
          return smartClosetReducer(base, {
            type: 'SET_BIDET',
            mode: state.bidetMode === 'rear' ? 'feminine' : 'rear',
            source:
              state.bidetMode === 'rear'
                ? 'Remote Dinding → Bidet Wanita'
                : 'Remote Dinding → Bidet Belakang',
          });
        case 'massage':
          return smartClosetReducer(base, { type: 'TOGGLE_BIDET_OSCILLATE' });
        case 'dryer':
          return smartClosetReducer(base, {
            type: 'SET_DRYER',
            active: !state.dryerActive,
            source: !state.dryerActive
              ? 'Remote Dinding → Pengering Hangat'
              : 'Remote Dinding → Pengering Berhenti',
          });
        case 'stop':
          return smartClosetReducer(base, {
            type: 'STOP_ALL',
            source: 'Remote Dinding → Stop',
          });
        case 'night_lid':
          return smartClosetReducer(base, {
            type: 'TOGGLE_LID',
            source: !state.lidOpen
              ? 'Remote Dinding → Buka Tutup'
              : 'Remote Dinding → Tutup Closet',
          });
        case 'temp':
          return smartClosetReducer(base, { type: 'CYCLE_SEAT_TEMP' });
      }
    }
  }
}

export function parseVoiceCommand(rawText: string): VoiceParseResult {
  const text = rawText
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!text) {
    return {
      matched: false,
      spokenFeedback: 'Perintah suara kosong.',
      intentLabel: 'Tidak dikenali',
    };
  }

  // Stop / off everything
  if (
    /\b(stop|berhenti|hentikan|matikan semua|off all)\b/.test(text)
  ) {
    return {
      matched: true,
      action: { type: 'STOP_ALL', source: 'Kontrol Suara → Stop' },
      spokenFeedback: 'Baik, semua fungsi aktif dihentikan.',
      intentLabel: 'Hentikan Semua Fungsi',
    };
  }

  // Camera views via voice
  if (/\b(tampak belakang|lihat belakang|rear view|bagian belakang)\b/.test(text)) {
    return {
      matched: true,
      cameraPreset: 'rear',
      spokenFeedback: 'Menampilkan tampak belakang teknis smart closet.',
      intentLabel: 'Kamera Tampak Belakang',
    };
  }
  if (/\b(lihat nozzle|detail nozzle|tampilkan nozzle)\b/.test(text)) {
    return {
      matched: true,
      cameraPreset: 'nozzle',
      spokenFeedback: 'Memfokuskan kamera ke detail nozzle bidet.',
      intentLabel: 'Kamera Detail Nozzle',
    };
  }
  if (/\b(lihat remote|detail remote|remote dinding)\b/.test(text)) {
    return {
      matched: true,
      cameraPreset: 'remote',
      spokenFeedback: 'Menampilkan detail wall remote control.',
      intentLabel: 'Kamera Remote Dinding',
    };
  }
  if (/\b(lihat layar|detail led|layar led)\b/.test(text)) {
    return {
      matched: true,
      cameraPreset: 'led',
      spokenFeedback: 'Menampilkan detail layar digital LED.',
      intentLabel: 'Kamera Layar LED',
    };
  }

  // Foot kick sensor
  if (/\b(sensor kaki|foot kick|foot sensor|tendang|kaki)\b/.test(text)) {
    return {
      matched: true,
      action: { type: 'TRIGGER_FOOT_KICK' },
      spokenFeedback: 'Sensor kaki diaktifkan.',
      intentLabel: 'Aktifkan Sensor Kaki',
    };
  }

  // Radar approach / leave
  if (/\b(mendekat|datang|radar aktif|approach|hadir)\b/.test(text)) {
    return {
      matched: true,
      action: { type: 'TRIGGER_RADAR_APPROACH' },
      spokenFeedback: 'Sensor radar mendeteksi kehadiran, tutup closet dibuka otomatis.',
      intentLabel: 'Simulasi Mendekat (Auto Buka)',
    };
  }
  if (/\b(menjauh|pergi|selesai pakai|leave)\b/.test(text)) {
    return {
      matched: true,
      action: { type: 'TRIGGER_RADAR_LEAVE' },
      spokenFeedback: 'Pengguna menjauh, menjalankan flush otomatis dan menutup closet.',
      intentLabel: 'Simulasi Menjauh (Auto Flush & Tutup)',
    };
  }

  // Flush
  if (/\b(flush|siram|bilas otomatis|kuras)\b/.test(text)) {
    return {
      matched: true,
      action: { type: 'TRIGGER_FLUSH', source: 'Kontrol Suara → Auto Flush' },
      spokenFeedback: 'Menjalankan cyclone flush otomatis sekarang.',
      intentLabel: 'Flush Otomatis',
    };
  }

  // Bidet off
  if (/\b(matikan bidet|tutup bidet|stop bidet|bidet off|masukkan nozzle)\b/.test(text)) {
    return {
      matched: true,
      action: { type: 'SET_BIDET', mode: 'off', source: 'Kontrol Suara → Tutup Bidet' },
      spokenFeedback: 'Nozzle bidet dimasukkan kembali.',
      intentLabel: 'Tutup Bidet',
    };
  }

  // Bidet massage / oscillate
  if (/\b(pijat|massage|osilasi|goyang)\b/.test(text)) {
    return {
      matched: true,
      action: { type: 'TOGGLE_BIDET_OSCILLATE' },
      spokenFeedback: 'Mode pijat osilasi bidet diaktifkan.',
      intentLabel: 'Pijat Osilasi Bidet',
    };
  }

  // Bidet feminine / lady
  if (/\b(bidet wanita|wanita|feminine|lady|front wash|bilas depan)\b/.test(text)) {
    return {
      matched: true,
      action: { type: 'SET_BIDET', mode: 'feminine', source: 'Kontrol Suara → Bidet Wanita' },
      spokenFeedback: 'Nozzle bidet wanita dibuka dan menyemprot lembut.',
      intentLabel: 'Bidet Wanita',
    };
  }

  // Bidet rear / general
  if (/\b(bidet|semprot|nozzle|cebok|bilas|wash)\b/.test(text)) {
    return {
      matched: true,
      action: { type: 'SET_BIDET', mode: 'rear', source: 'Kontrol Suara → Bidet Belakang' },
      spokenFeedback: 'Nozzle bidet dibuka dan air hangat mulai menyemprot.',
      intentLabel: 'Buka Bidet',
    };
  }

  // Warm air dryer
  if (/\b(matikan pengering|stop dryer|dryer off)\b/.test(text)) {
    return {
      matched: true,
      action: { type: 'SET_DRYER', active: false, source: 'Kontrol Suara → Pengering Off' },
      spokenFeedback: 'Pengering udara hangat dimatikan.',
      intentLabel: 'Matikan Pengering',
    };
  }
  if (/\b(pengering|keringkan|dryer|angin hangat|udara hangat|warm air)\b/.test(text)) {
    return {
      matched: true,
      action: { type: 'SET_DRYER', active: true, source: 'Kontrol Suara → Pengering Hangat' },
      spokenFeedback: 'Pengering udara hangat diaktifkan.',
      intentLabel: 'Pengering Udara Hangat',
    };
  }

  // Heated seat
  if (/\b(matikan pemanas|pemanas off|seat heat off|dingin)\b/.test(text)) {
    return {
      matched: true,
      action: { type: 'SET_SEAT_TEMP', level: 0 },
      spokenFeedback: 'Pemanas dudukan dimatikan.',
      intentLabel: 'Matikan Pemanas Dudukan',
    };
  }
  if (/\b(pemanas|hangatkan|panaskan|suhu dudukan|heated seat|suhu|temperatur|temp)\b/.test(text)) {
    return {
      matched: true,
      action: { type: 'CYCLE_SEAT_TEMP' },
      spokenFeedback: 'Suhu pemanas dudukan telah disesuaikan.',
      intentLabel: 'Ubah Suhu Pemanas Dudukan',
    };
  }

  // Rotary knob
  if (/\b(putar knob|putar tombol|rotary|knob|dial)\b/.test(text)) {
    return {
      matched: true,
      action: { type: 'ROTATE_KNOB', delta: 1 },
      spokenFeedback: 'Memutar side rotary dial ke mode berikutnya.',
      intentLabel: 'Putar Side Rotary Dial',
    };
  }

  // Night light
  if (/\b(lampu malam|night light|lampu)\b/.test(text)) {
    return {
      matched: true,
      action: { type: 'TOGGLE_NIGHT_LIGHT' },
      spokenFeedback: 'Status lampu malam telah diubah.',
      intentLabel: 'Toggle Lampu Malam',
    };
  }

  // Eco mode
  if (/\b(eco|hemat energi|hemat)\b/.test(text)) {
    return {
      matched: true,
      action: { type: 'TOGGLE_ECO_MODE' },
      spokenFeedback: 'Mode hemat energi diubah.',
      intentLabel: 'Toggle Mode ECO',
    };
  }

  // Seat up / down
  if (/\b(angkat dudukan|buka dudukan|raise seat|open seat)\b/.test(text)) {
    return {
      matched: true,
      action: { type: 'SET_SEAT', open: true, source: 'Kontrol Suara → Angkat Dudukan' },
      spokenFeedback: 'Dudukan smart closet diangkat.',
      intentLabel: 'Angkat Dudukan',
    };
  }
  if (/\b(turunkan dudukan|tutup dudukan|lower seat|close seat)\b/.test(text)) {
    return {
      matched: true,
      action: { type: 'SET_SEAT', open: false, source: 'Kontrol Suara → Turunkan Dudukan' },
      spokenFeedback: 'Dudukan smart closet diturunkan.',
      intentLabel: 'Turunkan Dudukan',
    };
  }

  // Open / Close smart closet lid
  if (/\b(buka|open)\b/.test(text)) {
    return {
      matched: true,
      action: { type: 'SET_LID', open: true, source: 'Kontrol Suara → Buka Closet' },
      spokenFeedback: 'Tutup smart closet dibuka otomatis.',
      intentLabel: 'Buka Tutup Closet',
    };
  }
  if (/\b(tutup|close)\b/.test(text)) {
    return {
      matched: true,
      action: { type: 'SET_LID', open: false, source: 'Kontrol Suara → Tutup Closet' },
      spokenFeedback: 'Tutup smart closet ditutup otomatis.',
      intentLabel: 'Tutup Closet',
    };
  }

  return {
    matched: false,
    spokenFeedback: `Perintah "${rawText}" belum dikenali. Coba ucapkan buka closet, bidet, flush, atau pengering hangat.`,
    intentLabel: 'Perintah tidak dikenali',
  };
}
