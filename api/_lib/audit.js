import { getFirebaseAdmin } from './firebaseAdmin.js'

/**
 * Record an immutable audit log entry into Cloud Firestore
 */
export async function logActivity({
  actorUid,
  actorEmail,
  actorRole,
  action,
  entityType,
  entityId,
  metadata = {},
}) {
  try {
    const fbAdmin = getFirebaseAdmin()
    const db = fbAdmin.firestore()
    
    // Sanitize metadata to never include sensitive credentials, secrets, or undefined values
    const safeMeta = {}
    for (const [k, v] of Object.entries(metadata || {})) {
      if (v === undefined) continue
      if (['password', 'token', 'secret', 'privateKey'].includes(k)) continue
      safeMeta[k] = v
    }

    await db.collection('activityLogs').add({
      actorUid: actorUid || 'system',
      actorEmail: actorEmail || 'system@wwimail.in',
      actorRole: actorRole || 'system',
      action,
      entityType,
      entityId: entityId || null,
      metadata: safeMeta,
      timestamp: new Date().toISOString(),
    })
  } catch (err) {
    console.error('Audit log failed:', err.message)
    // Non-blocking, but logged
  }
}
