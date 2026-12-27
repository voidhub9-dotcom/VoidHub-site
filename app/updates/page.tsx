import { Community } from '@/components/LibraryFeed'
import { UpdateStream } from '@/components/UpdateStream'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import PageHeader from '@/components/PageHeader'
export const metadata = { title: 'Latest updates · VoidHub' }
export default function Updates() {
  return (
    <div className="min-h-screen bg-black font-display">
      <Navbar />
      <PageHeader
        eyebrow="Changelog"
        title="Latest updates"
        subtitle="Follow your saved games and read the latest release notes."
        art="games"
      />
      <main className="site-width pb-24">
        <UpdateStream />
        <Community />
      </main>
      <Footer />
    </div>
  )
}
