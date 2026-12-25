import { BrandMark } from '@/components/BrandArt'
export default function Loading() {
  return (
    <div role="status" className="min-h-screen bg-black flex items-center justify-center">
      <div className="w-24 motion-safe:animate-pulse">
        <BrandMark />
        <span className="sr-only">Loading VoidHub</span>
      </div>
    </div>
  )
}
