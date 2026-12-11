import React, { useState, useEffect } from 'react'
import { useParams, Link, Navigate } from 'react-router-dom'
import { doc, onSnapshot, collection, query, where } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { PageHeader } from '../../components/common/PageHeader'
import { Card } from '../../components/common/Card'
import { Button } from '../../components/common/Button'
import { Badge } from '../../components/common/Badge'
import { formatDateKolkata } from '../../lib/utils'
import { useAuth } from '../../context/AuthContext'
import {
  FolderKanban,
  CheckCircle2,
  Clock,
  MessageSquare,
  FileBox,
  Send,
  CalendarDays,
} from 'lucide-react'

export function ClientProjectDetail() {
  const { projectId } = useParams()
  const { organizationId } = useAuth()

  const [project, setProject] = useState(null)
  const [milestones, setMilestones] = useState([])
  const [deliverables, setDeliverables] = useState([])
  const [updates, setUpdates] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // 1. Fetch project doc
    const unsubProject = onSnapshot(doc(db, 'projects', projectId), (snap) => {
      if (snap.exists()) {
        const data = snap.data()
        setProject({ id: snap.id, ...data })
      }
      setLoading(false)
    })

    // 2. Fetch milestones
    const qMilestones = query(collection(db, 'milestones'), where('projectId', '==', projectId))
    const unsubMilestones = onSnapshot(qMilestones, (snap) => {
      const list = []
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }))
      list.sort((a, b) => (a.plannedDate || '').localeCompare(b.plannedDate || ''))
      setMilestones(list)
    })

    // 3. Fetch client visible deliverables
    const qDeliverables = query(
      collection(db, 'deliverables'),
      where('projectId', '==', projectId),
      where('visibility', '==', 'client_visible')
    )
    const unsubDeliverables = onSnapshot(qDeliverables, (snap) => {
      const list = []
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }))
      setDeliverables(list)
    })

    // 4. Fetch client-visible structured project updates
    const qUpdates = query(
      collection(db, 'projectUpdates'),
      where('projectId', '==', projectId),
      where('visibility', '==', 'client_visible')
    )
    const unsubUpdates = onSnapshot(qUpdates, (snap) => {
      const list = []
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }))
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      setUpdates(list)
    })

    return () => {
      unsubProject()
      unsubMilestones()
      unsubDeliverables()
      unsubUpdates()
    }
  }, [projectId])

  if (loading) {
    return <div className="p-8 text-center text-xs text-wwi-muted">Loading project details...</div>
  }

  // Strict organization isolation check
  if (project && organizationId && project.organizationId !== organizationId) {
    return <Navigate to="/access-denied" replace />
  }

  if (!project) {
    return (
      <div className="p-8 text-center text-xs text-wwi-muted">
        Project not found. <Link to="/portal/projects" className="underline">Back to projects</Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={project.name}
        description={`${project.code || 'PRJ'} • Target Date: ${project.targetCompletionDate || 'TBD'}`}
        breadcrumbs={[
          { label: 'My Projects', to: '/portal/projects' },
          { label: project.name },
        ]}
        badge={
          <Badge variant={project.status === 'completed' ? 'success' : 'dark'}>
            {project.status?.toUpperCase()}
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2">
            <Link to={`/portal/messages?projectId=${projectId}`}>
              <Button variant="secondary" size="sm" icon={MessageSquare}>
                Chat with Team
              </Button>
            </Link>
            <Link to="/portal/deliverables">
              <Button variant="primary" size="sm" icon={FileBox}>
                Post Document / Review
              </Button>
            </Link>
          </div>
        }
      />

      {/* Project Scope & Details Overview */}
      <Card title="Project Details & Scope">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-wwi-muted block mb-0.5">Category & Code:</span>
            <span className="font-semibold text-wwi-text">{project.category || 'Software'}</span>
            <span className="font-mono text-wwi-muted ml-1.5">({project.code || 'PRJ'})</span>
          </div>
          <div>
            <span className="text-wwi-muted block mb-0.5">Project Lead:</span>
            <span className="font-semibold text-wwi-text">{project.projectOwner || 'WWI Engineering Lead'}</span>
          </div>
          <div>
            <span className="text-wwi-muted block mb-0.5">Timeline:</span>
            <span className="text-wwi-text">
              {project.startDate ? formatDateKolkata(project.startDate, 'dd MMM yyyy') : 'TBD'} →{' '}
              {project.targetCompletionDate ? formatDateKolkata(project.targetCompletionDate, 'dd MMM yyyy') : 'TBD'}
            </span>
          </div>
          <div>
            <span className="text-wwi-muted block mb-0.5">Health & Contract:</span>
            <span className="text-wwi-text font-medium capitalize">
              {(project.healthStatus || 'on_track').replace('_', ' ')} • {project.contractRef || 'Active MSA'}
            </span>
          </div>
          {project.description && (
            <div className="sm:col-span-2 lg:col-span-4 pt-2 border-t border-wwi-border">
              <span className="text-wwi-muted block mb-1">Scope Overview:</span>
              <p className="text-wwi-text leading-relaxed whitespace-pre-wrap">{project.description}</p>
            </div>
          )}
          {(project.nextActions || (project.blockers && project.blockers.toLowerCase() !== 'none')) && (
            <div className="sm:col-span-2 lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-wwi-border">
              {project.nextActions && (
                <div className="p-2.5 rounded bg-wwi-surface border border-wwi-border">
                  <span className="font-semibold text-wwi-text block mb-0.5">Next Actions:</span>
                  <span className="text-neutral-700">{project.nextActions}</span>
                </div>
              )}
              {project.blockers && project.blockers.toLowerCase() !== 'none' && (
                <div className="p-2.5 rounded bg-amber-50 border border-amber-200">
                  <span className="font-semibold text-amber-900 block mb-0.5">Current Blockers:</span>
                  <span className="text-amber-950">{project.blockers}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* Main Roadmap & Milestones */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Structured Engineering Updates Timeline */}
          <Card
            title={`Detailed Progress Updates (${updates.length})`}
            subtitle="Sprint summaries, completed deliverables, in-progress work, and action items"
            noPadding
          >
            <div className="divide-y divide-wwi-border">
              {updates.map((upd) => (
                <div key={upd.id} className="p-4 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-wwi-text">{upd.sprintOrPhase}</span>
                      <Badge
                        variant={
                          upd.healthStatus === 'at_risk'
                            ? 'warning'
                            : upd.healthStatus === 'delayed'
                              ? 'danger'
                              : 'success'
                        }
                        size="xs"
                      >
                        {(upd.healthStatus || 'on_track').replace('_', ' ').toUpperCase()}
                      </Badge>
                    </div>
                    <span className="text-[11px] text-wwi-muted">
                      {upd.authorName} • {formatDateKolkata(upd.createdAt, 'dd MMM yyyy, hh:mm a')}
                    </span>
                  </div>

                  <p className="text-xs text-wwi-text bg-wwi-surface p-2.5 rounded border border-wwi-border leading-relaxed">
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
              ))}
              {updates.length === 0 && (
                <div className="p-6 text-center text-xs text-wwi-muted">
                  Detailed sprint updates will appear here as the engineering team publishes checkpoints.
                </div>
              )}
            </div>
          </Card>

          {/* Milestone Delivery Timeline */}
          <Card
            title="Project Milestones & Deliverables Roadmap"
            subtitle="Delivery checkpoints and acceptance status"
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
              </div>
            </div>

            <div className="divide-y divide-wwi-border">
              {milestones.map((m, idx) => {
                const isCompleted = m.status === 'completed'
                return (
                  <div key={m.id} className="p-4 flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-5 h-5 rounded border mt-0.5 flex items-center justify-center shrink-0 ${
                          isCompleted
                            ? 'bg-wwi-dark border-wwi-dark text-white'
                            : 'bg-white border-wwi-border text-transparent'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className={`text-xs font-semibold ${isCompleted ? 'text-wwi-text' : 'text-wwi-text'}`}>
                          {idx + 1}. {m.title}
                        </div>
                        {m.description && (
                          <p className="text-[11px] text-wwi-muted mt-0.5">{m.description}</p>
                        )}
                        <div className="flex items-center gap-2 mt-1 text-[10px] text-neutral-400">
                          <span>Target: {m.plannedDate || 'TBD'}</span>
                          {m.actualDate && (
                            <span className="text-green-600 font-medium">• Delivered: {m.actualDate}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <Badge variant={isCompleted ? 'success' : 'neutral'} size="xs">
                      {isCompleted ? 'Delivered' : 'In Development'}
                    </Badge>
                  </div>
                )
              })}
              {milestones.length === 0 && (
                <div className="p-8 text-center text-xs text-wwi-muted">
                  Milestones are being finalized by the engineering team.
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Right Col: Scope, Updates & Deliverables */}
        <div className="space-y-6">
          {/* Latest WWI Updates (Client visible notes) */}
          <Card title="WWI Engineering Updates">
            <div className="text-xs text-wwi-text leading-relaxed">
              {project.clientNotes ? (
                <p className="whitespace-pre-wrap">{project.clientNotes}</p>
              ) : (
                <p className="text-wwi-muted">No special notes published for this sprint.</p>
              )}
            </div>
          </Card>

          {/* Project Deliverables */}
          <Card
            title="Project Documents & Releases"
            subtitle={`${deliverables.length} files available for download`}
            action={
              <Link to="/portal/deliverables" className="text-xs text-wwi-muted hover:text-wwi-text">
                All Files →
              </Link>
            }
            noPadding
          >
            <div className="divide-y divide-wwi-border">
              {deliverables.map((d) => (
                <div key={d.id} className="p-3 text-xs flex items-center justify-between">
                  <div className="truncate pr-2">
                    <div className="font-semibold text-wwi-text truncate">{d.title}</div>
                    <div className="text-[10px] text-neutral-400">{d.fileName}</div>
                  </div>
                  <Link to="/portal/deliverables">
                    <Button variant="outline" size="sm">
                      Get
                    </Button>
                  </Link>
                </div>
              ))}
              {deliverables.length === 0 && (
                <div className="p-4 text-center text-xs text-wwi-muted">
                  No deliverables attached to this project yet.
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
