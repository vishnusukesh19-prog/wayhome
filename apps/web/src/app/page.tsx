import Link from 'next/link';

export default function HomePage() {
  return <main className="min-h-screen bg-[#F6F2EC] px-6 py-8 text-[#1B1F22] md:px-12">
    <div className="mx-auto flex min-h-[calc(100svh-64px)] max-w-6xl flex-col">
      <header className="flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-3 text-[15px] font-bold tracking-[.13em] text-[#14313A]">
          <span className="h-3 w-3 rounded-full border-2 border-[#14313A]" aria-hidden="true" />WAYHOME
        </Link>
        <span className="text-sm text-[#5E6A70]">Website demo · no account needed</span>
      </header>
      <section className="flex flex-1 flex-col justify-center py-20">
        <p className="text-sm font-semibold uppercase tracking-[.16em] text-[#14313A]">GET HOME, AND LET SOMEONE KNOW YOU DID</p>
        <h1 className="mt-8 max-w-4xl text-[clamp(48px,8vw,96px)] font-semibold leading-[.96] tracking-[-.055em]">A calmer way home.</h1>
        <p className="mt-7 max-w-xl text-lg leading-relaxed text-[#5E6A70]">Try the Wayhome website demo. Explore the SOS preview, plan a trip, and add trusted contacts. Demo details stay in this browser.</p>
        <Link href="/demo" className="mt-10 inline-flex min-h-16 w-fit items-center rounded-[14px] bg-[#14313A] px-8 text-[17px] font-semibold text-white">Open Wayhome <span className="ml-5" aria-hidden="true">→</span></Link>
        <p className="mt-5 text-[15px] text-[#5E6A70]">The demo does not send SMS or share your location.</p>
      </section>
      <footer className="border-t border-[#DAD4CA] py-5 text-sm text-[#5E6A70]">For immediate help in India, call 112.</footer>
    </div>
  </main>;
}
