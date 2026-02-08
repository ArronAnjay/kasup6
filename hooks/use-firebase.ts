"use client"

import { useState, useEffect, useCallback, useMemo, useRef } from "react"
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  Timestamp,
  limit,
  getDocs,
} from "firebase/firestore"
import { db } from "@/lib/firebase"
import type { Student, Payment, Income, Expense, StudentPaymentSummary, WeeklyPaymentStatus, ActivityLog, ActivityAction, UserRole } from "@/lib/types"

const WEEKLY_REQUIREMENT = 5000

function getWeekOfMonth(date: Date): number {
  const firstDay = new Date(date.getFullYear(), date.getMonth(), 1)
  const dayOfMonth = date.getDate()
  const firstDayOfWeek = firstDay.getDay()
  return Math.ceil((dayOfMonth + firstDayOfWeek) / 7)
}

// Global cache for data
const dataCache: {
  students: Student[]
  payments: Payment[]
  incomes: Income[]
  expenses: Expense[]
  activityLogs: ActivityLog[]
  initialized: {
    students: boolean
    payments: boolean
    incomes: boolean
    expenses: boolean
    activityLogs: boolean
  }
} = {
  students: [],
  payments: [],
  incomes: [],
  expenses: [],
  activityLogs: [],
  initialized: {
    students: false,
    payments: false,
    incomes: false,
    expenses: false,
    activityLogs: false,
  },
}

// Students Hook - Optimized
export function useStudents() {
  const [students, setStudents] = useState<Student[]>(dataCache.students)
  const [loading, setLoading] = useState(!dataCache.initialized.students)
  const unsubscribeRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (unsubscribeRef.current) return

    const q = query(collection(db, "students"), orderBy("nama"))
    unsubscribeRef.current = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
        })) as Student[]
        dataCache.students = data
        dataCache.initialized.students = true
        setStudents(data)
        setLoading(false)
      },
      (error) => {
        console.error("Error fetching students:", error)
        setLoading(false)
      }
    )

    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current()
        unsubscribeRef.current = null
      }
    }
  }, [])

  const addStudent = useCallback(async (student: Omit<Student, "id" | "createdAt">) => {
    await addDoc(collection(db, "students"), {
      ...student,
      createdAt: Timestamp.now(),
    })
  }, [])

  const updateStudent = useCallback(async (id: string, student: Partial<Student>) => {
    await updateDoc(doc(db, "students", id), student)
  }, [])

  const deleteStudent = useCallback(async (id: string) => {
    await deleteDoc(doc(db, "students", id))
  }, [])

  return { students, loading, addStudent, updateStudent, deleteStudent }
}

// Payments Hook - Optimized
export function usePayments() {
  const [payments, setPayments] = useState<Payment[]>(dataCache.payments)
  const [loading, setLoading] = useState(!dataCache.initialized.payments)
  const unsubscribeRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (unsubscribeRef.current) return

    const q = query(collection(db, "payments"), orderBy("createdAt", "desc"))
    unsubscribeRef.current = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
          tanggal: doc.data().tanggal?.toDate() || new Date(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
        })) as Payment[]
        dataCache.payments = data
        dataCache.initialized.payments = true
        setPayments(data)
        setLoading(false)
      },
      (error) => {
        console.error("Error fetching payments:", error)
        setLoading(false)
      }
    )

    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current()
        unsubscribeRef.current = null
      }
    }
  }, [])

  const addPayment = useCallback(async (payment: Omit<Payment, "id" | "createdAt" | "mingguKe" | "bulan" | "tahun">) => {
    const tanggal = payment.tanggal
    await addDoc(collection(db, "payments"), {
      ...payment,
      tanggal: Timestamp.fromDate(tanggal),
      mingguKe: getWeekOfMonth(tanggal),
      bulan: tanggal.getMonth() + 1,
      tahun: tanggal.getFullYear(),
      createdAt: Timestamp.now(),
    })
  }, [])

  return { payments, loading, addPayment }
}

// Income Hook - Optimized
export function useIncome() {
  const [incomes, setIncomes] = useState<Income[]>(dataCache.incomes)
  const [loading, setLoading] = useState(!dataCache.initialized.incomes)
  const unsubscribeRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (unsubscribeRef.current) return

    const q = query(collection(db, "incomes"), orderBy("createdAt", "desc"))
    unsubscribeRef.current = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
          tanggal: doc.data().tanggal?.toDate() || new Date(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
        })) as Income[]
        dataCache.incomes = data
        dataCache.initialized.incomes = true
        setIncomes(data)
        setLoading(false)
      },
      (error) => {
        console.error("Error fetching incomes:", error)
        setLoading(false)
      }
    )

    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current()
        unsubscribeRef.current = null
      }
    }
  }, [])

  const addIncome = useCallback(async (income: Omit<Income, "id" | "createdAt">) => {
    await addDoc(collection(db, "incomes"), {
      ...income,
      tanggal: Timestamp.fromDate(income.tanggal),
      createdAt: Timestamp.now(),
    })
  }, [])

  const updateIncome = useCallback(async (id: string, income: Partial<Income>) => {
    const updateData: Record<string, unknown> = { ...income }
    if (income.tanggal) {
      updateData.tanggal = Timestamp.fromDate(income.tanggal)
    }
    await updateDoc(doc(db, "incomes", id), updateData)
  }, [])

  const deleteIncome = useCallback(async (id: string) => {
    await deleteDoc(doc(db, "incomes", id))
  }, [])

  return { incomes, loading, addIncome, updateIncome, deleteIncome }
}

// Expenses Hook - Optimized
export function useExpenses() {
  const [expenses, setExpenses] = useState<Expense[]>(dataCache.expenses)
  const [loading, setLoading] = useState(!dataCache.initialized.expenses)
  const unsubscribeRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (unsubscribeRef.current) return

    const q = query(collection(db, "expenses"), orderBy("createdAt", "desc"))
    unsubscribeRef.current = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
          tanggal: doc.data().tanggal?.toDate() || new Date(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
        })) as Expense[]
        dataCache.expenses = data
        dataCache.initialized.expenses = true
        setExpenses(data)
        setLoading(false)
      },
      (error) => {
        console.error("Error fetching expenses:", error)
        setLoading(false)
      }
    )

    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current()
        unsubscribeRef.current = null
      }
    }
  }, [])

  const addExpense = useCallback(async (expense: Omit<Expense, "id" | "createdAt">) => {
    await addDoc(collection(db, "expenses"), {
      ...expense,
      tanggal: Timestamp.fromDate(expense.tanggal),
      createdAt: Timestamp.now(),
    })
  }, [])

  const updateExpense = useCallback(async (id: string, expense: Partial<Expense>) => {
    const updateData: Record<string, unknown> = { ...expense }
    if (expense.tanggal) {
      updateData.tanggal = Timestamp.fromDate(expense.tanggal)
    }
    await updateDoc(doc(db, "expenses", id), updateData)
  }, [])

  const deleteExpense = useCallback(async (id: string) => {
    await deleteDoc(doc(db, "expenses", id))
  }, [])

  return { expenses, loading, addExpense, updateExpense, deleteExpense }
}

// Activity Logs Hook
export function useActivityLogs() {
  const [logs, setLogs] = useState<ActivityLog[]>(dataCache.activityLogs)
  const [loading, setLoading] = useState(!dataCache.initialized.activityLogs)
  const unsubscribeRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (unsubscribeRef.current) return

    const q = query(collection(db, "activityLogs"), orderBy("createdAt", "desc"), limit(500))
    unsubscribeRef.current = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
        })) as ActivityLog[]
        dataCache.activityLogs = data
        dataCache.initialized.activityLogs = true
        setLogs(data)
        setLoading(false)
      },
      (error) => {
        console.error("Error fetching activity logs:", error)
        setLoading(false)
      }
    )

    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current()
        unsubscribeRef.current = null
      }
    }
  }, [])

  const addLog = useCallback(
    async (log: {
      action: ActivityAction
      description: string
      userId: string
      userName: string
      userRole: UserRole
      metadata?: Record<string, unknown>
    }) => {
      await addDoc(collection(db, "activityLogs"), {
        ...log,
        createdAt: Timestamp.now(),
      })
    },
    []
  )

  return { logs, loading, addLog }
}

// Dashboard Stats Hook
export function useDashboardStats() {
  const { payments } = usePayments()
  const { incomes } = useIncome()
  const { expenses } = useExpenses()

  const totalIncome = payments.reduce((sum, p) => sum + p.nominal, 0) + 
                      incomes.filter(i => i.status === "verified").reduce((sum, i) => sum + i.nominal, 0)
  const totalExpense = expenses.filter(e => e.status === "approved").reduce((sum, e) => sum + e.jumlah, 0)
  const balance = totalIncome - totalExpense

  return { totalIncome, totalExpense, balance }
}

// Student Payment Summary Hook
export function useStudentPaymentSummary(students: Student[], payments: Payment[]) {
  const [summaries, setSummaries] = useState<StudentPaymentSummary[]>([])

  useEffect(() => {
    const now = new Date()
    const currentMonth = now.getMonth() + 1
    const currentYear = now.getFullYear()
    const currentWeek = getWeekOfMonth(now)

    const newSummaries: StudentPaymentSummary[] = students.map((student) => {
      const studentPayments = payments.filter(
        (p) => p.studentId === student.id && p.bulan === currentMonth && p.tahun === currentYear
      )

      const totalPaidThisMonth = studentPayments.reduce((sum, p) => sum + p.nominal, 0)
      const weeksCovered = Math.floor(totalPaidThisMonth / WEEKLY_REQUIREMENT)
      const paidUntilWeek = Math.min(weeksCovered, 4)
      
      const weeklyStatus: WeeklyPaymentStatus = {
        minggu1: weeksCovered >= 1,
        minggu2: weeksCovered >= 2,
        minggu3: weeksCovered >= 3,
        minggu4: weeksCovered >= 4,
      }

      const requiredAmount = currentWeek * WEEKLY_REQUIREMENT
      const shortage = Math.max(0, requiredAmount - totalPaidThisMonth)
      const status = shortage === 0 ? "lunas" : "belum_lunas"

      const lastPayment = studentPayments.sort((a, b) => 
        b.tanggal.getTime() - a.tanggal.getTime()
      )[0]

      return {
        studentId: student.id,
        studentName: student.nama,
        studentNis: student.nis,
        noTelpon: student.noTelpon,
        totalPaidThisMonth,
        weeksCovered,
        weeklyStatus,
        lastPaymentDate: lastPayment?.tanggal,
        paidUntilWeek,
        shortage,
        status,
      }
    })

    setSummaries(newSummaries)
  }, [students, payments])

  return summaries
}
