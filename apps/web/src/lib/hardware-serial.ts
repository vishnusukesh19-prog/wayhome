export type WayhomeTelemetry = {
  type: 'wayhome.telemetry';
  state: 'ready' | 'alert' | 'offline';
  gpsFix: boolean;
  lat: number | null;
  lng: number | null;
  accuracyMeters: number | null;
  soundLevel: number | null;
  modemReady: boolean;
};

export type GsmSosSender = (recipients: string[]) => Promise<void>;

type SerialPortLike = {
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  getInfo(): { usbVendorId?: number; usbProductId?: number };
};

type SerialApi = {
  requestPort(options?: { filters?: { usbVendorId: number; usbProductId: number }[] }): Promise<SerialPortLike>;
};

declare global {
  interface Navigator {
    serial?: SerialApi;
  }
}

export function parseTelemetryLine(line: string): WayhomeTelemetry | null {
  let value: unknown;
  try {
    value = JSON.parse(line);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object') return null;
  const item = value as Partial<WayhomeTelemetry>;
  if (item.type !== 'wayhome.telemetry') return null;
  if (item.state !== 'ready' && item.state !== 'alert' && item.state !== 'offline') return null;
  if (typeof item.gpsFix !== 'boolean' || typeof item.modemReady !== 'boolean') return null;
  if (item.gpsFix && (!isCoordinate(item.lat, -90, 90) || !isCoordinate(item.lng, -180, 180))) return null;
  if (!item.gpsFix && item.lat !== null && item.lat !== undefined) return null;
  if (!item.gpsFix && item.lng !== null && item.lng !== undefined) return null;
  if (!isOptionalNumber(item.accuracyMeters) || !isOptionalNumber(item.soundLevel)) return null;
  return item as WayhomeTelemetry;
}

function isCoordinate(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function isOptionalNumber(value: unknown): value is number | null {
  return value === null || value === undefined || (typeof value === 'number' && Number.isFinite(value));
}

export type { SerialPortLike };
