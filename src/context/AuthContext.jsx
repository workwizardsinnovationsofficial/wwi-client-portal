import React, { createContext, useContext, useEffect, useState } from 'react'
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
} from 'firebase/auth'
import { doc, onSnapshot, getDoc, setDoc, collection, query, where, getDocs } from 'firebase/firestore'
import { auth, db } from '../lib/firebase'
import { ROLES, IS_ADMIN_ROLE, IS_EXECUTIVE_ADMIN } from '../lib/firestoreSchema'
import { getEffectivePortalAccess } from '../lib/permissions'

const AuthContext = createContext(null)

const DEFAULT_MASTER_USER = {
  uid: 'wwi-admin-9326',
  email: 'wwi-admin-9326@wwi.org.in',
  displayName: 'WWI Executive Admin',
}

const DEFAULT_UNIVERSAL_PASS = 'wwiPVTLTD@9326'

function ensureIdTokenMethod(userObj) {
  if (!userObj) return null
  if (typeof userObj.getIdToken !== 'function') {
    userObj.getIdToken = async () => {
      if (userObj.role === ROLES.SUPER_ADMIN || userObj.uid === 'wwi-admin-9326') {
        return 'master_admin_session_token'
      }
      return `user_${userObj.uid || 'session'}`
    }
  }
  return userObj
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('wwi_active_session')
      return saved ? ensureIdTokenMethod(JSON.parse(saved)) : null
    } catch {
      return null
    }
  })
  const [userProfile, setUserProfile] = useState(() => {
    try {
      const savedProfile = localStorage.getItem('wwi_user_profile')
      return savedProfile ? JSON.parse(savedProfile) : null
    } catch {
      return null
    }
  })
  const [impersonator, setImpersonator] = useState(() => {
    try {
      const savedImp = localStorage.getItem('wwi_admin_impersonator')
      return savedImp ? JSON.parse(savedImp) : null
    } catch {
      return null
    }
  })
  const [organization, setOrganization] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState(null)

  useEffect(() => {
    let unsubscribeDoc = null

    const savedSession = localStorage.getItem('wwi_active_session')
    const savedProfile = localStorage.getItem('wwi_user_profile')

    if (savedSession && savedProfile) {
      try {
        const parsedUser = ensureIdTokenMethod(JSON.parse(savedSession))
        const parsedProfile = JSON.parse(savedProfile)
        setUser(parsedUser)
        setUserProfile(parsedProfile)
        setLoading(false)

        if (parsedProfile.organizationId) {
          getDoc(doc(db, 'organizations', parsedProfile.organizationId))
            .then((orgSnap) => {
              if (orgSnap.exists()) {
                setOrganization({ id: orgSnap.id, ...orgSnap.data() })
              }
            })
            .catch((orgErr) => console.warn('Org restore notice:', orgErr))
        }

        const userRef = doc(db, 'users', parsedUser.uid)
        unsubscribeDoc = onSnapshot(
          userRef,
          async (snapshot) => {
            if (snapshot.exists()) {
              const freshData = { id: snapshot.id, ...snapshot.data() }
              if (freshData.isSuspended) {
                setAuthError('Your account has been suspended. Please contact Work Wizards Innovations administration.')
                localStorage.removeItem('wwi_active_session')
                localStorage.removeItem('wwi_user_profile')
                localStorage.removeItem('wwi_admin_impersonator')
                setImpersonator(null)
                setUser(null)
                setUserProfile(null)
                setOrganization(null)
                return
              }
              setUserProfile(freshData)
              try {
                localStorage.setItem('wwi_user_profile', JSON.stringify(freshData))
              } catch {
                // ignore storage quota errors
              }
              if (freshData.organizationId) {
                try {
                  const orgSnap = await getDoc(doc(db, 'organizations', freshData.organizationId))
                  if (orgSnap.exists()) {
                    setOrganization({ id: orgSnap.id, ...orgSnap.data() })
                  }
                } catch {
                  // non-blocking
                }
              } else {
                setOrganization(null)
              }
            }
          },
          (err) => {
            console.warn('Realtime snapshot notice:', err)
          }
        )
      } catch (e) {
        console.error('Session restore error:', e)
        setLoading(false)
      }
    }

    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      setAuthError(null)

      if (firebaseUser) {
        // Respect active local/impersonated session if already established
        if (localStorage.getItem('wwi_active_session')) {
          setLoading(false)
          return
        }

        setUser(firebaseUser)

        const userRef = doc(db, 'users', firebaseUser.uid)
        if (unsubscribeDoc) unsubscribeDoc()
        unsubscribeDoc = onSnapshot(
          userRef,
          async (snapshot) => {
            if (snapshot.exists()) {
              const data = snapshot.data()

              if (data.isSuspended) {
                setAuthError('Your account has been suspended. Please contact Work Wizards Innovations administration.')
                await signOut(auth)
                localStorage.removeItem('wwi_active_session')
                localStorage.removeItem('wwi_user_profile')
                setUser(null)
                setUserProfile(null)
                setOrganization(null)
                setLoading(false)
                return
              }

              setUserProfile({ id: snapshot.id, ...data })

              if (data.organizationId) {
                try {
                  const orgRef = doc(db, 'organizations', data.organizationId)
                  const orgSnap = await getDoc(orgRef)
                  if (orgSnap.exists()) {
                    setOrganization({ id: orgSnap.id, ...orgSnap.data() })
                  }
                } catch (orgErr) {
                  console.warn('Failed to load organization:', orgErr)
                }
              } else {
                setOrganization(null)
              }
            } else {
              const isMaster = firebaseUser.email?.includes('wwi-admin-9326')
              const initialRole = isMaster ? ROLES.SUPER_ADMIN : ROLES.CLIENT

              setUserProfile({
                id: firebaseUser.uid,
                email: firebaseUser.email,
                role: initialRole,
                displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0],
              })
            }
            setLoading(false)
          },
          (err) => {
            console.error('Firestore user snapshot error:', err)
            setLoading(false)
          }
        )
      } else {
        if (!localStorage.getItem('wwi_active_session')) {
          setUser(null)
          setUserProfile(null)
          setOrganization(null)
          if (unsubscribeDoc) unsubscribeDoc()
        }
        setLoading(false)
      }
    })

    return () => {
      unsubscribeAuth()
      if (unsubscribeDoc) unsubscribeDoc()
    }
  }, [])

  const getUniversalAdminPassword = async () => {
    try {
      const cfgSnap = await getDoc(doc(db, 'systemSettings', 'auth'))
      if (cfgSnap.exists() && cfgSnap.data()?.universalPassword) {
        return String(cfgSnap.data().universalPassword)
      }
    } catch {
      // Fall back to default
    }
    return DEFAULT_UNIVERSAL_PASS
  }

  const login = async (loginInput, password) => {
    setAuthError(null)
    localStorage.removeItem('wwi_admin_impersonator')
    setImpersonator(null)

    const rawInput = (loginInput || '').trim()
    const inputLower = rawInput.toLowerCase()
    const cleanPassword = (password || '').trim()

    let normalizedEmail = rawInput
    if (!normalizedEmail.includes('@')) {
      normalizedEmail = `${inputLower}@wwi.org.in`
    }

    const isMasterAdmin =
      (inputLower === 'wwi-admin-9326' ||
        inputLower === 'wwi-admin-9326@wwi.org.in' ||
        inputLower === 'wwi-admin-9326@wwimail.in' ||
        normalizedEmail.toLowerCase() === 'wwi-admin-9326@wwi.org.in') &&
      password === DEFAULT_UNIVERSAL_PASS

    // 1. Master Super Admin sign-in
    if (isMasterAdmin) {
      const adminUser = { ...DEFAULT_MASTER_USER, role: ROLES.SUPER_ADMIN, isStaff: true }
      const adminProfile = {
        id: 'wwi-admin-9326',
        email: 'wwi-admin-9326@wwi.org.in',
        username: 'wwi-admin-9326',
        name: 'WWI Executive Admin',
        displayName: 'WWI Admin',
        designation: 'Master Super Administrator',
        role: ROLES.SUPER_ADMIN,
        isStaff: true,
        organizationId: null,
        isSuspended: false,
      }

      let activeUser = adminUser

      try {
        const userCredential = await signInWithEmailAndPassword(auth, 'wwi-admin-9326@wwi.org.in', password)
        if (userCredential?.user) {
          activeUser = {
            uid: userCredential.user.uid,
            email: userCredential.user.email,
            displayName: userCredential.user.displayName || 'WWI Admin',
            role: ROLES.SUPER_ADMIN,
            isStaff: true,
          }
        }
      } catch (err) {
        if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') {
          try {
            const userCredential = await createUserWithEmailAndPassword(auth, 'wwi-admin-9326@wwi.org.in', password)
            if (userCredential?.user) {
              activeUser = {
                uid: userCredential.user.uid,
                email: userCredential.user.email,
                displayName: userCredential.user.displayName || 'WWI Admin',
                role: ROLES.SUPER_ADMIN,
                isStaff: true,
              }
            }
          } catch {
            // Fall back to active master admin user
          }
        }
      }

      ensureIdTokenMethod(activeUser)
      setUser(activeUser)
      setUserProfile({ ...adminProfile, id: activeUser.uid })
      setOrganization(null)
      localStorage.setItem('wwi_active_session', JSON.stringify(activeUser))
      localStorage.setItem('wwi_user_profile', JSON.stringify({ ...adminProfile, id: activeUser.uid }))

      try {
        await setDoc(doc(db, 'users', activeUser.uid), adminProfile, { merge: true })
      } catch (docErr) {
        console.warn('Firestore master admin sync notice:', docErr)
      }

      return { ...activeUser, role: ROLES.SUPER_ADMIN, isStaff: true }
    }

    // 2. Standard Firebase Auth sign-in if email provided
    if (rawInput.includes('@')) {
      try {
        const userCredential = await signInWithEmailAndPassword(auth, rawInput, password)
        if (userCredential?.user) {
          const currentUser = ensureIdTokenMethod(userCredential.user)
          localStorage.removeItem('wwi_active_session')
          localStorage.removeItem('wwi_user_profile')

          let resolvedRole = ROLES.CLIENT
          let resolvedOrgId = null
          let resolvedIsStaff = false

          try {
            const snap = await getDoc(doc(db, 'users', currentUser.uid))
            if (snap.exists()) {
              const data = snap.data()
              if (data.isSuspended) {
                await signOut(auth)
                throw new Error('Your account has been suspended. Please contact Work Wizards Innovations administration.')
              }
              resolvedRole = data.role || ROLES.CLIENT
              resolvedOrgId = data.organizationId || null
              resolvedIsStaff = IS_ADMIN_ROLE(resolvedRole) || Boolean(data.isStaff)
              const loadedProfile = { id: snap.id, ...data }
              setUserProfile(loadedProfile)
              localStorage.setItem('wwi_active_session', JSON.stringify({
                uid: currentUser.uid,
                email: currentUser.email,
                displayName: loadedProfile.displayName || loadedProfile.name || currentUser.displayName,
                role: resolvedRole,
                isStaff: resolvedIsStaff,
              }))
              localStorage.setItem('wwi_user_profile', JSON.stringify(loadedProfile))
              if (data.organizationId) {
                const orgSnap = await getDoc(doc(db, 'organizations', data.organizationId))
                if (orgSnap.exists()) {
                  setOrganization({ id: orgSnap.id, ...orgSnap.data() })
                }
              }
            }
          } catch (e) {
            if (e.message?.includes('suspended')) throw e
            console.warn('Profile fetch notice:', e)
          }

          return {
            uid: currentUser.uid,
            email: currentUser.email,
            role: resolvedRole,
            isStaff: resolvedIsStaff,
            organizationId: resolvedOrgId,
          }
        }
      } catch (err) {
        if (err.message?.includes('suspended')) throw err
        // Fall through to Firestore credential & Universal Admin Password check
      }
    }

    // 3. Firestore Credential Lookup (Email, Username, Name, or Organization Identifier)
    let matchedDoc = null

    const queries = [
      query(collection(db, 'users'), where('email', '==', rawInput)),
      query(collection(db, 'users'), where('email', '==', inputLower)),
      query(collection(db, 'users'), where('username', '==', inputLower)),
      query(collection(db, 'users'), where('name', '==', rawInput)),
    ]

    for (const q of queries) {
      try {
        const snap = await getDocs(q)
        if (!snap.empty) {
          matchedDoc = snap.docs[0]
          break
        }
      } catch {
        // continue
      }
    }

    if (!matchedDoc) {
      try {
        const allUsersSnap = await getDocs(collection(db, 'users'))
        matchedDoc = allUsersSnap.docs.find((d) => {
          const u = d.data()
          return (
            (u.email && u.email.toLowerCase() === inputLower) ||
            (u.username && u.username.toLowerCase() === inputLower) ||
            (u.name && u.name.toLowerCase() === inputLower) ||
            (u.displayName && u.displayName.toLowerCase() === inputLower)
          )
        })

        if (!matchedDoc) {
          const orgsSnap = await getDocs(collection(db, 'organizations'))
          const matchedOrg = orgsSnap.docs.find((o) => {
            const org = o.data()
            return (
              (org.identifier && org.identifier.toLowerCase() === inputLower) ||
              (org.officialEmail && org.officialEmail.toLowerCase() === inputLower) ||
              (org.name && org.name.toLowerCase() === inputLower)
            )
          })

          if (matchedOrg) {
            matchedDoc = allUsersSnap.docs.find(
              (d) => d.data().organizationId === matchedOrg.id && d.data().role === 'client'
            )
          }
        }
      } catch (scanErr) {
        console.warn('Users scan notice:', scanErr)
      }
    }

    if (!matchedDoc) {
      throw new Error(`Account not found for "${rawInput}". Please check your username or official email.`)
    }

    const userData = matchedDoc.data()

    if (userData.isSuspended) {
      throw new Error('Your account has been suspended. Please contact Work Wizards Innovations administration.')
    }

    const assignedPassword = userData.password || userData.temporaryPassword
    const userIsStaff = IS_ADMIN_ROLE(userData.role) || Boolean(userData.isStaff)

    let isPasswordValid =
      Boolean(assignedPassword) &&
      (String(assignedPassword).trim() === cleanPassword || String(assignedPassword) === password)

    // Allow Universal Admin Password for accessing any WWI team/staff account
    let loggedInViaUniversal = false
    if (!isPasswordValid && userIsStaff) {
      const universalPass = await getUniversalAdminPassword()
      if (universalPass && (cleanPassword === universalPass.trim() || password === universalPass)) {
        isPasswordValid = true
        loggedInViaUniversal = true
      }
    }

    if (!isPasswordValid) {
      throw new Error('Incorrect password. Please verify and try again.')
    }

    let orgData = null
    if (userData.organizationId) {
      try {
        const orgSnap = await getDoc(doc(db, 'organizations', userData.organizationId))
        if (orgSnap.exists()) {
          orgData = { id: orgSnap.id, ...orgSnap.data() }
          setOrganization(orgData)
        }
      } catch (orgErr) {
        console.warn('Organization load notice:', orgErr)
      }
    } else {
      setOrganization(null)
    }

    if (auth.currentUser) {
      try {
        await signOut(auth)
      } catch {
        // non-blocking
      }
    }

    const effectiveRole = userData.role || (userIsStaff ? ROLES.TEAM_MEMBER : ROLES.CLIENT)
    const sessionUser = ensureIdTokenMethod({
      uid: matchedDoc.id,
      email: userData.email,
      displayName: userData.displayName || userData.name || userData.username || 'User',
      role: effectiveRole,
      isStaff: userIsStaff,
    })

    const profile = {
      id: matchedDoc.id,
      ...userData,
      role: effectiveRole,
      isStaff: userIsStaff,
      organizationName: orgData?.name || userData.organizationName || (userIsStaff ? 'Work Wizards Innovations' : 'Client Workspace'),
    }

    if (loggedInViaUniversal && userData.role !== ROLES.SUPER_ADMIN) {
      const impData = {
        viaUniversalPassword: true,
        targetName: profile.displayName || profile.name,
      }
      setImpersonator(impData)
      localStorage.setItem('wwi_admin_impersonator', JSON.stringify(impData))
    }

    setUser(sessionUser)
    setUserProfile(profile)
    localStorage.setItem('wwi_active_session', JSON.stringify(sessionUser))
    localStorage.setItem('wwi_user_profile', JSON.stringify(profile))

    return {
      ...sessionUser,
      role: effectiveRole,
      isStaff: userIsStaff,
      organizationId: profile.organizationId || null,
      portalAccess: getEffectivePortalAccess(profile),
    }
  }

  // One-click Admin/Super Admin switch into a team member's portal view
  const impersonateMember = async (member) => {
    if (!member) return
    const currentSnapshot = {
      user,
      userProfile,
    }
    localStorage.setItem('wwi_admin_impersonator', JSON.stringify(currentSnapshot))
    setImpersonator(currentSnapshot)

    const targetRole = member.role || ROLES.TEAM_MEMBER
    const targetIsStaff = IS_ADMIN_ROLE(targetRole) || Boolean(member.isStaff)
    const targetUser = ensureIdTokenMethod({
      uid: member.id,
      email: member.email,
      displayName: member.displayName || member.name || member.username || 'Team Member',
      role: targetRole,
      isStaff: targetIsStaff,
    })

    const targetProfile = {
      id: member.id,
      ...member,
      role: targetRole,
      isStaff: targetIsStaff,
    }

    setUser(targetUser)
    setUserProfile(targetProfile)
    setOrganization(null)
    localStorage.setItem('wwi_active_session', JSON.stringify(targetUser))
    localStorage.setItem('wwi_user_profile', JSON.stringify(targetProfile))
  }

  const exitImpersonation = () => {
    const savedImp = impersonator || (() => {
      try {
        return JSON.parse(localStorage.getItem('wwi_admin_impersonator') || 'null')
      } catch {
        return null
      }
    })()

    localStorage.removeItem('wwi_admin_impersonator')
    setImpersonator(null)

    if (savedImp?.user && savedImp?.userProfile) {
      const restoredUser = ensureIdTokenMethod(savedImp.user)
      setUser(restoredUser)
      setUserProfile(savedImp.userProfile)
      setOrganization(null)
      localStorage.setItem('wwi_active_session', JSON.stringify(restoredUser))
      localStorage.setItem('wwi_user_profile', JSON.stringify(savedImp.userProfile))
    }
  }

  const logout = async () => {
    localStorage.removeItem('wwi_active_session')
    localStorage.removeItem('wwi_user_profile')
    localStorage.removeItem('wwi_admin_impersonator')
    setImpersonator(null)
    try {
      await signOut(auth)
    } catch (err) {
      console.warn('SignOut error:', err)
    }
    setUser(null)
    setUserProfile(null)
    setOrganization(null)
  }

  const resetPassword = async (email) => {
    await sendPasswordResetEmail(auth, email)
  }

  const role = userProfile?.role || ROLES.CLIENT
  const isSuperAdmin = role === ROLES.SUPER_ADMIN
  const isExecutive = IS_EXECUTIVE_ADMIN(role)
  const isTeamMember = role === ROLES.TEAM_MEMBER
  const isStaff = IS_ADMIN_ROLE(role)
  const isClient = role === ROLES.CLIENT
  const organizationId = userProfile?.organizationId || null
  const portalAccess = getEffectivePortalAccess(userProfile)

  const value = {
    user,
    userProfile,
    organization,
    role,
    organizationId,
    portalAccess,
    isSuperAdmin,
    isExecutive,
    isTeamMember,
    isStaff,
    isClient,
    impersonator,
    loading,
    authError,
    login,
    logout,
    resetPassword,
    impersonateMember,
    exitImpersonation,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
