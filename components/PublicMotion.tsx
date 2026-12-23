'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

/** Reveal only below-fold content; visible controls never wait for animation. */
export default function PublicMotion() {
  const pathname = usePathname()
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('vh-in-view')
        observer.unobserve(entry.target)
      }
    }, { threshold: 0.01, rootMargin: '0px 0px -24px 0px' })
    const elements = document.querySelectorAll('main section, section:not(#get)')
    elements.forEach(element => {
      if (element.getBoundingClientRect().top <= window.innerHeight) return
      element.classList.add('vh-reveal')
      observer.observe(element)
    })
    return () => {
      observer.disconnect()
      elements.forEach(element => element.classList.remove('vh-reveal', 'vh-in-view'))
    }
  }, [pathname])
  return null
}
