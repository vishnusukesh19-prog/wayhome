import Link from 'next/link';
import HardwareSerial from '../../components/hardware-serial';

export default function HardwarePage() {
  return <main className="min-h-screen bg-[#F6F2EC] px-5 py-6 text-[#1B1F22] md:px-10 md:py-8">
    <div className="mx-auto max-w-7xl">
      <header className="flex items-center justify-between border-b border-[#DED8CF] pb-5">
        <Link href="/" className="inline-flex items-center gap-3 text-sm font-bold tracking-[.16em] text-[#14313A]"><span className="grid h-8 w-8 place-items-center rounded-full border border-[#14313A]"><span className="h-2.5 w-2.5 rounded-full bg-[#14313A]" /></span>WAYHOME</Link>
        <Link href="/app" className="inline-flex min-h-11 items-center rounded-full border border-[#DAD4CA] px-4 text-sm font-semibold text-[#14313A] transition hover:border-[#14313A]">Open live dashboard <span aria-hidden="true" className="ml-2">→</span></Link>
      </header>
      <section className="grid gap-8 py-10 md:grid-cols-[1fr_auto] md:items-end md:py-14">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.17em] text-[#527078]"><span className="h-2 w-2 rounded-full bg-[#5D9A76]" /> YOUR DEVICE</p>
          <h1 className="mt-4 max-w-3xl text-[clamp(42px,6vw,72px)] font-semibold leading-[.98] tracking-[-.055em]">Your locket, connected.</h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-[#687477]">Connect the ESP32 over USB to view device status, sound readings and its latest GPS fix, right here in Wayhome.</p>
        </div>
        <div className="rounded-2xl border border-[#E1DBD1] bg-white/55 px-5 py-4 md:min-w-60"><p className="text-xs font-bold uppercase tracking-[.14em] text-[#718083]">CONNECTION</p><p className="mt-2 font-semibold text-[#14313A]">USB · GSM · GPS</p></div>
      </section>
      <div className="rounded-[28px] border border-[#E1DBD1] bg-white/70 px-5 shadow-[0_20px_60px_rgba(45,51,47,.06)] md:px-8"><HardwareSerial /></div>
      <section className="mt-8 grid gap-4 md:grid-cols-3">
        <article className="rounded-[20px] border border-[#E1DBD1] bg-white/45 p-5"><p className="text-xs font-bold uppercase tracking-[.13em] text-[#718083]">01 · PREPARE</p><p className="mt-2 font-semibold">Connect your locket</p><p className="mt-1 text-sm leading-6 text-[#687477]">Close Arduino Serial Monitor before connecting the locket here.</p></article>
        <article className="rounded-[20px] border border-[#E1DBD1] bg-white/45 p-5"><p className="text-xs font-bold uppercase tracking-[.13em] text-[#718083]">02 · GPS</p><p className="mt-2 font-semibold">Find a clear sky</p><p className="mt-1 text-sm leading-6 text-[#687477]">Place the GPS antenna outdoors for a faster location fix.</p></article>
        <article className="rounded-[20px] border border-[#E1DBD1] bg-white/45 p-5"><p className="text-xs font-bold uppercase tracking-[.13em] text-[#718083]">03 · SOS</p><p className="mt-2 font-semibold">Add an opted-in contact</p><p className="mt-1 text-sm leading-6 text-[#687477]">GSM texts need an active SIM and mobile network coverage.</p></article>
      </section>
      <footer className="mt-10 border-t border-[#DED8CF] py-5 text-sm leading-6 text-[#687477]">GSM messages are sent by your locket to opted-in contacts. Carrier delivery depends on SIM activation and coverage.</footer>
    </div>
  </main>;
}
