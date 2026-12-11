import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  collection,
  onSnapshot,
  doc,
  updateDoc,
  setDoc,
  deleteDoc,
  addDoc,
} from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { PageHeader } from '../../components/common/PageHeader'
import { Card } from '../../components/common/Card'
import { Button } from '../../components/common/Button'
import { Input } from '../../components/common/Input'
import { Select } from '../../components/common/Select'
import { Table } from '../../components/common/Table'
import { Badge } from '../../components/common/Badge'
import { Modal } from '../../components/common/Modal'
import { TableSkeleton } from '../../components/common/LoadingSkeleton'
import { useToast } from '../../context/ToastContext'
import { useAuth } from '../../context/AuthContext'
import {
  PORTAL_MODULES,
  DEFAULT_TEAM_MEMBER_ACCESS,
  DEFAULT_ADMIN_ACCESS,
  getEffectivePortalAccess,
  getFirstPermittedAdminPath,
  isMemberAssignedToOrg,
} from '../../lib/permissions'
import {
  Plus,
  UserX,
  UserCheck,
  Key,
  Copy,
  Check,
  Eye,
  EyeOff,
  Edit3,
  Trash2,
  ShieldCheck,
  LogIn,
  Lock,
  Save,
} from 'lucide-react'

function generatePassword(prefix = 'WwiStaff') {
  const rand = Math.random().toString(36).slice(-5).toUpperCase()
  return `${prefix}@${rand}9`
}

export function TeamManagement() {
  const { user, userProfile, isSuperAdmin, isExecutive, impersonateMember } = useAuth()
  const { showSuccess, showError } = useToast()
  const navigate = useNavigate()

  const [teamMembers, setTeamMembers] = useState([])
  const [organizations, setOrganizations] = useState([])
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)

  // Universal Admin Password state (stored in systemSettings/auth)
  const [universalPassword, setUniversalPassword] = useState('wwiPVTLTD@9326')
  const [showUniversalPass, setShowUniversalPass] = useState(false)
  const [savingUniversal, setSavingUniversal] = useState(false)

  // Add Member Modal
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [newMember, setNewMember] = useState({
    name: '',
    username: '',
    email: '',
    role: 'team_member',
    designation: 'Software Engineer',
    password: '',
    portalAccess: [...DEFAULT_TEAM_MEMBER_ACCESS],
    assignedOrgIds: [],
  })
  const [createdCredentials, setCreatedCredentials] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  // Edit Member Modal
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [memberToEdit, setMemberToEdit] = useState(null)
  const [editForm, setEditForm] = useState({
    name: '',
    username: '',
    role: 'team_member',
    designation: '',
    portalAccess: [],
    assignedOrgIds: [],
  })
  const [savingEdit, setSavingEdit] = useState(false)

  // Reset Password Modal
  const [resetModalOpen, setResetModalOpen] = useState(false)
  const [memberToReset, setMemberToReset] = useState(null)
  const [newPasswordValue, setNewPasswordValue] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)

  // Visibility & Copy helpers
  const [visiblePasswords, setVisiblePasswords] = useState({})
  const [copiedField, setCopiedField] = useState(null)

  const togglePasswordVisibility = (id) => {
    setVisiblePasswords((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const handleCopyText = (text, key) => {
    if (!text) return
    navigator.clipboard.writeText(text)
    setCopiedField(key)
    setTimeout(() => setCopiedField(null), 2000)
  }

  useEffect(() => {
    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        const list = []
        snap.forEach((d) => {
          const u = d.data()
          if (['super_admin', 'admin', 'team_member'].includes(u.role) || u.isStaff === true) {
            list.push({ id: d.id, ...u })
          }
        })
        const roleRank = { super_admin: 0, admin: 1, team_member: 2 }
        list.sort((a, b) => {
          const rDiff = (roleRank[a.role] ?? 9) - (roleRank[b.role] ?? 9)
          if (rDiff !== 0) return rDiff
          return (a.displayName || a.name || a.email || '').localeCompare(b.displayName || b.name || b.email || '')
        })
        setTeamMembers(list)
        setLoading(false)
      },
      (err) => {
        showError(err.message || 'Failed to load team members')
        setLoading(false)
      }
    )

    const unsubOrgs = onSnapshot(collection(db, 'organizations'), (snap) => {
      const list = []
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }))
      list.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
      setOrganizations(list)
    })

    const unsubProjects = onSnapshot(collection(db, 'projects'), (snap) => {
      const list = []
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }))
      setProjects(list)
    })

    const unsubSysAuth = onSnapshot(doc(db, 'systemSettings', 'auth'), (snap) => {
      if (snap.exists() && snap.data()?.universalPassword) {
        setUniversalPassword(snap.data().universalPassword)
      }
    })

    return () => {
      unsubUsers()
      unsubOrgs()
      unsubProjects()
      unsubSysAuth()
    }
  }, [])

  const canManageMember = (member) => {
    if (!isExecutive) return false
    if (member.role === 'super_admin' && !isSuperAdmin) return false
    return true
  }

  const syncOrgAssignmentsForMember = async (memberObj, selectedOrgIds) => {
    const selectedSet = new Set(selectedOrgIds || [])
    const memberSummary = {
      uid: memberObj.id,
      name: memberObj.name,
      email: memberObj.email,
      designation: memberObj.designation,
    }

    await Promise.all(
      organizations.map(async (org) => {
        const currentIds = Array.isArray(org.assignedMemberIds) ? [...org.assignedMemberIds] : []
        const currentTeam = Array.isArray(org.assignedTeam) ? [...org.assignedTeam] : []
        const wasAssigned = currentIds.includes(memberObj.id)
        const shouldAssign = selectedSet.has(org.id)

        if (!wasAssigned && !shouldAssign) return

        let nextIds = currentIds.filter((id) => id !== memberObj.id)
        let nextTeam = currentTeam.filter((item) => {
          if (typeof item === 'string') return !item.toLowerCase().includes((memberObj.name || '').toLowerCase())
          return item?.uid !== memberObj.id && item?.email !== memberObj.email
        })

        if (shouldAssign) {
          nextIds.push(memberObj.id)
          nextTeam.push(memberSummary)
        }

        await updateDoc(doc(db, 'organizations', org.id), {
          assignedMemberIds: nextIds,
          assignedTeam: nextTeam,
          updatedAt: new Date().toISOString(),
        })
      })
    )
  }

  const handleSaveUniversalPassword = async (e) => {
    e.preventDefault()
    if (!isSuperAdmin && !isExecutive) return
    if (!universalPassword.trim()) {
      showError('Universal password cannot be empty.')
      return
    }
    setSavingUniversal(true)
    try {
      await setDoc(
        doc(db, 'systemSettings', 'auth'),
        {
          universalPassword: universalPassword.trim(),
          updatedBy: userProfile?.email || user?.email || 'wwi-admin-9326@wwi.org.in',
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      )
      showSuccess('Universal Admin Access Password updated. You can use it to sign into any staff account.')
    } catch (err) {
      showError(err.message || 'Failed to save universal password')
    } finally {
      setSavingUniversal(false)
    }
  }

  const handleAddTeamMember = async (e) => {
    e.preventDefault()
    if (!isExecutive) {
      showError('Only Administrators or Super Admins can provision staff accounts.')
      return
    }
    setSubmitting(true)

    const cleanEmail = (newMember.email || '').trim().toLowerCase()
    const autoUser = cleanEmail.split('@')[0] || newMember.name.toLowerCase().replace(/[^a-z0-9_-]/g, '_')
    const finalUsername = (newMember.username || autoUser).trim().toLowerCase()
    const finalPassword = (newMember.password || '').trim() || generatePassword()
    const finalName = newMember.name.trim()
    const finalDesignation = newMember.designation.trim() || 'Team Member'
    const finalRole = newMember.role === 'super_admin' && !isSuperAdmin ? 'admin' : newMember.role
    const finalAccess =
      finalRole === 'super_admin'
        ? DEFAULT_ADMIN_ACCESS
        : Array.isArray(newMember.portalAccess) && newMember.portalAccess.length > 0
          ? newMember.portalAccess
          : DEFAULT_TEAM_MEMBER_ACCESS

    let provisionedUid = null

    try {
      const token = typeof user?.getIdToken === 'function' ? await user.getIdToken() : 'master_admin_session_token'
      const res = await fetch('/api/team/invite', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: finalName,
          username: finalUsername,
          email: cleanEmail,
          role: finalRole,
          designation: finalDesignation,
          portalAccess: finalAccess,
          temporaryPassword: finalPassword,
        }),
      })

      if (res.ok) {
        const data = await res.json().catch(() => ({}))
        provisionedUid = data?.user?.uid || null
      }
    } catch (apiErr) {
      console.warn('API team invite note, falling back to direct Firestore:', apiErr)
    }

    try {
      const existing = teamMembers.find(
        (m) => (m.email || '').toLowerCase() === cleanEmail || (m.username || '').toLowerCase() === finalUsername
      )
      const staffUid = provisionedUid || existing?.id || `staff_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`
      const nowIso = new Date().toISOString()

      await setDoc(
        doc(db, 'users', staffUid),
        {
          name: finalName,
          displayName: finalName,
          username: finalUsername,
          email: cleanEmail,
          role: finalRole,
          designation: finalDesignation,
          title: finalDesignation,
          portalAccess: finalAccess,
          isStaff: true,
          organizationId: null,
          isSuspended: false,
          password: finalPassword,
          temporaryPassword: finalPassword,
          invitedBy: userProfile?.email || user?.email || 'wwi-admin-9326',
          createdAt: existing?.createdAt || nowIso,
          updatedAt: nowIso,
        },
        { merge: true }
      )

      if (newMember.assignedOrgIds.length > 0) {
        await syncOrgAssignmentsForMember(
          { id: staffUid, name: finalName, email: cleanEmail, designation: finalDesignation },
          newMember.assignedOrgIds
        )
      }

      try {
        await addDoc(collection(db, 'activityLogs'), {
          actorUid: user?.uid || 'wwi-admin-9326',
          actorEmail: userProfile?.email || user?.email || 'wwi-admin-9326@wwi.org.in',
          actorRole: userProfile?.role || 'super_admin',
          action: 'PROVISION_TEAM_MEMBER',
          entityType: 'user',
          entityId: staffUid,
          metadata: { email: cleanEmail, username: finalUsername, role: finalRole, designation: finalDesignation },
          timestamp: nowIso,
        })
      } catch {
        // non-blocking
      }

      showSuccess(`Staff account & access provisioned for ${finalName}`)
      setCreatedCredentials({
        name: finalName,
        username: finalUsername,
        email: cleanEmail,
        role: finalRole,
        designation: finalDesignation,
        password: finalPassword,
      })
      setNewMember({
        name: '',
        username: '',
        email: '',
        role: 'team_member',
        designation: 'Software Engineer',
        password: '',
        portalAccess: [...DEFAULT_TEAM_MEMBER_ACCESS],
        assignedOrgIds: [],
      })
    } catch (err) {
      showError(err.message || 'Failed to add team member')
    } finally {
      setSubmitting(false)
    }
  }

  const handleOpenEdit = (member) => {
    const assignedOrgIds = organizations.filter((o) => isMemberAssignedToOrg(o, member)).map((o) => o.id)
    setMemberToEdit(member)
    setEditForm({
      name: member.displayName || member.name || '',
      username: member.username || member.email?.split('@')[0] || '',
      role: member.role || 'team_member',
      designation: member.designation || member.title || '',
      portalAccess: getEffectivePortalAccess(member),
      assignedOrgIds,
    })
    setEditModalOpen(true)
  }

  const handleSaveEditMember = async (e) => {
    e.preventDefault()
    if (!memberToEdit) return
    setSavingEdit(true)

    try {
      const finalRole = editForm.role === 'super_admin' && !isSuperAdmin ? memberToEdit.role : editForm.role
      const finalName = editForm.name.trim()
      const finalDesignation = editForm.designation.trim() || 'Team Member'
      const finalAccess =
        finalRole === 'super_admin'
          ? DEFAULT_ADMIN_ACCESS
          : editForm.portalAccess

      await updateDoc(doc(db, 'users', memberToEdit.id), {
        name: finalName,
        displayName: finalName,
        username: editForm.username.trim().toLowerCase(),
        role: finalRole,
        designation: finalDesignation,
        title: finalDesignation,
        portalAccess: finalAccess,
        isStaff: true,
        updatedAt: new Date().toISOString(),
      })

      await syncOrgAssignmentsForMember(
        { id: memberToEdit.id, name: finalName, email: memberToEdit.email, designation: finalDesignation },
        editForm.assignedOrgIds
      )

      showSuccess(`Updated access & assignments for ${finalName}`)
      setEditModalOpen(false)
      setMemberToEdit(null)
    } catch (err) {
      showError(err.message || 'Failed to update team member')
    } finally {
      setSavingEdit(false)
    }
  }

  const handleSaveResetPassword = async (e) => {
    e.preventDefault()
    if (!memberToReset || !newPasswordValue.trim()) return
    setSavingPassword(true)

    try {
      const pass = newPasswordValue.trim()
      await updateDoc(doc(db, 'users', memberToReset.id), {
        password: pass,
        temporaryPassword: pass,
        updatedAt: new Date().toISOString(),
      })

      showSuccess(`Login password updated for ${memberToReset.displayName || memberToReset.email}`)
      setResetModalOpen(false)
      setMemberToReset(null)
      setNewPasswordValue('')
    } catch (err) {
      showError(err.message || 'Failed to update password')
    } finally {
      setSavingPassword(false)
    }
  }

  const handleToggleSuspend = async (member) => {
    if (!canManageMember(member)) {
      showError('Insufficient privileges to change status for this user.')
      return
    }
    const newSuspended = !member.isSuspended
    try {
      await updateDoc(doc(db, 'users', member.id), {
        isSuspended: newSuspended,
        updatedAt: new Date().toISOString(),
      })
      showSuccess(`User access ${newSuspended ? 'suspended' : 'restored'}.`)
    } catch (err) {
      showError(err.message)
    }
  }

  const handleRemoveMember = async (member) => {
    if (!isSuperAdmin || member.id === user?.uid) return
    if (!window.confirm(`Remove staff member "${member.displayName || member.email}" from WWI portal?`)) return
    try {
      await deleteDoc(doc(db, 'users', member.id))
      showSuccess('Team member removed.')
    } catch (err) {
      showError(err.message || 'Failed to remove team member')
    }
  }

  const handleAccessAccount = async (member) => {
    if (!isExecutive) return
    await impersonateMember(member)
    showSuccess(`Switched into ${member.displayName || member.name}'s account.`)
    navigate(getFirstPermittedAdminPath(member))
  }

  const toggleModuleInForm = (formSetter, key) => {
    formSetter((prev) => {
      const exists = prev.portalAccess.includes(key)
      const next = exists ? prev.portalAccess.filter((k) => k !== key) : [...prev.portalAccess, key]
      return { ...prev, portalAccess: next }
    })
  }

  const toggleOrgInForm = (formSetter, orgId) => {
    formSetter((prev) => {
      const exists = prev.assignedOrgIds.includes(orgId)
      const next = exists ? prev.assignedOrgIds.filter((id) => id !== orgId) : [...prev.assignedOrgIds, orgId]
      return { ...prev, assignedOrgIds: next }
    })
  }

  const adminCount = teamMembers.filter((m) => m.role === 'super_admin' || m.role === 'admin').length
  const activeCount = teamMembers.filter((m) => !m.isSuspended).length
  const portalOrigin = import.meta.env.VITE_APP_BASE_URL || (typeof window !== 'undefined' ? window.location.origin : 'https://wwimail.in')

  const columns = [
    {
      header: 'Team Member & Designation',
      render: (m) => {
        const assignedClients = organizations.filter((o) => isMemberAssignedToOrg(o, m))
        const accessCount = getEffectivePortalAccess(m).length
        return (
          <div>
            <div className="font-semibold text-wwi-text flex items-center gap-1.5">
              <span>{m.displayName || m.name || m.email}</span>
              {(m.id === user?.uid || m.email === user?.email) && (
                <Badge variant="neutral" size="xs">You</Badge>
              )}
            </div>
            <div className="text-[11px] text-wwi-muted">{m.email}</div>
            <div className="text-[11px] font-medium text-neutral-700 mt-0.5">
              {m.designation || m.title || 'Technical Specialist'}
            </div>
            <div className="text-[10px] text-neutral-500 mt-0.5 flex items-center gap-2">
              <span>{assignedClients.length} client{assignedClients.length !== 1 ? 's' : ''} assigned</span>
              <span>•</span>
              <span>{accessCount} portal module{accessCount !== 1 ? 's' : ''}</span>
            </div>
          </div>
        )
      },
    },
    {
      header: 'Username',
      render: (m) => {
        const uname = m.username || m.email?.split('@')[0] || '—'
        return (
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-xs font-semibold text-wwi-dark">{uname}</span>
            <button
              type="button"
              onClick={() => handleCopyText(uname, `uname_${m.id}`)}
              className="text-neutral-400 hover:text-black p-0.5 rounded"
              title="Copy Username"
            >
              {copiedField === `uname_${m.id}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
            </button>
          </div>
        )
      },
    },
    {
      header: 'Role',
      render: (m) => {
        let variant = 'neutral'
        if (m.role === 'super_admin') variant = 'dark'
        if (m.role === 'admin') variant = 'info'
        return <Badge variant={variant} size="xs">{m.role?.replace('_', ' ').toUpperCase()}</Badge>
      },
    },
    {
      header: 'Password',
      render: (m) => {
        if (!isExecutive) {
          return <span className="text-xs text-wwi-muted">Restricted</span>
        }
        const pass = m.password || m.temporaryPassword || '—'
        const isVisible = visiblePasswords[m.id]
        return (
          <div className="flex items-center gap-1.5 font-mono text-xs">
            <span className="bg-neutral-50 px-2 py-0.5 rounded border border-neutral-200 text-wwi-text">
              {pass === '—' ? 'Auth Only' : isVisible ? pass : '••••••••'}
            </span>
            {pass !== '—' && (
              <>
                <button
                  type="button"
                  onClick={() => togglePasswordVisibility(m.id)}
                  className="text-neutral-500 hover:text-black p-0.5"
                  title={isVisible ? 'Hide password' : 'Show password'}
                >
                  {isVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyText(pass, `pass_${m.id}`)}
                  className="text-neutral-500 hover:text-black p-0.5"
                  title="Copy password"
                >
                  {copiedField === `pass_${m.id}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </>
            )}
          </div>
        )
      },
    },
    {
      header: 'Status',
      render: (m) => (
        <Badge variant={m.isSuspended ? 'danger' : 'success'} size="xs">
          {m.isSuspended ? 'Suspended' : 'Active'}
        </Badge>
      ),
    },
    {
      header: 'Actions',
      cellClassName: 'text-right',
      render: (m) => {
        const isSelf = m.id === user?.uid || (m.email && user?.email && m.email.toLowerCase() === user.email.toLowerCase())
        const editable = canManageMember(m)
        return (
          <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
            {isExecutive && !isSelf && !m.isSuspended && (
              <Button
                variant="outline"
                size="xs"
                icon={LogIn}
                onClick={() => handleAccessAccount(m)}
                title="Access this team member's workspace"
              >
                Access
              </Button>
            )}
            {editable && (
              <>
                <Button variant="secondary" size="xs" icon={Edit3} onClick={() => handleOpenEdit(m)}>
                  Edit
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  icon={Key}
                  onClick={() => {
                    setMemberToReset(m)
                    setNewPasswordValue(m.password || m.temporaryPassword || '')
                    setResetModalOpen(true)
                  }}
                >
                  Pass
                </Button>
                {!isSelf && (
                  <Button
                    variant={m.isSuspended ? 'outline' : 'ghost'}
                    size="xs"
                    icon={m.isSuspended ? UserCheck : UserX}
                    onClick={() => handleToggleSuspend(m)}
                  >
                    {m.isSuspended ? 'Activate' : 'Suspend'}
                  </Button>
                )}
                {isSuperAdmin && !isSelf && (
                  <Button
                    variant="dangerOutline"
                    size="xs"
                    icon={Trash2}
                    onClick={() => handleRemoveMember(m)}
                    title="Remove staff member"
                  />
                )}
              </>
            )}
          </div>
        )
      },
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Internal Team & Admin Management"
        description="Assign team usernames, passwords, designations, portal module access, and client responsibilities."
        actions={
          isExecutive && (
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={() => {
                setCreatedCredentials(null)
                setAddModalOpen(true)
              }}
            >
              Add Team / Admin
            </Button>
          )
        }
      />

      {/* Overview & Universal Admin Password */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <span className="text-xs font-medium text-wwi-muted">Team & Admin Roster</span>
          <div className="mt-2 text-2xl font-bold text-wwi-text">{teamMembers.length}</div>
          <span className="text-[11px] text-neutral-500 mt-1 block">
            {activeCount} active • {adminCount} admins • {teamMembers.length - adminCount} members
          </span>
        </Card>

        <Card>
          <span className="text-xs font-medium text-wwi-muted">Staff Portal Sign-In URL</span>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-semibold text-wwi-text truncate">
              {portalOrigin}/login
            </span>
            <Button
              variant="outline"
              size="xs"
              icon={copiedField === 'login_url' ? Check : Copy}
              onClick={() => handleCopyText(`${portalOrigin}/login`, 'login_url')}
            >
              {copiedField === 'login_url' ? 'Copied' : 'Copy'}
            </Button>
          </div>
          <span className="text-[11px] text-neutral-500 mt-1 block">
            Email/Username + Password login only
          </span>
        </Card>

        {isExecutive && (
          <Card>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-wwi-text flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-neutral-500" />
                Universal Admin Access Password
              </span>
            </div>
            <form onSubmit={handleSaveUniversalPassword} className="mt-2 flex items-center gap-1.5">
              <div className="relative flex-1">
                <input
                  type={showUniversalPass ? 'text' : 'password'}
                  value={universalPassword}
                  onChange={(e) => setUniversalPassword(e.target.value)}
                  className="w-full bg-neutral-50 border border-wwi-border rounded px-2.5 py-1 text-xs font-mono text-wwi-text pr-7"
                />
                <button
                  type="button"
                  onClick={() => setShowUniversalPass(!showUniversalPass)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-black"
                >
                  {showUniversalPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <Button type="submit" variant="primary" size="xs" icon={Save} loading={savingUniversal}>
                Save
              </Button>
            </form>
            <span className="text-[10px] text-neutral-500 mt-1 block">
              Works on /login with any staff email/username to access their account.
            </span>
          </Card>
        )}
      </div>

      <Card noPadding>
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={4} cols={6} />
          </div>
        ) : (
          <Table
            columns={columns}
            data={teamMembers}
            emptyMessage="No internal staff members configured. Click 'Add Team / Admin' to provision your first team login."
          />
        )}
      </Card>

      {/* Add Staff / Admin Modal */}
      <Modal
        isOpen={addModalOpen}
        onClose={() => {
          setAddModalOpen(false)
          setCreatedCredentials(null)
        }}
        title="Provision Team Member / Admin Account"
        description="Assign login credentials, designation, portal permissions, and responsible client accounts."
        maxWidth="max-w-2xl"
      >
        {createdCredentials ? (
          <div className="space-y-4">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-xs space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 font-bold">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Staff Login Created & Ready</span>
              </div>
              <p className="text-emerald-700 leading-relaxed">
                <strong>{createdCredentials.name}</strong> ({createdCredentials.designation}) can sign in at{' '}
                <span className="font-mono underline">{portalOrigin}/login</span>:
              </p>

              <div className="bg-white border border-emerald-200 rounded-md p-3 space-y-2 font-mono text-[12px]">
                <div className="flex items-center justify-between py-1 border-b border-neutral-100">
                  <span className="text-wwi-muted font-sans text-xs">Username:</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-wwi-dark">{createdCredentials.username}</span>
                    <button type="button" onClick={() => handleCopyText(createdCredentials.username, 'new_u')} className="text-neutral-500 hover:text-black">
                      {copiedField === 'new_u' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-neutral-100">
                  <span className="text-wwi-muted font-sans text-xs">Email:</span>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-wwi-text">{createdCredentials.email}</span>
                    <button type="button" onClick={() => handleCopyText(createdCredentials.email, 'new_e')} className="text-neutral-500 hover:text-black">
                      {copiedField === 'new_e' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-wwi-muted font-sans text-xs">Password:</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">{createdCredentials.password}</span>
                    <button type="button" onClick={() => handleCopyText(createdCredentials.password, 'new_p')} className="text-neutral-500 hover:text-black">
                      {copiedField === 'new_p' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                size="sm"
                icon={copiedField === 'new_all' ? Check : Copy}
                onClick={() => {
                  const text = `WWI Portal Access:\nLogin URL: ${portalOrigin}/login\nUsername: ${createdCredentials.username}\nEmail: ${createdCredentials.email}\nPassword: ${createdCredentials.password}\nDesignation: ${createdCredentials.designation}`
                  handleCopyText(text, 'new_all')
                }}
              >
                {copiedField === 'new_all' ? 'Copied All' : 'Copy Credentials'}
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  setAddModalOpen(false)
                  setCreatedCredentials(null)
                }}
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleAddTeamMember} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Full Name"
                required
                placeholder="e.g. Priya Nair"
                value={newMember.name}
                onChange={(e) => {
                  const nameVal = e.target.value
                  const autoUser = nameVal.toLowerCase().replace(/[^a-z0-9._-]/g, '.')
                  setNewMember((prev) => ({
                    ...prev,
                    name: nameVal,
                    username: prev.username ? prev.username : autoUser,
                  }))
                }}
              />
              <Input
                label="Designation"
                required
                placeholder="e.g. Senior Solutions Architect"
                value={newMember.designation}
                onChange={(e) => setNewMember({ ...newMember, designation: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Login Username"
                required
                placeholder="e.g. priya.nair"
                value={newMember.username}
                onChange={(e) => setNewMember({ ...newMember, username: e.target.value })}
              />

              <Input
                label="Official Email"
                type="email"
                required
                placeholder="priya@wwimail.in"
                value={newMember.email}
                onChange={(e) => {
                  const emailVal = e.target.value
                  const emailUser = emailVal.split('@')[0]
                  setNewMember((prev) => ({
                    ...prev,
                    email: emailVal,
                    username: prev.username ? prev.username : emailUser,
                  }))
                }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="System Role"
                value={newMember.role}
                onChange={(e) => {
                  const nextRole = e.target.value
                  setNewMember((prev) => ({
                    ...prev,
                    role: nextRole,
                    portalAccess:
                      nextRole === 'team_member' ? [...DEFAULT_TEAM_MEMBER_ACCESS] : [...DEFAULT_ADMIN_ACCESS],
                  }))
                }}
                options={[
                  { value: 'team_member', label: 'Team Member (Scoped to Assigned Clients)' },
                  { value: 'admin', label: 'Administrator (Full Operations)' },
                  ...(isSuperAdmin ? [{ value: 'super_admin', label: 'Super Admin (Master Control)' }] : []),
                ]}
              />

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-wwi-text">Assigned Password *</label>
                  <button
                    type="button"
                    onClick={() => setNewMember({ ...newMember, password: generatePassword() })}
                    className="text-[11px] text-wwi-muted hover:text-wwi-text underline"
                  >
                    Auto-generate
                  </button>
                </div>
                <Input
                  required
                  placeholder="e.g. WwiStaff@2026"
                  value={newMember.password}
                  onChange={(e) => setNewMember({ ...newMember, password: e.target.value })}
                />
              </div>
            </div>

            {/* Portal Access Permissions */}
            <div className="border border-wwi-border rounded-lg p-3 bg-neutral-50/70 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-wwi-text">Portal Access Permissions</span>
                <button
                  type="button"
                  onClick={() => setNewMember((prev) => ({ ...prev, portalAccess: [...DEFAULT_ADMIN_ACCESS] }))}
                  className="text-[11px] text-wwi-muted hover:text-wwi-text underline"
                >
                  Select All
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {PORTAL_MODULES.map((mod) => (
                  <label key={mod.key} className="flex items-center gap-1.5 text-[11px] text-wwi-text cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newMember.role === 'super_admin' || newMember.portalAccess.includes(mod.key)}
                      disabled={newMember.role === 'super_admin'}
                      onChange={() => toggleModuleInForm(setNewMember, mod.key)}
                      className="rounded border-wwi-border"
                    />
                    <span className="truncate">{mod.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Client Organization Responsibility Assignment */}
            {organizations.length > 0 && (
              <div className="border border-wwi-border rounded-lg p-3 bg-neutral-50/70 space-y-2">
                <span className="text-xs font-semibold text-wwi-text block">
                  Assign Responsible Client Accounts (Clients, Tickets & Concerns)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-32 overflow-y-auto">
                  {organizations.map((org) => (
                    <label key={org.id} className="flex items-center gap-1.5 text-[11px] text-wwi-text cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newMember.assignedOrgIds.includes(org.id)}
                        onChange={() => toggleOrgInForm(setNewMember, org.id)}
                        className="rounded border-wwi-border"
                      />
                      <span className="truncate">{org.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-wwi-border flex items-center justify-end gap-2">
              <Button variant="secondary" onClick={() => setAddModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={submitting}>
                Create Staff Account
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Edit Role, Designation, Portal Access & Assigned Clients Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => {
          setEditModalOpen(false)
          setMemberToEdit(null)
        }}
        title={`Edit Staff Access: ${memberToEdit?.displayName || memberToEdit?.email || ''}`}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveEditMember} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Full Name"
              required
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
            />
            <Input
              label="Login Username"
              required
              value={editForm.username}
              onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="System Role"
              value={editForm.role}
              onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
              options={[
                { value: 'team_member', label: 'Team Member (Scoped to Assigned Clients)' },
                { value: 'admin', label: 'Administrator' },
                ...(isSuperAdmin ? [{ value: 'super_admin', label: 'Super Admin' }] : []),
              ]}
            />
            <Input
              label="Designation"
              value={editForm.designation}
              onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })}
            />
          </div>

          <div className="border border-wwi-border rounded-lg p-3 bg-neutral-50/70 space-y-2">
            <span className="text-xs font-semibold text-wwi-text block">Portal Access Permissions</span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PORTAL_MODULES.map((mod) => (
                <label key={mod.key} className="flex items-center gap-1.5 text-[11px] text-wwi-text cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.role === 'super_admin' || editForm.portalAccess.includes(mod.key)}
                    disabled={editForm.role === 'super_admin'}
                    onChange={() => toggleModuleInForm(setEditForm, mod.key)}
                    className="rounded border-wwi-border"
                  />
                  <span className="truncate">{mod.label}</span>
                </label>
              ))}
            </div>
          </div>

          {organizations.length > 0 && (
            <div className="border border-wwi-border rounded-lg p-3 bg-neutral-50/70 space-y-2">
              <span className="text-xs font-semibold text-wwi-text block">
                Assigned Responsible Client Accounts
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-32 overflow-y-auto">
                {organizations.map((org) => (
                  <label key={org.id} className="flex items-center gap-1.5 text-[11px] text-wwi-text cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editForm.assignedOrgIds.includes(org.id)}
                      onChange={() => toggleOrgInForm(setEditForm, org.id)}
                      className="rounded border-wwi-border"
                    />
                    <span className="truncate">{org.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-wwi-border flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingEdit}>
              Save Access & Assignments
            </Button>
          </div>
        </form>
      </Modal>

      {/* Change Password Modal */}
      <Modal
        isOpen={resetModalOpen}
        onClose={() => {
          setResetModalOpen(false)
          setMemberToReset(null)
          setNewPasswordValue('')
        }}
        title={`Update Password: ${memberToReset?.displayName || memberToReset?.email || ''}`}
        description="Assign a new login password for this staff account."
      >
        <form onSubmit={handleSaveResetPassword} className="space-y-4">
          <Input label="Staff Email" disabled value={memberToReset?.email || ''} />
          <Input
            label="New Password"
            required
            placeholder="Enter new password"
            value={newPasswordValue}
            onChange={(e) => setNewPasswordValue(e.target.value)}
          />
          <div className="pt-3 border-t border-wwi-border flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setResetModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingPassword}>
              Update Password
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
