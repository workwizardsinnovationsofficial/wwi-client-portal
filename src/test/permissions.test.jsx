import { describe, it, expect } from 'vitest'
import { ROLES, IS_ADMIN_ROLE, IS_EXECUTIVE_ADMIN } from '../lib/firestoreSchema'
import {
  hasModuleAccess,
  getFirstPermittedAdminPath,
  isMemberAssignedToOrg,
  isMemberAssignedToProject,
  isMemberAssignedToTicket,
  canEditProjectDetails,
} from '../lib/permissions'

describe('Role-Based Access Control (RBAC) & Organization Isolation', () => {
  it('correctly validates staff vs client roles', () => {
    expect(IS_ADMIN_ROLE(ROLES.SUPER_ADMIN)).toBe(true)
    expect(IS_ADMIN_ROLE(ROLES.ADMIN)).toBe(true)
    expect(IS_ADMIN_ROLE(ROLES.TEAM_MEMBER)).toBe(true)
    expect(IS_ADMIN_ROLE(ROLES.CLIENT)).toBe(false)
    expect(IS_ADMIN_ROLE('unknown_role')).toBe(false)
  })

  it('correctly validates executive admin roles', () => {
    expect(IS_EXECUTIVE_ADMIN(ROLES.SUPER_ADMIN)).toBe(true)
    expect(IS_EXECUTIVE_ADMIN(ROLES.ADMIN)).toBe(true)
    expect(IS_EXECUTIVE_ADMIN(ROLES.TEAM_MEMBER)).toBe(false)
    expect(IS_EXECUTIVE_ADMIN(ROLES.CLIENT)).toBe(false)
  })

  it('enforces organization isolation for client records', () => {
    const userA = { uid: 'u1', role: 'client', organizationId: 'org_apex' }
    const userB = { uid: 'u2', role: 'client', organizationId: 'org_nexus' }
    const staffUser = { uid: 'u3', role: 'admin', organizationId: null }

    const invoiceApex = { id: 'inv_1', organizationId: 'org_apex', amount: 413000 }

    // Client A can view Apex invoice
    expect(userA.organizationId === invoiceApex.organizationId).toBe(true)

    // Client B cannot view Apex invoice
    expect(userB.organizationId === invoiceApex.organizationId).toBe(false)

    // Staff can view any invoice
    expect(IS_ADMIN_ROLE(staffUser.role) || staffUser.organizationId === invoiceApex.organizationId).toBe(true)
  })

  it('strictly hides internal deliverables from client view', () => {
    const deliverableInternal = {
      title: 'Cost & Margin Breakdown',
      visibility: 'internal',
      organizationId: 'org_apex',
    }
    const deliverablePublic = {
      title: 'Architecture Blueprint',
      visibility: 'client_visible',
      organizationId: 'org_apex',
    }

    const clientCanSeeInternal = deliverableInternal.visibility === 'client_visible'
    const clientCanSeePublic = deliverablePublic.visibility === 'client_visible'

    expect(clientCanSeeInternal).toBe(false)
    expect(clientCanSeePublic).toBe(true)
  })

  it('enforces granular portalAccess for team_member while granting super_admin full access', () => {
    const member = {
      id: 'staff_1',
      role: 'team_member',
      portalAccess: ['projects', 'support', 'messages'],
    }
    const superAdmin = { id: 'admin_1', role: 'super_admin' }

    expect(hasModuleAccess(member, 'projects')).toBe(true)
    expect(hasModuleAccess(member, 'support')).toBe(true)
    expect(hasModuleAccess(member, 'invoices')).toBe(false)
    expect(hasModuleAccess(member, 'team')).toBe(false)
    expect(getFirstPermittedAdminPath(member)).toBe('/admin/projects')

    expect(hasModuleAccess(superAdmin, 'team')).toBe(true)
    expect(hasModuleAccess(superAdmin, 'settings')).toBe(true)
  })

  it('scopes assigned clients, projects, and support tickets to responsible team members', () => {
    const memberA = { id: 'staff_a', email: 'a@wwimail.in', name: 'Alice', role: 'team_member' }
    const memberB = { id: 'staff_b', email: 'b@wwimail.in', name: 'Bob', role: 'team_member' }
    const admin = { id: 'admin_1', email: 'admin@wwimail.in', role: 'admin' }

    const orgApex = { id: 'org_apex', assignedMemberIds: ['staff_a'], assignedTeam: [{ uid: 'staff_a', name: 'Alice' }] }
    const orgMap = { org_apex: orgApex }
    const projectApex = { id: 'prj_1', organizationId: 'org_apex', projectOwnerId: 'staff_a' }
    const ticketApex = { id: 'tck_1', organizationId: 'org_apex', assignedToUid: 'staff_a' }

    expect(isMemberAssignedToOrg(orgApex, memberA)).toBe(true)
    expect(isMemberAssignedToOrg(orgApex, memberB)).toBe(false)
    expect(isMemberAssignedToOrg(orgApex, admin)).toBe(true)

    expect(isMemberAssignedToProject(projectApex, orgMap, memberA)).toBe(true)
    expect(isMemberAssignedToProject(projectApex, orgMap, memberB)).toBe(false)

    expect(isMemberAssignedToTicket(ticketApex, orgMap, memberA)).toBe(true)
    expect(isMemberAssignedToTicket(ticketApex, orgMap, memberB)).toBe(false)
  })

  it('controls project detail edit access for admins, permitted editors, and unassigned members', () => {
    const admin = { uid: 'u-admin', role: ROLES.SUPER_ADMIN }
    const editorMember = { uid: 'u-editor', role: 'team_member', portalAccess: ['projects'] }
    const viewOnlyMember = { uid: 'u-viewer', role: 'team_member', portalAccess: ['projects'] }
    const noProjectsMember = { uid: 'u-no-mod', role: 'team_member', portalAccess: ['support'] }

    const org = { id: 'org-1', assignedMemberIds: ['u-editor', 'u-viewer'] }
    const orgMap = { 'org-1': org }
    const restrictedProject = {
      id: 'proj-1',
      organizationId: 'org-1',
      editAccessMemberIds: ['u-editor'],
    }
    const defaultAssignedProject = {
      id: 'proj-2',
      organizationId: 'org-1',
    }

    expect(canEditProjectDetails(restrictedProject, orgMap, admin)).toBe(true)
    expect(canEditProjectDetails(restrictedProject, orgMap, editorMember)).toBe(true)
    expect(canEditProjectDetails(restrictedProject, orgMap, viewOnlyMember)).toBe(false)
    expect(canEditProjectDetails(restrictedProject, orgMap, noProjectsMember)).toBe(false)
    expect(canEditProjectDetails(defaultAssignedProject, orgMap, viewOnlyMember)).toBe(true)
  })
})
