import { ROLES, IS_ADMIN_ROLE, IS_EXECUTIVE_ADMIN } from './firestoreSchema'

export const PORTAL_MODULES = [
  { key: 'dashboard', label: 'Executive Dashboard & Analytics', path: '/admin' },
  { key: 'clients', label: 'Client Organizations', path: '/admin/clients' },
  { key: 'projects', label: 'Projects & Updates', path: '/admin/projects' },
  { key: 'contracts', label: 'Contracts', path: '/admin/contracts' },
  { key: 'invoices', label: 'Invoices & Billing', path: '/admin/invoices' },
  { key: 'deliverables', label: 'Deliverables (R2)', path: '/admin/deliverables' },
  { key: 'meetings', label: 'Meetings & Calls', path: '/admin/meetings' },
  { key: 'messages', label: 'Project Messages', path: '/admin/messages' },
  { key: 'support', label: 'Support Tickets & Concerns', path: '/admin/support' },
  { key: 'team', label: 'Team Management', path: '/admin/team' },
  { key: 'activity', label: 'Audit & Activity', path: '/admin/activity' },
  { key: 'settings', label: 'System Settings', path: '/admin/settings' },
]

export const DEFAULT_TEAM_MEMBER_ACCESS = [
  'dashboard',
  'clients',
  'projects',
  'deliverables',
  'meetings',
  'messages',
  'support',
]

export const DEFAULT_ADMIN_ACCESS = PORTAL_MODULES.map((m) => m.key)

export function getEffectivePortalAccess(userProfile) {
  if (!userProfile) return []
  const role = userProfile.role
  if (role === ROLES.SUPER_ADMIN) {
    return DEFAULT_ADMIN_ACCESS
  }
  if (Array.isArray(userProfile.portalAccess) && userProfile.portalAccess.length > 0) {
    return userProfile.portalAccess
  }
  if (role === ROLES.ADMIN) {
    return DEFAULT_ADMIN_ACCESS
  }
  if (role === ROLES.TEAM_MEMBER) {
    return DEFAULT_TEAM_MEMBER_ACCESS
  }
  return []
}

export function hasModuleAccess(userProfile, moduleKey) {
  if (!userProfile || !moduleKey) return false
  if (userProfile.role === ROLES.SUPER_ADMIN) return true
  return getEffectivePortalAccess(userProfile).includes(moduleKey)
}

export function getFirstPermittedAdminPath(userProfile) {
  const access = getEffectivePortalAccess(userProfile)
  const firstMod = PORTAL_MODULES.find((m) => access.includes(m.key))
  return firstMod ? firstMod.path : '/admin'
}

export function getStaffIdentifiers(userProfile) {
  if (!userProfile) return []
  return [
    userProfile.id,
    userProfile.uid,
    userProfile.email,
    userProfile.username,
    userProfile.name,
    userProfile.displayName,
  ]
    .filter(Boolean)
    .map((v) => String(v).toLowerCase().trim())
}

export function isMemberAssignedToOrg(org, userProfile) {
  if (!org || !userProfile) return false
  if (IS_EXECUTIVE_ADMIN(userProfile.role)) return true

  const ids = getStaffIdentifiers(userProfile)
  if (Array.isArray(org.assignedMemberIds)) {
    const assignedLower = org.assignedMemberIds.map((x) => String(x).toLowerCase().trim())
    if (assignedLower.some((id) => ids.includes(id))) return true
  }
  if (Array.isArray(org.assignedTeam)) {
    for (const entry of org.assignedTeam) {
      if (typeof entry === 'string') {
        const lower = entry.toLowerCase()
        if (ids.some((id) => id.length > 2 && lower.includes(id))) return true
      } else if (entry && typeof entry === 'object') {
        const entryVals = [entry.uid, entry.id, entry.email, entry.username, entry.name]
          .filter(Boolean)
          .map((v) => String(v).toLowerCase().trim())
        if (entryVals.some((v) => ids.includes(v))) return true
      }
    }
  }
  return false
}

export function isMemberAssignedToProject(project, orgMap, userProfile) {
  if (!project || !userProfile) return false
  if (IS_EXECUTIVE_ADMIN(userProfile.role)) return true

  const ids = getStaffIdentifiers(userProfile)
  if (project.projectOwnerId && ids.includes(String(project.projectOwnerId).toLowerCase().trim())) {
    return true
  }
  if (project.projectOwner) {
    const ownerLower = String(project.projectOwner).toLowerCase().trim()
    if (ids.some((id) => id.length > 2 && ownerLower.includes(id))) return true
  }
  if (Array.isArray(project.authorizedMemberIds)) {
    const memIds = project.authorizedMemberIds.map((x) => String(x).toLowerCase().trim())
    if (memIds.some((id) => ids.includes(id))) return true
  }
  if (Array.isArray(project.authorizedTeam)) {
    for (const entry of project.authorizedTeam) {
      const lower = String(typeof entry === 'string' ? entry : entry?.name || entry?.email || '').toLowerCase()
      if (ids.some((id) => id.length > 2 && lower.includes(id))) return true
    }
  }
  const org = project.organizationId ? orgMap?.[project.organizationId] : null
  if (org && isMemberAssignedToOrg(org, userProfile)) {
    return true
  }
  return false
}

export function isMemberAssignedToTicket(ticket, orgMap, userProfile) {
  if (!ticket || !userProfile) return false
  if (IS_EXECUTIVE_ADMIN(userProfile.role)) return true

  const ids = getStaffIdentifiers(userProfile)
  if (ticket.assignedToUid && ids.includes(String(ticket.assignedToUid).toLowerCase().trim())) {
    return true
  }
  if (ticket.assignedToEmail && ids.includes(String(ticket.assignedToEmail).toLowerCase().trim())) {
    return true
  }
  if (ticket.assignedTo) {
    const assignedLower = String(ticket.assignedTo).toLowerCase().trim()
    if (ids.some((id) => id.length > 2 && assignedLower.includes(id))) return true
  }
  const org = ticket.organizationId ? orgMap?.[ticket.organizationId] : null
  if (org && isMemberAssignedToOrg(org, userProfile)) {
    return true
  }
  return false
}

export function isStaffRole(role) {
  return IS_ADMIN_ROLE(role)
}

export function canEditProjectDetails(project, orgMap, userProfile) {
  if (!project || !userProfile) return false
  if (IS_EXECUTIVE_ADMIN(userProfile.role)) return true
  if (!hasModuleAccess(userProfile, 'projects')) return false

  const ids = getStaffIdentifiers(userProfile)
  if (Array.isArray(project.editAccessMemberIds)) {
    const editIds = project.editAccessMemberIds.map((x) => String(x).toLowerCase().trim())
    return editIds.some((id) => ids.includes(id))
  }

  return isMemberAssignedToProject(project, orgMap, userProfile)
}

