'use client'

import type { SVGProps } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  House, Gamepad2, FolderPlus, Info, Plus, SquarePen, Trash2, LogOut, Settings, Search, CircleX, CircleCheck, TriangleAlert, Activity, Eye, EyeOff, Copy, Download, Upload, ShieldCheck, Code2, ArrowUpRight, LockKeyhole, ChartNoAxesColumn, UsersRound, SquareTerminal, Star, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Menu, RefreshCw, Zap, KeyRound, KeySquare, Globe2, Clock3, Flame, X, Image, CircleHelp, Sparkles, Youtube, Store, ShoppingCart, Tag, Mail, ListFilter, ReceiptText, Package, LayoutDashboard, PlugZap
} from 'lucide-react'

interface IconProps extends SVGProps<SVGSVGElement> {
  size?: number
}

// Shared optical weight and sizing, with accessible names on the parent control.
function uiIcon(Component: LucideIcon) {
  return function Icon({ size = 20, ...props }: IconProps) {
    return <Component size={size} strokeWidth={1.8} aria-hidden="true" focusable="false" {...props} />
  }
}

export const HomeIcon = /* @__PURE__ */ uiIcon(House)
export const GamesIcon = /* @__PURE__ */ uiIcon(Gamepad2)
export const ProjectsIcon = /* @__PURE__ */ uiIcon(FolderPlus)
export const AboutIcon = /* @__PURE__ */ uiIcon(Info)
export const PlusIcon = /* @__PURE__ */ uiIcon(Plus)
export const EditIcon = /* @__PURE__ */ uiIcon(SquarePen)
export const TrashIcon = /* @__PURE__ */ uiIcon(Trash2)
export const LogoutIcon = /* @__PURE__ */ uiIcon(LogOut)
export const SettingsIcon = /* @__PURE__ */ uiIcon(Settings)
export const SearchIcon = /* @__PURE__ */ uiIcon(Search)
export const CloseIcon = /* @__PURE__ */ uiIcon(CircleX)
export const CheckIcon = /* @__PURE__ */ uiIcon(CircleCheck)
export const AlertIcon = /* @__PURE__ */ uiIcon(TriangleAlert)
export const ActivityIcon = /* @__PURE__ */ uiIcon(Activity)
export const EyeIcon = /* @__PURE__ */ uiIcon(Eye)
export const EyeOffIcon = /* @__PURE__ */ uiIcon(EyeOff)
export const CopyIcon = /* @__PURE__ */ uiIcon(Copy)
export const DownloadIcon = /* @__PURE__ */ uiIcon(Download)
export const UploadIcon = /* @__PURE__ */ uiIcon(Upload)
export const ShieldIcon = /* @__PURE__ */ uiIcon(ShieldCheck)
export const CodeIcon = /* @__PURE__ */ uiIcon(Code2)
export const ExternalIcon = /* @__PURE__ */ uiIcon(ArrowUpRight)
export const LockIcon = /* @__PURE__ */ uiIcon(LockKeyhole)
export const BarChartIcon = /* @__PURE__ */ uiIcon(ChartNoAxesColumn)
export const UsersIcon = /* @__PURE__ */ uiIcon(UsersRound)
export const TerminalIcon = /* @__PURE__ */ uiIcon(SquareTerminal)
export const StarIcon = /* @__PURE__ */ uiIcon(Star)
export const ChevronDownIcon = /* @__PURE__ */ uiIcon(ChevronDown)
export const ChevronUpIcon = /* @__PURE__ */ uiIcon(ChevronUp)
export const ChevronLeftIcon = /* @__PURE__ */ uiIcon(ChevronLeft)
export const ChevronRightIcon = /* @__PURE__ */ uiIcon(ChevronRight)
export const MenuIcon = /* @__PURE__ */ uiIcon(Menu)
export const RefreshIcon = /* @__PURE__ */ uiIcon(RefreshCw)
export const BoltIcon = /* @__PURE__ */ uiIcon(Zap)
export const KeyIcon = /* @__PURE__ */ uiIcon(KeyRound)
export const KeyOffIcon = /* @__PURE__ */ uiIcon(KeySquare)
export const GlobeIcon = /* @__PURE__ */ uiIcon(Globe2)
export const ClockIcon = /* @__PURE__ */ uiIcon(Clock3)
export const FireIcon = /* @__PURE__ */ uiIcon(Flame)
export const XIcon = /* @__PURE__ */ uiIcon(X)
export const ImageIcon = /* @__PURE__ */ uiIcon(Image)
export const HelpIcon = /* @__PURE__ */ uiIcon(CircleHelp)
export const SparkleIcon = /* @__PURE__ */ uiIcon(Sparkles)
export const YouTubeIcon = /* @__PURE__ */ uiIcon(Youtube)
export const ShopIcon = /* @__PURE__ */ uiIcon(Store)
export const CartIcon = /* @__PURE__ */ uiIcon(ShoppingCart)
export const TagIcon = /* @__PURE__ */ uiIcon(Tag)
export const MailIcon = /* @__PURE__ */ uiIcon(Mail)
export const FilterIcon = /* @__PURE__ */ uiIcon(ListFilter)
export const OrdersIcon = /* @__PURE__ */ uiIcon(ReceiptText)
export const ProductsIcon = /* @__PURE__ */ uiIcon(Package)
export const DashboardIcon = /* @__PURE__ */ uiIcon(LayoutDashboard)
export const IntegrationsIcon = /* @__PURE__ */ uiIcon(PlugZap)

// Social marks retain their brand silhouettes rather than using generic substitutes.
const defaultProps = {
  strokeWidth: 1.8,
  stroke: 'currentColor',
  fill: 'none',
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

export function DiscordIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...defaultProps} fill="currentColor" stroke="none" {...props}>
      <path d="M20.317 4.37a19.791 19.791 0 00-4.885-1.515.074.074 0 00-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 00-5.487 0 12.64 12.64 0 00-.617-1.25.077.077 0 00-.079-.037A19.736 19.736 0 003.677 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 00.031.057 19.9 19.9 0 005.993 3.03.078.078 0 00.084-.028 14.09 14.09 0 001.226-1.994.076.076 0 00-.041-.106 13.107 13.107 0 01-1.872-.892.077.077 0 01-.008-.128 10.2 10.2 0 00.372-.292.074.074 0 01.077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 01.078.01c.12.098.246.198.373.292a.077.077 0 01-.006.127 12.299 12.299 0 01-1.873.892.077.077 0 00-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 00.084.028 19.839 19.839 0 006.002-3.03.077.077 0 00.032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 00-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.947 2.418-2.157 2.418z" />
    </svg>
  )
}

export function TikTokIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...defaultProps} {...props}>
      <path d="M9 12a4 4 0 104 4V4a5 5 0 005 5" />
    </svg>
  )
}

export function TelegramIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...defaultProps} {...props}>
      <path d="M21.5 4.5L2.9 11.7c-.8.3-.8 1.4 0 1.7l4.6 1.5 1.7 5.3c.2.7 1.1.9 1.6.4l2.4-2.3 4.7 3.4c.6.4 1.4.1 1.6-.6l3-15.1c.2-.9-.7-1.6-1.5-1.3z" />
      <path d="M7.5 14.9l11-8.4" />
    </svg>
  )
}
