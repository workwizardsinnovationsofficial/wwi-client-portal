import React, { useState } from 'react'
import { Outlet, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { Sidebar } from './Sidebar'
import { Navbar } from './Navbar'
import { hasModuleAccess, getFirstPermittedAdminPath } from '../../lib/permissions'

function getModuleKeyFromPath(pathname) {
  if (pathname === '/admin' || pathname === '/admin/') return 'dashboard'
  if (pathname.startsWith('/admin/clients')) return 'clients'
  if (pathname.startsWith('/admin/projects')) return 'projects'
  if (pathname.startsWith('/admin/contracts')) return 'contracts'
  if (pathname.startsWith('/admin/invoices')) return 'invoices'
  if (pathname.startsWith('/admin/deliverables')) return 'deliverables'
  if (pathname.startsWith('/admin/meetings')) return 'meetings'
  if (pathname.startsWith('/admin/messages')) return 'messages'
  if (pathname.startsWith('/admin/support')) return 'support'
  if (pathname.startsWith('/admin/team')) return 'team'
  if (pathname.startsWith('/admin/activity')) return 'activity'
  if (pathname.startsWith('/admin/settings')) return 'settings'
  return 'dashboard'
}

export function AdminLayout() {
  const { user, userProfile, loading, isStaff } = useAuth()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const location = useLocation()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded bg-wwi-dark animate-pulse" />
          <div className="text-xs text-wwi-muted">Loading WWI Clienter...</div>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (!isStaff) {
    return <Navigate to="/portal" replace />
  }

  const activeModule = getModuleKeyFromPath(location.pathname)
  if (!hasModuleAccess(userProfile, activeModule)) {
    const fallbackPath = getFirstPermittedAdminPath(userProfile)
    if (fallbackPath !== location.pathname) {
      return <Navigate to={fallbackPath} replace />
    }
    return <Navigate to="/access-denied" replace />
  }

  return (
    <div className="flex h-screen bg-white overflow-hidden text-wwi-text">
      {/* Desktop Sidebar */}
      <Sidebar />

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-neutral-900/40 backdrop-blur-[2px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10">
            <Sidebar mobile onCloseMobile={() => setMobileNavOpen(false)} />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Navbar onToggleMobileNav={() => setMobileNavOpen(!mobileNavOpen)} />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 bg-white">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
