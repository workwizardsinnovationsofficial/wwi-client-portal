import React, { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  doc,
  updateDoc,
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  deleteDoc,
} from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { PageHeader } from '../../components/common/PageHeader'
import { Card } from '../../components/common/Card'
import { Button } from '../../components/common/Button'
import { Badge } from '../../components/common/Badge'
import { Input } from '../../components/common/Input'
import { Select } from '../../components/common/Select'
import { Modal } from '../../components/common/Modal'
import { formatDateKolkata } from '../../lib/utils'
import { canEditProjectDetails } from '../../lib/permissions'
import { useToast } from '../../context/ToastContext'
import { useAuth } from '../../context/AuthContext'
import {
  CheckCircle2,
  Plus,
  Save,
  MessageSquare,
  FileBox,
  Trash2,
  Eye,
  Lock,
  Sliders,
  ClipboardList,
  Users,
  Edit3,
} from 'lucide-react'

const HEALTH_BADGES = {
  on_track: { label: 'On Track', variant: 'success' },
  at_risk: { label: 'At Risk', variant: 'warning' },
  delayed: { label: 'Delayed', variant: 'danger' },
  completed: { label: 'Completed', variant: 'success' },
}

export function ProjectDetail() {
  const { projectId } = useParams()
  const { user, userProfile, isExecutive } = useAuth()
  const { showSuccess, showError } = useToast()

  const [project, setProject] = useState(null)
  const [organizations, setOrganizations] = useState([])
  const [orgMap, setOrgMap] = useState({})
  const [milestones, setMilestones] = useState([])
  const [deliverables, setDeliverables] = useState([])
  const [updates, setUpdates] = useState([])
  const [staffMembers, setStaffMembers] = useState([])
  const [loading, setLoading] = useState(true)

  // Status & notes states
  const [clientNotes, setClientNotes] = useState('')
  const [internalNotes, setInternalNotes] = useState('')
  const [blockers, setBlockers] = useState('')
  const [nextActions, setNextActions] = useState('')
  const [savingNotes, setSavingNotes] = useState(false)

  // Team assignment & edit access state
  const [selectedLeadId, setSelectedLeadId] = useState('')
  const [selectedMemberIds, setSelectedMemberIds] = useState([])
  const [editAccessMemberIds, setEditAccessMemberIds] = useState([])
  const [savingTeam, setSavingTeam] = useState(false)

  // Edit Project Details Modal state
  const [editDetailsOpen, setEditDetailsOpen] = useState(false)
  const [savingDetails, setSavingDetails] = useState(false)
  const [detailsForm, setDetailsForm] = useState({
    name: '',
    code: '',
    organizationId: '',
    category: 'Enterprise Software',
    contractRef: '',
    description: '',
    startDate: '',
    targetCompletionDate: '',
    status: 'in_progress',
    healthStatus: 'on_track',
    completionPercentage: 0,
  })

  // Project progress modal state
  const [progressModalOpen, setProgressModalOpen] = useState(false)
  const [progressForm, setProgressForm] = useState({
    completionPercentage: 0,
    status: 'in_progress',
    healthStatus: 'on_track',
  })
  const [updatingProgress, setUpdatingProgress] = useState(false)

  // Detailed Project Update Modal
  const [updateModalOpen, setUpdateModalOpen] = useState(false)
  const [updateFilter, setUpdateFilter] = useState('all')
  const [submittingUpdate, setSubmittingUpdate] = useState(false)
  const [updateForm, setUpdateForm] = useState({
    sprintOrPhase: '',
    healthStatus: 'on_track',
    completionPercentage: 0,
    summary: '',
    completedWork: '',
    inProgressWork: '',
    upcomingWork: '',
    blockers: '',
    blockerOwner: 'none',
    visibility: 'client_visible',
  })

  // Milestone modal state
  const [milestoneModalOpen, setMilestoneModalOpen] = useState(false)
  const [newMilestone, setNewMilestone] = useState({
    title: '',
    description: '',
    plannedDate: '',
  })

  useEffect(() => {
    const unsubProject = onSnapshot(
      doc(db, 'projects', projectId),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data()
          setProject({ id: snap.id, ...data })
          setClientNotes(data.clientNotes || '')
          setInternalNotes(data.internalNotes || '')
          setBlockers(data.blockers || '')
          setNextActions(data.nextActions || '')
          setSelectedLeadId(data.projectOwnerId || '')
          const authIds = Array.isArray(data.authorizedMemberIds) ? data.authorizedMemberIds : []
          setSelectedMemberIds(authIds)
          setEditAccessMemberIds(
            Array.isArray(data.editAccessMemberIds) ? data.editAccessMemberIds : authIds
          )
        }
        setLoading(false)
      },
      (err) => {
        showError(err.message || 'Failed to load project')
        setLoading(false)
      }
    )

    const unsubOrgs = onSnapshot(collection(db, 'organizations'), (snap) => {
      const list = []
      const map = {}
      snap.forEach((d) => {
        const obj = { id: d.id, ...d.data() }
        list.push(obj)
        map[d.id] = obj
      })
      list.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
      setOrganizations(list)
      setOrgMap(map)
    })

    const qMilestones = query(collection(db, 'milestones'), where('projectId', '==', projectId))
    const unsubMilestones = onSnapshot(qMilestones, (snap) => {
      const list = []
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }))
      list.sort((a, b) => (a.plannedDate || '').localeCompare(b.plannedDate || ''))
      setMilestones(list)
    })

    const qDeliverables = query(collection(db, 'deliverables'), where('projectId', '==', projectId))
    const unsubDeliverables = onSnapshot(qDeliverables, (snap) => {
      const list = []
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }))
      setDeliverables(list)
    })

    const qUpdates = query(collection(db, 'projectUpdates'), where('projectId', '==', projectId))
    const unsubUpdates = onSnapshot(qUpdates, (snap) => {
      const list = []
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }))
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      setUpdates(list)
    })

    const unsubStaff = onSnapshot(collection(db, 'users'), (snap) => {
      const list = []
      snap.forEach((d) => {
        const u = d.data()
        if (['super_admin', 'admin', 'team_member'].includes(u.role) || u.isStaff) {
          list.push({ id: d.id, ...u })
        }
      })
      setStaffMembers(list)
    })

    return () => {
      unsubProject()
      unsubOrgs()
      unsubMilestones()
      unsubDeliverables()
      unsubUpdates()
      unsubStaff()
    }
  }, [projectId])

  const canEdit = canEditProjectDetails(project, orgMap, userProfile)

  const handleOpenEditDetails = () => {
    if (!project) return
    setDetailsForm({
      name: project.name || '',
      code: project.code || '',
      organizationId: project.organizationId || '',
      category: project.category || 'Enterprise Software',
      contractRef: project.contractRef || '',
      description: project.description || '',
      startDate: project.startDate || '',
      targetCompletionDate: project.targetCompletionDate || '',
      status: project.status || 'in_progress',
      healthStatus: project.healthStatus || 'on_track',
      completionPercentage: project.completionPercentage || 0,
    })
    setEditDetailsOpen(true)
  }

  const handleSaveDetails = async (e) => {
    e.preventDefault()
    if (!canEdit) {
      showError('You do not have edit access for this project.')
      return
    }
    setSavingDetails(true)
    try {
      const selectedOrg = organizations.find((o) => o.id === detailsForm.organizationId)
      const pct = Math.min(100, Math.max(0, Number(detailsForm.completionPercentage) || 0))
      const finalStatus = pct === 100 ? 'completed' : detailsForm.status

      await updateDoc(doc(db, 'projects', projectId), {
        name: detailsForm.name.trim(),
        code: detailsForm.code.trim() || project.code || 'PRJ',
        organizationId: detailsForm.organizationId || project.organizationId || '',
        organizationName: selectedOrg?.name || project.organizationName || 'Client Org',
        category: detailsForm.category.trim() || 'Enterprise Software',
        contractRef: detailsForm.contractRef.trim(),
        description: detailsForm.description.trim(),
        startDate: detailsForm.startDate,
        targetCompletionDate: detailsForm.targetCompletionDate,
        status: finalStatus,
        healthStatus: pct === 100 ? 'completed' : detailsForm.healthStatus,
        completionPercentage: pct,
        updatedAt: new Date().toISOString(),
        updatedBy: user?.email || 'wwi-admin',
      })

      showSuccess('Project details updated successfully.')
      setEditDetailsOpen(false)
    } catch (err) {
      showError(err.message || 'Failed to update project details')
    } finally {
      setSavingDetails(false)
    }
  }

  const handleOpenProgressModal = () => {
    setProgressForm({
      completionPercentage: project?.completionPercentage || 0,
      status: project?.status || 'in_progress',
      healthStatus: project?.healthStatus || 'on_track',
    })
    setProgressModalOpen(true)
  }

  const handleSaveProgress = async (e) => {
    e.preventDefault()
    if (!canEdit) return
    setUpdatingProgress(true)
    try {
      const percentage = Math.min(100, Math.max(0, Number(progressForm.completionPercentage) || 0))
      const newStatus = percentage === 100 ? 'completed' : progressForm.status

      await updateDoc(doc(db, 'projects', projectId), {
        completionPercentage: percentage,
        status: newStatus,
        healthStatus: percentage === 100 ? 'completed' : progressForm.healthStatus,
        updatedAt: new Date().toISOString(),
      })
      showSuccess(`Project progress updated to ${percentage}%`)
      setProgressModalOpen(false)
    } catch (err) {
      showError(err.message || 'Failed to update progress')
    } finally {
      setUpdatingProgress(false)
    }
  }

  const handleOpenUpdateModal = () => {
    setUpdateForm({
      sprintOrPhase: '',
      healthStatus: project?.healthStatus || 'on_track',
      completionPercentage: project?.completionPercentage || 0,
      summary: '',
      completedWork: '',
      inProgressWork: '',
      upcomingWork: project?.nextActions || '',
      blockers: project?.blockers || '',
      blockerOwner: 'none',
      visibility: 'client_visible',
    })
    setUpdateModalOpen(true)
  }

  const handlePublishUpdate = async (e) => {
    e.preventDefault()
    if (!canEdit) return
    if (!updateForm.summary.trim()) {
      showError('Please provide an executive summary for this update.')
      return
    }
    setSubmittingUpdate(true)

    try {
      const nowIso = new Date().toISOString()
      const percentage = Math.min(100, Math.max(0, Number(updateForm.completionPercentage) || 0))
      const authorName = userProfile?.displayName || userProfile?.name || user?.email || 'WWI Engineer'
      const authorDesignation = userProfile?.designation || userProfile?.title || userProfile?.role || 'Engineering'

      await addDoc(collection(db, 'projectUpdates'), {
        projectId,
        projectName: project?.name || '',
        organizationId: project?.organizationId || null,
        organizationName: project?.organizationName || '',
        sprintOrPhase: updateForm.sprintOrPhase.trim() || 'Sprint Update',
        healthStatus: percentage === 100 ? 'completed' : updateForm.healthStatus,
        completionPercentage: percentage,
        summary: updateForm.summary.trim(),
        completedWork: updateForm.completedWork.trim(),
        inProgressWork: updateForm.inProgressWork.trim(),
        upcomingWork: updateForm.upcomingWork.trim(),
        blockers: updateForm.blockers.trim(),
        blockerOwner: updateForm.blockerOwner,
        visibility: updateForm.visibility,
        authorUid: user?.uid || 'wwi-admin',
        authorName,
        authorDesignation,
        createdAt: nowIso,
      })

      const projectSync = {
        completionPercentage: percentage,
        healthStatus: percentage === 100 ? 'completed' : updateForm.healthStatus,
        status: percentage === 100 ? 'completed' : project?.status === 'planning' && percentage > 0 ? 'in_progress' : project?.status,
        lastUpdateAt: nowIso,
        updatedAt: nowIso,
      }

      if (updateForm.visibility === 'client_visible') {
        projectSync.clientNotes = updateForm.summary.trim()
        if (updateForm.upcomingWork.trim()) projectSync.nextActions = updateForm.upcomingWork.trim()
        if (updateForm.blockers.trim()) projectSync.blockers = updateForm.blockers.trim()
      }

      await updateDoc(doc(db, 'projects', projectId), projectSync)

      showSuccess('Detailed project update published.')
      setUpdateModalOpen(false)
    } catch (err) {
      showError(err.message || 'Failed to publish update')
    } finally {
      setSubmittingUpdate(false)
    }
  }

  const handleDeleteUpdate = async (updateId) => {
    if (!canEdit) return
    if (!window.confirm('Delete this project update entry?')) return
    try {
      await deleteDoc(doc(db, 'projectUpdates', updateId))
      showSuccess('Update deleted.')
    } catch (err) {
      showError(err.message)
    }
  }

  const handleSaveNotes = async () => {
    if (!canEdit) return
    setSavingNotes(true)
    try {
      await updateDoc(doc(db, 'projects', projectId), {
        clientNotes,
        internalNotes,
        blockers,
        nextActions,
        updatedAt: new Date().toISOString(),
      })
      showSuccess('Project updates and notes synchronized.')
    } catch (err) {
      showError(err.message || 'Failed to update notes')
    } finally {
      setSavingNotes(false)
    }
  }

  const handleSaveProjectTeam = async () => {
    if (!isExecutive) return
    setSavingTeam(true)
    try {
      const lead = staffMembers.find((s) => s.id === selectedLeadId)
      const memberIds = Array.from(new Set([...selectedMemberIds, ...(selectedLeadId ? [selectedLeadId] : [])]))
      const teamNames = staffMembers
        .filter((s) => memberIds.includes(s.id))
        .map((s) => s.displayName || s.name || s.email)
      const finalEditIds = Array.from(
        new Set([...editAccessMemberIds.filter((id) => memberIds.includes(id)), ...(selectedLeadId ? [selectedLeadId] : [])])
      )

      await updateDoc(doc(db, 'projects', projectId), {
        projectOwnerId: lead?.id || null,
        projectOwner: lead ? (lead.displayName || lead.name || lead.email) : (project?.projectOwner || ''),
        authorizedMemberIds: memberIds,
        authorizedTeam: teamNames,
        editAccessMemberIds: finalEditIds,
        updatedAt: new Date().toISOString(),
      })
      showSuccess('Project team & edit access permissions saved.')
    } catch (err) {
      showError(err.message || 'Failed to update project team')
    } finally {
      setSavingTeam(false)
    }
  }

  const handleAddMilestone = async (e) => {
    e.preventDefault()
    if (!canEdit) return
    try {
      await addDoc(collection(db, 'milestones'), {
        projectId,
        organizationId: project.organizationId,
        title: newMilestone.title,
        description: newMilestone.description,
        plannedDate: newMilestone.plannedDate,
        status: 'pending',
        completionPercentage: 0,
        createdAt: new Date().toISOString(),
      })
      showSuccess('Milestone added.')
      setMilestoneModalOpen(false)
      setNewMilestone({ title: '', description: '', plannedDate: '' })
    } catch (err) {
      showError(err.message || 'Failed to add milestone')
    }
  }

  const handleToggleMilestone = async (m) => {
    if (!canEdit) return
    const isCompleted = m.status === 'completed'
    const newStatus = isCompleted ? 'in_progress' : 'completed'
    const actualDate = isCompleted ? null : new Date().toISOString().split('T')[0]

    try {
      await updateDoc(doc(db, 'milestones', m.id), {
        status: newStatus,
        actualDate,
        completionPercentage: isCompleted ? 50 : 100,
        updatedAt: new Date().toISOString(),
      })

      const otherCompleted = milestones.filter((item) => item.id !== m.id && item.status === 'completed').length
      const totalMilestones = milestones.length
      const newTotalCompleted = otherCompleted + (isCompleted ? 0 : 1)
      const overallPercent = totalMilestones > 0 ? Math.round((newTotalCompleted / totalMilestones) * 100) : 0

      await updateDoc(doc(db, 'projects', projectId), {
        completionPercentage: overallPercent,
        status: overallPercent === 100 ? 'completed' : 'in_progress',
        updatedAt: new Date().toISOString(),
      })
    } catch (err) {
      showError(err.message)
    }
  }

  const handleDeleteMilestone = async (milestoneId) => {
    if (!canEdit) return
    try {
      await deleteDoc(doc(db, 'milestones', milestoneId))
      showSuccess('Milestone deleted.')
    } catch (err) {
      showError(err.message)
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-xs text-wwi-muted">Loading project...</div>
  }

  if (!project) {
    return (
      <div className="p-8 text-center text-xs text-wwi-muted">
        Project not found. <Link to="/admin/projects" className="underline">Back to projects</Link>
      </div>
    )
  }

  const filteredUpdates = updates.filter(
    (u) => updateFilter === 'all' || u.visibility === updateFilter
  )
  const healthBadge = HEALTH_BADGES[project.healthStatus || 'on_track'] || HEALTH_BADGES.on_track

  return (
    <div className="space-y-6">
      <PageHeader
        title={project.name}
        description={`${project.code || 'PRJ'} • Client: ${project.organizationName} • Lead: ${project.projectOwner || 'Unassigned'} • Target: ${project.targetCompletionDate || 'TBD'}`}
        breadcrumbs={[
          { label: 'Projects', to: '/admin/projects' },
          { label: project.name },
        ]}
        badge={
          <div className="flex items-center gap-1.5">
            <Badge variant={project.status === 'completed' ? 'success' : 'neutral'}>
              {project.status?.toUpperCase()}
            </Badge>
            <Badge variant={healthBadge.variant}>{healthBadge.label}</Badge>
          </div>
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {canEdit && (
              <>
                <Button variant="outline" size="sm" icon={Edit3} onClick={handleOpenEditDetails}>
                  Edit Details
                </Button>
                <Button variant="primary" size="sm" icon={ClipboardList} onClick={handleOpenUpdateModal}>
                  Post Detailed Update
                </Button>
              </>
            )}
            <Link to={`/admin/messages?projectId=${projectId}`}>
              <Button variant="secondary" size="sm" icon={MessageSquare}>
                Project Chat
              </Button>
            </Link>
            <Link to="/admin/deliverables">
              <Button variant="outline" size="sm" icon={FileBox}>
                Files ({deliverables.length})
              </Button>
            </Link>
          </div>
        }
      />

      {/* Project Overview & Specifications Card */}
      <Card
        title="Project Details & Scope"
        subtitle="Core engagement metadata synchronized across admin and client portals"
        action={
          canEdit ? (
            <Button variant="outline" size="xs" icon={Edit3} onClick={handleOpenEditDetails}>
              Edit Details
            </Button>
          ) : (
            <Badge variant="neutral" size="xs">View Only</Badge>
          )
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-wwi-muted block mb-0.5">Client Organization:</span>
            <span className="font-semibold text-wwi-text">{project.organizationName || '—'}</span>
          </div>
          <div>
            <span className="text-wwi-muted block mb-0.5">Project Code & Category:</span>
            <span className="font-mono font-semibold text-wwi-text">{project.code || 'PRJ'}</span>
            <span className="text-wwi-muted ml-1.5">• {project.category || 'Enterprise Software'}</span>
          </div>
          <div>
            <span className="text-wwi-muted block mb-0.5">Timeline:</span>
            <span className="text-wwi-text">
              {project.startDate ? formatDateKolkata(project.startDate, 'dd MMM yyyy') : 'TBD'} →{' '}
              {project.targetCompletionDate ? formatDateKolkata(project.targetCompletionDate, 'dd MMM yyyy') : 'TBD'}
            </span>
          </div>
          <div>
            <span className="text-wwi-muted block mb-0.5">Contract Ref / Lead:</span>
            <span className="text-wwi-text font-medium">
              {project.contractRef || 'Standard'} • {project.projectOwner || 'Unassigned'}
            </span>
          </div>
          <div className="sm:col-span-2 lg:col-span-4 pt-2 border-t border-wwi-border">
            <span className="text-wwi-muted block mb-1">Scope & Description:</span>
            <p className="text-wwi-text leading-relaxed whitespace-pre-wrap">
              {project.description || 'No project scope description recorded yet.'}
            </p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Detailed Updates Timeline + Milestones */}
        <div className="lg:col-span-2 space-y-6">
          <Card
            title={`Detailed Project Updates (${filteredUpdates.length})`}
            subtitle="Structured sprint progress, completed tasks, work in progress, blockers, and next steps"
            action={
              <div className="flex items-center gap-2">
                <select
                  value={updateFilter}
                  onChange={(e) => setUpdateFilter(e.target.value)}
                  className="bg-white border border-wwi-border rounded px-2 py-1 text-[11px] text-wwi-text focus:outline-none"
                >
                  <option value="all">All Updates</option>
                  <option value="client_visible">Client Visible</option>
                  <option value="internal">Internal Only</option>
                </select>
                {canEdit && (
                  <Button variant="primary" size="xs" icon={Plus} onClick={handleOpenUpdateModal}>
                    New Update
                  </Button>
                )}
              </div>
            }
            noPadding
          >
            <div className="divide-y divide-wwi-border">
              {filteredUpdates.map((upd) => {
                const hb = HEALTH_BADGES[upd.healthStatus || 'on_track'] || HEALTH_BADGES.on_track
                return (
                  <div key={upd.id} className="p-4 space-y-3 hover:bg-neutral-50/50 transition">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-wwi-text">{upd.sprintOrPhase}</span>
                          <Badge variant={hb.variant} size="xs">{hb.label}</Badge>
                          <Badge variant={upd.visibility === 'client_visible' ? 'success' : 'neutral'} size="xs">
                            {upd.visibility === 'client_visible' ? 'Client Visible' : 'Internal Only'}
                          </Badge>
                          <span className="text-[11px] font-mono font-semibold text-wwi-dark">
                            {upd.completionPercentage}% complete
                          </span>
                        </div>
                        <div className="text-[11px] text-wwi-muted mt-0.5">
                          By {upd.authorName} ({upd.authorDesignation}) • {formatDateKolkata(upd.createdAt, 'dd MMM yyyy, hh:mm a')}
                        </div>
                      </div>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleDeleteUpdate(upd.id)}
                          className="text-neutral-400 hover:text-red-600 p-1"
                          title="Delete update"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <p className="text-xs text-wwi-text leading-relaxed bg-wwi-surface/70 p-2.5 rounded border border-wwi-border">
                      {upd.summary}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
                      {upd.completedWork && (
                        <div className="p-2.5 rounded border border-emerald-200 bg-emerald-50/40">
                          <div className="font-semibold text-emerald-900 mb-1">Completed</div>
                          <div className="text-emerald-950 whitespace-pre-wrap">{upd.completedWork}</div>
                        </div>
                      )}
                      {upd.inProgressWork && (
                        <div className="p-2.5 rounded border border-blue-200 bg-blue-50/40">
                          <div className="font-semibold text-blue-900 mb-1">In Progress</div>
                          <div className="text-blue-950 whitespace-pre-wrap">{upd.inProgressWork}</div>
                        </div>
                      )}
                      {upd.upcomingWork && (
                        <div className="p-2.5 rounded border border-neutral-200 bg-neutral-50">
                          <div className="font-semibold text-wwi-text mb-1">Upcoming / Next</div>
                          <div className="text-neutral-700 whitespace-pre-wrap">{upd.upcomingWork}</div>
                        </div>
                      )}
                    </div>

                    {upd.blockers && upd.blockers.toLowerCase() !== 'none' && (
                      <div className="p-2.5 rounded border border-amber-200 bg-amber-50/60 text-[11px] text-amber-950">
                        <span className="font-semibold">
                          Blocker {upd.blockerOwner && upd.blockerOwner !== 'none' ? `(${upd.blockerOwner.toUpperCase()} Action)` : ''}:{' '}
                        </span>
                        {upd.blockers}
                      </div>
                    )}
                  </div>
                )
              })}

              {filteredUpdates.length === 0 && (
                <div className="p-8 text-center text-xs text-wwi-muted">
                  No detailed project updates posted yet.
                </div>
              )}
            </div>
          </Card>

          {/* Milestones Roadmap */}
          <Card
            title={`Project Milestones (${milestones.filter((m) => m.status === 'completed').length}/${milestones.length})`}
            subtitle="Completion dictates overall project progress"
            action={
              canEdit && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={Plus}
                  onClick={() => setMilestoneModalOpen(true)}
                >
                  Add Milestone
                </Button>
              )
            }
            noPadding
          >
            <div className="px-5 py-3 bg-wwi-surface border-b border-wwi-border flex items-center justify-between">
              <span className="text-xs font-semibold text-wwi-text">Overall Milestone Completion:</span>
              <div className="flex items-center gap-3">
                <div className="w-36 bg-neutral-200 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-wwi-dark h-full rounded-full transition-all duration-300"
                    style={{ width: `${project.completionPercentage || 0}%` }}
                  />
                </div>
                <span className="text-xs font-bold font-mono">{project.completionPercentage || 0}%</span>
                {canEdit && (
                  <Button variant="outline" size="xs" icon={Sliders} onClick={handleOpenProgressModal}>
                    Update
                  </Button>
                )}
              </div>
            </div>

            <div className="divide-y divide-wwi-border">
              {milestones.map((m, idx) => {
                const isCompleted = m.status === 'completed'
                return (
                  <div
                    key={m.id}
                    className="p-4 flex items-start justify-between gap-4 hover:bg-neutral-50 transition"
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => handleToggleMilestone(m)}
                        className={`w-5 h-5 rounded border mt-0.5 flex items-center justify-center transition-colors ${
                          isCompleted
                            ? 'bg-wwi-dark border-wwi-dark text-white'
                            : 'bg-white border-wwi-border hover:border-wwi-dark text-transparent'
                        } ${!canEdit ? 'opacity-60 cursor-default' : ''}`}
                        title={isCompleted ? 'Mark in progress' : 'Mark completed'}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </button>
                      <div>
                        <div className={`text-xs font-semibold ${isCompleted ? 'line-through text-wwi-muted' : 'text-wwi-text'}`}>
                          {idx + 1}. {m.title}
                        </div>
                        {m.description && (
                          <p className="text-[11px] text-wwi-muted mt-0.5">{m.description}</p>
                        )}
                        <div className="flex items-center gap-2 mt-1 text-[10px] text-neutral-400">
                          <span>Planned: {m.plannedDate || 'TBD'}</span>
                          {m.actualDate && (
                            <span className="text-green-600 font-medium">• Delivered: {m.actualDate}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleDeleteMilestone(m.id)}
                        className="text-neutral-400 hover:text-red-600 p-1 rounded transition"
                        title="Delete milestone"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )
              })}
              {milestones.length === 0 && (
                <div className="p-8 text-center text-xs text-wwi-muted">
                  No milestones added yet.
                </div>
              )}
            </div>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card title="Current Blockers">
              <textarea
                rows={3}
                disabled={!canEdit}
                value={blockers}
                onChange={(e) => setBlockers(e.target.value)}
                placeholder="List technical or client approval impediments..."
                className="w-full bg-neutral-50 border border-wwi-border rounded p-2.5 text-xs text-wwi-text focus:outline-none focus:border-wwi-dark resize-none disabled:opacity-70"
              />
            </Card>

            <Card title="Next Actions">
              <textarea
                rows={3}
                disabled={!canEdit}
                value={nextActions}
                onChange={(e) => setNextActions(e.target.value)}
                placeholder="Upcoming sprint goals or deployment targets..."
                className="w-full bg-neutral-50 border border-wwi-border rounded p-2.5 text-xs text-wwi-text focus:outline-none focus:border-wwi-dark resize-none disabled:opacity-70"
              />
            </Card>
          </div>
        </div>

        {/* Right Col: Project Team, Edit Access & Notes */}
        <div className="space-y-6">
          <Card
            title="Project Team & Edit Access"
            subtitle="Assign team members and grant project edit permissions"
          >
            {staffMembers.length === 0 ? (
              <div className="text-xs text-wwi-muted">
                Lead: <strong>{project.projectOwner || 'Unassigned'}</strong>
              </div>
            ) : (
              <div className="space-y-3">
                <Select
                  label="Project Lead"
                  disabled={!isExecutive}
                  value={selectedLeadId}
                  onChange={(e) => setSelectedLeadId(e.target.value)}
                  options={[
                    { value: '', label: 'Select Project Lead' },
                    ...staffMembers.map((s) => ({
                      value: s.id,
                      label: `${s.displayName || s.name || s.email} (${s.designation || s.title || s.role})`,
                    })),
                  ]}
                />

                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-wwi-text block">
                    Team Access (Assigned vs Can Edit Details)
                  </span>
                  <div className="space-y-2 max-h-48 overflow-y-auto border border-wwi-border rounded p-2.5 bg-neutral-50">
                    {staffMembers.map((s) => {
                      const isAssigned = selectedMemberIds.includes(s.id) || s.id === selectedLeadId
                      const hasEdit = s.role === 'super_admin' || s.role === 'admin' || s.id === selectedLeadId || editAccessMemberIds.includes(s.id)
                      return (
                        <div key={s.id} className="flex items-center justify-between gap-2 text-xs pb-1.5 border-b border-neutral-200/60 last:border-b-0 last:pb-0">
                          <label className="flex items-center gap-2 text-wwi-text cursor-pointer min-w-0">
                            <input
                              type="checkbox"
                              disabled={!isExecutive}
                              checked={isAssigned}
                              onChange={() => {
                                const nextAssigned = isAssigned
                                  ? selectedMemberIds.filter((id) => id !== s.id)
                                  : [...selectedMemberIds, s.id]
                                setSelectedMemberIds(nextAssigned)
                                if (!isAssigned && !editAccessMemberIds.includes(s.id)) {
                                  setEditAccessMemberIds([...editAccessMemberIds, s.id])
                                }
                              }}
                              className="rounded border-wwi-border"
                            />
                            <span className="truncate">{s.displayName || s.name || s.email}</span>
                          </label>
                          <label className="flex items-center gap-1 text-[10px] text-neutral-600 shrink-0 cursor-pointer">
                            <input
                              type="checkbox"
                              disabled={!isExecutive || s.role === 'super_admin' || s.role === 'admin' || s.id === selectedLeadId || !isAssigned}
                              checked={hasEdit}
                              onChange={() => {
                                setEditAccessMemberIds((prev) =>
                                  prev.includes(s.id) ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                                )
                              }}
                              className="rounded border-wwi-border"
                            />
                            <span>Can Edit</span>
                          </label>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {isExecutive && (
                  <Button variant="secondary" size="sm" icon={Users} loading={savingTeam} onClick={handleSaveProjectTeam} className="w-full">
                    Save Team & Edit Access
                  </Button>
                )}
              </div>
            )}
          </Card>

          <Card
            title="Client-Visible Summary"
            subtitle="Displayed directly on the client's portal dashboard"
          >
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] text-green-700 font-medium">
                <Eye className="w-3.5 h-3.5" /> Client Portal Visible
              </div>
              <textarea
                rows={4}
                disabled={!canEdit}
                value={clientNotes}
                onChange={(e) => setClientNotes(e.target.value)}
                placeholder="Updates visible to client authorized personnel..."
                className="w-full bg-white border border-wwi-border rounded p-2.5 text-xs text-wwi-text focus:outline-none focus:border-wwi-dark resize-none disabled:opacity-70"
              />
            </div>
          </Card>

          <Card
            title="Private Internal Notes"
            subtitle="Internal WWI staff only • Never exposed to clients"
          >
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 font-medium">
                <Lock className="w-3.5 h-3.5" /> WWI Staff Confidential
              </div>
              <textarea
                rows={4}
                disabled={!canEdit}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                placeholder="Internal engineering discussions, margin estimates, or team notes..."
                className="w-full bg-neutral-50 border border-wwi-border rounded p-2.5 text-xs text-wwi-text focus:outline-none focus:border-wwi-dark resize-none disabled:opacity-70"
              />
            </div>
          </Card>

          {canEdit && (
            <Button
              variant="primary"
              size="md"
              icon={Save}
              loading={savingNotes}
              onClick={handleSaveNotes}
              className="w-full"
            >
              Save All Notes
            </Button>
          )}
        </div>
      </div>

      {/* Edit Project Details Modal */}
      <Modal
        isOpen={editDetailsOpen}
        onClose={() => setEditDetailsOpen(false)}
        title={`Edit Project Details: ${project.name}`}
        description="Update project title, code, client, timeline, scope, status, and health."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveDetails} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
          <Input
            label="Project Name"
            required
            value={detailsForm.name}
            onChange={(e) => setDetailsForm({ ...detailsForm, name: e.target.value })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Project Code"
              required
              value={detailsForm.code}
              onChange={(e) => setDetailsForm({ ...detailsForm, code: e.target.value })}
            />
            <Select
              label="Client Organization"
              required
              value={detailsForm.organizationId}
              onChange={(e) => setDetailsForm({ ...detailsForm, organizationId: e.target.value })}
              options={organizations.map((org) => ({
                value: org.id,
                label: org.name,
              }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Category"
              value={detailsForm.category}
              onChange={(e) => setDetailsForm({ ...detailsForm, category: e.target.value })}
            />
            <Input
              label="Contract Reference"
              placeholder="e.g. WWI-CTR-2026-088"
              value={detailsForm.contractRef}
              onChange={(e) => setDetailsForm({ ...detailsForm, contractRef: e.target.value })}
            />
          </div>

          <div>
            <label className="text-xs font-medium text-wwi-text block mb-1">Detailed Scope / Description</label>
            <textarea
              rows={3}
              value={detailsForm.description}
              onChange={(e) => setDetailsForm({ ...detailsForm, description: e.target.value })}
              className="w-full bg-white border border-wwi-border rounded p-2.5 text-xs text-wwi-text focus:outline-none focus:border-wwi-dark"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Start Date"
              type="date"
              value={detailsForm.startDate}
              onChange={(e) => setDetailsForm({ ...detailsForm, startDate: e.target.value })}
            />
            <Input
              label="Target Completion Date"
              type="date"
              value={detailsForm.targetCompletionDate}
              onChange={(e) => setDetailsForm({ ...detailsForm, targetCompletionDate: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              label="Status"
              value={detailsForm.status}
              onChange={(e) => setDetailsForm({ ...detailsForm, status: e.target.value })}
              options={[
                { value: 'planning', label: 'Planning' },
                { value: 'in_progress', label: 'In Progress' },
                { value: 'in_review', label: 'In Review' },
                { value: 'completed', label: 'Completed' },
                { value: 'on_hold', label: 'On Hold' },
                { value: 'cancelled', label: 'Cancelled' },
              ]}
            />
            <Select
              label="Health Status"
              value={detailsForm.healthStatus}
              onChange={(e) => setDetailsForm({ ...detailsForm, healthStatus: e.target.value })}
              options={[
                { value: 'on_track', label: 'On Track' },
                { value: 'at_risk', label: 'At Risk' },
                { value: 'delayed', label: 'Delayed' },
                { value: 'completed', label: 'Completed' },
              ]}
            />
            <Input
              label="Completion % (0-100)"
              type="number"
              min="0"
              max="100"
              value={detailsForm.completionPercentage}
              onChange={(e) => setDetailsForm({ ...detailsForm, completionPercentage: Number(e.target.value) })}
            />
          </div>

          <div className="pt-3 border-t border-wwi-border flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditDetailsOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingDetails}>
              Save Project Details
            </Button>
          </div>
        </form>
      </Modal>

      {/* Publish Detailed Project Update Modal */}
      <Modal
        isOpen={updateModalOpen}
        onClose={() => setUpdateModalOpen(false)}
        title={`Publish Detailed Update: ${project.name}`}
        description="Structured sprint/phase progress update. Client-visible updates sync directly to the client portal."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handlePublishUpdate} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Sprint / Phase"
              required
              placeholder="e.g. Sprint 4 — API & UAT"
              value={updateForm.sprintOrPhase}
              onChange={(e) => setUpdateForm({ ...updateForm, sprintOrPhase: e.target.value })}
            />
            <Select
              label="Project Health"
              value={updateForm.healthStatus}
              onChange={(e) => setUpdateForm({ ...updateForm, healthStatus: e.target.value })}
              options={[
                { value: 'on_track', label: 'On Track' },
                { value: 'at_risk', label: 'At Risk' },
                { value: 'delayed', label: 'Delayed' },
                { value: 'completed', label: 'Completed' },
              ]}
            />
            <Input
              label="Completion % (0-100)"
              type="number"
              min="0"
              max="100"
              required
              value={updateForm.completionPercentage}
              onChange={(e) => setUpdateForm({ ...updateForm, completionPercentage: Number(e.target.value) })}
            />
          </div>

          <div>
            <label className="text-xs font-medium text-wwi-text block mb-1">Executive Summary *</label>
            <textarea
              rows={2}
              required
              placeholder="High-level status of this sprint/phase..."
              value={updateForm.summary}
              onChange={(e) => setUpdateForm({ ...updateForm, summary: e.target.value })}
              className="w-full bg-white border border-wwi-border rounded p-2.5 text-xs text-wwi-text focus:outline-none focus:border-wwi-dark"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-wwi-text block mb-1">Completed Work</label>
              <textarea
                rows={3}
                placeholder="• Auth flow completed&#10;• R2 upload pipeline tested"
                value={updateForm.completedWork}
                onChange={(e) => setUpdateForm({ ...updateForm, completedWork: e.target.value })}
                className="w-full bg-white border border-wwi-border rounded p-2.5 text-xs text-wwi-text focus:outline-none focus:border-wwi-dark"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-wwi-text block mb-1">Work Currently In Progress</label>
              <textarea
                rows={3}
                placeholder="• Admin analytics charts&#10;• Payment webhook verification"
                value={updateForm.inProgressWork}
                onChange={(e) => setUpdateForm({ ...updateForm, inProgressWork: e.target.value })}
                className="w-full bg-white border border-wwi-border rounded p-2.5 text-xs text-wwi-text focus:outline-none focus:border-wwi-dark"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-wwi-text block mb-1">Upcoming Deliverables / Next Actions</label>
            <textarea
              rows={2}
              placeholder="Next sprint targets and target dates..."
              value={updateForm.upcomingWork}
              onChange={(e) => setUpdateForm({ ...updateForm, upcomingWork: e.target.value })}
              className="w-full bg-white border border-wwi-border rounded p-2.5 text-xs text-wwi-text focus:outline-none focus:border-wwi-dark"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <Input
                label="Blockers / Dependencies (Optional)"
                placeholder="e.g. Awaiting client SSL certificate or none"
                value={updateForm.blockers}
                onChange={(e) => setUpdateForm({ ...updateForm, blockers: e.target.value })}
              />
            </div>
            <Select
              label="Blocker Owner"
              value={updateForm.blockerOwner}
              onChange={(e) => setUpdateForm({ ...updateForm, blockerOwner: e.target.value })}
              options={[
                { value: 'none', label: 'No Blocker' },
                { value: 'wwi', label: 'WWI Team Action' },
                { value: 'client', label: 'Client Action Required' },
              ]}
            />
          </div>

          <Select
            label="Update Visibility"
            value={updateForm.visibility}
            onChange={(e) => setUpdateForm({ ...updateForm, visibility: e.target.value })}
            options={[
              { value: 'client_visible', label: 'Client Visible (Sync to Client Portal)' },
              { value: 'internal', label: 'Internal WWI Team Only' },
            ]}
          />

          <div className="pt-3 border-t border-wwi-border flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setUpdateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submittingUpdate}>
              Publish Project Update
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Milestone Modal */}
      <Modal
        isOpen={milestoneModalOpen}
        onClose={() => setMilestoneModalOpen(false)}
        title="Add Project Milestone"
        description="Define a delivery checkpoint. Milestones calculate progress automatically."
      >
        <form onSubmit={handleAddMilestone} className="space-y-4">
          <Input
            label="Milestone Title"
            required
            placeholder="e.g. Phase 2: Database Schema & Migration Scripts"
            value={newMilestone.title}
            onChange={(e) => setNewMilestone({ ...newMilestone, title: e.target.value })}
          />

          <Input
            label="Scope Description"
            placeholder="Key deliverables included in this milestone"
            value={newMilestone.description}
            onChange={(e) => setNewMilestone({ ...newMilestone, description: e.target.value })}
          />

          <Input
            label="Planned Delivery Date"
            type="date"
            required
            value={newMilestone.plannedDate}
            onChange={(e) => setNewMilestone({ ...newMilestone, plannedDate: e.target.value })}
          />

          <div className="pt-3 border-t border-wwi-border flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setMilestoneModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Add Milestone
            </Button>
          </div>
        </form>
      </Modal>

      {/* Update Project Progress Modal */}
      <Modal
        isOpen={progressModalOpen}
        onClose={() => setProgressModalOpen(false)}
        title={`Update Project Progress: ${project.name}`}
        description="Set the project completion percentage directly and update overall delivery state."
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

          <div className="pt-3 border-t border-wwi-border flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setProgressModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={updatingProgress}>
              Save Progress
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
