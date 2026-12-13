import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSmartClosetAnimationClips, isValidGlbHeader } from './glbExporter';

test('buildSmartClosetAnimationClips produces 4 named glTF animation clips with tracks', () => {
  const clips = buildSmartClosetAnimationClips();
  assert.equal(clips.length, 4);
  const names = clips.map((c) => c.name);
  assert.deepEqual(names, [
    'Lid_AutoOpen',
    'Seat_Lift',
    'Bidet_NozzleCycle',
    'RotaryDial_Spin',
  ]);
  for (const clip of clips) {
    assert.ok(clip.duration > 0);
    assert.ok(clip.tracks.length >= 1);
  }
});

test('isValidGlbHeader accepts valid glTF 2.0 binary header and rejects invalid buffers', () => {
  const valid = new ArrayBuffer(64);
  const dv = new DataView(valid);
  dv.setUint32(0, 0x46546c67, true); // "glTF"
  dv.setUint32(4, 2, true); // version 2
  dv.setUint32(8, 64, true); // total byte length
  assert.equal(isValidGlbHeader(valid), true);

  const badMagic = new ArrayBuffer(64);
  const dvBad = new DataView(badMagic);
  dvBad.setUint32(0, 0x12345678, true);
  dvBad.setUint32(4, 2, true);
  dvBad.setUint32(8, 64, true);
  assert.equal(isValidGlbHeader(badMagic), false);

  assert.equal(isValidGlbHeader(new ArrayBuffer(8)), false);
});
