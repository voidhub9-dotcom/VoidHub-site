import type { ReactNode } from 'react'
import { BrandMark, GameWall, LightTrail } from '@/components/BrandArt'

export default function PageHeader({ eyebrow, title, subtitle, children, art = 'mark' }: {
  eyebrow: string
  title: ReactNode
  subtitle?: ReactNode
  children?: ReactNode
  art?: 'games' | 'mark'
}) {
  return (
    <header className="page-mast">
      <LightTrail />
      <div className="site-width">
        <div className="mast-art">{art === 'games' ? <GameWall /> : <BrandMark />}</div>
        <div className="mast-content">
          <span className="kicker">{eyebrow}</span>
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
          {children}
        </div>
      </div>
    </header>
  )
}
