export default function GameCardSkeleton() {
  return (
    <div className="library-card animate-pulse" aria-hidden="true">
      <div className="cover-art" />
      <div className="cover-info space-y-3">
        <div className="h-4 w-3/4 rounded bg-white/10" />
        <div className="h-3 w-2/5 rounded bg-white/5" />
        <div className="h-10 rounded-xl bg-white/5" />
      </div>
    </div>
  )
}
