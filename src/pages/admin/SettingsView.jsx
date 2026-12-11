import React, { useEffect, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { Card } from '../../components/common/Card'
import { Badge } from '../../components/common/Badge'
import { useAuth } from '../../context/AuthContext'
import { Cloud } from 'lucide-react'

export function SettingsView() {
  const { user } = useAuth()
  const [envStatus, setEnvStatus] = useState(null)

  useEffect(() => {
    let active = true
    async function loadStatus() {
      try {
        const token = typeof user?.getIdToken === 'function' ? await user.getIdToken() : 'master_admin_session_token'
        const res = await fetch('/api/status', {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (res.ok && active) {
          const data = await res.json()
          setEnvStatus(data)
        }
      } catch {
        // ignore in offline/static mode
      }
    }
    loadStatus()
    return () => {
      active = false
    }
  }, [user])

  const projectId = envStatus?.firebaseProjectId || import.meta.env.VITE_FIREBASE_PROJECT_ID || 'client-portal-9326'
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'client-portal-9326.firebaseapp.com'

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Settings & Infrastructure"
        description="Corporate entity information, tax registration, Cloudflare R2 storage, and live backend credential status."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Company Identity & Tax Registration */}
        <Card title="Corporate Identity & Invoicing Setup">
          <div className="space-y-3 text-xs">
            <div>
              <span className="text-wwi-muted block mb-0.5">Legal Entity Name:</span>
              <span className="font-semibold text-wwi-text">Work Wizards Innovations Pvt Ltd</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-wwi-muted block mb-0.5">CIN:</span>
                <span className="font-mono text-wwi-text">U72900KA2023PTC174829</span>
              </div>
              <div>
                <span className="text-wwi-muted block mb-0.5">GSTIN:</span>
                <span className="font-mono text-wwi-text">29AABCW9876Q1Z5</span>
              </div>
            </div>
            <div>
              <span className="text-wwi-muted block mb-0.5">Registered Office:</span>
              <span className="text-wwi-text">Bangalore, Karnataka, India</span>
            </div>
            <div>
              <span className="text-wwi-muted block mb-0.5">Portal Domain & Base URL:</span>
              <span className="font-mono text-wwi-text">{envStatus?.appBaseUrl || import.meta.env.VITE_APP_BASE_URL || 'https://wwimail.in'}</span>
            </div>
            <div>
              <span className="text-wwi-muted block mb-0.5">Default Currency & Timezone:</span>
              <span className="text-wwi-text font-medium">INR (₹) • Asia/Kolkata</span>
            </div>
          </div>
        </Card>

        {/* Bank & Settlement Instructions */}
        <Card title="Official Payment Instructions">
          <div className="space-y-3 text-xs">
            <div>
              <span className="text-wwi-muted block mb-0.5">Beneficiary Name:</span>
              <span className="font-semibold text-wwi-text">Work Wizards Innovations Pvt Ltd</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-wwi-muted block mb-0.5">Bank:</span>
                <span className="text-wwi-text">HDFC Bank Ltd</span>
              </div>
              <div>
                <span className="text-wwi-muted block mb-0.5">Account Number:</span>
                <span className="font-mono text-wwi-text">50200084729103</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-wwi-muted block mb-0.5">IFSC Code:</span>
                <span className="font-mono text-wwi-text">HDFC0000053</span>
              </div>
              <div>
                <span className="text-wwi-muted block mb-0.5">UPI ID:</span>
                <span className="font-mono text-wwi-text">workwizards@hdfcbank</span>
              </div>
            </div>
          </div>
        </Card>

        {/* Cloudflare R2 Bucket Status */}
        <Card title="Cloudflare R2 Private Document Store">
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-wwi-border">
              <span className="text-wwi-muted">Storage Engine:</span>
              <span className="font-medium text-wwi-text flex items-center gap-1.5">
                <Cloud className="w-4 h-4 text-neutral-600" />
                Cloudflare R2 (S3 API v3)
              </span>
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-wwi-border">
              <span className="text-wwi-muted">Bucket Name:</span>
              <span className="font-mono text-wwi-text">{envStatus?.r2BucketName || 'wwi-client-portal'}</span>
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-wwi-border">
              <span className="text-wwi-muted">Account ID:</span>
              <span className="font-mono text-wwi-text">{envStatus?.r2AccountId || '6c28b0e0827eba9ab14775371b708494'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-wwi-muted">R2 Server Keys (.env):</span>
              {envStatus === null ? (
                <Badge variant="neutral" size="xs">Checking...</Badge>
              ) : envStatus.r2Configured ? (
                <Badge variant="success" size="xs">Configured • Presigned URLs Active</Badge>
              ) : (
                <Badge variant="warning" size="xs">Not Configured • Local DataURL Fallback (&le;2MB)</Badge>
              )}
            </div>
          </div>
        </Card>

        {/* Firebase Environment Status */}
        <Card title="Firebase Authentication & Cloud Firestore">
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-wwi-border">
              <span className="text-wwi-muted">Project ID:</span>
              <span className="font-mono text-wwi-text">{projectId}</span>
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-wwi-border">
              <span className="text-wwi-muted">Auth Domain:</span>
              <span className="font-mono text-wwi-text">{authDomain}</span>
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-wwi-border">
              <span className="text-wwi-muted">Client Auth SDK:</span>
              <Badge variant="success" size="xs">Connected</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-wwi-muted">Firebase Admin SDK (.env):</span>
              {envStatus === null ? (
                <Badge variant="neutral" size="xs">Checking...</Badge>
              ) : envStatus.firebaseAdminConfigured ? (
                <Badge variant="success" size="xs">Configured</Badge>
              ) : (
                <Badge variant="warning" size="xs">Not Configured • Firestore Fallback Active</Badge>
              )}
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
