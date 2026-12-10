'use client'

import { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from 'react'
import { CheckIcon, AlertIcon, AboutIcon, XIcon } from '@/components/Icons'

type ToastType = 'success' | 'error' | 'info' | 'warning'

interface Toast {
  id: string
  message: string
  type: ToastType
  ms: number
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void
}

const ToastContext = createContext<ToastContextType | null>(null)

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider')
  }
  return context
}

const MAX_VISIBLE = 4

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const counter = useRef(0)

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = `${Date.now()}-${counter.current++}`
    const ms = type === 'error' || type === 'warning' ? 5500 : 3500
    setToasts(prev => [...prev.slice(-(MAX_VISIBLE - 1)), { id, message, type, ms }])
  }, [])

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }, [])

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2.5 px-4"
      >
        {toasts.map(toast => (
          <ToastItem key={toast.id} toast={toast} onDone={() => removeToast(toast.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

const STYLE: Record<ToastType, { label: string; color: string; Icon: typeof CheckIcon }> = {
  success: { label: 'Success', color: '#8fe3a8', Icon: CheckIcon },
  error:   { label: 'Error',   color: '#ff7b7b', Icon: XIcon },
  warning: { label: 'Warning', color: '#ffb866', Icon: AlertIcon },
  info:    { label: 'Notice',  color: '#d4d4d4', Icon: AboutIcon },
}

function ToastItem({ toast, onDone }: { toast: Toast; onDone: () => void }) {
  const { label, color, Icon } = STYLE[toast.type]
  const [leaving, setLeaving] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const startedAt = useRef(Date.now())
  const remaining = useRef(toast.ms)

  const close = useCallback(() => {
    setLeaving(true)
    setTimeout(onDone, 220)
  }, [onDone])

  const arm = useCallback(() => {
    startedAt.current = Date.now()
    timer.current = setTimeout(close, remaining.current)
  }, [close])

  useEffect(() => {
    arm()
    return () => clearTimeout(timer.current)
  }, [arm])

  // Pause the countdown while the pointer is over the card (the timer line pauses too)
  const pause = () => {
    clearTimeout(timer.current)
    remaining.current -= Date.now() - startedAt.current
  }
  const resume = () => { if (!leaving) arm() }

  return (
    <div
      role="status"
      onMouseEnter={pause}
      onMouseLeave={resume}
      className={`toast-card pointer-events-auto relative w-full max-w-[400px] overflow-hidden rounded-[22px] border border-white/10 bg-[#0a0a0a]/95 backdrop-blur-xl shadow-[0_18px_50px_-12px_rgba(0,0,0,0.9)] ${leaving ? 'toast-out' : 'toast-in'}`}
    >
      <div className="flex items-center gap-3.5 py-3.5 pl-3.5 pr-3">
        <span
          className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full"
          style={{ background: `${color}1f`, color, boxShadow: `0 0 22px -4px ${color}66` }}
        >
          <Icon size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.95rem] font-semibold leading-tight text-white">{label}</p>
          <p className="mt-0.5 break-words text-[0.82rem] leading-snug text-[#a3a3a3]">{toast.message}</p>
        </div>
        <button
          onClick={close}
          aria-label="Dismiss"
          className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[#6b6b6b] transition-colors hover:bg-white/10 hover:text-white"
        >
          <XIcon size={14} />
        </button>
      </div>
      <div className="mx-4 mb-3 h-[3px] overflow-hidden rounded-full bg-white/[0.07]">
        <div className="toast-timer h-full rounded-full" style={{ background: color, ['--toast-ms' as any]: `${toast.ms}ms` }} />
      </div>
    </div>
  )
}
