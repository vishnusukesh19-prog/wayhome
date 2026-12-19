"use client";

import { useEffect, useRef, useState } from "react";
import {
  parseTelemetryLine,
  type SerialPortLike,
  type WayhomeTelemetry,
} from "../lib/hardware-serial";

type ConnectionState =
  "unsupported" | "disconnected" | "connecting" | "connected" | "error";

export default function HardwareSerial({
  onTelemetry,
}: {
  onTelemetry?: (telemetry: WayhomeTelemetry) => void;
}) {
  const [connection, setConnection] = useState<ConnectionState>("disconnected");
  const [telemetry, setTelemetry] = useState<WayhomeTelemetry | null>(null);
  const [receivedAt, setReceivedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [message, setMessage] = useState(
    "Connect the locket to read its local telemetry.",
  );
  const [error, setError] = useState("");
  const portRef = useRef<SerialPortLike | null>(null);
  const readerRef = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(
    null,
  );
  const stoppingRef = useRef(false);
  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;

  useEffect(() => {
    if (!navigator.serial) setConnection("unsupported");
    const clock = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearInterval(clock);
      stoppingRef.current = true;
      void readerRef.current?.cancel().catch(() => undefined);
      void portRef.current?.close().catch(() => undefined);
    };
  }, []);

  async function connect() {
    if (!navigator.serial) {
      setConnection("unsupported");
      return;
    }
    setConnection("connecting");
    setError("");
    setTelemetry(null);
    setReceivedAt(null);
    stoppingRef.current = false;
    try {
      const port = await navigator.serial.requestPort({
        filters: [{ usbVendorId: 0x10c4, usbProductId: 0xea60 }],
      });
      await port.open({ baudRate: 115200 });
      portRef.current = port;
      setConnection("connected");
      setMessage("USB connected. Waiting for a Wayhome telemetry message.");
      void readTelemetry(port);
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "NotFoundError") {
        setConnection("disconnected");
        setMessage(
          "No device was selected. Connect the CP210x cable and try again.",
        );
        return;
      }
      setConnection("error");
      setError(
        cause instanceof Error
          ? cause.message
          : "The serial connection could not be opened.",
      );
    }
  }

  async function readTelemetry(port: SerialPortLike) {
    const readable = port.readable;
    if (!readable) {
      setConnection("error");
      setError("The device opened without a readable serial stream.");
      return;
    }
    const reader = readable.getReader();
    readerRef.current = reader;
    const decoder = new TextDecoder();
    let buffer = "";
    let streamFailed = false;
    try {
      while (!stoppingRef.current) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const next = parseTelemetryLine(line.trim());
          if (!next) continue;
          setTelemetry(next);
          setReceivedAt(Date.now());
          setMessage("Receiving device status and GPS data over USB.");
          onTelemetryRef.current?.(next);
        }
      }
    } catch (cause) {
      if (!stoppingRef.current) {
        streamFailed = true;
        setConnection("error");
        setError(
          cause instanceof Error
            ? cause.message
            : "The serial stream stopped unexpectedly.",
        );
      }
    } finally {
      reader.releaseLock();
      if (readerRef.current === reader) readerRef.current = null;
      if (!stoppingRef.current && !streamFailed) {
        setConnection("disconnected");
        setMessage("The USB serial connection closed.");
        portRef.current = null;
      }
    }
  }

  async function disconnect() {
    stoppingRef.current = true;
    const reader = readerRef.current;
    const port = portRef.current;
    readerRef.current = null;
    portRef.current = null;
    try {
      await reader?.cancel();
      await port?.close();
      setConnection("disconnected");
      setMessage("Disconnected. No hardware data is being read.");
    } catch (cause) {
      setConnection("error");
      setError(
        cause instanceof Error
          ? cause.message
          : "The serial port could not be closed cleanly.",
      );
    }
  }

  const stale = receivedAt !== null && now - receivedAt > 10000;
  const usbInfo = portRef.current?.getInfo();

  return (
    <section
      aria-labelledby="hardware-title"
      className="border-y border-[#DAD4CA] py-8"
    >
      <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-[.14em] text-[#5E6A70]">
            LOCAL USB CONNECTION
          </p>
          <h2
            id="hardware-title"
            className="mt-2 text-3xl font-semibold tracking-[-.035em]"
          >
            Connect your safety locket
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#5E6A70]">
            {onTelemetry
              ? "Read GPS and device status over USB. During an active trip, fresh locket GPS fixes update your trip. SOS texts need the secure SMS service to be configured."
              : "Read device status over USB in this browser. Open the signed-in dashboard to share GPS during an active trip or trigger configured SOS texts."}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          {connection === "connected" ? (
            <button
              type="button"
              onClick={() => void disconnect()}
              className="min-h-14 rounded-[12px] border border-[#DAD4CA] px-6 font-semibold"
            >
              Disconnect
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void connect()}
              disabled={connection === "connecting"}
              className="min-h-14 rounded-[12px] bg-[#14313A] px-6 font-semibold text-white disabled:opacity-50"
            >
              {connection === "connecting" ? "Connecting…" : "Connect locket"}
            </button>
          )}
        </div>
      </div>

      {connection === "unsupported" && (
        <p
          role="status"
          className="mt-6 border-l-2 border-[#B7791F] pl-3 text-[15px] leading-relaxed"
        >
          This browser does not expose USB serial. Use desktop Chrome or another
          Chromium browser on this computer, then open Wayhome at localhost or a
          secure HTTPS address.
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="mt-6 border-l-2 border-[#E5484D] pl-3 text-[15px]"
        >
          {error}
        </p>
      )}
      <p
        role="status"
        aria-live="polite"
        className="mt-6 border-l-2 border-[#14313A] pl-3 text-[15px] leading-relaxed text-[#5E6A70]"
      >
        {message}
      </p>

      <div className="mt-8 grid gap-6 border-t border-[#DAD4CA] pt-6 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          label="CONNECTION"
          value={
            connection === "connected"
              ? "USB connected"
              : connection === "connecting"
                ? "Connecting"
                : connection === "unsupported"
                  ? "Unavailable"
                  : connection === "error"
                    ? "Needs attention"
                    : "Not connected"
          }
        />
        <Metric
          label="DEVICE"
          value={
            usbInfo?.usbVendorId === 0x10c4
              ? "Silicon Labs CP210x"
              : connection === "connected"
                ? "Serial device"
                : "Not selected"
          }
        />
        <Metric
          label="GPS FIX"
          value={
            telemetry?.gpsFix
              ? "Available"
              : telemetry
                ? "Waiting for fix"
                : "No telemetry"
          }
        />
        <Metric
          label="MODEM"
          value={
            telemetry
              ? telemetry.modemReady
                ? "Ready"
                : "Not ready"
              : "No telemetry"
          }
        />
      </div>

      {telemetry && (
        <div className="mt-8 grid gap-8 border-t border-[#DAD4CA] pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(220px,.65fr)]">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[.14em] text-[#5E6A70]">
              LATEST DEVICE UPDATE
            </p>
            <h3 className="mt-2 text-2xl font-semibold">
              {telemetry.state === "alert"
                ? "Device alert state"
                : telemetry.state === "offline"
                  ? "Device reports offline"
                  : "Device is ready"}
            </h3>
            <p className="mt-2 text-[15px] text-[#5E6A70]">
              {receivedAt ? (
                <>
                  Received by this browser{" "}
                  <time dateTime={new Date(receivedAt).toISOString()}>
                    {new Date(receivedAt).toLocaleTimeString()}
                  </time>
                </>
              ) : (
                "Waiting for first sample"
              )}
              {stale ? " · Signal is stale" : ""}
            </p>
            {telemetry.gpsFix &&
            telemetry.lat !== null &&
            telemetry.lng !== null ? (
              <>
                <p className="mt-5 font-mono text-[15px] tabular-nums">
                  {telemetry.lat.toFixed(6)}, {telemetry.lng.toFixed(6)}
                </p>
                <p className="mt-1 text-[15px] text-[#5E6A70]">
                  {telemetry.accuracyMeters === null
                    ? "Accuracy not provided"
                    : `Accuracy ±${Math.round(telemetry.accuracyMeters)} m`}
                </p>
                <a
                  className="mt-4 inline-flex min-h-12 items-center border-b border-[#14313A] font-semibold text-[#14313A]"
                  href={`https://maps.google.com/?q=${telemetry.lat},${telemetry.lng}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open this fix in Maps
                </a>
              </>
            ) : (
              <p className="mt-5 text-[15px] text-[#5E6A70]">
                The device has not reported a valid GPS fix yet. Keep the
                antenna outdoors with a clear view of the sky.
              </p>
            )}
          </div>
          <div className="border-t border-[#DAD4CA] pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <Metric
              label="SOUND LEVEL"
              value={
                telemetry.soundLevel === null
                  ? "Not provided"
                  : `${Math.round(telemetry.soundLevel)}`
              }
            />
            <p className="mt-4 text-sm leading-relaxed text-[#5E6A70]">
              {stale
                ? "No telemetry has arrived for more than 10 seconds. The shown fix may be out of date."
                : "The website marks the sample stale after 10 seconds without another telemetry frame."}
            </p>
          </div>
        </div>
      )}

      <p className="mt-8 border-t border-[#DAD4CA] pt-5 text-sm leading-relaxed text-[#5E6A70]">
        The CP210x driver makes the serial device available to Windows. The
        device firmware must also send newline-separated Wayhome JSON telemetry
        at 115200 baud. See the hardware connection notes for the message
        format.
      </p>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm font-semibold tracking-[.1em] text-[#5E6A70]">
        {label}
      </p>
      <p className="mt-2 text-xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}
