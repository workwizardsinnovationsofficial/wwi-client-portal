import React from 'react'
import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Building2,
  FolderKanban,
  FileText,
  CreditCard,
  CalendarDays,
  FileBox,
  MessageSquare,
  LifeBuoy,
  Send,
  Users,
  Activity,
  Settings,
  ChevronRight,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { cn } from '../../lib/utils'
import { hasModuleAccess } from '../../lib/permissions'
import { WwiLogo } from '../common/WwiLogo'

export function Sidebar({ mobile = false, onCloseMobile }) {
  const { isStaff, userProfile, organization } = useAuth()

  const adminNav = [
    {
      group: 'Overview',
      items: [
        { key: 'dashboard', label: 'Dashboard', to: '/admin', icon: LayoutDashboard },
        { key: 'clients', label: 'Client Organizations', to: '/admin/clients', icon: Building2 },
      ],
    },
    {
      group: 'Execution & Billing',
      items: [
        { key: 'projects', label: 'Projects', to: '/admin/projects', icon: FolderKanban },
        { key: 'contracts', label: 'Contracts', to: '/admin/contracts', icon: FileText },
        { key: 'invoices', label: 'Invoices & Billing', to: '/admin/invoices', icon: CreditCard },
        { key: 'deliverables', label: 'Deliverables (R2)', to: '/admin/deliverables', icon: FileBox },
      ],
    },
    {
      group: 'Communication',
      items: [
        { key: 'meetings', label: 'Meetings & Calls', to: '/admin/meetings', icon: CalendarDays },
        { key: 'messages', label: 'Project Messages', to: '/admin/messages', icon: MessageSquare },
        { key: 'support', label: 'Support Tickets', to: '/admin/support', icon: LifeBuoy },
      ],
    },
    {
      group: 'Administration',
      items: [
        { key: 'team', label: 'Team Members', to: '/admin/team', icon: Users },
        { key: 'activity', label: 'Audit & Activity', to: '/admin/activity', icon: Activity },
        { key: 'settings', label: 'System Settings', to: '/admin/settings', icon: Settings },
      ],
    },
  ]
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => hasModuleAccess(userProfile, item.key)),
    }))
    .filter((group) => group.items.length > 0)

  const clientNav = [
    {
      group: 'Workspace',
      items: [
        { label: 'Overview', to: '/portal', icon: LayoutDashboard },
        { label: 'My Projects', to: '/portal/projects', icon: FolderKanban },
        { label: 'Contracts', to: '/portal/contracts', icon: FileText },
      ],
    },
    {
      group: 'Financials & Files',
      items: [
        { label: 'Invoices', to: '/portal/invoices', icon: CreditCard },
        { label: 'Deliverables & Docs', to: '/portal/deliverables', icon: FileBox },
      ],
    },
    {
      group: 'Interactions',
      items: [
        { label: 'Meeting Requests', to: '/portal/meetings', icon: CalendarDays },
        { label: 'Project Chat', to: '/portal/messages', icon: MessageSquare },
        { label: 'Support & Calls', to: '/portal/support', icon: LifeBuoy },
      ],
    },
  ]

  const navGroups = isStaff ? adminNav : clientNav

  return (
    <aside
      className={cn(
        'w-64 bg-white border-r border-wwi-border flex flex-col h-full select-none',
        mobile ? 'w-full max-w-xs' : 'hidden lg:flex shrink-0'
      )}
    >
      {/* Brand Header */}
      <div className="h-14 px-4 border-b border-wwi-border flex items-center justify-between">
        <a
          href="https://wwi.org.in"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:opacity-85 transition group"
          title="Work Wizards Innovations Official Website (https://wwi.org.in)"
        >
          <WwiLogo size="sm" title="WWI Clienter" subtitle="Work Wizards Innovations" />
        </a>
        {mobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1 rounded text-wwi-muted hover:text-wwi-text"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {navGroups.map((group) => (
          <div key={group.group}>
            <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
              {group.group}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/admin' || item.to === '/portal'}
                    onClick={mobile ? onCloseMobile : undefined}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 px-3 py-2 rounded text-xs transition-colors',
                        isActive
                          ? 'bg-wwi-selected text-wwi-text font-semibold'
                          : 'text-neutral-600 hover:bg-wwi-surface hover:text-wwi-text'
                      )
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0 text-neutral-500" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Footer Info */}
      <div className="p-3.5 border-t border-wwi-border bg-wwi-surface/50 text-[11px] text-wwi-muted flex items-center justify-between">
        <div className="flex items-center gap-1.5 truncate">
          <ShieldCheck className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
          <span className="truncate">
            {isStaff ? 'Enterprise Admin' : organization?.name || 'Client Portal'}
          </span>
        </div>
        <span className="text-[10px] font-mono text-neutral-400">v1.0</span>
      </div>
    </aside>
  )
}
