"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

type Phase = "idle" | "holding" | "countdown" | "active";

export default function SOSControl({
  onActivated,
}: {
  onActivated?: () => Promise<void>;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [holdProgress, setHoldProgress] = useState(0);
  const [seconds, setSeconds] = useState(5);
  const [hint, setHint] = useState(
    "Hold the button for 2 seconds to start the countdown.",
  );
  const startedAt = useRef(0);
  const holdTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const activated = useRef(false);
  const [deliveryMessage, setDeliveryMessage] = useState("");

  function clearHoldTimer() {
    if (holdTimer.current) clearInterval(holdTimer.current);
    holdTimer.current = null;
  }

  function beginHold() {
    if (phase !== "idle") return;
    activated.current = false;
    setDeliveryMessage("");
    startedAt.current = Date.now();
    setPhase("holding");
    setHint(
      "Keep holding. Release after the ring fills to start the countdown.",
    );
    holdTimer.current = setInterval(() => {
      setHoldProgress(Math.min(1, (Date.now() - startedAt.current) / 2000));
    }, 40);
  }

  function releaseHold() {
    if (phase !== "holding") return;
    clearHoldTimer();
    const elapsed = Date.now() - startedAt.current;
    setHoldProgress(0);
    if (elapsed < 2000) {
      setPhase("idle");
      setHint("Keep holding for 2 seconds. No alert was started.");
      return;
    }
    setPhase("countdown");
    setSeconds(5);
    setHint("Countdown started. Cancel if you do not need help.");
    let remaining = 5;
    countdownTimer.current = setInterval(() => {
      remaining -= 1;
      setSeconds(remaining);
      if (remaining <= 0) {
        if (countdownTimer.current) clearInterval(countdownTimer.current);
        countdownTimer.current = null;
        setPhase("active");
      }
    }, 1000);
  }

  function cancel() {
    if (countdownTimer.current) clearInterval(countdownTimer.current);
    countdownTimer.current = null;
    clearHoldTimer();
    setPhase("idle");
    setSeconds(5);
    setHint("SOS cancelled. This website did not send any messages.");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if ((event.key === " " || event.key === "Enter") && !event.repeat) {
      event.preventDefault();
      beginHold();
    }
  }

  function handleKeyUp(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      releaseHold();
    }
  }

  useEffect(
    () => () => {
      clearHoldTimer();
      if (countdownTimer.current) clearInterval(countdownTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (phase !== "active" || activated.current) return;
    activated.current = true;
    if (!onActivated) {
      setDeliveryMessage(
        "This website demo cannot send SMS or notify contacts.",
      );
      return;
    }
    setDeliveryMessage("Recording SOS and contacting opted-in people…");
    void onActivated()
      .then(() => {
        setDeliveryMessage(
          "SOS recorded. Check the status below and call 112 for immediate help.",
        );
      })
      .catch((cause: unknown) => {
        setDeliveryMessage(
          cause instanceof Error
            ? cause.message
            : "SOS status could not be confirmed. Call 112 if you need immediate help.",
        );
      });
  }, [onActivated, phase]);

  if (phase === "active")
    return (
      <div
        className="fixed inset-0 z-50 flex min-h-svh flex-col items-center justify-center bg-[#E5484D] px-6 py-10 text-center text-white"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="sos-active-title"
      >
        <p className="text-sm font-semibold uppercase tracking-[.16em]">
          {onActivated ? "SOS ALERT" : "SOS FLOW PREVIEW"}
        </p>
        <h2
          id="sos-active-title"
          className="mt-5 text-5xl font-semibold tracking-[-.04em]"
        >
          Call for help now.
        </h2>
        <p className="mt-5 max-w-lg text-lg leading-relaxed">
          {deliveryMessage || "If you need immediate help in India, call 112."}
        </p>
        <p className="mt-3 max-w-lg text-sm leading-relaxed">
          Wayhome cannot contact emergency services for you. If you are in
          danger, call 112 directly.
        </p>
        <a
          href="tel:112"
          className="mt-9 inline-flex min-h-16 min-w-64 items-center justify-center rounded-[14px] bg-white px-8 text-lg font-semibold text-[#1B1F22]"
        >
          Call 112
        </a>
        <button
          onClick={cancel}
          className="mt-6 min-h-12 px-6 font-semibold text-white underline underline-offset-4"
        >
          Close
        </button>
      </div>
    );

  return (
    <section
      aria-labelledby="sos-title"
      className="border-y border-[#DAD4CA] py-7"
    >
      <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
        <button
          type="button"
          aria-label={
            phase === "countdown"
              ? `Cancel SOS countdown, ${seconds} seconds remaining`
              : "Hold for SOS"
          }
          onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            beginHold();
          }}
          onPointerUp={releaseHold}
          onPointerCancel={cancel}
          onKeyDown={handleKeyDown}
          onKeyUp={handleKeyUp}
          disabled={phase === "countdown"}
          className="relative grid h-40 w-40 shrink-0 touch-none place-items-center rounded-full disabled:cursor-default"
          style={{
            background: `conic-gradient(#E5484D ${holdProgress * 360}deg, #DAD4CA 0deg)`,
          }}
        >
          <span className="grid h-[calc(100%-12px)] w-[calc(100%-12px)] place-items-center rounded-full bg-[#E5484D] text-3xl font-bold text-white">
            {phase === "countdown" ? seconds : "SOS"}
          </span>
        </button>
        <div className="max-w-xl">
          <p
            id="sos-title"
            className="text-sm font-semibold uppercase tracking-[.13em] text-[#E5484D]"
          >
            SOS
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-[-.035em]">
            {phase === "countdown"
              ? "Help is one tap away."
              : "Need help right now?"}
          </h2>
          <p className="mt-2 leading-relaxed text-[#5E6A70]" aria-live="polite">
            {hint}
          </p>
          {phase === "countdown" ? (
            <button
              onClick={cancel}
              className="mt-4 min-h-14 w-full rounded-[14px] border-2 border-[#E5484D] px-7 text-lg font-semibold text-[#E5484D] sm:w-auto"
            >
              Cancel SOS
            </button>
          ) : (
            <a
              href="tel:112"
              className="mt-4 inline-flex min-h-12 items-center border-b border-[#14313A] font-semibold text-[#14313A]"
            >
              Call 112 instead
            </a>
          )}
        </div>
      </div>
      <p className="mt-5 text-sm leading-relaxed text-[#5E6A70]">
        {onActivated
          ? "Press and hold to start a five-second SOS countdown. Cancel if you do not need help."
          : "Website demo only. SMS is not sent in demo mode. Press and hold to preview the SOS countdown."}
      </p>
    </section>
  );
}
