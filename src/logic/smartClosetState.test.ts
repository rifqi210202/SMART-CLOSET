import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialSmartClosetState,
  getDisplayTemperatureText,
  parseVoiceCommand,
  smartClosetReducer,
} from './smartClosetState';

test('foot kick sensor cycles through open lid -> lift seat -> auto flush & close', () => {
  let state = createInitialSmartClosetState();
  assert.equal(state.lidOpen, false);
  assert.equal(state.seatOpen, false);

  state = smartClosetReducer(state, { type: 'TRIGGER_FOOT_KICK' });
  assert.equal(state.lidOpen, true);
  assert.equal(state.seatOpen, false);
  assert.equal(state.footSensorPulseId, 1);

  state = smartClosetReducer(state, { type: 'TRIGGER_FOOT_KICK' });
  assert.equal(state.lidOpen, true);
  assert.equal(state.seatOpen, true);
  assert.equal(state.footSensorPulseId, 2);

  state = smartClosetReducer(state, { type: 'TRIGGER_FOOT_KICK' });
  assert.equal(state.lidOpen, false);
  assert.equal(state.seatOpen, false);
  assert.equal(state.flushActive, true);
  assert.equal(state.flushCount, 1);
});

test('bidet and warm air dryer are mutually exclusive and auto-open the lid', () => {
  let state = createInitialSmartClosetState();

  state = smartClosetReducer(state, { type: 'SET_BIDET', mode: 'rear' });
  assert.equal(state.lidOpen, true);
  assert.equal(state.seatOpen, false);
  assert.equal(state.bidetMode, 'rear');
  assert.equal(state.dryerActive, false);

  state = smartClosetReducer(state, { type: 'SET_DRYER', active: true });
  assert.equal(state.dryerActive, true);
  assert.equal(state.bidetMode, 'off');
  assert.equal(state.lidOpen, true);

  const display = getDisplayTemperatureText(state);
  assert.equal(display.subLabel, 'DRYER');
  assert.equal(display.mainValue, '45');
});

test('radar approach opens lid and radar leave triggers auto-flush and closes lid', () => {
  let state = createInitialSmartClosetState();
  state = smartClosetReducer(state, { type: 'TRIGGER_RADAR_APPROACH' });
  assert.equal(state.userPresent, true);
  assert.equal(state.lidOpen, true);

  state = smartClosetReducer(state, { type: 'TRIGGER_RADAR_LEAVE' });
  assert.equal(state.userPresent, false);
  assert.equal(state.lidOpen, false);
  assert.equal(state.flushActive, true);
  assert.equal(state.flushCount, 1);
});

test('side rotary knob cycles cleanly across all 5 radial modes', () => {
  let state = createInitialSmartClosetState();
  state = smartClosetReducer(state, { type: 'ROTATE_KNOB', delta: 1 });
  assert.equal(state.knobIndex, 1);
  assert.equal(state.bidetMode, 'rear');

  state = smartClosetReducer(state, { type: 'ROTATE_KNOB', delta: 1 });
  assert.equal(state.knobIndex, 2);
  assert.equal(state.bidetMode, 'feminine');

  state = smartClosetReducer(state, { type: 'ROTATE_KNOB', delta: 1 });
  assert.equal(state.knobIndex, 3);
  assert.equal(state.bidetMode, 'off');

  state = smartClosetReducer(state, { type: 'ROTATE_KNOB', delta: 1 });
  assert.equal(state.knobIndex, 4);
  assert.equal(state.dryerActive, true);

  state = smartClosetReducer(state, { type: 'ROTATE_KNOB', delta: 1 });
  assert.equal(state.knobIndex, 0);
  assert.equal(state.flushActive, true);
});

test('wall remote buttons trigger expected actions and increment press counter', () => {
  let state = createInitialSmartClosetState();
  state = smartClosetReducer(state, { type: 'PRESS_REMOTE_BUTTON', button: 'temp' });
  assert.equal(state.seatTempLevel, 3); // 40°C
  assert.equal(state.remotePressButton, 'temp');
  assert.equal(state.remotePressId, 1);

  state = smartClosetReducer(state, { type: 'PRESS_REMOTE_BUTTON', button: 'bidet' });
  assert.equal(state.bidetMode, 'rear');
  assert.equal(state.lidOpen, true);

  state = smartClosetReducer(state, { type: 'PRESS_REMOTE_BUTTON', button: 'stop' });
  assert.equal(state.bidetMode, 'off');
  assert.equal(state.dryerActive, false);
});

test('real-time voice parser accurately maps Indonesian and English commands', () => {
  const openCmd = parseVoiceCommand('tolong buka closet sekarang');
  assert.equal(openCmd.matched, true);
  assert.deepEqual(openCmd.action, {
    type: 'SET_LID',
    open: true,
    source: 'Kontrol Suara → Buka Closet',
  });

  const bidetCmd = parseVoiceCommand('nyalakan bidet wanita');
  assert.equal(bidetCmd.matched, true);
  assert.equal(bidetCmd.action?.type, 'SET_BIDET');
  if (bidetCmd.action?.type === 'SET_BIDET') {
    assert.equal(bidetCmd.action.mode, 'feminine');
  }

  const dryerCmd = parseVoiceCommand('aktifkan pengering udara hangat');
  assert.equal(dryerCmd.matched, true);
  assert.equal(dryerCmd.action?.type, 'SET_DRYER');

  const flushCmd = parseVoiceCommand('flush otomatis');
  assert.equal(flushCmd.matched, true);
  assert.equal(flushCmd.action?.type, 'TRIGGER_FLUSH');

  const footCmd = parseVoiceCommand('aktifkan sensor kaki');
  assert.equal(footCmd.matched, true);
  assert.equal(footCmd.action?.type, 'TRIGGER_FOOT_KICK');

  const seatHeatCmd = parseVoiceCommand('ubah suhu pemanas dudukan');
  assert.equal(seatHeatCmd.matched, true);
  assert.equal(seatHeatCmd.action?.type, 'CYCLE_SEAT_TEMP');

  const cameraCmd = parseVoiceCommand('tampilkan tampak belakang');
  assert.equal(cameraCmd.matched, true);
  assert.equal(cameraCmd.cameraPreset, 'rear');

  const unknownCmd = parseVoiceCommand('halo cuaca hari ini');
  assert.equal(unknownCmd.matched, false);
});
