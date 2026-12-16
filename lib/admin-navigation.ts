import {
  BarChartIcon, GamesIcon, TerminalIcon, ActivityIcon, SettingsIcon,
  BoltIcon, MailIcon, DiscordIcon, ShieldIcon, KeyIcon, ShopIcon, OrdersIcon, ProductsIcon, DashboardIcon, IntegrationsIcon,
} from '@/components/Icons'

export interface AdminDestination {
  href: string
  label: string
  description: string
  icon: typeof BarChartIcon
  shortcuts?: { href: string; label: string }[]
}

// One inventory drives desktop navigation, the mobile menu, and the dashboard.
export const ADMIN_NAV: { group: string; links: AdminDestination[] }[] = [
  { group: 'Overview', links: [
    { href: '/admin/dashboard', label: 'Dashboard', description: 'Site health, recent changes, and every admin tool.', icon: DashboardIcon },
    { href: '/admin/activity', label: 'Activity', description: 'Review actions recorded in this browser.', icon: ActivityIcon },
  ] },
  { group: 'Library', links: [
    { href: '/admin/games', label: 'Games', description: 'Add games, edit details, and manage script status.', icon: GamesIcon },
    { href: '/admin/executors', label: 'Executors', description: 'Update platform support and compatibility status.', icon: BoltIcon },
    { href: '/admin/loader', label: 'Loader', description: 'Manage the loader source, endpoint, and copy box.', icon: TerminalIcon },
  ] },
  { group: 'Store', links: [
    { href: '/admin/shop', label: 'Products', description: 'Manage products, prices, stock, and delivery emails.', icon: ProductsIcon,
      shortcuts: [{ href: '/admin/shop?panel=email-template', label: 'Email template' }] },
    { href: '/admin/shop/orders', label: 'Orders', description: 'Review purchases, fulfilment, and test orders.', icon: OrdersIcon },
  ] },
  { group: 'Community', links: [
    { href: '/admin/discord', label: 'Discord members', description: 'Manage members and Discord synchronisation.', icon: DiscordIcon },
    { href: '/admin/email', label: 'Send email', description: 'Compose messages and choose recipients.', icon: MailIcon },
  ] },
  { group: 'Configuration', links: [
    { href: '/admin/keys', label: 'Get Key page', description: 'Edit the public key page, text, links, and visibility.', icon: KeyIcon },
    { href: '/admin/flowauth', label: 'FlowAuth', description: 'Manage the key service and linked devices.', icon: ShieldIcon },
    { href: '/admin/mcp', label: 'MCP access', description: 'Manage connected AI clients and tool permissions.', icon: IntegrationsIcon },
    { href: '/admin/settings', label: 'Settings', description: 'Branding, maintenance, Discord setup, backups, and account.', icon: SettingsIcon,
      shortcuts: [
        { href: '/admin/settings#general', label: 'Maintenance' },
        { href: '/admin/settings#branding', label: 'Branding' },
        { href: '/admin/settings#config', label: 'Discord setup' },
        { href: '/admin/settings#data', label: 'Backups' },
        { href: '/admin/settings#account', label: 'Account & passkeys' },
      ] },
  ] },
]

export function isAdminDestinationActive(pathname: string, href: string) {
  const route = href.split(/[?#]/)[0]
  const exact = ADMIN_NAV.flatMap(group => group.links).find(link => link.href === pathname)
  return exact ? exact.href === route : pathname === route || pathname.startsWith(`${route}/`)
}
