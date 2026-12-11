import React, { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { collection, onSnapshot, query, orderBy, limit, doc, updateDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { PageHeader } from '../../components/common/PageHeader'
import { Card } from '../../components/common/Card'
import { Button } from '../../components/common/Button'
import { Badge } from '../../components/common/Badge'
import { Modal } from '../../components/common/Modal'
import { Input } from '../../components/common/Input'
import { Select } from '../../components/common/Select'
import { formatCurrencyINR, formatDateKolkata, formatRelativeTime } from '../../lib/utils'
import {
  isMemberAssignedToOrg,
  isMemberAssignedToProject,
  isMemberAssignedToTicket,
} from '../../lib/permissions'
import {
  Building2,
  FolderKanban,
  CreditCard,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  AlertCircle,
  Sliders,
  Plus,
  FileCheck,
  Eye,
  BellRing,
  ExternalLink,
  Image as ImageIcon,
  FileText,
  Users,
  LifeBuoy,
  ClipboardList,
  Key,
  Copy,
  Check,
} from 'lucide-react'
import { getDownloadPresignedUrl } from '../../lib/r2Client'
import { useToast } from '../../context/ToastContext'
import { useAuth } from '../../context/AuthContext'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts'

export function AdminDashboard() {
  const { user, userProfile, isExecutive } = useAuth()
  const { showSuccess, showError } = useToast()

  // Real-time Firestore state across all operational collections
  const [clients, setClients] = useState([])
  const [projects, setProjects] = useState([])
  const [invoices, setInvoices] = useState([])
  const [meetings, setMeetings] = useState([])
  const [tickets, setTickets] = useState([])
  const [deliverables, setDeliverables] = useState([])
  const [staffMembers, setStaffMembers] = useState([])
  const [allUsers, setAllUsers] = useState([])
  const [passwordRequests, setPasswordRequests] = useState([])
  const [projectUpdates, setProjectUpdates] = useState([])
  const [activity, setActivity] = useState([])
  const [loading, setLoading] = useState(true)

  // Password retrieval resolution modal state
  const [pwModalOpen, setPwModalOpen] = useState(false)
  const [selectedPwReq, setSelectedPwReq] = useState(null)
  const [selectedTargetUserId, setSelectedTargetUserId] = useState('')
  const [updatedPwValue, setUpdatedPwValue] = useState('')
  const [resolvingPw, setResolvingPw] = useState(false)
  const [resolvedPwSummary, setResolvedPwSummary] = useState(null)
  const [copiedPwMsg, setCopiedPwMsg] = useState(false)

  // Verify payment proof modal state
  const [verifyModalOpen, setVerifyModalOpen] = useState(false)
  const [selectedInvoiceForVerify, setSelectedInvoiceForVerify] = useState(null)
  const [rejectionReason, setRejectionReason] = useState('')
  const [rejectingMode, setRejectingMode] = useState(false)
  const [submittingPaymentVerify, setSubmittingPaymentVerify] = useState(false)

  // Update project progress modal state
  const [progressModalOpen, setProgressModalOpen] = useState(false)
  const [selectedProjectForProgress, setSelectedProjectForProgress] = useState(null)
  const [progressForm, setProgressForm] = useState({
    completionPercentage: 0,
    status: 'in_progress',
    healthStatus: 'on_track',
    nextActions: '',
    blockers: '',
  })
  const [updatingProgress, setUpdatingProgress] = useState(false)

  useEffect(() => {
    const unsubClients = onSnapshot(collection(db, 'organizations'), (snap) => {
      const list = []
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }))
      setClients(list)
    })

    const unsubProjects = onSnapshot(collection(db, 'projects'), (snap) => {
      const list = []
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }))
      setProjects(list)
    })

    const unsubInvoices = onSnapshot(collection(db, 'invoices'), (snap) => {
      const list = []
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }))
      setInvoices(list)
    })

    const unsubMeetings = onSnapshot(collection(db, 'meetings'), (snap) => {
      const list = []
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }))
      setMeetings(list)
    })

    const unsubTickets = onSnapshot(collection(db, 'supportTickets'), (snap) => {
      const list = []
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }))
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      setTickets(list)
    })

    const unsubDeliverables = onSnapshot(collection(db, 'deliverables'), (snap) => {
      const list = []
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }))
      setDeliverables(list)
    })

    const unsubStaff = onSnapshot(collection(db, 'users'), (snap) => {
      const list = []
      const everyone = []
      snap.forEach((d) => {
        const u = d.data()
        const rec = { id: d.id, ...u }
        everyone.push(rec)
        if (['super_admin', 'admin', 'team_member'].includes(u.role) || u.isStaff === true) {
          list.push(rec)
        }
      })
      setStaffMembers(list)
      setAllUsers(everyone)
    })

    const unsubPwReqs = onSnapshot(collection(db, 'passwordResetRequests'), (snap) => {
      const list = []
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }))
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      setPasswordRequests(list)
    })

    const unsubUpdates = onSnapshot(collection(db, 'projectUpdates'), (snap) => {
      const list = []
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }))
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      setProjectUpdates(list)
    })

    const actQuery = query(collection(db, 'activityLogs'), orderBy('timestamp', 'desc'), limit(12))
    const unsubActivity = onSnapshot(
      actQuery,
      (snap) => {
        const list = []
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }))
        setActivity(list)
        setLoading(false)
      },
      () => setLoading(false)
    )

    return () => {
      unsubClients()
      unsubProjects()
      unsubInvoices()
      unsubMeetings()
      unsubTickets()
      unsubDeliverables()
      unsubStaff()
      unsubPwReqs()
      unsubUpdates()
      unsubActivity()
    }
  }, [])

  const orgMap = useMemo(() => {
    const map = {}
    clients.forEach((c) => {
      map[c.id] = c
    })
    return map
  }, [clients])

  // Scope records automatically for team_member vs Executive Admin
  const scopedClients = useMemo(
    () => (isExecutive ? clients : clients.filter((c) => isMemberAssignedToOrg(c, userProfile))),
    [clients, isExecutive, userProfile]
  )
  const scopedProjects = useMemo(
    () => (isExecutive ? projects : projects.filter((p) => isMemberAssignedToProject(p, orgMap, userProfile))),
    [projects, orgMap, isExecutive, userProfile]
  )
  const scopedTickets = useMemo(
    () => (isExecutive ? tickets : tickets.filter((t) => isMemberAssignedToTicket(t, orgMap, userProfile))),
    [tickets, orgMap, isExecutive, userProfile]
  )
  const scopedMeetings = useMemo(
    () =>
      isExecutive
        ? meetings
        : meetings.filter((m) => !m.organizationId || !orgMap[m.organizationId] || isMemberAssignedToOrg(orgMap[m.organizationId], userProfile)),
    [meetings, orgMap, isExecutive, userProfile]
  )
  const scopedProjectIds = useMemo(() => new Set(scopedProjects.map((p) => p.id)), [scopedProjects])
  const scopedUpdates = useMemo(
    () => (isExecutive ? projectUpdates : projectUpdates.filter((u) => scopedProjectIds.has(u.projectId))),
    [projectUpdates, isExecutive, scopedProjectIds]
  )

  const handleOpenProgressModal = (p) => {
    setSelectedProjectForProgress(p)
    setProgressForm({
      completionPercentage: p.completionPercentage || 0,
      status: p.status || 'in_progress',
      healthStatus: p.healthStatus || 'on_track',
      nextActions: p.nextActions || '',
      blockers: p.blockers || '',
    })
    setProgressModalOpen(true)
  }

  const handleSaveProgress = async (e) => {
    e.preventDefault()
    if (!selectedProjectForProgress) return
    setUpdatingProgress(true)

    try {
      const percentage = Math.min(100, Math.max(0, Number(progressForm.completionPercentage) || 0))
      const newStatus = percentage === 100 ? 'completed' : progressForm.status

      await updateDoc(doc(db, 'projects', selectedProjectForProgress.id), {
        completionPercentage: percentage,
        status: newStatus,
        healthStatus: percentage === 100 ? 'completed' : progressForm.healthStatus,
        nextActions: progressForm.nextActions || '',
        blockers: progressForm.blockers || '',
        updatedAt: new Date().toISOString(),
      })

      showSuccess(`Progress for "${selectedProjectForProgress.name}" updated to ${percentage}%`)
      setProgressModalOpen(false)
    } catch (err) {
      console.error('Progress update error:', err)
      showError(err.message || 'Failed to update progress')
    } finally {
      setUpdatingProgress(false)
    }
  }

  const handleVerifyAndMarkPaid = async (inv) => {
    if (!inv) return
    setSubmittingPaymentVerify(true)
    try {
      const total = Number(inv.totalAmount || inv.total || 0)
      await updateDoc(doc(db, 'invoices', inv.id), {
        status: 'paid',
        amountPaid: total,
        balanceDue: 0,
        paidAt: new Date().toISOString(),
        verifiedBy: user?.email || 'admin@wwimail.in',
        verifiedByName: userProfile?.displayName || userProfile?.name || 'WWI Admin',
        paymentVerifiedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })

      showSuccess(`Payment verified! Invoice ${inv.invoiceNumber} recorded as PAID.`)
      setVerifyModalOpen(false)
      setSelectedInvoiceForVerify(null)
    } catch (err) {
      showError(err.message || 'Failed to verify payment proof')
    } finally {
      setSubmittingPaymentVerify(false)
    }
  }

  const handleRejectProof = async (inv) => {
    if (!inv) return
    if (!rejectionReason.trim()) {
      showError('Please specify a rejection reason for the client.')
      return
    }
    setSubmittingPaymentVerify(true)
    try {
      await updateDoc(doc(db, 'invoices', inv.id), {
        status: 'payment_rejected',
        paymentRejectionReason: rejectionReason.trim(),
        paymentRejectedAt: new Date().toISOString(),
        paymentRejectedBy: user?.email,
        updatedAt: new Date().toISOString(),
      })

      showSuccess(`Payment proof for ${inv.invoiceNumber} rejected.`)
      setVerifyModalOpen(false)
      setSelectedInvoiceForVerify(null)
      setRejectionReason('')
      setRejectingMode(false)
    } catch (err) {
      showError(err.message || 'Failed to reject payment proof')
    } finally {
      setSubmittingPaymentVerify(false)
    }
  }

  // Calculated overall analytics metrics
  const activeClientsCount = scopedClients.filter((c) => c.status !== 'suspended').length
  const unassignedClientsCount = scopedClients.filter(
    (c) => (!Array.isArray(c.assignedMemberIds) || c.assignedMemberIds.length === 0) && (!Array.isArray(c.assignedTeam) || c.assignedTeam.length === 0)
  ).length

  const activeProjectsCount = scopedProjects.filter((p) => p.status === 'in_progress' || p.status === 'planning').length
  const atRiskProjectsCount = scopedProjects.filter((p) => p.healthStatus === 'at_risk' || p.healthStatus === 'delayed').length
  const avgProjectCompletion =
    scopedProjects.length > 0
      ? Math.round(scopedProjects.reduce((acc, p) => acc + (Number(p.completionPercentage) || 0), 0) / scopedProjects.length)
      : 0

  const unpaidInvoices = invoices.filter((i) => ['issued', 'overdue', 'partially_paid'].includes(i.status))
  const totalOutstandingINR = unpaidInvoices.reduce(
    (sum, inv) => sum + (Number(inv.balanceDue !== undefined ? inv.balanceDue : Number(inv.totalAmount) - Number(inv.amountPaid || 0)) || 0),
    0
  )
  const totalCollectedINR = invoices.reduce((sum, inv) => sum + (Number(inv.amountPaid) || 0), 0)
  const overdueInvoices = invoices.filter((i) => i.status === 'overdue')
  const overdueTotalINR = overdueInvoices.reduce((sum, inv) => sum + (Number(inv.balanceDue || inv.totalAmount) || 0), 0)

  const upcomingMeetings = scopedMeetings.filter((m) => m.status === 'confirmed' || m.status === 'requested')
  const openTickets = scopedTickets.filter((t) => t.status !== 'resolved' && t.status !== 'closed')
  const urgentTickets = openTickets.filter((t) => t.priority === 'urgent' || t.priority === 'high')
  const openCallRequests = openTickets.filter((t) => t.isCallRequest || t.type === 'call_request')

  const handleOpenPwModal = (req) => {
    const ident = (req.accountIdentifier || '').toLowerCase().trim()
    const nameLower = (req.requesterName || '').toLowerCase().trim()
    const contactLower = (req.contactDetails || '').toLowerCase().trim()
    const matched = allUsers.find((u) => {
      const uEmail = (u.email || '').toLowerCase()
      const uUser = (u.username || '').toLowerCase()
      const uName = (u.displayName || u.name || '').toLowerCase()
      return (
        (ident && (uEmail === ident || uUser === ident)) ||
        (contactLower && uEmail && contactLower.includes(uEmail)) ||
        (nameLower && uName === nameLower)
      )
    })
    setSelectedPwReq(req)
    setSelectedTargetUserId(matched?.id || '')
    setUpdatedPwValue(`WwiReset@${Math.random().toString(36).slice(-4).toUpperCase()}9`)
    setResolvedPwSummary(null)
    setCopiedPwMsg(false)
    setPwModalOpen(true)
  }

  const handleResolvePwRequest = async (e) => {
    e.preventDefault()
    if (!selectedPwReq || !selectedTargetUserId || !updatedPwValue.trim()) {
      showError('Please select the matching user account and enter an updated password.')
      return
    }
    setResolvingPw(true)
    try {
      const targetUser = allUsers.find((u) => u.id === selectedTargetUserId)
      const newPass = updatedPwValue.trim()
      const nowIso = new Date().toISOString()

      await updateDoc(doc(db, 'users', selectedTargetUserId), {
        password: newPass,
        temporaryPassword: newPass,
        updatedAt: nowIso,
      })

      await updateDoc(doc(db, 'passwordResetRequests', selectedPwReq.id), {
        status: 'resolved',
        resolvedBy: userProfile?.email || user?.email || 'wwi-admin-9326',
        resolvedUserId: selectedTargetUserId,
        resolvedUserEmail: targetUser?.email || '',
        resolvedAt: nowIso,
        updatedAt: nowIso,
      })

      setResolvedPwSummary({
        requesterName: selectedPwReq.requesterName,
        contactDetails: selectedPwReq.contactDetails,
        username: targetUser?.username || targetUser?.email?.split('@')[0] || '',
        email: targetUser?.email || '',
        newPassword: newPass,
      })
      showSuccess('Password updated and retrieval request marked resolved.')
    } catch (err) {
      showError(err.message || 'Failed to update password')
    } finally {
      setResolvingPw(false)
    }
  }

  const handleDismissPwRequest = async (reqId) => {
    try {
      await updateDoc(doc(db, 'passwordResetRequests', reqId), {
        status: 'dismissed',
        updatedAt: new Date().toISOString(),
      })
      showSuccess('Password request dismissed.')
    } catch (err) {
      showError(err.message)
    }
  }

  const pendingPasswordRequests = passwordRequests.filter((r) => r.status === 'pending')

  const pendingPaymentInvoices = invoices.filter(
    (i) => i.status === 'payment_submitted' || (i.paymentProofUploadedAt && i.status !== 'paid' && i.status !== 'payment_rejected')
  )

  const invoiceChartData = [
    { name: 'Collected', amount: totalCollectedINR },
    { name: 'Outstanding', amount: totalOutstandingINR },
    { name: 'Overdue', amount: overdueTotalINR },
  ]

  const projectStatusChartData = [
    { name: 'Planning', count: scopedProjects.filter((p) => p.status === 'planning').length, color: '#A3A3A3' },
    { name: 'In Progress', count: scopedProjects.filter((p) => p.status === 'in_progress').length, color: '#171717' },
    { name: 'Review', count: scopedProjects.filter((p) => p.status === 'in_review').length, color: '#2563EB' },
    { name: 'Completed', count: scopedProjects.filter((p) => p.status === 'completed').length, color: '#16A34A' },
    { name: 'At Risk', count: atRiskProjectsCount, color: '#DC2626' },
  ]

  // Team workload & responsibility analytics
  const teamWorkload = useMemo(() => {
    return staffMembers.map((member) => {
      const assignedClients = clients.filter((c) => isMemberAssignedToOrg(c, member))
      const assignedProjects = projects.filter((p) => isMemberAssignedToProject(p, orgMap, member))
      const memberOpenTickets = tickets.filter(
        (t) => t.status !== 'resolved' && t.status !== 'closed' && isMemberAssignedToTicket(t, orgMap, member)
      )
      return {
        id: member.id,
        name: member.displayName || member.name || member.email,
        designation: member.designation || member.title || member.role,
        clientsCount: assignedClients.length,
        projectsCount: assignedProjects.length,
        openTicketsCount: memberOpenTickets.length,
        isSuspended: member.isSuspended,
      }
    })
  }, [staffMembers, clients, projects, tickets, orgMap])

  return (
    <div className="space-y-6">
      <PageHeader
        title={isExecutive ? 'Executive Overview & Overall Analytics' : 'My Assigned Operations Overview'}
        description={
          isExecutive
            ? 'Live synchronized metrics across clients, team workload, project health, support concerns, deliverables, and billing.'
            : 'Real-time overview of your assigned client accounts, projects, and support concerns.'
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {isExecutive && (
              <Link to="/admin/team">
                <Button variant="outline" size="sm" icon={Users}>
                  Team Roster ({staffMembers.length})
                </Button>
              </Link>
            )}
            <Link to="/admin/clients">
              <Button variant="outline" size="sm" icon={Building2}>
                Clients
              </Button>
            </Link>
            <Link to="/admin/projects">
              <Button variant="outline" size="sm" icon={FolderKanban}>
                Projects
              </Button>
            </Link>
            {isExecutive && (
              <Link to="/admin/invoices">
                <Button variant="primary" size="sm" icon={CreditCard}>
                  Issue Invoice
                </Button>
              </Link>
            )}
          </div>
        }
      />

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link to="/admin/clients" className="block group">
          <Card className="transition-all hover:border-wwi-dark">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-wwi-muted">
                {isExecutive ? 'Active Clients' : 'Assigned Clients'}
              </span>
              <Building2 className="w-4 h-4 text-wwi-muted group-hover:text-wwi-text transition" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-wwi-text">{activeClientsCount}</span>
              <span className="text-[11px] text-wwi-muted">of {scopedClients.length} orgs</span>
            </div>
            <div className="mt-2 text-[11px] text-neutral-500 flex items-center justify-between">
              <span>
                {isExecutive && unassignedClientsCount > 0
                  ? `${unassignedClientsCount} unassigned to team`
                  : `${deliverables.length} total deliverables`}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-neutral-400 group-hover:text-wwi-text" />
            </div>
          </Card>
        </Link>

        <Link to="/admin/projects" className="block group">
          <Card className="transition-all hover:border-wwi-dark">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-wwi-muted">Projects & Velocity</span>
              <FolderKanban className="w-4 h-4 text-wwi-muted group-hover:text-wwi-text transition" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-wwi-text">{activeProjectsCount}</span>
              <span className="text-[11px] text-wwi-muted">active ({avgProjectCompletion}% avg)</span>
            </div>
            <div className="mt-2 text-[11px] flex items-center justify-between">
              <span className={atRiskProjectsCount > 0 ? 'text-red-600 font-medium' : 'text-neutral-500'}>
                {atRiskProjectsCount > 0 ? `${atRiskProjectsCount} at risk / delayed` : `${scopedProjects.length} total projects`}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-neutral-400 group-hover:text-wwi-text" />
            </div>
          </Card>
        </Link>

        <Link to={isExecutive ? '/admin/invoices' : '/admin/projects'} className="block group">
          <Card className="transition-all hover:border-wwi-dark">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-wwi-muted">Outstanding Balance</span>
              <CreditCard className="w-4 h-4 text-wwi-muted group-hover:text-wwi-text transition" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-wwi-text">
                {formatCurrencyINR(totalOutstandingINR, false)}
              </span>
            </div>
            <div className="mt-2 text-[11px] text-red-600 flex items-center justify-between font-medium">
              <span>Overdue: {formatCurrencyINR(overdueTotalINR, false)}</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-neutral-400 group-hover:text-wwi-text" />
            </div>
          </Card>
        </Link>

        <Link to="/admin/support" className="block group">
          <Card className="transition-all hover:border-wwi-dark">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-wwi-muted">Concerns & Action Items</span>
              <div className="flex items-center gap-1.5">
                {(pendingPaymentInvoices.length > 0 || urgentTickets.length > 0) && (
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>
                  </span>
                )}
                <AlertCircle className="w-4 h-4 text-amber-600" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-3">
              <span className="text-2xl font-bold text-wwi-text">
                {openTickets.length + pendingPaymentInvoices.length}
              </span>
              <span className="text-[11px] text-wwi-muted">
                {openTickets.length} open tickets • {openCallRequests.length} calls
              </span>
            </div>
            <div className="mt-2 text-[11px] text-neutral-500 flex items-center justify-between">
              <span className={pendingPaymentInvoices.length > 0 ? 'text-amber-700 font-semibold' : ''}>
                {pendingPaymentInvoices.length > 0
                  ? `${pendingPaymentInvoices.length} payment proof(s) to verify`
                  : `${urgentTickets.length} high/urgent priority`}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-neutral-400 group-hover:text-wwi-text" />
            </div>
          </Card>
        </Link>
      </div>

      {/* Pending Password Retrieval Requests */}
      {isExecutive && pendingPasswordRequests.length > 0 && (
        <div className="p-4 bg-neutral-100 border border-neutral-300 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Key className="w-4 h-4 text-neutral-900" />
              <h3 className="text-sm font-bold text-neutral-900">
                Password Retrieval Requests ({pendingPasswordRequests.length})
              </h3>
            </div>
            <span className="text-[11px] text-neutral-600">
              Submitted via Forgot Password form
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {pendingPasswordRequests.map((req) => (
              <div key={req.id} className="p-3.5 bg-white border border-wwi-border rounded-lg space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-wwi-text truncate">{req.requesterName}</span>
                  <span className="font-mono text-[10px] text-neutral-500">{req.requestNumber}</span>
                </div>
                <div className="text-[11px] text-neutral-700">
                  <span className="text-wwi-muted">Project: </span>
                  <strong>{req.projectName}</strong>
                </div>
                <div className="text-[11px] text-neutral-700">
                  <span className="text-wwi-muted">Send to: </span>
                  <span className="font-mono font-semibold">{req.contactDetails}</span>
                </div>
                {req.accountIdentifier && (
                  <div className="text-[11px] text-neutral-600">
                    Account: <span className="font-mono">{req.accountIdentifier}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-wwi-border flex items-center justify-between gap-2">
                  <Button variant="ghost" size="xs" onClick={() => handleDismissPwRequest(req.id)}>
                    Dismiss
                  </Button>
                  <Button variant="primary" size="xs" icon={Key} onClick={() => handleOpenPwModal(req)}>
                    Update Password
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Payment Proofs Awaiting Verification */}
      {isExecutive && pendingPaymentInvoices.length > 0 && (
        <div className="p-4 bg-amber-500/10 border-2 border-amber-500/30 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BellRing className="w-5 h-5 text-amber-600" />
              <h3 className="text-sm font-bold text-amber-950">
                Action Required: {pendingPaymentInvoices.length} Client Payment Proof(s) Awaiting Verification
              </h3>
            </div>
            <Link to="/admin/invoices?filter=proof_uploaded" className="text-xs font-semibold text-amber-900 hover:underline">
              All Invoices →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
            {pendingPaymentInvoices.map((inv) => (
              <div key={inv.id} className="p-3.5 bg-white border border-amber-200 rounded-lg shadow-sm flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-xs text-wwi-text">{inv.invoiceNumber}</span>
                    <Badge variant="warning" size="xs">Proof Uploaded</Badge>
                  </div>
                  <div className="text-xs font-medium text-wwi-text mt-1 truncate">{inv.organizationName || 'Client Org'}</div>
                  <div className="text-[11px] text-wwi-muted truncate">
                    UTR / Ref: <span className="font-mono font-semibold text-wwi-text">{inv.paymentProofReference || 'N/A'}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-wwi-border flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-wwi-muted block">Amount Claimed:</span>
                    <span className="font-mono font-bold text-green-700 text-xs">
                      {formatCurrencyINR(inv.paymentProofAmount || inv.totalAmount)}
                    </span>
                  </div>
                  <Button
                    variant="primary"
                    size="xs"
                    icon={Eye}
                    onClick={() => {
                      setSelectedInvoiceForVerify(inv)
                      setRejectingMode(false)
                      setRejectionReason('')
                      setVerifyModalOpen(true)
                    }}
                    className="bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                  >
                    Review & Verify
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Overall Analytics Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card
          title="Invoicing & Receivables Analytics (INR)"
          subtitle="Live distribution of collected, outstanding, and overdue milestone billing"
        >
          <div className="h-56 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={invoiceChartData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                <XAxis dataKey="name" stroke="#666666" fontSize={11} tickLine={false} />
                <YAxis stroke="#666666" fontSize={11} tickLine={false} tickFormatter={(v) => `₹${v / 1000}k`} />
                <Tooltip
                  formatter={(val) => [formatCurrencyINR(val), 'Amount']}
                  contentStyle={{ backgroundColor: '#111111', color: '#ffffff', borderRadius: 4, fontSize: 12, border: 'none' }}
                />
                <Bar dataKey="amount" radius={[4, 4, 0, 0]} maxBarSize={48}>
                  {invoiceChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={index === 0 ? '#171717' : index === 1 ? '#737373' : '#DC2626'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          title="Project Delivery & Health Pipeline"
          subtitle={`Average completion across ${scopedProjects.length} projects: ${avgProjectCompletion}%`}
        >
          <div className="h-56 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={projectStatusChartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <XAxis dataKey="name" stroke="#666666" fontSize={11} tickLine={false} />
                <YAxis stroke="#666666" fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#111111', color: '#ffffff', borderRadius: 4, fontSize: 12, border: 'none' }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={44}>
                  {projectStatusChartData.map((entry, index) => (
                    <Cell key={`pcell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Team Responsibility & Latest Detailed Project Updates */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Team Workload & Client/Ticket Ownership */}
          <Card
            title="Team Responsibility & Workload Analytics"
            subtitle="Live breakdown of assigned clients, active projects, and open client tickets per member"
            action={
              isExecutive && (
                <Link to="/admin/team" className="text-xs text-wwi-muted hover:text-wwi-text font-medium">
                  Manage Team →
                </Link>
              )
            }
            noPadding
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-wwi-surface border-b border-wwi-border text-[11px] text-wwi-muted uppercase">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Team Member</th>
                    <th className="px-4 py-2.5 font-semibold">Designation</th>
                    <th className="px-4 py-2.5 font-semibold text-center">Clients</th>
                    <th className="px-4 py-2.5 font-semibold text-center">Projects</th>
                    <th className="px-4 py-2.5 font-semibold text-center">Open Tickets</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-wwi-border">
                  {teamWorkload.map((w) => (
                    <tr key={w.id} className="hover:bg-neutral-50 transition">
                      <td className="px-4 py-2.5 font-semibold text-wwi-text">
                        {w.name}
                        {w.isSuspended && (
                          <span className="ml-1.5 text-[10px] text-red-600 font-normal">(Suspended)</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-wwi-muted">{w.designation}</td>
                      <td className="px-4 py-2.5 text-center font-mono font-semibold">{w.clientsCount}</td>
                      <td className="px-4 py-2.5 text-center font-mono font-semibold">{w.projectsCount}</td>
                      <td className="px-4 py-2.5 text-center">
                        <Badge variant={w.openTicketsCount > 0 ? 'warning' : 'neutral'} size="xs">
                          {w.openTicketsCount}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {teamWorkload.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-xs text-wwi-muted">
                        No team members provisioned yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Active Projects Quick Table */}
          <Card
            title="Active Client Projects"
            subtitle="Delivery status, health, and milestone progress"
            action={
              <Link to="/admin/projects" className="text-xs text-wwi-muted hover:text-wwi-text font-medium">
                View all ({scopedProjects.length}) →
              </Link>
            }
            noPadding
          >
            <div className="divide-y divide-wwi-border">
              {scopedProjects.slice(0, 5).map((p) => (
                <div key={p.id} className="p-4 flex items-center justify-between hover:bg-neutral-50 transition">
                  <div className="min-w-0 pr-4">
                    <div className="flex items-center gap-2">
                      <Link to={`/admin/projects/${p.id}`} className="text-xs font-semibold text-wwi-text hover:underline truncate">
                        {p.name}
                      </Link>
                      <Badge variant="neutral" size="xs">{p.code || 'PRJ'}</Badge>
                      {p.healthStatus && p.healthStatus !== 'on_track' && (
                        <Badge variant={p.healthStatus === 'completed' ? 'success' : 'danger'} size="xs">
                          {p.healthStatus.replace('_', ' ')}
                        </Badge>
                      )}
                    </div>
                    <div className="text-[11px] text-wwi-muted mt-0.5 truncate">
                      {p.organizationName} • Lead: {p.projectOwner || 'Unassigned'} • Due: {p.targetCompletionDate || 'TBD'}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="w-24 bg-wwi-surface rounded-full h-2 overflow-hidden border border-wwi-border">
                      <div
                        className="bg-wwi-dark h-full rounded-full transition-all duration-300"
                        style={{ width: `${p.completionPercentage || 0}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono font-medium text-wwi-text w-8 text-right">
                      {p.completionPercentage || 0}%
                    </span>
                    <Button
                      variant="outline"
                      size="xs"
                      icon={Sliders}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleOpenProgressModal(p)
                      }}
                    >
                      Update
                    </Button>
                  </div>
                </div>
              ))}
              {scopedProjects.length === 0 && (
                <div className="p-8 text-center space-y-3">
                  <div className="text-xs text-wwi-muted">
                    No active projects recorded for your workspace.
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <Link to="/admin/projects">
                      <Button variant="primary" size="sm" icon={Plus}>Create Project</Button>
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* Latest Detailed Project Updates Feed */}
          <Card
            title="Latest Detailed Project Updates"
            subtitle="Live sprint & milestone progress reports"
            noPadding
          >
            <div className="divide-y divide-wwi-border">
              {scopedUpdates.slice(0, 4).map((u) => (
                <div key={u.id} className="p-4 space-y-1.5 hover:bg-neutral-50 transition">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <ClipboardList className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                      <Link to={`/admin/projects/${u.projectId}`} className="text-xs font-semibold text-wwi-text hover:underline truncate">
                        {u.projectName || 'Project'} — {u.sprintOrPhase}
                      </Link>
                    </div>
                    <Badge variant={u.healthStatus === 'at_risk' || u.healthStatus === 'delayed' ? 'danger' : 'success'} size="xs">
                      {(u.healthStatus || 'on_track').replace('_', ' ')} ({u.completionPercentage}%)
                    </Badge>
                  </div>
                  <p className="text-xs text-neutral-700 line-clamp-2">{u.summary}</p>
                  <div className="text-[10px] text-wwi-muted">
                    {u.authorName} • {formatRelativeTime(u.createdAt)}
                  </div>
                </div>
              ))}
              {scopedUpdates.length === 0 && (
                <div className="p-6 text-center text-xs text-wwi-muted">
                  No detailed project updates posted yet. Open any project to publish structured updates.
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Right Col: Open Concerns/Tickets, Meetings & Audit Activity */}
        <div className="space-y-6">
          <Card
            title="Open Tickets & Client Concerns"
            subtitle={`${openTickets.length} active • ${urgentTickets.length} high/urgent`}
            action={
              <Link to="/admin/support" className="text-xs text-wwi-muted hover:text-wwi-text">
                Support Desk →
              </Link>
            }
            noPadding
          >
            <div className="divide-y divide-wwi-border">
              {openTickets.slice(0, 4).map((t) => (
                <div key={t.id} className="p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-wwi-text truncate">{t.subject}</span>
                    <Badge variant={t.priority === 'urgent' || t.priority === 'high' ? 'danger' : 'warning'} size="xs">
                      {t.priority || 'medium'}
                    </Badge>
                  </div>
                  <div className="text-[11px] text-wwi-muted flex items-center justify-between">
                    <span className="truncate">{t.organizationName}</span>
                    <span className="font-medium text-neutral-700 shrink-0 ml-2">
                      {t.assignedTo || 'Unassigned'}
                    </span>
                  </div>
                </div>
              ))}
              {openTickets.length === 0 && (
                <div className="p-6 text-center text-xs text-wwi-muted">
                  All client tickets and concerns are resolved.
                </div>
              )}
            </div>
          </Card>

          <Card
            title="Scheduled Meetings"
            subtitle="Confirmed & requested consultation calls"
            action={
              <Link to="/admin/meetings" className="text-xs text-wwi-muted hover:text-wwi-text">
                Manage →
              </Link>
            }
            noPadding
          >
            <div className="divide-y divide-wwi-border">
              {upcomingMeetings.slice(0, 3).map((m) => (
                <div key={m.id} className="p-3.5 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-wwi-text truncate">{m.title || m.purpose}</span>
                    <Badge variant={m.status === 'confirmed' ? 'success' : 'warning'} size="xs">
                      {m.status}
                    </Badge>
                  </div>
                  <div className="text-[11px] text-wwi-muted flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-neutral-400" />
                    <span>{formatDateKolkata(m.requestedDate, 'dd MMM, hh:mm a')}</span>
                  </div>
                  <div className="text-[10px] text-neutral-400 truncate">
                    {m.organizationName || 'Client Org'}
                  </div>
                </div>
              ))}
              {upcomingMeetings.length === 0 && (
                <div className="p-6 text-center text-xs text-wwi-muted">
                  No upcoming meetings scheduled.
                </div>
              )}
            </div>
          </Card>

          <Card
            title="System Activity & Audit"
            subtitle="Append-only log of privileged actions"
            action={
              <Link to="/admin/activity" className="text-xs text-wwi-muted hover:text-wwi-text">
                Full Log →
              </Link>
            }
            noPadding
          >
            <div className="divide-y divide-wwi-border max-h-80 overflow-y-auto">
              {activity.map((act) => (
                <div key={act.id} className="p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-wwi-text truncate">{act.action}</span>
                    <span className="text-neutral-400 shrink-0">{formatRelativeTime(act.timestamp)}</span>
                  </div>
                  <div className="text-[11px] text-wwi-muted truncate">
                    Actor: {act.actorEmail || 'System'}
                  </div>
                </div>
              ))}
              {activity.length === 0 && (
                <div className="p-6 text-center text-xs text-wwi-muted">
                  No audit logs recorded yet.
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Update Project Progress Modal */}
      <Modal
        isOpen={progressModalOpen}
        onClose={() => setProgressModalOpen(false)}
        title={`Update Project Progress: ${selectedProjectForProgress?.name || ''}`}
        description="Modify completion percentage, status, health, next actions, and blockers."
      >
        <form onSubmit={handleSaveProgress} className="space-y-4">
          <div className="p-3.5 bg-neutral-50 border border-wwi-border rounded-lg space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-wwi-text">Completion Percentage:</span>
              <span className="font-mono font-bold text-base text-wwi-text">
                {progressForm.completionPercentage}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={progressForm.completionPercentage}
              onChange={(e) => setProgressForm({ ...progressForm, completionPercentage: Number(e.target.value) })}
              className="w-full h-2 bg-neutral-200 rounded-lg appearance-none cursor-pointer accent-black"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Exact % (0-100)"
              type="number"
              min="0"
              max="100"
              required
              value={progressForm.completionPercentage}
              onChange={(e) => setProgressForm({ ...progressForm, completionPercentage: Number(e.target.value) })}
            />
            <Select
              label="Project Status"
              value={progressForm.status}
              onChange={(e) => setProgressForm({ ...progressForm, status: e.target.value })}
              options={[
                { value: 'planning', label: 'Planning & Discovery' },
                { value: 'in_progress', label: 'In Progress (Active)' },
                { value: 'in_review', label: 'In Client Review / UAT' },
                { value: 'completed', label: 'Completed & Delivered' },
                { value: 'on_hold', label: 'On Hold' },
              ]}
            />
            <Select
              label="Health Status"
              value={progressForm.healthStatus}
              onChange={(e) => setProgressForm({ ...progressForm, healthStatus: e.target.value })}
              options={[
                { value: 'on_track', label: 'On Track' },
                { value: 'at_risk', label: 'At Risk' },
                { value: 'delayed', label: 'Delayed' },
                { value: 'completed', label: 'Completed' },
              ]}
            />
          </div>

          <Input
            label="Next Immediate Actions"
            placeholder="e.g. Completing sprint 2 milestone and staging deployment"
            value={progressForm.nextActions}
            onChange={(e) => setProgressForm({ ...progressForm, nextActions: e.target.value })}
          />

          <Input
            label="Blockers / Attention Required (Optional)"
            placeholder="e.g. Awaiting client API keys or sign-off"
            value={progressForm.blockers}
            onChange={(e) => setProgressForm({ ...progressForm, blockers: e.target.value })}
          />

          <div className="pt-3 border-t border-wwi-border flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setProgressModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={updatingProgress}>Save Progress Updates</Button>
          </div>
        </form>
      </Modal>

      {/* Audit & Verify Payment Proof Modal */}
      <Modal
        isOpen={verifyModalOpen}
        onClose={() => {
          setVerifyModalOpen(false)
          setSelectedInvoiceForVerify(null)
          setRejectingMode(false)
          setRejectionReason('')
        }}
        title={`Audit & Verify Payment Proof: ${selectedInvoiceForVerify?.invoiceNumber || ''}`}
        size="lg"
      >
        {selectedInvoiceForVerify && (
          <div className="space-y-4">
            <div className="p-3 bg-neutral-50 border border-wwi-border rounded-lg grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-wwi-muted block">Client Organization:</span>
                <span className="font-semibold text-wwi-text truncate block">{selectedInvoiceForVerify.organizationName || 'N/A'}</span>
              </div>
              <div>
                <span className="text-wwi-muted block">Total Billed:</span>
                <span className="font-mono font-semibold text-wwi-text">{formatCurrencyINR(selectedInvoiceForVerify.totalAmount)}</span>
              </div>
              <div>
                <span className="text-wwi-muted block">Due Date:</span>
                <span className="text-wwi-text">{formatDateKolkata(selectedInvoiceForVerify.dueDate, 'dd MMM yyyy')}</span>
              </div>
            </div>

            <div className="p-3.5 bg-white rounded-lg border border-neutral-200 space-y-2 text-xs">
              <div className="font-semibold text-wwi-text flex items-center gap-1.5 border-b border-neutral-100 pb-2">
                <FileCheck className="w-4 h-4 text-green-600" />
                <span>Client Submission Details</span>
                {selectedInvoiceForVerify.paymentProofUploadedAt && (
                  <span className="text-[11px] text-wwi-muted font-normal ml-auto">
                    Uploaded: {formatDateKolkata(selectedInvoiceForVerify.paymentProofUploadedAt, 'dd MMM yyyy, hh:mm a')}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <span className="text-wwi-muted block text-[11px]">UTR / Bank Reference:</span>
                  <span className="font-mono font-bold text-wwi-text text-sm">{selectedInvoiceForVerify.paymentProofReference || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-wwi-muted block text-[11px]">Amount Claimed Paid:</span>
                  <span className="font-mono font-bold text-green-700 text-sm">
                    {formatCurrencyINR(selectedInvoiceForVerify.paymentProofAmount || selectedInvoiceForVerify.totalAmount)}
                  </span>
                </div>
                <div>
                  <span className="text-wwi-muted block text-[11px]">Payment Mode & Date:</span>
                  <span className="text-wwi-text font-medium">
                    {selectedInvoiceForVerify.paymentProofMode || 'Bank Wire'} • {formatDateKolkata(selectedInvoiceForVerify.paymentProofDate, 'dd MMM yyyy')}
                  </span>
                </div>
                <div>
                  <span className="text-wwi-muted block text-[11px]">Submitted By:</span>
                  <span className="text-wwi-text truncate block">
                    {selectedInvoiceForVerify.paymentProofUploadedByName || selectedInvoiceForVerify.paymentProofUploadedByEmail || 'Client Lead'}
                  </span>
                </div>
              </div>

              {selectedInvoiceForVerify.paymentProofNotes && (
                <div className="pt-2 border-t border-neutral-100 text-[11px] text-wwi-muted">
                  <span className="font-semibold text-neutral-700">Client Remarks: </span>
                  {selectedInvoiceForVerify.paymentProofNotes}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-wwi-text flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-neutral-500" />
                  Uploaded Payment Screenshot / Receipt:
                </span>
                {(selectedInvoiceForVerify.paymentProofDataUrl || selectedInvoiceForVerify.paymentProofUrl) && (
                  <a
                    href={selectedInvoiceForVerify.paymentProofDataUrl || selectedInvoiceForVerify.paymentProofUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-600 hover:underline flex items-center gap-1 text-xs"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open Full Image
                  </a>
                )}
              </div>

              {selectedInvoiceForVerify.paymentProofDataUrl || selectedInvoiceForVerify.paymentProofUrl ? (
                <div className="p-3 border border-neutral-200 rounded-lg bg-neutral-900/5 flex items-center justify-center max-h-72 overflow-hidden">
                  <img
                    src={selectedInvoiceForVerify.paymentProofDataUrl || selectedInvoiceForVerify.paymentProofUrl}
                    alt="Payment Screenshot"
                    className="max-h-72 object-contain rounded shadow-sm cursor-pointer"
                    onClick={() => {
                      const url = selectedInvoiceForVerify.paymentProofDataUrl || selectedInvoiceForVerify.paymentProofUrl
                      if (url) window.open(url, '_blank')
                    }}
                  />
                </div>
              ) : selectedInvoiceForVerify.paymentProofKey ? (
                <div className="p-4 bg-wwi-surface rounded-lg border border-wwi-border text-xs flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-neutral-500" />
                    <div>
                      <div className="font-semibold text-wwi-text">{selectedInvoiceForVerify.paymentProofFileName || 'Payment Proof in Cloudflare R2'}</div>
                      <div className="text-[11px] text-wwi-muted">Storage Key: {selectedInvoiceForVerify.paymentProofKey}</div>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      try {
                        const url = await getDownloadPresignedUrl(selectedInvoiceForVerify.paymentProofKey)
                        if (url) window.open(url, '_blank')
                        else showError('Proof object not found in storage.')
                      } catch (err) {
                        showError(err.message)
                      }
                    }}
                  >
                    Download Object
                  </Button>
                </div>
              ) : (
                <div className="p-6 text-center text-xs text-wwi-muted border border-dashed rounded-lg">
                  No visual screenshot attached with this submission.
                </div>
              )}
            </div>

            {rejectingMode ? (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg space-y-2">
                <span className="text-xs font-semibold text-red-900 block">Specify Rejection Reason (visible to client):</span>
                <input
                  type="text"
                  placeholder="e.g. UTR reference not reflected in HDFC bank statement."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  className="w-full bg-white border border-red-300 rounded px-3 py-1.5 text-xs text-wwi-text focus:outline-none"
                />
                <div className="flex items-center justify-end gap-2 pt-1">
                  <Button variant="secondary" size="sm" onClick={() => setRejectingMode(false)}>Back</Button>
                  <Button
                    variant="primary"
                    size="sm"
                    loading={submittingPaymentVerify}
                    onClick={() => handleRejectProof(selectedInvoiceForVerify)}
                    className="bg-red-600 hover:bg-red-700 text-white"
                  >
                    Confirm Rejection
                  </Button>
                </div>
              </div>
            ) : (
              <div className="pt-3 border-t border-wwi-border flex items-center justify-between gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setRejectingMode(true)}
                  className="text-red-600 hover:bg-red-50 border-red-200"
                >
                  Reject Proof
                </Button>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setVerifyModalOpen(false)}>Close</Button>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={CheckCircle2}
                    loading={submittingPaymentVerify}
                    onClick={() => handleVerifyAndMarkPaid(selectedInvoiceForVerify)}
                    className="bg-green-700 hover:bg-green-800 text-white font-semibold"
                  >
                    Verify & Record as Paid
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Resolve Password Retrieval Request Modal */}
      <Modal
        isOpen={pwModalOpen}
        onClose={() => {
          setPwModalOpen(false)
          setSelectedPwReq(null)
          setResolvedPwSummary(null)
        }}
        title={`Update & Send Password: ${selectedPwReq?.requesterName || ''}`}
        description="Assign a new password for the user account and send it to their contact details."
      >
        {resolvedPwSummary ? (
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-neutral-100 border border-neutral-300 rounded-lg space-y-2">
              <div className="font-bold text-neutral-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-neutral-900" />
                Password Updated Successfully
              </div>
              <p className="text-neutral-700">
                Send the updated credentials below to <strong>{resolvedPwSummary.contactDetails}</strong>:
              </p>
              <div className="p-3 bg-white border border-neutral-200 rounded font-mono text-[11px] space-y-1">
                <div>Login URL: {(import.meta.env.VITE_APP_BASE_URL || window.location.origin)}/login</div>
                <div>Username: {resolvedPwSummary.username}</div>
                <div>Email: {resolvedPwSummary.email}</div>
                <div>New Password: <strong>{resolvedPwSummary.newPassword}</strong></div>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                size="sm"
                icon={copiedPwMsg ? Check : Copy}
                onClick={() => {
                  const msg = `WWI Portal Updated Credentials:\nLogin URL: ${(import.meta.env.VITE_APP_BASE_URL || window.location.origin)}/login\nUsername: ${resolvedPwSummary.username}\nEmail: ${resolvedPwSummary.email}\nNew Password: ${resolvedPwSummary.newPassword}`
                  navigator.clipboard.writeText(msg)
                  setCopiedPwMsg(true)
                }}
              >
                {copiedPwMsg ? 'Copied Message' : 'Copy Details to Send'}
              </Button>
              <Button variant="primary" size="sm" onClick={() => setPwModalOpen(false)}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleResolvePwRequest} className="space-y-4">
            <div className="p-3 bg-wwi-surface border border-wwi-border rounded text-xs space-y-1">
              <div><strong>Requester:</strong> {selectedPwReq?.requesterName}</div>
              <div><strong>Project:</strong> {selectedPwReq?.projectName}</div>
              <div><strong>Contact Details:</strong> {selectedPwReq?.contactDetails}</div>
              {selectedPwReq?.notes && <div><strong>Note:</strong> {selectedPwReq.notes}</div>}
            </div>

            <Select
              label="Select Matching Portal User Account"
              required
              value={selectedTargetUserId}
              onChange={(e) => setSelectedTargetUserId(e.target.value)}
              options={[
                { value: '', label: 'Choose user account...' },
                ...allUsers.map((u) => ({
                  value: u.id,
                  label: `${u.displayName || u.name || u.email} (${u.email} • ${u.role})`,
                })),
              ]}
            />

            <Input
              label="New Password"
              required
              value={updatedPwValue}
              onChange={(e) => setUpdatedPwValue(e.target.value)}
              helperText="Updated immediately on the user account"
            />

            <div className="pt-3 border-t border-wwi-border flex items-center justify-end gap-2">
              <Button variant="secondary" onClick={() => setPwModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" loading={resolvingPw}>
                Save New Password
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
