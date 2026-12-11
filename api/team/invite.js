import { authenticateRequest } from '../_lib/authMiddleware.js'
import { getFirebaseAdmin } from '../_lib/firebaseAdmin.js'
import { logActivity } from '../_lib/audit.js'

const ALLOWED_STAFF_ROLES = ['super_admin', 'admin', 'team_member']

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const caller = await authenticateRequest(req, res, ['super_admin', 'admin'])
  if (!caller) return

  const {
    name,
    email,
    username,
    role = 'team_member',
    designation = 'Software Engineer',
    title,
    portalAccess,
    temporaryPassword,
  } = req.body || {}

  if (!email || !name) {
    return res.status(400).json({ error: 'name and email are required' })
  }

  if (!ALLOWED_STAFF_ROLES.includes(role)) {
    return res.status(400).json({ error: 'Invalid staff role specified' })
  }

  if (role === 'super_admin' && caller.role !== 'super_admin') {
    return res.status(403).json({ error: 'Only a Super Admin can provision another Super Admin' })
  }

  const fbAdmin = getFirebaseAdmin()
  const auth = fbAdmin.auth()
  const db = fbAdmin.firestore()

  try {
    const cleanEmail = email.trim().toLowerCase()
    const finalUsername = (username || cleanEmail.split('@')[0] || 'staff').trim().toLowerCase()
    const tempPass = (temporaryPassword || '').trim() || Math.random().toString(36).slice(-8) + 'A1!'
    const finalDesignation = (designation || title || 'Team Member').trim()

    let userUid = null
    let userRecord = null

    try {
      userRecord = await auth.getUserByEmail(cleanEmail)
      userUid = userRecord.uid
      await auth.updateUser(userUid, {
        displayName: name.trim(),
        password: tempPass,
      })
    } catch {
      try {
        userRecord = await auth.createUser({
          email: cleanEmail,
          displayName: name.trim(),
          password: tempPass,
          emailVerified: true,
        })
        userUid = userRecord.uid
      } catch (authCreateErr) {
        console.warn('Firebase Auth staff creation note (using Firestore profile):', authCreateErr.message)
        userUid = `staff_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`
      }
    }

    if (userRecord?.uid) {
      try {
        await auth.setCustomUserClaims(userRecord.uid, {
          role,
          isStaff: true,
        })
      } catch (claimErr) {
        console.warn('Custom claims note:', claimErr.message)
      }
    }

    const nowIso = new Date().toISOString()

    await db.collection('users').doc(userUid).set({
      email: cleanEmail,
      username: finalUsername,
      name: name.trim(),
      displayName: name.trim(),
      role,
      designation: finalDesignation,
      title: finalDesignation,
      portalAccess: Array.isArray(portalAccess) ? portalAccess : null,
      isStaff: true,
      organizationId: null,
      invitedBy: caller.uid,
      invitedByEmail: caller.email,
      invitedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
      isSuspended: false,
      temporaryPassword: tempPass,
      password: tempPass,
    }, { merge: true })

    await logActivity({
      actorUid: caller.uid,
      actorEmail: caller.email,
      actorRole: caller.role,
      action: 'PROVISION_TEAM_MEMBER',
      entityType: 'user',
      entityId: userUid,
      metadata: {
        email: cleanEmail,
        username: finalUsername,
        name: name.trim(),
        role,
        designation: finalDesignation,
      },
    })

    return res.status(200).json({
      success: true,
      message: `Team member credentials created for ${cleanEmail}`,
      user: {
        uid: userUid,
        email: cleanEmail,
        username: finalUsername,
        name: name.trim(),
        role,
        designation: finalDesignation,
        portalAccess: Array.isArray(portalAccess) ? portalAccess : null,
        password: tempPass,
      },
      temporaryPassword: tempPass,
    })
  } catch (err) {
    console.error('Team invite error:', err)
    return res.status(500).json({ error: err.message || 'Failed to provision team member' })
  }
}
