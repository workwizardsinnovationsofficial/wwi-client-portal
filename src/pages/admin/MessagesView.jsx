import React, { useState, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
} from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { PageHeader } from '../../components/common/PageHeader'
import { Card } from '../../components/common/Card'
import { Button } from '../../components/common/Button'
import { Badge } from '../../components/common/Badge'
import { formatDateKolkata, getInitials } from '../../lib/utils'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import {
  MessageSquare,
  Send,
  Building2,
  FolderKanban,
  Bell,
  BellRing,
  CornerUpLeft,
  X,
  ArrowDown,
} from 'lucide-react'
import {
  isNotificationSupported,
  getNotificationPermission,
  requestNotificationPermission,
  sendWebNotification,
} from '../../lib/webNotifications'
import { isMemberAssignedToProject } from '../../lib/permissions'

export function MessagesView() {
  const { user, userProfile, isExecutive } = useAuth()
  const { showSuccess, showError } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const [projects, setProjects] = useState([])
  const [selectedProjectId, setSelectedProjectId] = useState(() => searchParams.get('projectId') || '')
  const [messages, setMessages] = useState([])
  const [channelMeta, setChannelMeta] = useState({})
  const [unreadProjects, setUnreadProjects] = useState({})
  const [newMessage, setNewMessage] = useState('')
  const [replyingTo, setReplyingTo] = useState(null)
  const [sending, setSending] = useState(false)
  const [showScrollBottom, setShowScrollBottom] = useState(false)
  const [notificationPermission, setNotificationPermission] = useState(getNotificationPermission())
  const [promptDismissed, setPromptDismissed] = useState(false)

  const chatContainerRef = useRef(null)
  const inputRef = useRef(null)
  const isFirstSnapshot = useRef(true)
  const prevMessageIdsRef = useRef(new Set())
  const userScrolledUpRef = useRef(false)
  const selectedProjectIdRef = useRef(selectedProjectId)
  const identityRef = useRef({ user, userProfile })
  const channelInitialDoneRef = useRef(false)
  const prevChannelLatestRef = useRef({})

  useEffect(() => {
    selectedProjectIdRef.current = selectedProjectId
  }, [selectedProjectId])

  useEffect(() => {
    identityRef.current = { user, userProfile }
  }, [user, userProfile])

  // Robust helper to check if a message was sent by the currently logged-in admin
  const checkIsMe = (m) => {
    if (!m) return false
    const { user: curUser, userProfile: curProfile } = identityRef.current
    const myUid = curUser?.uid
    const myProfileId = curProfile?.id
    const myEmail = (curUser?.email || curProfile?.email || '').toLowerCase().trim()
    const msgSenderEmail = (m.senderEmail || '').toLowerCase().trim()
    const msgSenderId = String(m.senderId || '').trim()

    return Boolean(
      (myUid && msgSenderId === String(myUid).trim()) ||
      (myProfileId && msgSenderId === String(myProfileId).trim()) ||
      (myEmail && msgSenderEmail && myEmail === msgSenderEmail)
    )
  }

  // Robust helper to determine if a message is from WWI staff vs Client
  const checkIsStaff = (m) => {
    if (!m) return false
    const role = (m.senderRole || '').toLowerCase().trim()
    if (m.isStaff === false || role === 'client') return false
    const email = (m.senderEmail || '').toLowerCase().trim()

    return Boolean(
      m.isStaff === true ||
      role === 'super_admin' ||
      role === 'admin' ||
      role === 'team_member' ||
      email.includes('@wwi.org.in') ||
      email.includes('wwi-admin')
    )
  }

  // Scroll listener to detect when user has scrolled up to view previous messages
  const handleScroll = () => {
    if (!chatContainerRef.current) return
    const { scrollTop, scrollHeight, clientHeight } = chatContainerRef.current
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight

    // If user is more than 100px from the bottom, they are viewing older messages
    const isUp = distanceFromBottom > 100
    setShowScrollBottom(isUp)
    userScrolledUpRef.current = isUp
  }

  const scrollToBottom = (smooth = true) => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto',
      })
      userScrolledUpRef.current = false
      setShowScrollBottom(false)
    }
  }

  // 1. Fetch Projects List (stable selection across snapshot updates)
  useEffect(() => {
    let latestOrgs = {}
    let latestProjects = []

    const syncVisibleProjects = () => {
      const visible = isExecutive
        ? latestProjects
        : latestProjects.filter((p) => isMemberAssignedToProject(p, latestOrgs, userProfile))
      setProjects(visible)
      const requestedId = searchParams.get('projectId')
      setSelectedProjectId((prev) => {
        if (requestedId && visible.some((p) => p.id === requestedId)) return requestedId
        if (prev && visible.some((p) => p.id === prev)) return prev
        return visible[0]?.id || ''
      })
    }

    const unsubOrgs = onSnapshot(collection(db, 'organizations'), (snap) => {
      const map = {}
      snap.forEach((d) => {
        map[d.id] = { id: d.id, ...d.data() }
      })
      latestOrgs = map
      syncVisibleProjects()
    })

    const unsub = onSnapshot(
      collection(db, 'projects'),
      (snap) => {
        const list = []
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }))
        list.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
        latestProjects = list
        syncVisibleProjects()
      },
      (err) => {
        showError(err.message || 'Failed to load project channels')
      }
    )
    return () => {
      unsub()
      unsubOrgs()
    }
  }, [isExecutive, userProfile?.id])

  // 1b. Track latest message & unread activity across all project channels
  useEffect(() => {
    const unsubAll = onSnapshot(
      collection(db, 'messages'),
      (snap) => {
        const latestByProject = {}
        snap.forEach((d) => {
          const msg = { id: d.id, ...d.data() }
          if (!msg.projectId) return
          const msgTime = new Date(msg.createdAt || 0).getTime()
          const existing = latestByProject[msg.projectId]
          if (!existing || msgTime >= existing.time) {
            latestByProject[msg.projectId] = {
              id: msg.id,
              text: msg.text || '',
              senderName: msg.senderName || '',
              createdAt: msg.createdAt,
              time: msgTime,
              isMe: checkIsMe(msg),
            }
          }
        })

        if (channelInitialDoneRef.current) {
          Object.entries(latestByProject).forEach(([projId, info]) => {
            const prevInfo = prevChannelLatestRef.current[projId]
            if (
              projId !== selectedProjectIdRef.current &&
              !info.isMe &&
              (!prevInfo || prevInfo.id !== info.id)
            ) {
              setUnreadProjects((prev) => ({ ...prev, [projId]: true }))
            }
          })
        }

        channelInitialDoneRef.current = true
        prevChannelLatestRef.current = latestByProject
        setChannelMeta(latestByProject)
      },
      (err) => {
        console.warn('Channel sync listener notice:', err.message)
      }
    )
    return () => unsubAll()
  }, [])

  // 2. Fetch realtime messages for the selected project
  useEffect(() => {
    if (!selectedProjectId) {
      setMessages([])
      return
    }

    isFirstSnapshot.current = true
    prevMessageIdsRef.current = new Set()
    userScrolledUpRef.current = false
    setShowScrollBottom(false)
    setUnreadProjects((prev) => {
      if (!prev[selectedProjectId]) return prev
      const next = { ...prev }
      delete next[selectedProjectId]
      return next
    })

    const q = query(
      collection(db, 'messages'),
      where('projectId', '==', selectedProjectId)
    )

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = []
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }))
        list.sort((a, b) => {
          const diff = new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
          if (diff !== 0) return diff
          return String(a.id).localeCompare(String(b.id))
        })

        // Trigger web desktop notification for genuinely newly arrived messages
        if (!isFirstSnapshot.current) {
          list.forEach((m) => {
            if (!prevMessageIdsRef.current.has(m.id) && !checkIsMe(m)) {
              const senderLabel = checkIsStaff(m) ? 'WWI Technical Team' : (m.senderName || 'Client')
              sendWebNotification(`${senderLabel}`, {
                body: m.text,
                tag: `msg-${m.id}`,
              })
            }
          })
        }

        const isInitial = isFirstSnapshot.current
        isFirstSnapshot.current = false
        prevMessageIdsRef.current = new Set(list.map((m) => m.id))
        setMessages(list)

        if (isInitial) {
          setTimeout(() => scrollToBottom(false), 50)
        } else if (!userScrolledUpRef.current) {
          setTimeout(() => scrollToBottom(true), 50)
        }
      },
      (err) => {
        console.warn('Messages listener notice:', err.message)
        showError(`Chat sync error: ${err.message}`)
      }
    )

    return () => unsub()
  }, [selectedProjectId])

  const handleRequestPermission = async () => {
    const perm = await requestNotificationPermission()
    setNotificationPermission(perm)
    if (perm === 'granted') {
      showSuccess('Web notifications enabled! You will be alerted when clients send messages.')
      sendWebNotification('Notifications Enabled', {
        body: 'Client message alerts are now active on this device.',
      })
    } else if (perm === 'denied') {
      showError('Notification permission was blocked in browser settings.')
    }
  }

  const handleSendMessage = async (e) => {
    e.preventDefault()
    if (!newMessage.trim() || !selectedProjectId) return

    const selectedPrj = projects.find((p) => p.id === selectedProjectId)
    setSending(true)

    try {
      const myName = userProfile?.name || userProfile?.displayName || 'WWI Executive Admin'
      const myEmail = userProfile?.email || user?.email || 'admin@wwi.org.in'
      const myId = userProfile?.id || user?.uid || 'admin-user'

      await addDoc(collection(db, 'messages'), {
        projectId: selectedProjectId,
        projectName: selectedPrj?.name || 'Project',
        organizationId: selectedPrj?.organizationId || null,
        senderId: myId,
        senderName: myName,
        senderEmail: myEmail,
        senderRole: userProfile?.role || 'super_admin',
        isStaff: true,
        text: newMessage.trim(),
        replyTo: replyingTo
          ? {
              id: replyingTo.id,
              senderName: replyingTo.senderName || (checkIsStaff(replyingTo) ? 'WWI Team' : 'Client'),
              text: replyingTo.text || '',
              isStaff: checkIsStaff(replyingTo),
            }
          : null,
        createdAt: new Date().toISOString(),
      })

      setNewMessage('')
      setReplyingTo(null)
      userScrolledUpRef.current = false
      setTimeout(() => scrollToBottom(true), 50)
    } catch (err) {
      showError(err.message || 'Failed to deliver message')
    } finally {
      setSending(false)
    }
  }

  const activeProject = projects.find((p) => p.id === selectedProjectId)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Project Conversations"
        description="Encrypted, audit-logged communications with client teams on active project deliverables."
      />

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-[640px] max-h-[640px] bg-white border border-wwi-border rounded-lg overflow-hidden shadow-sm">
        {/* Left Col: Projects Selector */}
        <div className="lg:col-span-1 border-r border-wwi-border flex flex-col h-full min-h-0 overflow-hidden bg-wwi-surface/30">
          <div className="p-3.5 border-b border-wwi-border bg-white shrink-0">
            <span className="text-xs font-semibold text-wwi-text uppercase tracking-wider">
              Project Channels
            </span>
          </div>
          <div className="flex-1 overflow-y-auto min-h-0 divide-y divide-wwi-border">
            {projects.map((p) => {
              const isSelected = p.id === selectedProjectId
              const meta = channelMeta[p.id]
              const hasUnread = Boolean(unreadProjects[p.id])
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedProjectId(p.id)
                    setSearchParams({ projectId: p.id }, { replace: true })
                    setReplyingTo(null)
                  }}
                  className={`w-full text-left p-3.5 transition-colors ${
                    isSelected ? 'bg-wwi-selected text-wwi-text font-medium' : 'hover:bg-neutral-50 text-neutral-600'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-mono text-neutral-400">{p.code || 'PRJ'}</span>
                      {hasUnread && (
                        <span className="w-2 h-2 rounded-full bg-blue-600" title="New message" />
                      )}
                    </div>
                    <Badge variant="neutral" size="xs">
                      {p.status}
                    </Badge>
                  </div>
                  <div className="text-xs font-semibold text-wwi-text truncate">{p.name}</div>
                  <div className="text-[10px] text-wwi-muted truncate mt-0.5">
                    {p.organizationName}
                  </div>
                  {meta?.text && (
                    <div className="text-[10px] text-neutral-500 truncate mt-1">
                      {meta.senderName ? `${meta.senderName}: ` : ''}{meta.text}
                    </div>
                  )}
                </button>
              )
            })}
            {projects.length === 0 && (
              <div className="p-6 text-center text-xs text-wwi-muted">No projects found.</div>
            )}
          </div>
        </div>

        {/* Right 3 Cols: Message Thread */}
        <div className="lg:col-span-3 flex flex-col h-full min-h-0 overflow-hidden bg-white relative">
          {/* Permission Prompt Banner */}
          {notificationPermission === 'default' && !promptDismissed && isNotificationSupported() && (
            <div className="px-4 py-2.5 bg-neutral-900 text-white flex items-center justify-between text-xs shrink-0 animate-in fade-in">
              <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4 text-amber-400 shrink-0 animate-bounce" />
                <span>
                  <strong>Enable Web Push Notifications:</strong> Receive instant desktop alerts when clients send messages.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleRequestPermission}
                  className="px-2.5 py-1 rounded bg-white text-black text-xs font-semibold hover:bg-neutral-100 transition"
                >
                  Allow Notifications
                </button>
                <button
                  type="button"
                  onClick={() => setPromptDismissed(true)}
                  className="text-neutral-400 hover:text-white text-xs px-1"
                >
                  ✕
                </button>
              </div>
            </div>
          )}

          {/* Active project header */}
          <div className="p-3.5 border-b border-wwi-border flex items-center justify-between shrink-0 bg-white">
            <div>
              <div className="text-xs font-semibold text-wwi-text">
                {activeProject ? activeProject.name : 'Select a project channel'}
              </div>
              <div className="text-[11px] text-wwi-muted">
                {activeProject ? `${activeProject.organizationName} • Code: ${activeProject.code}` : ''}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {notificationPermission === 'granted' ? (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-green-50 text-green-700 border border-green-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                  Live Alerts Active
                </span>
              ) : notificationPermission === 'denied' ? (
                <span className="text-[11px] text-neutral-400" title="Notifications blocked in browser permissions">
                  Alerts Muted
                </span>
              ) : (
                <Button
                  variant="outline"
                  size="xs"
                  icon={Bell}
                  onClick={handleRequestPermission}
                >
                  Enable Alerts
                </Button>
              )}
              {activeProject && (
                <Badge variant="neutral" size="xs">
                  Realtime Channel
                </Badge>
              )}
            </div>
          </div>

          {/* Messages list - Fully scrollable container with min-h-0 */}
          <div
            ref={chatContainerRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto min-h-0 p-4 space-y-4 overscroll-contain"
          >
            {messages.map((m) => {
              const isMe = checkIsMe(m)
              const isStaffMsg = checkIsStaff(m)

              return (
                <div
                  key={m.id}
                  className={`flex items-start gap-2.5 group ${isMe ? 'flex-row-reverse' : ''}`}
                >
                  {/* Sender Avatar */}
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 shadow-sm ${
                      isStaffMsg
                        ? 'bg-neutral-900 text-white border border-neutral-700'
                        : 'bg-blue-600 text-white'
                    }`}
                    title={isStaffMsg ? 'Work Wizards Innovations Team' : 'Client Organization'}
                  >
                    {isStaffMsg ? 'WWI' : getInitials(m.senderName || 'C')}
                  </div>

                  {/* Message Bubble Container */}
                  <div className={`max-w-md flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`rounded-xl p-3 text-xs shadow-sm relative ${
                        isMe
                          ? 'bg-neutral-900 text-white rounded-tr-none'
                          : 'bg-neutral-50 text-neutral-900 border border-neutral-200 rounded-tl-none'
                      }`}
                    >
                      {/* Sender Header */}
                      <div className="flex items-center justify-between gap-3 mb-1.5 text-[10px] pb-1 border-b border-black/10 dark:border-white/10">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold">
                            {m.senderName || (isStaffMsg ? 'WWI Team' : 'Client')}
                          </span>
                          {isStaffMsg ? (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-neutral-800 text-amber-300 border border-neutral-700">
                              WWI Admin
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-medium bg-blue-100 text-blue-800">
                              Client
                            </span>
                          )}
                        </div>
                        <span className="opacity-70 font-mono text-[9px]">
                          {formatDateKolkata(m.createdAt, 'hh:mm a')}
                        </span>
                      </div>

                      {/* Quoted Reply Block */}
                      {m.replyTo && (
                        <div
                          className={`mb-2 p-2 rounded text-[11px] border-l-2 ${
                            isMe
                              ? 'bg-white/10 border-amber-400 text-neutral-200'
                              : 'bg-neutral-200/70 border-neutral-800 text-neutral-800'
                          }`}
                        >
                          <div className="font-semibold flex items-center gap-1 text-[10px] opacity-90">
                            <CornerUpLeft className="w-2.5 h-2.5" />
                            <span>Replying to {m.replyTo.senderName}:</span>
                          </div>
                          <p className="line-clamp-2 italic text-[10px] opacity-80 mt-0.5">
                            "{m.replyTo.text}"
                          </p>
                        </div>
                      )}

                      {/* Main Message Text */}
                      <div className="leading-relaxed whitespace-pre-wrap">{m.text}</div>
                    </div>

                    {/* Quick Action: Reply Button */}
                    <div className="mt-1 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingTo(m)
                          inputRef.current?.focus()
                        }}
                        className="text-[10px] text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 font-medium flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-neutral-100 transition"
                      >
                        <CornerUpLeft className="w-3 h-3" />
                        Reply
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}

            {messages.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-wwi-muted text-xs">
                <MessageSquare className="w-8 h-8 text-neutral-300 mb-2" />
                <p>No messages in this project channel yet.</p>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  Start the conversation below.
                </p>
              </div>
            )}
          </div>

          {/* Floating "Scroll to latest" button when user scrolled up */}
          {showScrollBottom && (
            <button
              type="button"
              onClick={() => scrollToBottom(true)}
              className="absolute bottom-16 right-6 px-3 py-1.5 rounded-full bg-neutral-900 text-white text-[11px] font-semibold shadow-xl border border-neutral-700 hover:bg-black transition-all flex items-center gap-1.5 z-20 animate-in fade-in slide-in-from-bottom-2 cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5" />
              Scroll to latest
            </button>
          )}

          {/* Active Reply Banner */}
          {replyingTo && (
            <div className="px-4 py-2 bg-neutral-100 border-t border-neutral-200 flex items-center justify-between text-xs animate-in slide-in-from-bottom-2">
              <div className="flex items-center gap-2 truncate">
                <CornerUpLeft className="w-3.5 h-3.5 text-neutral-600 shrink-0" />
                <span className="text-neutral-500">
                  Replying to <strong className="text-neutral-900">{replyingTo.senderName}</strong>:
                </span>
                <span className="text-neutral-600 italic truncate max-w-sm sm:max-w-md">
                  "{replyingTo.text}"
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReplyingTo(null)}
                className="text-neutral-400 hover:text-neutral-800 p-1 text-xs"
                title="Cancel reply"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Message Input Box */}
          <form
            onSubmit={handleSendMessage}
            className="p-3 border-t border-wwi-border bg-white flex items-center gap-2"
          >
            <input
              ref={inputRef}
              type="text"
              placeholder={replyingTo ? `Reply to ${replyingTo.senderName}...` : "Type your message to the client project team..."}
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              disabled={!selectedProjectId || sending}
              className="flex-1 bg-wwi-surface border border-wwi-border rounded px-3 py-2 text-xs text-wwi-text placeholder:text-neutral-400 focus:outline-none focus:border-wwi-dark focus:bg-white"
            />
            <Button
              type="submit"
              variant="primary"
              size="md"
              icon={Send}
              loading={sending}
              disabled={!selectedProjectId || !newMessage.trim()}
            >
              Send
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
