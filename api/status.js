import { authenticateRequest } from './_lib/authMiddleware.js'

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const caller = await authenticateRequest(req, res, ['super_admin', 'admin', 'team_member'])
  if (!caller) return

  const firebaseAdminConfigured = Boolean(
    process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
    process.env.FIREBASE_ADMIN_PRIVATE_KEY &&
    !process.env.FIREBASE_ADMIN_CLIENT_EMAIL.includes('xxxxx')
  )

  const r2Configured = Boolean(
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    !process.env.R2_ACCESS_KEY_ID.includes('your_r2_') &&
    !process.env.R2_SECRET_ACCESS_KEY.includes('your_r2_')
  )

  return res.status(200).json({
    firebaseProjectId: process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'client-portal-9326',
    firebaseAdminConfigured,
    r2Configured,
    r2BucketName: process.env.R2_BUCKET_NAME || 'wwi-client-portal',
    r2AccountId: process.env.R2_ACCOUNT_ID || '6c28b0e0827eba9ab14775371b708494',
    appBaseUrl: process.env.APP_BASE_URL || process.env.VITE_APP_BASE_URL || 'https://wwimail.in',
    appDomain: process.env.VITE_APP_DOMAIN || 'wwimail.in',
  })
}
