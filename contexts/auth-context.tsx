"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import {
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  type User as FirebaseUser,
} from "firebase/auth"
import { doc, getDoc, setDoc, serverTimestamp, collection, addDoc, Timestamp } from "firebase/firestore"
import { auth, db } from "@/lib/firebase"
import type { User, UserRole, ActivityAction } from "@/lib/types"

// Helper function to add activity log
async function addActivityLog(log: {
  action: ActivityAction
  description: string
  userId: string
  userName: string
  userRole: UserRole
  metadata?: Record<string, unknown>
}) {
  await addDoc(collection(db, "activityLogs"), {
    ...log,
    createdAt: Timestamp.now(),
  })
}

interface AuthContextType {
  user: User | null
  firebaseUser: FirebaseUser | null
  loading: boolean
  error: string | null
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  isAdmin: boolean
  isSuperAdmin: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser)
      
      if (fbUser) {
        // Fetch user data from Firestore
        const userDoc = await getDoc(doc(db, "users", fbUser.uid))
        
        if (userDoc.exists()) {
          const userData = userDoc.data()
          setUser({
            id: fbUser.uid,
            email: fbUser.email || "",
            nama: userData.nama || "",
            role: userData.role as UserRole,
            createdAt: userData.createdAt?.toDate() || new Date(),
            lastLogin: userData.lastLogin?.toDate(),
          })
          
          // Update last login
          await setDoc(doc(db, "users", fbUser.uid), {
            lastLogin: serverTimestamp(),
          }, { merge: true })
        } else {
          // User exists in Auth but not in Firestore - shouldn't happen normally
          setUser(null)
          setError("Data pengguna tidak ditemukan")
        }
      } else {
        setUser(null)
      }
      
      setLoading(false)
    })

    return () => unsubscribe()
  }, [])

  const signIn = async (email: string, password: string) => {
    setError(null)
    setLoading(true)
    
    try {
      const result = await signInWithEmailAndPassword(auth, email, password)
      
      // Check if user has role in Firestore
      const userDoc = await getDoc(doc(db, "users", result.user.uid))
      
      if (!userDoc.exists()) {
        // Auto-create user document with default role "admin"
        const userName = result.user.displayName || result.user.email?.split("@")[0] || "User"
        await setDoc(doc(db, "users", result.user.uid), {
          email: result.user.email,
          nama: userName,
          role: "admin" as UserRole,
          createdAt: serverTimestamp(),
          lastLogin: serverTimestamp(),
        })
        // Log login activity
        await addActivityLog({
          action: "login",
          description: `${userName} berhasil login`,
          userId: result.user.uid,
          userName: userName,
          userRole: "admin",
        })
      } else {
        const userData = userDoc.data()
        if (!userData.role || !["admin", "superadmin"].includes(userData.role)) {
          await firebaseSignOut(auth)
          throw new Error("Role tidak valid. Hubungi superadmin.")
        }
        // Log login activity
        await addActivityLog({
          action: "login",
          description: `${userData.nama || result.user.email} berhasil login`,
          userId: result.user.uid,
          userName: userData.nama || result.user.email || "User",
          userRole: userData.role as UserRole,
        })
      }
      
    } catch (err) {
      const message = err instanceof Error ? err.message : "Login gagal"
      
      // Translate Firebase errors to Indonesian
      if (message.includes("auth/invalid-credential") || message.includes("auth/wrong-password")) {
        setError("Email atau password salah")
      } else if (message.includes("auth/user-not-found")) {
        setError("Akun tidak ditemukan")
      } else if (message.includes("auth/too-many-requests")) {
        setError("Terlalu banyak percobaan. Coba lagi nanti.")
      } else {
        setError(message)
      }
      
      throw err
    } finally {
      setLoading(false)
    }
  }

  const signOut = async () => {
    try {
      // Log logout activity before signing out
      if (user) {
        await addActivityLog({
          action: "logout",
          description: `${user.nama || user.email} logout dari sistem`,
          userId: user.id,
          userName: user.nama || user.email,
          userRole: user.role,
        })
      }
      await firebaseSignOut(auth)
      setUser(null)
    } catch (err) {
      setError("Gagal logout")
    }
  }

  const isAdmin = user?.role === "admin" || user?.role === "superadmin"
  const isSuperAdmin = user?.role === "superadmin"

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        loading,
        error,
        signIn,
        signOut,
        isAdmin,
        isSuperAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
