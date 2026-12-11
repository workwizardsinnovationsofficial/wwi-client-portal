import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { collection, addDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { Button } from '../../components/common/Button'
import { Input } from '../../components/common/Input'
import { WwiLogo } from '../../components/common/WwiLogo'
import { ArrowLeft, CheckCircle2, AlertCircle, Send } from 'lucide-react'

export function ForgotPassword() {
  const [formData, setFormData] = useState({
    requesterName: '',
    accountIdentifier: '',
    projectName: '',
    contactDetails: '',
    notes: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!formData.requesterName.trim() || !formData.projectName.trim() || !formData.contactDetails.trim()) {
      setError('Please fill in your name, project name, and contact details.')
      return
    }

    setLoading(true)
    try {
      const nowIso = new Date().toISOString()
      const reqNum = `PWR-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`

      await addDoc(collection(db, 'passwordResetRequests'), {
        requestNumber: reqNum,
        requesterName: formData.requesterName.trim(),
        accountIdentifier: formData.accountIdentifier.trim(),
        projectName: formData.projectName.trim(),
        contactDetails: formData.contactDetails.trim(),
        notes: formData.notes.trim(),
        status: 'pending',
        createdAt: nowIso,
        updatedAt: nowIso,
      })

      try {
        await addDoc(collection(db, 'activityLogs'), {
          actorUid: 'anonymous',
          actorEmail: formData.accountIdentifier.trim() || formData.contactDetails.trim(),
          actorRole: 'requester',
          action: 'PASSWORD_RETRIEVAL_REQUESTED',
          entityType: 'passwordResetRequest',
          entityId: reqNum,
          metadata: {
            requesterName: formData.requesterName.trim(),
            projectName: formData.projectName.trim(),
          },
          timestamp: nowIso,
        })
      } catch {
        // Non-blocking
      }

      setSuccess(true)
    } catch (err) {
      console.error('Password request error:', err)
      setError(err.message || 'Failed to submit password request to administrator. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-white flex flex-col justify-between py-10 px-4 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between max-w-md w-full mx-auto">
        <a
          href="https://wwi.org.in"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:opacity-85 transition"
        >
          <WwiLogo size="sm" title="Work Wizards Innovations" />
        </a>
        <Link
          to="/login"
          className="text-xs text-wwi-muted hover:text-wwi-text transition flex items-center gap-1 font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Sign In
        </Link>
      </div>

      <div className="max-w-md w-full mx-auto my-8">
        <div className="border border-wwi-border rounded-xl p-8 bg-white shadow-sm">
          <div className="mb-6">
            <h1 className="text-xl font-bold tracking-tight text-wwi-text">
              Request Password Retrieval
            </h1>
            <p className="text-xs text-wwi-muted mt-1">
              Submit your project and contact details to the WWI Administrator. Your updated password will be sent to your provided contact details.
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3 rounded bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-neutral-100 border border-neutral-300 text-xs text-neutral-900 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-neutral-900 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Request Sent to WWI Administrator</div>
                  <div className="mt-1 text-neutral-700 leading-relaxed">
                    Your password retrieval request for <strong>{formData.projectName}</strong> has been logged. Our admin will update your credentials and send the new password to{' '}
                    <span className="font-semibold underline">{formData.contactDetails}</span>.
                  </div>
                </div>
              </div>
              <Link to="/login" className="block">
                <Button variant="primary" className="w-full">
                  Return to Sign In
                </Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Your Full Name"
                required
                placeholder="e.g. Rajesh Sharma"
                value={formData.requesterName}
                onChange={(e) => setFormData({ ...formData, requesterName: e.target.value })}
              />

              <Input
                label="Project Name / Organization"
                required
                placeholder="e.g. Cloud ERP Modernization / Apex Solutions"
                value={formData.projectName}
                onChange={(e) => setFormData({ ...formData, projectName: e.target.value })}
              />

              <Input
                label="Account Username or Email (if known)"
                placeholder="e.g. rajesh or rajesh@apex.com"
                value={formData.accountIdentifier}
                onChange={(e) => setFormData({ ...formData, accountIdentifier: e.target.value })}
              />

              <Input
                label="Contact Details (Phone / WhatsApp / Email)"
                required
                placeholder="e.g. +91 98450 12345 or rajesh@apex.com"
                helperText="Updated password will be sent to these contact details"
                value={formData.contactDetails}
                onChange={(e) => setFormData({ ...formData, contactDetails: e.target.value })}
              />

              <div>
                <label className="text-xs font-medium text-wwi-text block mb-1">
                  Additional Note (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Any helpful context for the WWI administrator..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full bg-white border border-wwi-border rounded p-2.5 text-xs text-wwi-text focus:outline-none focus:border-wwi-dark resize-none"
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                icon={Send}
                loading={loading}
                className="w-full mt-2"
              >
                Send Request to Admin
              </Button>
            </form>
          )}
        </div>
      </div>

      <div className="text-center text-xs text-wwi-muted">
        Work Wizards Innovations Pvt Ltd &copy; {new Date().getFullYear()}
      </div>
    </div>
  )
}
