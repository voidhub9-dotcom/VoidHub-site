import type { Metadata } from 'next'
import Link from 'next/link'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { CodeIcon, ChevronRightIcon, ProjectsIcon } from '@/components/Icons'

export const metadata: Metadata = {
  title: 'Jaqueline Chidyausiku — Lead Developer',
  description: 'Jaqueline Chidyausiku, Lead Developer at VoidHub.',
  robots: { index: false, follow: false, noarchive: true, googleBot: { index: false, follow: false, noimageindex: true } },
}

export default function ProfilePage() {
  return (
    <div className="min-h-screen bg-black font-display">
      <Navbar />
      <main className="identity-page relative overflow-hidden px-4 pt-28 md:pt-36 pb-20">
        <div className="absolute inset-x-0 top-0 h-[550px] mono-spot pointer-events-none" aria-hidden="true" />
        <div className="relative max-w-4xl mx-auto">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 mb-8 text-xs text-[#999]">
            <Link href="/" className="hover:text-white">VoidHub</Link><ChevronRightIcon size={12} /><span aria-current="page">Profile</span>
          </nav>
          <section className="mono-card overflow-hidden !rounded-3xl">
            <div className="relative h-28 md:h-40 border-b border-white/10 bg-gradient-to-br from-[#29292e] via-[#151518] to-[#080808]">
              <div className="absolute inset-0 mono-dots" aria-hidden="true" />
              <img src="/logo.png" alt="" aria-hidden="true" width="100" height="100" className="absolute right-6 top-3 md:top-6 w-24 h-24 object-contain opacity-25" />
              <span className="absolute top-6 left-6 font-gmono text-[0.65rem] tracking-[0.2em] uppercase text-[#b8b8c3]">VoidHub · Team profile</span>
            </div>
            <div className="relative px-6 md:px-10 pb-8 md:pb-10">
              <div aria-hidden="true" className="-mt-10 mb-6 w-20 h-20 md:w-24 md:h-24 rounded-2xl border-4 border-[#0d0d0e] bg-gradient-to-br from-[#e4e4eb] to-[#777780] shadow-xl flex items-center justify-center text-[#161619] text-3xl font-semibold tracking-tighter">JC</div>
              <span className="inline-flex items-center gap-2 rounded-full border border-[#3a3a40] bg-white/[0.04] px-3 py-1.5 text-xs text-[#d5d5df]"><CodeIcon size={14} /> Lead Developer</span>
              <h1 className="mt-5 text-[clamp(2.3rem,7vw,4.1rem)] leading-[1.05] font-semibold tracking-[-0.05em] break-words text-chrome">Jaqueline<br className="sm:hidden" /> Chidyausiku</h1>
              <p className="mt-4 text-base text-[#a3a3ad]">Lead Developer at VoidHub.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/about" className="btn-white h-11 px-5 text-sm">About VoidHub <ChevronRightIcon size={15} /></Link>
                <Link href="/games" className="btn-outline h-11 px-5 text-sm">Explore games <ChevronRightIcon size={15} /></Link>
              </div>
            </div>
          </section>
          <section aria-labelledby="profile-details" className="mt-6 rounded-2xl border border-[#28282e] bg-[#0c0c0e] p-6 md:p-8">
            <h2 id="profile-details" className="flex items-center gap-2 text-lg font-medium tracking-tight"><ProjectsIcon size={18} /> Profile details</h2>
            <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-[#26262c] pt-5">
              <div><dt className="font-gmono text-[0.65rem] uppercase tracking-[0.15em] text-[#999]">Role</dt><dd className="mt-2 text-sm text-[#e4e4e9]">Lead Developer</dd></div>
              <div><dt className="font-gmono text-[0.65rem] uppercase tracking-[0.15em] text-[#999]">Project</dt><dd className="mt-2 text-sm text-[#e4e4e9]"><Link href="/" className="underline underline-offset-4 decoration-[#555] hover:decoration-white">VoidHub</Link></dd></div>
            </dl>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  )
}
