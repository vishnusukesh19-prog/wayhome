import { describe, expect, it } from 'vitest';
import { parseTelemetryLine } from './hardware-serial';

describe('parseTelemetryLine', () => {
  it('accepts a valid GPS fix and device status frame', () => {
    expect(parseTelemetryLine('{"type":"wayhome.telemetry","state":"ready","gpsFix":true,"lat":12.34,"lng":76.54,"accuracyMeters":8,"soundLevel":312,"modemReady":true}')).toEqual({
      type: 'wayhome.telemetry',
      state: 'ready',
      gpsFix: true,
      lat: 12.34,
      lng: 76.54,
      accuracyMeters: 8,
      soundLevel: 312,
      modemReady: true,
    });
  });

  it('accepts a frame without a GPS fix when coordinates are null', () => {
    expect(parseTelemetryLine('{"type":"wayhome.telemetry","state":"ready","gpsFix":false,"lat":null,"lng":null,"accuracyMeters":null,"soundLevel":0,"modemReady":false}')?.gpsFix).toBe(false);
  });

  it('ignores debug output and malformed JSON', () => {
    expect(parseTelemetryLine('[GPS] waiting for fix')).toBeNull();
    expect(parseTelemetryLine('{broken')).toBeNull();
  });

  it('rejects invalid coordinates and unknown states', () => {
    expect(parseTelemetryLine('{"type":"wayhome.telemetry","state":"ready","gpsFix":true,"lat":95,"lng":76,"accuracyMeters":2,"soundLevel":1,"modemReady":true}')).toBeNull();
    expect(parseTelemetryLine('{"type":"wayhome.telemetry","state":"unknown","gpsFix":false,"lat":null,"lng":null,"accuracyMeters":null,"soundLevel":1,"modemReady":true}')).toBeNull();
  });
});
