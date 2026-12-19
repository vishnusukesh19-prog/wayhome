"use client";

import { createClient, type User } from "@supabase/supabase-js";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import SOSControl from "./sos-control";
import NearbyPolice from "./nearby-police";
import HardwareSerial from "./hardware-serial";
import type { WayhomeTelemetry } from "../lib/hardware-serial";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;
type Contact = {
  id: string;
  name: string;
  phone: string;
  status: string;
  tier: string;
};
type Trip = {
  id: string;
  share_token: string;
  destination_name: string | null;
  eta: string | null;
  started_at: string;
  status: string;
  prototype?: boolean;
};
type DemoData = { contacts: Contact[]; trip: Trip | null };

export default function WayhomeApp({
  initialPreview = false,
}: { initialPreview?: boolean } = {}) {
  const [user, setUser] = useState<User | null>(null);
  const [preview, setPreview] = useState(initialPreview);
  const [ready, setReady] = useState(false);
  const [screen, setScreen] = useState<"welcome" | "signin" | "app">("welcome");
  const [step, setStep] = useState(0);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [section, setSection] = useState<"home" | "contacts">("home");
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [profileName, setProfileName] = useState("");
  const [showTripForm, setShowTripForm] = useState(false);
  const [destination, setDestination] = useState("");
  const [eta, setEta] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactConsent, setContactConsent] = useState(false);
  const [notice, setNotice] = useState("");
  const watcher = useRef<number | null>(null);
  const lastLocationAt = useRef(0);
  const lastHardwareLocationAt = useRef(0);
  const lastHardwareAlertAt = useRef(0);
  const hardwareWasAlerting = useRef(false);

  const enterPreview = useCallback(() => {
    let saved: DemoData = { contacts: [], trip: null };
    try {
      const raw = localStorage.getItem("wayhome-prototype");
      if (raw) saved = JSON.parse(raw) as DemoData;
    } catch {
      localStorage.removeItem("wayhome-prototype");
    }
    setContacts(saved.contacts ?? []);
    setTrip(saved.trip ?? null);
    setPreview(true);
    setSection("home");
    setScreen("app");
    setError("");
  }, []);
  function savePrototype(next: DemoData) {
    localStorage.setItem("wayhome-prototype", JSON.stringify(next));
  }

  const loadData = useCallback(async (activeUser: User) => {
    if (!supabase) return;
    const [profileResult, contactsResult, tripResult] = await Promise.all([
      supabase
        .from("profiles")
        .select("name")
        .eq("id", activeUser.id)
        .maybeSingle(),
      supabase
        .from("contacts")
        .select("id,name,phone,status,tier")
        .order("created_at", { ascending: true }),
      supabase
        .from("trips")
        .select("id,share_token,destination_name,eta,started_at,status")
        .in("status", ["active", "overdue", "alert"])
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    if (!profileResult.error && profileResult.data?.name)
      setProfileName(profileResult.data.name);
    if (!contactsResult.error) setContacts(contactsResult.data ?? []);
    if (!tripResult.error) setTrip(tripResult.data as Trip | null);
  }, []);

  useEffect(() => {
    if (initialPreview) {
      enterPreview();
      setReady(true);
      return;
    }
    if (!supabase) {
      setReady(true);
      return;
    }
    void supabase.auth.getSession().then(({ data }) => {
      const current = data.session?.user ?? null;
      setUser(current);
      setScreen(current ? "app" : "welcome");
      if (current) void loadData(current);
      setReady(true);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const current = session?.user ?? null;
      setUser(current);
      if (current) {
        setScreen("app");
        void loadData(current);
      } else setScreen("welcome");
    });
    return () => subscription.unsubscribe();
  }, [enterPreview, initialPreview, loadData]);

  const activeTripId = trip?.status === "active" ? trip.id : null;
  useEffect(() => {
    if (!supabase || !user || !activeTripId) return;
    if (!navigator.geolocation) {
      setNotice("This browser cannot share location.");
      return;
    }
    watcher.current = navigator.geolocation.watchPosition(
      async (position) => {
        const now = Date.now();
        if (now - lastLocationAt.current < 10000) return;
        lastLocationAt.current = now;
        await supabase.from("locations").insert({
          trip_id: activeTripId,
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
        });
      },
      () =>
        setNotice(
          "Location permission is off. Allow it in your browser settings to update this trip.",
        ),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );
    return () => {
      if (watcher.current !== null)
        navigator.geolocation.clearWatch(watcher.current);
      watcher.current = null;
    };
  }, [activeTripId, user]);

  async function sendCode(event: FormEvent) {
    event.preventDefault();
    if (!supabase) {
      setError(
        "Sign-in is not configured. Open the website demo to try the prototype.",
      );
      return;
    }
    setBusy(true);
    setError("");
    const { error: authError } = await supabase.auth.signInWithOtp({
      phone: phone.trim(),
    });
    setBusy(false);
    if (authError)
      setError(
        /phone.*(provider|disabled|unsupported)|unsupported.*phone/i.test(
          authError.message,
        )
          ? "Phone sign-in is not enabled in Supabase yet. Open the website demo below."
          : authError.message,
      );
    else setSent(true);
  }
  async function verifyCode(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError("");
    const { error: authError } = await supabase.auth.verifyOtp({
      phone: phone.trim(),
      token: otp.trim(),
      type: "sms",
    });
    setBusy(false);
    if (authError) setError(authError.message);
  }
  async function signOut() {
    if (preview) {
      setPreview(false);
      setScreen("welcome");
      setSection("home");
      return;
    }
    await supabase?.auth.signOut();
    setTrip(null);
    setContacts([]);
  }
  async function triggerSos() {
    if (!supabase || !user)
      throw new Error(
        "Sign in to record an SOS alert. Call 112 if you need immediate help.",
      );
    const { data: alert, error: alertError } = await supabase
      .from("alerts")
      .insert({
        user_id: user.id,
        trip_id:
          trip && ["active", "overdue", "alert"].includes(trip.status)
            ? trip.id
            : null,
        type: "sos",
        status: "active",
      })
      .select("id")
      .single();
    if (alertError)
      throw new Error(
        "The SOS could not be recorded. Call 112 if you need immediate help.",
      );
    const { data, error: sendError } = await supabase.functions.invoke(
      "send-sos",
      { body: { alertId: alert.id } },
    );
    if (sendError || data?.error)
      throw new Error(
        "SOS recorded, but SMS delivery could not be confirmed. Call 112 if you need immediate help.",
      );
    const sentCount = typeof data?.sent === "number" ? data.sent : 0;
    setNotice(
      sentCount
        ? `SOS sent to ${sentCount} trusted contact${sentCount === 1 ? "" : "s"}. Call 112 for immediate help.`
        : "SOS recorded, but no opted-in contacts could be notified. Call 112 if you need immediate help.",
    );
  }
  async function handleHardwareTelemetry(telemetry: WayhomeTelemetry) {
    const now = Date.now();
    if (
      telemetry.state === "alert" &&
      !hardwareWasAlerting.current &&
      now - lastHardwareAlertAt.current >= 60000
    ) {
      hardwareWasAlerting.current = true;
      lastHardwareAlertAt.current = now;
      try {
        await triggerSos();
      } catch (cause) {
        setNotice(
          cause instanceof Error
            ? cause.message
            : "Hardware SOS status could not be confirmed. Call 112 if needed.",
        );
      }
    } else if (telemetry.state !== "alert") {
      hardwareWasAlerting.current = false;
    }
    if (
      !telemetry.gpsFix ||
      typeof telemetry.lat !== "number" ||
      typeof telemetry.lng !== "number" ||
      !supabase ||
      !user ||
      !trip ||
      trip.status !== "active"
    )
      return;
    if (now - lastHardwareLocationAt.current < 10000) return;
    lastHardwareLocationAt.current = now;
    const { error: locationError } = await supabase.from("locations").insert({
      trip_id: trip.id,
      lat: telemetry.lat,
      lng: telemetry.lng,
      accuracy: telemetry.accuracyMeters,
    });
    if (locationError)
      setNotice(
        "The locket GPS update could not be saved. Browser location can keep sharing this trip.",
      );
  }
  async function startTrip(event: FormEvent) {
    event.preventDefault();
    if (preview) {
      const id = crypto.randomUUID();
      const demoTrip: Trip = {
        id,
        share_token: "demo-" + id,
        destination_name: destination.trim() || null,
        eta: eta ? new Date(eta).toISOString() : null,
        started_at: new Date().toISOString(),
        status: "active",
        prototype: true,
      };
      setTrip(demoTrip);
      savePrototype({ contacts, trip: demoTrip });
      setShowTripForm(false);
      setDestination("");
      setEta("");
      setNotice(
        "Prototype trip saved on this browser. No location is being collected or shared.",
      );
      return;
    }
    if (!supabase || !user) return;
    if (!navigator.geolocation) {
      setError("Location sharing is not supported by this browser.");
      return;
    }
    setBusy(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { data, error: tripError } = await supabase
          .from("trips")
          .insert({
            user_id: user.id,
            destination_name: destination.trim() || null,
            eta: eta ? new Date(eta).toISOString() : null,
            status: "active",
          })
          .select("id,share_token,destination_name,eta,started_at,status")
          .single();
        if (tripError) {
          setError(tripError.message);
          setBusy(false);
          return;
        }
        const { error: locationError } = await supabase
          .from("locations")
          .insert({
            trip_id: data.id,
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracy: position.coords.accuracy,
          });
        setTrip(data as Trip);
        setShowTripForm(false);
        setBusy(false);
        setDestination("");
        setEta("");
        setNotice(
          locationError
            ? "Trip started; the first location update could not be saved."
            : "Trip started. Keep this page open to share location.",
        );
      },
      () => {
        setBusy(false);
        setError("Location permission is needed to start a trip.");
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }
  async function endTrip() {
    if (preview) {
      setTrip(null);
      savePrototype({ contacts, trip: null });
      setNotice("Prototype trip ended.");
      return;
    }
    if (!supabase || !trip) return;
    setBusy(true);
    const { error: endError } = await supabase
      .from("trips")
      .update({ status: "ended", ended_at: new Date().toISOString() })
      .eq("id", trip.id);
    if (endError) setError(endError.message);
    else {
      setTrip(null);
      setNotice("Trip ended. Location sharing has stopped.");
    }
    setBusy(false);
  }
  async function addContact(event: FormEvent) {
    event.preventDefault();
    if (!preview && !/^\+[1-9]\d{7,14}$/.test(contactPhone.trim())) {
      setError(
        "Enter the contact number in international format, such as +919876543210.",
      );
      return;
    }
    if (preview) {
      const next: Contact[] = [
        ...contacts,
        {
          id: crypto.randomUUID(),
          name: contactName.trim(),
          phone: contactPhone.trim() || "Not provided",
          status: "pending",
          tier: "trips_and_sos",
        },
      ];
      setContacts(next);
      savePrototype({ contacts: next, trip });
      setContactName("");
      setContactPhone("");
      setContactConsent(false);
      setNotice("Contact saved in this browser only. No SMS was sent.");
      return;
    }
    if (!supabase) return;
    setBusy(true);
    setError("");
    const { data, error: contactError } = await supabase
      .from("contacts")
      .insert({
        name: contactName.trim(),
        phone: contactPhone.trim(),
        status: contactConsent ? "accepted" : "pending",
      })
      .select("id,name,phone,status,tier")
      .single();
    if (contactError) setError(contactError.message);
    else {
      setContacts((current) => [...current, data as Contact]);
      setContactName("");
      setContactPhone("");
      setContactConsent(false);
      setNotice(
        contactConsent
          ? "Trusted contact saved with consent for Wayhome alerts."
          : "Contact saved. They will not receive SOS SMS until you confirm they have agreed.",
      );
    }
    setBusy(false);
  }
  async function removeContact(id: string) {
    if (preview) {
      const next = contacts.filter((contact) => contact.id !== id);
      setContacts(next);
      savePrototype({ contacts: next, trip });
      return;
    }
    if (!supabase) return;
    const { error: deleteError } = await supabase
      .from("contacts")
      .delete()
      .eq("id", id);
    if (deleteError) setError(deleteError.message);
    else
      setContacts((current) => current.filter((contact) => contact.id !== id));
  }
  async function copyShareLink() {
    if (!trip) return;
    await navigator.clipboard.writeText(
      `${window.location.origin}/t/${trip.share_token}`,
    );
    setNotice(
      preview
        ? "Prototype link copied. It shows this trip plan only; no location is shared."
        : "Private trip link copied. Share it with someone you trust.",
    );
  }

  if (!ready) return <main className="min-h-screen bg-[#F6F2EC]" />;
  if (screen === "welcome" || screen === "signin")
    return (
      <main className="min-h-screen bg-[#F6F2EC] px-6 py-8 md:px-12">
        <div className="mx-auto flex min-h-[calc(100svh-64px)] max-w-6xl flex-col">
          <header className="flex items-center justify-between">
            <Brand />
            <span className="text-sm text-[#5E6A70]">
              A little more peace on the way home
            </span>
          </header>
          <div className="grid flex-1 items-center gap-12 py-16 md:grid-cols-[1.1fr_.9fr] md:gap-20">
            <section className="max-w-2xl">
              {screen === "welcome" ? (
                <>
                  <p className="text-sm font-semibold uppercase tracking-[.16em] text-[#14313A]">
                    {String(step + 1).padStart(2, "0")} / 03　WAYHOME
                  </p>
                  <h1 className="mt-8 text-[clamp(44px,7vw,82px)] font-semibold leading-[.98] tracking-[-.055em]">
                    {
                      [
                        "Get home, and let someone know you did.",
                        "Share your location only when a trip is active.",
                        "Your trusted people can follow along without an app.",
                      ][step]
                    }
                  </h1>
                  <p className="mt-7 max-w-lg text-lg leading-relaxed text-[#5E6A70]">
                    A quieter way to keep someone in the loop while you make
                    your way home.
                  </p>
                  <button
                    className="mt-10 min-h-14 rounded-[14px] bg-[#14313A] px-8 font-semibold text-white"
                    onClick={() =>
                      step < 2 ? setStep(step + 1) : setScreen("signin")
                    }
                  >
                    {step < 2 ? "Continue" : "Sign in with your phone"}{" "}
                    <span className="ml-4" aria-hidden="true">
                      →
                    </span>
                  </button>
                  <a
                    href="/demo"
                    className="mt-4 inline-flex min-h-12 items-center text-[15px] font-semibold text-[#14313A] underline decoration-[#DAD4CA] underline-offset-4"
                  >
                    Open the website demo
                  </a>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold uppercase tracking-[.16em] text-[#14313A]">
                    YOUR ACCOUNT
                  </p>
                  <h1 className="mt-8 text-6xl font-semibold leading-none tracking-[-.05em]">
                    Your phone number.
                  </h1>
                  <p className="mt-6 max-w-md text-lg leading-relaxed text-[#5E6A70]">
                    We’ll send a one-time code. Your number stays private.
                  </p>
                </>
              )}
            </section>
            <section className="border-t border-[#DAD4CA] pt-8 md:border-l md:border-t-0 md:pl-12 md:pt-0">
              {screen === "signin" ? (
                <form
                  onSubmit={sent ? verifyCode : sendCode}
                  className="mx-auto max-w-md space-y-5"
                >
                  <label className="block text-sm font-semibold text-[#5E6A70]">
                    {sent ? "ONE-TIME CODE" : "PHONE NUMBER"}
                  </label>
                  <input
                    autoComplete={sent ? "one-time-code" : "tel"}
                    type="tel"
                    inputMode={sent ? "numeric" : "tel"}
                    value={sent ? otp : phone}
                    onChange={(event) =>
                      sent
                        ? setOtp(event.target.value)
                        : setPhone(event.target.value)
                    }
                    placeholder={sent ? "Enter the code" : "+91 98765 43210"}
                    className="min-h-16 w-full border-b border-[#DAD4CA] bg-transparent text-2xl outline-none placeholder:text-[#92999B] focus:border-[#14313A]"
                    required
                  />
                  <p className="text-[15px] leading-relaxed text-[#5E6A70]">
                    {sent
                      ? "Enter the code sent to your phone."
                      : "Use the international format, including your country code."}
                  </p>
                  {error && (
                    <p
                      role="alert"
                      className="border-l-2 border-[#E5484D] pl-3 text-[15px] text-[#1B1F22]"
                    >
                      {error}
                    </p>
                  )}
                  <button
                    disabled={busy}
                    className="min-h-14 w-full rounded-[14px] bg-[#14313A] px-6 font-semibold text-white disabled:opacity-50"
                  >
                    {busy
                      ? "Please wait…"
                      : sent
                        ? "Verify and continue"
                        : "Send code"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScreen("welcome");
                      setSent(false);
                      setError("");
                    }}
                    className="min-h-12 text-[15px] font-semibold text-[#14313A]"
                  >
                    Back
                  </button>
                  <a
                    href="/demo"
                    className="inline-flex min-h-12 items-center text-[15px] font-semibold text-[#14313A] underline underline-offset-4"
                  >
                    Open the website demo
                  </a>
                </form>
              ) : (
                <div className="mx-auto max-w-md">
                  <p className="text-sm font-semibold uppercase tracking-[.12em] text-[#5E6A70]">
                    WHAT WAYHOME DOES
                  </p>
                  <div className="mt-5 border-t border-[#DAD4CA] py-5">
                    <p className="text-2xl font-semibold">
                      One clear place to start a trip.
                    </p>
                    <p className="mt-2 leading-relaxed text-[#5E6A70]">
                      Keep your trusted contacts close and share a private link
                      while you travel.
                    </p>
                  </div>
                  <div className="border-t border-[#DAD4CA] py-5">
                    <p className="text-2xl font-semibold">
                      An emergency call close at hand.
                    </p>
                    <p className="mt-2 leading-relaxed text-[#5E6A70]">
                      For immediate help in India, call 112.
                    </p>
                  </div>
                  <a
                    href="tel:112"
                    className="mt-6 inline-flex min-h-14 items-center border-b border-[#14313A] font-semibold text-[#14313A]"
                  >
                    Call 112
                  </a>
                </div>
              )}
            </section>
          </div>
          <footer className="border-t border-[#DAD4CA] py-5 text-sm text-[#5E6A70]">
            Your location is shared only while a trip is active.
          </footer>
        </div>
      </main>
    );

  return (
    <main className="min-h-screen bg-[#F6F2EC] text-[#1B1F22]">
      <div className="mx-auto flex min-h-screen max-w-[1440px]">
        <aside className="hidden w-[260px] shrink-0 flex-col border-r border-[#DAD4CA] px-7 py-8 md:flex">
          <Brand />
          <p className="mt-16 text-xs font-semibold uppercase tracking-[.16em] text-[#5E6A70]">
            YOUR WAYHOME
          </p>
          <nav className="mt-4 space-y-1">
            <NavButton
              active={section === "home"}
              onClick={() => setSection("home")}
            >
              Home
            </NavButton>
            <NavButton
              active={section === "contacts"}
              onClick={() => setSection("contacts")}
            >
              Trusted contacts
            </NavButton>
          </nav>
          <div className="mt-auto border-t border-[#DAD4CA] pt-5">
            <p className="truncate text-sm text-[#5E6A70]">{user?.phone}</p>
            <button
              onClick={signOut}
              className="mt-3 min-h-11 text-sm font-semibold"
            >
              Sign out
            </button>
          </div>
        </aside>
        <section className="min-w-0 flex-1 px-5 pb-28 pt-6 md:px-12 md:py-10">
          <header className="flex items-center justify-between border-b border-[#DAD4CA] pb-5">
            <div className="md:hidden">
              <Brand />
            </div>
            <div className="hidden md:block">
              <p className="text-sm text-[#5E6A70]">
                WAYHOME / {section === "home" ? "HOME" : "TRUSTED CONTACTS"}
              </p>
            </div>
            <button
              onClick={signOut}
              className="min-h-11 px-3 text-sm font-semibold md:hidden"
            >
              Sign out
            </button>
            <span className="hidden text-sm text-[#5E6A70] md:block">
              {profileName || user?.phone}
            </span>
          </header>
          {preview && (
            <div
              className="mt-5 border-l-2 border-[#14313A] pl-3 text-[15px] leading-relaxed text-[#5E6A70]"
              role="status"
            >
              <span className="font-semibold text-[#14313A]">
                Prototype mode.
              </span>{" "}
              Data is saved only in this browser. No live location or messages
              are sent.{" "}
              <a
                className="font-semibold text-[#14313A] underline"
                href="/app"
              >
                Sign in for live trips
              </a>
            </div>
          )}
          {notice && (
            <div
              className="mt-5 flex items-start justify-between gap-4 border-l-2 border-[#14313A] pl-3 text-[15px] text-[#5E6A70]"
              role="status"
            >
              {notice}
              <button
                className="font-semibold text-[#14313A]"
                onClick={() => setNotice("")}
                aria-label="Dismiss"
              >
                ×
              </button>
            </div>
          )}
          {error && (
            <div
              className="mt-5 border-l-2 border-[#E5484D] pl-3 text-[15px]"
              role="alert"
            >
              {error}
              <button
                className="ml-3 font-semibold"
                onClick={() => setError("")}
              >
                Dismiss
              </button>
            </div>
          )}
          {section === "home" ? (
            <>
              <div className="py-10 md:py-14">
                <p className="text-sm font-semibold uppercase tracking-[.15em] text-[#5E6A70]">
                  {new Intl.DateTimeFormat(undefined, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  }).format(new Date())}
                </p>
                <h1 className="mt-4 max-w-3xl text-[clamp(40px,6vw,72px)] font-semibold leading-[.98] tracking-[-.05em]">
                  Get home, and let someone know you did.
                </h1>
              </div>
              <SOSControl
                onActivated={preview || !user ? undefined : triggerSos}
              />
              <div className="my-8 overflow-hidden rounded-[24px] border border-[#E1DBD1] bg-white/65 px-5 shadow-[0_16px_48px_rgba(45,51,47,.05)] md:px-8">
                <HardwareSerial
                  onTelemetry={
                    preview || !user ? undefined : handleHardwareTelemetry
                  }
                />
              </div>
              <NearbyPolice storageKey={user?.id ?? "demo"} />
              <div className="grid gap-12 border-t border-[#DAD4CA] pt-8 lg:grid-cols-[minmax(0,1fr)_320px]">
                {/* rest of the existing dashboard */}
                <section>
                  <p className="text-sm font-semibold uppercase tracking-[.13em] text-[#5E6A70]">
                    YOUR TRIP
                  </p>
                  {trip ? (
                    <div className="mt-5 border-b border-[#DAD4CA] pb-7">
                      <p className="text-3xl font-semibold">
                        {trip.prototype
                          ? "Trip plan saved."
                          : `On your way${trip.destination_name ? ` to ${trip.destination_name}` : ""}.`}
                      </p>
                      <p className="mt-2 text-[#5E6A70]">
                        {trip.prototype
                          ? "This prototype has no live location. Its trip plan is saved in this browser."
                          : "Keep this page open so your location can update."}
                      </p>
                      <div className="mt-6 flex flex-wrap gap-3">
                        <button
                          onClick={copyShareLink}
                          className="min-h-12 rounded-[12px] bg-[#14313A] px-5 font-semibold text-white"
                        >
                          {trip.prototype
                            ? "Copy prototype link"
                            : "Copy private trip link"}
                        </button>
                        <button
                          disabled={busy}
                          onClick={endTrip}
                          className="min-h-12 rounded-[12px] border border-[#DAD4CA] px-5 font-semibold"
                        >
                          End trip
                        </button>
                      </div>
                      <p className="mt-4 break-all text-sm text-[#5E6A70]">
                        {typeof window !== "undefined"
                          ? `${window.location.origin}/t/${trip.share_token}`
                          : ""}
                      </p>
                    </div>
                  ) : (
                    <div className="mt-5 border-b border-[#DAD4CA] pb-7">
                      <p className="text-3xl font-semibold">No active trip.</p>
                      <p className="mt-2 max-w-xl leading-relaxed text-[#5E6A70]">
                        {preview
                          ? "Create a local prototype trip to explore the flow."
                          : "Start a trip when you’re ready to share your journey with someone you trust."}
                      </p>
                      {!showTripForm && (
                        <button
                          onClick={() => {
                            setShowTripForm(true);
                            setError("");
                          }}
                          className="mt-6 min-h-14 rounded-[14px] bg-[#14313A] px-7 font-semibold text-white"
                        >
                          Start a trip{" "}
                          <span className="ml-4" aria-hidden="true">
                            →
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                  {showTripForm && (
                    <form
                      onSubmit={startTrip}
                      className="mt-6 max-w-xl space-y-5"
                    >
                      <h2 className="text-2xl font-semibold">
                        Where are you heading?
                      </h2>
                      <input
                        value={destination}
                        onChange={(event) => setDestination(event.target.value)}
                        placeholder="Destination (optional)"
                        className="min-h-14 w-full border-b border-[#DAD4CA] bg-transparent px-1 text-lg outline-none focus:border-[#14313A]"
                      />
                      <label className="block text-sm font-semibold text-[#5E6A70]">
                        ESTIMATED ARRIVAL (OPTIONAL)
                      </label>
                      <input
                        type="datetime-local"
                        value={eta}
                        onChange={(event) => setEta(event.target.value)}
                        className="min-h-14 w-full border-b border-[#DAD4CA] bg-transparent px-1 text-lg outline-none focus:border-[#14313A]"
                      />
                      <p className="text-sm leading-relaxed text-[#5E6A70]">
                        {preview
                          ? "Prototype mode does not request or share your location."
                          : "Your browser will ask to use your location. Keep this page open during the trip; browser location may pause in the background."}
                      </p>
                      <div className="flex gap-3">
                        <button
                          disabled={busy}
                          className="min-h-14 rounded-[14px] bg-[#14313A] px-7 font-semibold text-white disabled:opacity-50"
                        >
                          {busy
                            ? "Starting…"
                            : preview
                              ? "Save prototype trip"
                              : "Start sharing"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowTripForm(false)}
                          className="min-h-14 px-5 font-semibold"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </section>
                <aside className="space-y-8">
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[.13em] text-[#5E6A70]">
                      QUICK HELP
                    </p>
                    <p className="mt-4 text-2xl font-semibold">
                      Need immediate help?
                    </p>
                    <p className="mt-2 leading-relaxed text-[#5E6A70]">
                      Call India’s emergency number. Wayhome will not place a
                      call automatically.
                    </p>
                    <a
                      href="tel:112"
                      className="mt-4 inline-flex min-h-12 items-center border-b border-[#14313A] font-semibold"
                    >
                      Call 112{" "}
                      <span className="ml-3" aria-hidden="true">
                        →
                      </span>
                    </a>
                  </div>
                  <div className="border-t border-[#DAD4CA] pt-6">
                    <p className="text-sm font-semibold uppercase tracking-[.13em] text-[#5E6A70]">
                      SMS ALERTS
                    </p>
                    <p className="mt-3 leading-relaxed text-[#5E6A70]">
                      SOS SMS goes only to contacts who have agreed to receive
                      alerts; messaging credentials are set on the secure
                      Supabase function.
                    </p>
                  </div>
                </aside>
              </div>
            </>
          ) : (
            <div className="max-w-4xl py-10 md:py-14">
              <p className="text-sm font-semibold uppercase tracking-[.15em] text-[#5E6A70]">
                YOUR PEOPLE
              </p>
              <h1 className="mt-4 text-5xl font-semibold tracking-[-.05em]">
                Trusted contacts
              </h1>
              <p className="mt-4 max-w-2xl leading-relaxed text-[#5E6A70]">
                {preview
                  ? "Add sample contacts to explore the prototype. They stay in this browser; no SMS is sent."
                  : "Add people you trust. Only confirm consent after they agree to receive trip and SOS texts."}
              </p>
              <form
                onSubmit={addContact}
                className="mt-8 grid gap-3 border-b border-[#DAD4CA] pb-7 sm:grid-cols-2"
              >
                <input
                  required
                  value={contactName}
                  onChange={(event) => setContactName(event.target.value)}
                  placeholder="Name"
                  className="min-h-14 border-b border-[#DAD4CA] bg-transparent px-1 outline-none focus:border-[#14313A]"
                />
                <input
                  required={!preview}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={contactPhone}
                  onChange={(event) => setContactPhone(event.target.value)}
                  placeholder={
                    preview
                      ? "Phone (not needed for prototype)"
                      : "Phone, including country code"
                  }
                  className="min-h-14 border-b border-[#DAD4CA] bg-transparent px-1 outline-none focus:border-[#14313A]"
                />
                {!preview && (
                  <label className="flex items-start gap-3 text-sm leading-relaxed text-[#5E6A70] sm:col-span-2">
                    <input
                      type="checkbox"
                      required
                      checked={contactConsent}
                      onChange={(event) =>
                        setContactConsent(event.target.checked)
                      }
                      className="mt-1 h-4 w-4 accent-[#14313A]"
                    />
                    I confirm this person agreed to receive Wayhome trip and SOS
                    SMS.
                  </label>
                )}
                <button
                  disabled={busy}
                  className="min-h-14 w-fit rounded-[12px] bg-[#14313A] px-6 font-semibold text-white disabled:opacity-50"
                >
                  Add contact
                </button>
              </form>
              <div className="mt-5">
                {contacts.length ? (
                  contacts.map((contact) => (
                    <div
                      key={contact.id}
                      className="flex min-h-[76px] items-center justify-between gap-4 border-b border-[#DAD4CA]"
                    >
                      <div>
                        <p className="text-xl font-semibold">{contact.name}</p>
                        <p className="mt-1 text-[15px] text-[#5E6A70]">
                          {contact.phone} ·{" "}
                          {contact.status === "accepted"
                            ? "SMS consent confirmed"
                            : "Not opted in to SMS"}
                        </p>
                      </div>
                      <button
                        onClick={() => removeContact(contact.id)}
                        className="min-h-12 px-3 text-sm font-semibold"
                        aria-label={`Remove ${contact.name}`}
                      >
                        Remove
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="py-8 text-[#5E6A70]">
                    No trusted contacts yet.
                  </p>
                )}
              </div>
            </div>
          )}
          <footer className="mt-16 border-t border-[#DAD4CA] pt-5 text-sm leading-relaxed text-[#5E6A70]">
            Location updates use this browser’s location permission. For
            continuous background sharing, use the Wayhome mobile app.
          </footer>
        </section>
      </div>
      <nav className="fixed inset-x-0 bottom-0 flex border-t border-[#DAD4CA] bg-[#F6F2EC] md:hidden">
        <button
          onClick={() => setSection("home")}
          className={`min-h-16 flex-1 text-[15px] font-semibold ${section === "home" ? "text-[#14313A]" : "text-[#5E6A70]"}`}
        >
          Home
        </button>
        <button
          onClick={() => setSection("contacts")}
          className={`min-h-16 flex-1 text-[15px] font-semibold ${section === "contacts" ? "text-[#14313A]" : "text-[#5E6A70]"}`}
        >
          Trusted contacts
        </button>
      </nav>
    </main>
  );
}

function Brand() {
  return (
    <a
      href="/"
      className="inline-flex items-center gap-3 text-[15px] font-bold tracking-[.13em] text-[#14313A]"
    >
      <span
        className="h-3 w-3 rounded-full border-2 border-[#14313A]"
        aria-hidden="true"
      />
      WAYHOME
    </a>
  );
}
function NavButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`min-h-12 w-full border-l-2 px-4 text-left text-[15px] font-semibold ${active ? "border-[#14313A] bg-[#EEEAE3] text-[#14313A]" : "border-transparent text-[#5E6A70] hover:text-[#1B1F22]"}`}
    >
      {children}
    </button>
  );
}
