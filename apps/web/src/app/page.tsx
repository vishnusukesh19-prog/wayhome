import Link from 'next/link';

const highlights = [
  { number: '01', title: 'A clear SOS flow', text: 'Practice the emergency flow and keep the national emergency call close at hand.' },
  { number: '02', title: 'A trip shared on your terms', text: 'Plan a journey and choose who should be able to follow along.' },
  { number: '03', title: 'Hardware, in the same place', text: 'Connect the prototype locket over USB to view device status and its GPS fix.' },
];

export default function HomePage() {
  return <main className="min-h-screen overflow-hidden bg-[#F6F2EC] text-[#1B1F22]">
    <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-5 py-6 md:px-10 md:py-8">
      <Link href="/" aria-label="Wayhome home" className="inline-flex items-center gap-3 text-[15px] font-bold tracking-[.16em] text-[#14313A]">
        <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-full border border-[#14313A]"><span className="h-3 w-3 rounded-full bg-[#14313A]" /></span>WAYHOME
      </Link>
      <nav aria-label="Main navigation" className="flex items-center gap-3 sm:gap-7">
        <Link href="#how-it-works" className="hidden text-sm font-semibold text-[#5E6A70] transition hover:text-[#14313A] sm:inline">How it works</Link>
        <Link href="/app" className="hidden text-sm font-semibold text-[#5E6A70] transition hover:text-[#14313A] sm:inline">Sign in</Link>
        <Link href="/hardware" className="inline-flex min-h-11 items-center rounded-full border border-[#DAD4CA] px-4 text-sm font-semibold text-[#14313A] transition hover:border-[#14313A]">Connect device <span aria-hidden="true" className="ml-2">↗</span></Link>
      </nav>
    </header>

    <section className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 pb-16 pt-10 md:grid-cols-[1.05fr_.95fr] md:gap-16 md:px-10 md:pb-24 md:pt-16">
      <div className="relative z-10 max-w-2xl">
        <p className="inline-flex items-center gap-2 rounded-full border border-[#DAD4CA] bg-white/55 px-3 py-2 text-xs font-bold uppercase tracking-[.14em] text-[#42626A]"><span className="h-2 w-2 rounded-full bg-[#5D9A76]" /> A little more peace on the way home</p>
        <h1 className="mt-7 text-[clamp(52px,7.5vw,94px)] font-semibold leading-[.94] tracking-[-.065em]">Get home.<br /><span className="text-[#527078]">Feel connected.</span></h1>
        <p className="mt-7 max-w-xl text-lg leading-8 text-[#5E6A70] md:text-xl">Wayhome brings your trip plan, trusted people, emergency help and prototype device into one thoughtful safety dashboard.</p>
        <div className="mt-9 flex flex-wrap items-center gap-3">
          <Link href="/demo" className="inline-flex min-h-14 items-center justify-center rounded-full bg-[#14313A] px-7 text-[15px] font-semibold text-white shadow-[0_8px_20px_rgba(20,49,58,.14)] transition hover:-translate-y-0.5 hover:bg-[#1D4650]">Open the Wayhome demo <span aria-hidden="true" className="ml-5 text-lg">→</span></Link>
          <Link href="/app" className="inline-flex min-h-14 items-center rounded-full px-5 text-[15px] font-semibold text-[#14313A] transition hover:bg-white/70">Sign in for live trips</Link>
          <a href="tel:112" className="inline-flex min-h-14 items-center rounded-full px-5 text-[15px] font-semibold text-[#14313A] transition hover:bg-white/70">Emergency call: 112</a>
        </div>
        <p className="mt-5 text-sm leading-6 text-[#6A7476]">Prototype mode keeps trip details in this browser. It does not send SMS or publish your location.</p>
      </div>

      <div className="relative mx-auto w-full max-w-[540px]">
        <div aria-hidden="true" className="absolute -right-14 -top-14 h-52 w-52 rounded-full bg-[#DCE7DF] blur-3xl" />
        <div className="relative overflow-hidden rounded-[32px] bg-[#14313A] p-6 text-white shadow-[0_28px_80px_rgba(20,49,58,.2)] sm:p-8">
          <div aria-hidden="true" className="absolute -right-24 -top-28 h-80 w-80 rounded-full border border-white/10" />
          <div aria-hidden="true" className="absolute -right-8 -top-12 h-56 w-56 rounded-full border border-white/10" />
          <div className="relative flex items-center justify-between">
            <div><p className="text-xs font-bold uppercase tracking-[.18em] text-[#AFC3C2]">WAYHOME COMPANION</p><p className="mt-2 text-lg font-semibold">Your safety, in view</p></div>
            <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#D9E8DD]">Prototype</span>
          </div>
          <div className="relative mt-7 rounded-[24px] border border-white/10 bg-white/[.07] p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-xs font-bold uppercase tracking-[.14em] text-[#AFC3C2]">DEVICE LINK</p><p className="mt-2 text-2xl font-semibold">Ready when you are.</p></div>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#DDECE0] text-xl text-[#14313A]" aria-hidden="true">⌁</span>
            </div>
            <div className="my-7 flex items-center gap-3" aria-label="Local USB connection path">
              <span className="h-3 w-3 rounded-full bg-[#91C6A3] shadow-[0_0_18px_rgba(145,198,163,.7)]" />
              <span className="h-px flex-1 bg-gradient-to-r from-[#91C6A3]/80 via-white/20 to-white/10" />
              <span className="grid h-12 w-12 place-items-center rounded-full border border-white/15 bg-white/10" aria-hidden="true">⌁</span>
              <span className="h-px flex-1 bg-white/10" />
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#F6F2EC] text-[#14313A]" aria-hidden="true">⌂</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-black/10 p-4"><p className="text-xs font-bold uppercase tracking-[.12em] text-[#AFC3C2]">LOCATION</p><p className="mt-2 font-semibold">GPS when connected</p></div>
              <div className="rounded-2xl bg-black/10 p-4"><p className="text-xs font-bold uppercase tracking-[.12em] text-[#AFC3C2]">CONNECTION</p><p className="mt-2 font-semibold">Local USB</p></div>
            </div>
          </div>
          <div className="relative mt-5 flex items-center justify-between text-sm text-[#C5D4D2]"><span>Private by design</span><span>Built for the journey home</span></div>
        </div>
      </div>
    </section>

    <section id="how-it-works" className="border-t border-[#DED8CF] bg-white/45">
      <div className="mx-auto max-w-7xl px-5 py-12 md:px-10 md:py-16">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div><p className="text-xs font-bold uppercase tracking-[.17em] text-[#527078]">THE WAYHOME TOOLKIT</p><h2 className="mt-3 text-3xl font-semibold tracking-[-.04em] md:text-4xl">One calm place to start.</h2></div>
          <p className="max-w-md text-[15px] leading-7 text-[#687477]">Explore the website prototype and see how its key safety tools fit together.</p>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {highlights.map((item) => <article key={item.number} className="rounded-[22px] border border-[#E2DDD5] bg-[#F9F7F3] p-6 transition hover:-translate-y-1 hover:shadow-[0_12px_32px_rgba(20,49,58,.07)]"><p className="text-xs font-bold tracking-[.16em] text-[#789198]">{item.number}</p><h3 className="mt-5 text-xl font-semibold tracking-[-.02em]">{item.title}</h3><p className="mt-2 text-[15px] leading-7 text-[#687477]">{item.text}</p></article>)}
        </div>
      </div>
    </section>

    <footer className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-6 text-sm text-[#687477] sm:flex-row sm:items-center sm:justify-between md:px-10"><p>Wayhome is a prototype and does not contact emergency services automatically.</p><a href="tel:112" className="font-semibold text-[#14313A] underline decoration-[#AAB9B8] underline-offset-4">For immediate help in India, call 112</a></footer>
  </main>;
}
