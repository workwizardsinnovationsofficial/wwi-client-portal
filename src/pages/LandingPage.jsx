import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  FolderKanban,
  FileBox,
  CreditCard,
  PhoneCall,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  FileText,
  BellRing,
} from 'lucide-react'
import { Button } from '../components/common/Button'
import { WwiLogo } from '../components/common/WwiLogo'

export function LandingPage() {
  const { user, isStaff } = useAuth()
  const [activeTab, setActiveTab] = useState('progress')

  return (
    <div className="min-h-screen bg-white text-wwi-text selection:bg-neutral-200 selection:text-black flex flex-col font-sans">
      {/* 1. Header Navigation Bar */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-white/95 border-b border-wwi-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <a
            href="https://wwi.org.in"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 group hover:opacity-85 transition"
            title="Visit Work Wizards Innovations Official Website (https://wwi.org.in)"
          >
            <WwiLogo
              size="md"
              title="Work Wizards Innovations"
              subtitle="Enterprise Client & Operations Portal"
            />
          </a>

          <nav className="hidden md:flex items-center gap-6 text-xs text-neutral-600 font-medium">
            <a href="#features" className="hover:text-black transition">
              Capabilities
            </a>
            <a href="#showcase" className="hover:text-black transition">
              Workspace Preview
            </a>
            <a
              href="https://wwi.org.in"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-black transition flex items-center gap-1 text-neutral-700"
            >
              Company Website
              <ExternalLink className="w-3 h-3" />
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link to={user ? (isStaff ? '/admin' : '/portal') : '/login'}>
              <Button variant="primary" size="sm" className="font-semibold">
                {user ? 'Open Dashboard' : 'Portal Sign In'} <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* 2. Hero Section (White primary, Grey highlights, Black secondary CTA) */}
      <section className="relative pt-16 pb-16 md:pt-24 md:pb-20 border-b border-wwi-border bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-neutral-300 bg-neutral-100 text-xs text-neutral-700">
            <span className="w-2 h-2 rounded-full bg-neutral-900 inline-block" />
            <span className="font-semibold text-neutral-900">Work Wizards Innovations Pvt Ltd</span>
            <span className="text-neutral-400">•</span>
            <span className="text-neutral-600">wwimail.in Portal</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-neutral-950 max-w-4xl mx-auto leading-tight">
            Manage Your Project Progress at a{' '}
            <span className="bg-neutral-100 px-2.5 py-0.5 rounded-lg border border-neutral-200 text-neutral-900 inline-block">
              Single Dashboard
            </span>
          </h1>

          <p className="text-base sm:text-lg text-neutral-600 max-w-2xl mx-auto leading-relaxed">
            Real-time visibility into sprint milestones, architectural specifications, invoice verification with payment proof uploads, and direct communication with WWI leads.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link to={user ? (isStaff ? '/admin' : '/portal') : '/login'} className="w-full sm:w-auto">
              <button className="w-full sm:w-auto px-6 py-3 rounded-lg bg-neutral-950 text-white font-bold text-sm hover:bg-neutral-800 transition-all shadow-sm flex items-center justify-center gap-2">
                {user ? 'Go to Your Workspace' : 'Sign In to Portal'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </Link>
            <a
              href="https://wwi.org.in"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-6 py-3 rounded-lg border border-neutral-300 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 font-semibold text-sm transition-all flex items-center justify-center gap-2"
            >
              Visit Work Wizards Innovations
              <ExternalLink className="w-3.5 h-3.5 text-neutral-600" />
            </a>
          </div>

          <div className="pt-6 flex flex-wrap items-center justify-center gap-y-2 gap-x-6 text-xs text-neutral-600">
            <div className="flex items-center gap-1.5 bg-neutral-100 px-3 py-1.5 rounded-full border border-neutral-200">
              <CheckCircle2 className="w-3.5 h-3.5 text-neutral-900" />
              <span>Real-time Velocity Updates</span>
            </div>
            <div className="flex items-center gap-1.5 bg-neutral-100 px-3 py-1.5 rounded-full border border-neutral-200">
              <CheckCircle2 className="w-3.5 h-3.5 text-neutral-900" />
              <span>Cloudflare R2 Document Vault</span>
            </div>
            <div className="flex items-center gap-1.5 bg-neutral-100 px-3 py-1.5 rounded-full border border-neutral-200">
              <CheckCircle2 className="w-3.5 h-3.5 text-neutral-900" />
              <span>Instant Invoice Verification</span>
            </div>
            <div className="flex items-center gap-1.5 bg-neutral-100 px-3 py-1.5 rounded-full border border-neutral-200">
              <CheckCircle2 className="w-3.5 h-3.5 text-neutral-900" />
              <span>Direct Support & Call Requests</span>
            </div>
          </div>
        </div>

        {/* 3. Interactive Workspace Showcase */}
        <div id="showcase" className="max-w-5xl mx-auto px-4 sm:px-6 mt-12">
          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 shadow-sm p-4 sm:p-6">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-neutral-300 inline-block" />
                <span className="w-2.5 h-2.5 rounded-full bg-neutral-400 inline-block" />
                <span className="w-2.5 h-2.5 rounded-full bg-neutral-900 inline-block" />
                <span className="ml-2 font-mono text-[11px] text-neutral-600">
                  wwimail.in / portal-overview
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded bg-neutral-900 text-white font-mono text-[10px]">
                LIVE SYNC ACTIVE
              </span>
            </div>

            <div className="pt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 border-b border-neutral-200 pb-4">
              <button
                type="button"
                onClick={() => setActiveTab('progress')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-2 ${
                  activeTab === 'progress'
                    ? 'bg-neutral-900 text-white'
                    : 'bg-white border border-neutral-200 text-neutral-600 hover:bg-neutral-100 hover:text-black'
                }`}
              >
                <FolderKanban className="w-3.5 h-3.5" />
                Project Progress
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('deliverables')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-2 ${
                  activeTab === 'deliverables'
                    ? 'bg-neutral-900 text-white'
                    : 'bg-white border border-neutral-200 text-neutral-600 hover:bg-neutral-100 hover:text-black'
                }`}
              >
                <FileBox className="w-3.5 h-3.5" />
                Deliverables & Docs
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('invoicing')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-2 ${
                  activeTab === 'invoicing'
                    ? 'bg-neutral-900 text-white'
                    : 'bg-white border border-neutral-200 text-neutral-600 hover:bg-neutral-100 hover:text-black'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                Invoice Verification
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('support')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-2 ${
                  activeTab === 'support'
                    ? 'bg-neutral-900 text-white'
                    : 'bg-white border border-neutral-200 text-neutral-600 hover:bg-neutral-100 hover:text-black'
                }`}
              >
                <PhoneCall className="w-3.5 h-3.5" />
                Request a Call
              </button>
            </div>

            {activeTab === 'progress' && (
              <div className="py-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-mono text-neutral-500 uppercase tracking-wider">
                      Active Development • Sprint 4
                    </span>
                    <h3 className="text-lg font-bold text-neutral-900">
                      Enterprise Cloud Architecture & Mobile Suite
                    </h3>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-black text-neutral-900">78%</span>
                    <span className="text-xs text-neutral-500 block">Milestones Completed</span>
                  </div>
                </div>

                <div className="w-full bg-neutral-200 rounded-full h-3 overflow-hidden border border-neutral-300">
                  <div className="bg-neutral-900 h-full rounded-full transition-all duration-700" style={{ width: '78%' }} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 text-xs">
                  <div className="p-3 bg-white border border-neutral-200 rounded-lg">
                    <span className="text-neutral-500 block text-[11px]">Next Milestone:</span>
                    <span className="font-semibold text-neutral-900">Staging Release & UAT Deploy</span>
                  </div>
                  <div className="p-3 bg-white border border-neutral-200 rounded-lg">
                    <span className="text-neutral-500 block text-[11px]">Sprint Delivery Date:</span>
                    <span className="font-semibold text-neutral-900">On Track</span>
                  </div>
                  <div className="p-3 bg-white border border-neutral-200 rounded-lg">
                    <span className="text-neutral-500 block text-[11px]">Assigned Engineering Lead:</span>
                    <span className="font-semibold text-neutral-900">WWI Tech Team Lead</span>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'deliverables' && (
              <div className="py-5 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-800 font-semibold">Client Deliverable Vault (Cloudflare R2 Storage)</span>
                  <span className="text-neutral-600 text-[11px] font-mono">Verified Files</span>
                </div>
                <div className="space-y-2">
                  <div className="p-3 bg-white border border-neutral-200 rounded-lg flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <FileText className="w-5 h-5 text-neutral-600" />
                      <div>
                        <div className="font-semibold text-neutral-900">API_Architecture_Specification_v2.4.pdf</div>
                        <div className="text-[11px] text-neutral-500">4.2 MB • Stored on Cloudflare R2</div>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-neutral-900 text-white text-[10px] font-semibold">
                      Live in Vault
                    </span>
                  </div>
                  <div className="p-3 bg-white border border-neutral-200 rounded-lg flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <FileText className="w-5 h-5 text-neutral-600" />
                      <div>
                        <div className="font-semibold text-neutral-900">Security_Audit_and_Review_Doc.pdf</div>
                        <div className="text-[11px] text-neutral-500">Official Deliverable • 1.8 MB</div>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-neutral-200 text-neutral-800 text-[10px] font-semibold">
                      Ready to Download
                    </span>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'invoicing' && (
              <div className="py-5 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-800 font-semibold">Instant Payment Proof & Settlement</span>
                  <span className="text-neutral-500 text-[11px]">UTR Verification Workflow</span>
                </div>
                <div className="p-4 bg-white border border-neutral-200 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono text-xs font-bold text-neutral-900">INV-2026-004</span>
                      <div className="text-xs text-neutral-500">Milestone 2 Delivery Payment</div>
                    </div>
                    <span className="px-2.5 py-1 rounded bg-neutral-100 border border-neutral-300 text-neutral-800 text-xs font-semibold">
                      Verification Pending
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs pt-2 border-t border-neutral-200">
                    <div>
                      <span className="text-neutral-500 block text-[10px]">Amount:</span>
                      <span className="font-mono font-bold text-neutral-900">₹75,000 INR</span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[10px]">UTR Reference:</span>
                      <span className="font-mono text-neutral-900">HDFC99823411</span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[10px]">Receipt Screenshot:</span>
                      <span className="text-neutral-800 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-neutral-900" /> Attached
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'support' && (
              <div className="py-5 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-800 font-semibold">Direct Communication & Assistance</span>
                  <span className="text-neutral-600 text-[11px]">Dedicated WWI Team Lead</span>
                </div>
                <div className="p-4 bg-white border border-neutral-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-neutral-900 text-sm flex items-center gap-1.5">
                      <PhoneCall className="w-4 h-4 text-neutral-800" />
                      Request a Call with Engineering Team
                    </div>
                    <p className="text-xs text-neutral-600 mt-0.5">
                      Need clarification or sprint discussion? Request a callback directly with your assigned WWI team member.
                    </p>
                  </div>
                  <Link to="/login">
                    <span className="inline-block px-4 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white font-semibold text-xs whitespace-nowrap transition">
                      Sign In to Schedule
                    </span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. Core Capabilities Grid */}
      <section id="features" className="py-16 bg-neutral-50 border-b border-wwi-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center space-y-2 max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-4xl font-extrabold text-neutral-950">
              Engineered for Frictionless Collaboration
            </h2>
            <p className="text-sm text-neutral-600">
              Everything clients and WWI engineering teams need to track deliverables, payments, and project updates in real time.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-6 rounded-xl border border-neutral-200 bg-white space-y-3 hover:border-neutral-400 transition">
              <div className="w-10 h-10 rounded-lg bg-neutral-100 border border-neutral-200 text-neutral-900 flex items-center justify-center">
                <FolderKanban className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-neutral-950">Detailed Milestone Updates</h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Track sprint health, completed tasks, work in progress, blockers, and next actions updated live by your assigned WWI team.
              </p>
            </div>

            <div className="p-6 rounded-xl border border-neutral-200 bg-white space-y-3 hover:border-neutral-400 transition">
              <div className="w-10 h-10 rounded-lg bg-neutral-100 border border-neutral-200 text-neutral-900 flex items-center justify-center">
                <FileBox className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-neutral-950">Cloudflare R2 Document Vault</h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Upload and download architectural specifications, API schemas, review PDFs, and release packages via secure presigned links.
              </p>
            </div>

            <div className="p-6 rounded-xl border border-neutral-200 bg-white space-y-3 hover:border-neutral-400 transition">
              <div className="w-10 h-10 rounded-lg bg-neutral-100 border border-neutral-200 text-neutral-900 flex items-center justify-center">
                <CreditCard className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-neutral-950">One-Click Proof Verification</h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Upload payment screenshots and UTR references directly on invoices. Download official GST tax invoice PDFs anytime.
              </p>
            </div>

            <div className="p-6 rounded-xl border border-neutral-200 bg-white space-y-3 hover:border-neutral-400 transition">
              <div className="w-10 h-10 rounded-lg bg-neutral-100 border border-neutral-200 text-neutral-900 flex items-center justify-center">
                <BellRing className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-neutral-950">Realtime Project Chat</h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Channelized messaging per project with instant replies, quoted threads, and desktop notifications.
              </p>
            </div>

            <div className="p-6 rounded-xl border border-neutral-200 bg-white space-y-3 hover:border-neutral-400 transition">
              <div className="w-10 h-10 rounded-lg bg-neutral-100 border border-neutral-200 text-neutral-900 flex items-center justify-center">
                <PhoneCall className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-neutral-950">Assigned Support & Callbacks</h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Tickets and callback requests route directly to the WWI team member assigned to your organization.
              </p>
            </div>

            <div className="p-6 rounded-xl border border-neutral-200 bg-white space-y-3 hover:border-neutral-400 transition">
              <div className="w-10 h-10 rounded-lg bg-neutral-100 border border-neutral-200 text-neutral-900 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-neutral-950">Role-Governed Isolation</h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Unified sign-in redirects each user strictly to their authorized workspace—isolated per organization and assigned team role.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. About Work Wizards Innovations Banner */}
      <section className="py-14 border-b border-wwi-border bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="p-8 sm:p-10 rounded-2xl border border-neutral-200 bg-neutral-100 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2 text-center md:text-left">
              <span className="text-[11px] font-mono uppercase tracking-wider text-neutral-500">
                Work Wizards Innovations Pvt Ltd
              </span>
              <h3 className="text-2xl font-bold text-neutral-950">
                Enterprise Software, Cloud & AI Systems
              </h3>
              <p className="text-xs text-neutral-600 max-w-xl leading-relaxed">
                We engineer scalable cloud backends, modern web applications, high-throughput data platforms, and cross-platform solutions for global businesses.
              </p>
            </div>
            <a
              href="https://wwi.org.in"
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-2.5 rounded-lg bg-neutral-950 text-white font-bold text-xs hover:bg-neutral-800 transition-all shadow-sm flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              Explore Our Services
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </section>

      {/* 6. Official Footer */}
      <footer className="mt-auto bg-white border-t border-wwi-border py-10 text-xs text-neutral-600">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <a
              href="https://wwi.org.in"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:opacity-85 transition"
              title="Click to visit Work Wizards Innovations Pvt Ltd (https://wwi.org.in)"
            >
              <WwiLogo
                size="md"
                title="Work Wizards Innovations Pvt Ltd"
                subtitle="https://wwi.org.in"
              />
            </a>

            <div className="flex flex-wrap items-center justify-center gap-6 text-xs font-medium">
              <a
                href="https://wwi.org.in"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-black transition flex items-center gap-1"
              >
                Official Site
                <ExternalLink className="w-3 h-3" />
              </a>
              <Link to="/login" className="text-neutral-900 font-semibold hover:underline transition">
                Portal Sign In
              </Link>
              <Link to="/forgot-password" className="hover:text-black transition">
                Password Help
              </Link>
            </div>
          </div>

          <div className="pt-5 border-t border-wwi-border flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-neutral-500 text-center sm:text-left">
            <div>
              &copy; {new Date().getFullYear()} Work Wizards Innovations Pvt Ltd. All rights reserved.
            </div>
            <div className="font-medium text-neutral-600">
              Built with precision by{' '}
              <a
                href="https://wwi.org.in"
                target="_blank"
                rel="noopener noreferrer"
                className="text-neutral-950 hover:underline font-semibold"
              >
                Work Wizards Innovations Pvt Ltd
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
