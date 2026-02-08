"use client"

import React from "react"

import { useState, useMemo } from "react"
import { useActivityLogs } from "@/hooks/use-firebase"
import { useAuth } from "@/contexts/auth-context"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { format } from "date-fns"
import { id } from "date-fns/locale"
import {
  Search,
  History,
  UserPlus,
  UserCog,
  UserMinus,
  Wallet,
  TrendingUp,
  TrendingDown,
  Check,
  X,
  LogIn,
  LogOut,
  Edit,
  Trash2,
} from "lucide-react"
import type { ActivityAction } from "@/lib/types"

const actionConfig: Record<
  ActivityAction,
  { label: string; icon: React.ComponentType<{ className?: string }>; color: string }
> = {
  tambah_siswa: { label: "Tambah Siswa", icon: UserPlus, color: "bg-emerald-500/10 text-emerald-600" },
  edit_siswa: { label: "Edit Siswa", icon: UserCog, color: "bg-blue-500/10 text-blue-600" },
  hapus_siswa: { label: "Hapus Siswa", icon: UserMinus, color: "bg-red-500/10 text-red-600" },
  tambah_pembayaran: { label: "Tambah Pembayaran", icon: Wallet, color: "bg-emerald-500/10 text-emerald-600" },
  tambah_pemasukan: { label: "Tambah Pemasukan", icon: TrendingUp, color: "bg-emerald-500/10 text-emerald-600" },
  edit_pemasukan: { label: "Edit Pemasukan", icon: Edit, color: "bg-blue-500/10 text-blue-600" },
  hapus_pemasukan: { label: "Hapus Pemasukan", icon: Trash2, color: "bg-red-500/10 text-red-600" },
  verifikasi_pemasukan: { label: "Verifikasi Pemasukan", icon: Check, color: "bg-emerald-500/10 text-emerald-600" },
  tolak_pemasukan: { label: "Tolak Pemasukan", icon: X, color: "bg-red-500/10 text-red-600" },
  tambah_pengeluaran: { label: "Tambah Pengeluaran", icon: TrendingDown, color: "bg-orange-500/10 text-orange-600" },
  edit_pengeluaran: { label: "Edit Pengeluaran", icon: Edit, color: "bg-blue-500/10 text-blue-600" },
  hapus_pengeluaran: { label: "Hapus Pengeluaran", icon: Trash2, color: "bg-red-500/10 text-red-600" },
  setujui_pengeluaran: { label: "Setujui Pengeluaran", icon: Check, color: "bg-emerald-500/10 text-emerald-600" },
  tolak_pengeluaran: { label: "Tolak Pengeluaran", icon: X, color: "bg-red-500/10 text-red-600" },
  login: { label: "Login", icon: LogIn, color: "bg-blue-500/10 text-blue-600" },
  logout: { label: "Logout", icon: LogOut, color: "bg-gray-500/10 text-gray-600" },
}

function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      {[...Array(10)].map((_, i) => (
        <div key={i} className="flex items-start gap-4 rounded-lg border border-border p-4">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-6 w-24" />
        </div>
      ))}
    </div>
  )
}

export default function LogPage() {
  const { user, loading: authLoading } = useAuth()
  const { logs, loading } = useActivityLogs()
  const [search, setSearch] = useState("")
  const [filterAction, setFilterAction] = useState<string>("all")
  const [filterUser, setFilterUser] = useState<string>("all")

  // Get unique users from logs
  const uniqueUsers = useMemo(() => {
    const users = new Map<string, string>()
    logs.forEach((log) => {
      if (!users.has(log.userId)) {
        users.set(log.userId, log.userName)
      }
    })
    return Array.from(users.entries()).map(([id, name]) => ({ id, name }))
  }, [logs])

  // Filter logs
  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      const matchesSearch =
        log.description.toLowerCase().includes(search.toLowerCase()) ||
        log.userName.toLowerCase().includes(search.toLowerCase())
      const matchesAction = filterAction === "all" || log.action === filterAction
      const matchesUser = filterUser === "all" || log.userId === filterUser
      return matchesSearch && matchesAction && matchesUser
    })
  }, [logs, search, filterAction, filterUser])

  // Group logs by date
  const groupedLogs = useMemo(() => {
    const groups: { [key: string]: typeof filteredLogs } = {}
    filteredLogs.forEach((log) => {
      const dateKey = format(log.createdAt, "yyyy-MM-dd")
      if (!groups[dateKey]) {
        groups[dateKey] = []
      }
      groups[dateKey].push(log)
    })
    return groups
  }, [filteredLogs])

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  // Log page is only viewable by logged-in users
  if (!user) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
        <div className="mb-4 rounded-full bg-muted p-4">
          <History className="h-8 w-8 text-muted-foreground" />
        </div>
        <h2 className="mb-2 text-xl font-semibold text-foreground">Login Diperlukan</h2>
        <p className="mb-4 max-w-md text-muted-foreground">
          Halaman log aktivitas hanya dapat diakses oleh pengguna yang sudah login.
        </p>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <LogIn className="h-4 w-4" />
          <span>Klik tombol Login di pojok kanan atas</span>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Log Aktivitas</h1>
        <p className="text-muted-foreground">Riwayat semua aktivitas yang dilakukan di sistem</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            Riwayat Aktivitas
          </CardTitle>
          <CardDescription>Total {filteredLogs.length} aktivitas tercatat</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Filters */}
          <div className="mb-6 flex flex-col gap-4 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Cari aktivitas..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={filterAction} onValueChange={setFilterAction}>
              <SelectTrigger className="w-full sm:w-[200px]">
                <SelectValue placeholder="Filter aksi" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Aksi</SelectItem>
                {Object.entries(actionConfig).map(([key, config]) => (
                  <SelectItem key={key} value={key}>
                    {config.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterUser} onValueChange={setFilterUser}>
              <SelectTrigger className="w-full sm:w-[200px]">
                <SelectValue placeholder="Filter pengguna" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Pengguna</SelectItem>
                {uniqueUsers.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Logs List */}
          {loading ? (
            <LoadingSkeleton />
          ) : filteredLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <History className="mb-4 h-12 w-12 text-muted-foreground/50" />
              <p className="text-lg font-medium text-muted-foreground">Belum ada aktivitas</p>
              <p className="text-sm text-muted-foreground">Aktivitas akan muncul di sini</p>
            </div>
          ) : (
            <div className="space-y-6">
              {Object.entries(groupedLogs).map(([dateKey, dayLogs]) => (
                <div key={dateKey}>
                  <div className="mb-3 flex items-center gap-2">
                    <div className="h-px flex-1 bg-border" />
                    <span className="text-sm font-medium text-muted-foreground">
                      {format(new Date(dateKey), "EEEE, d MMMM yyyy", { locale: id })}
                    </span>
                    <div className="h-px flex-1 bg-border" />
                  </div>
                  <div className="space-y-3">
                    {dayLogs.map((log) => {
                      const config = actionConfig[log.action]
                      const Icon = config?.icon || History
                      return (
                        <div
                          key={log.id}
                          className="flex items-start gap-4 rounded-lg border border-border p-4 transition-colors hover:bg-muted/50"
                        >
                          <div className={`flex h-10 w-10 items-center justify-center rounded-full ${config?.color || "bg-muted"}`}>
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="outline" className={config?.color}>
                                {config?.label || log.action}
                              </Badge>
                              <Badge variant="secondary" className="text-xs">
                                {log.userRole === "superadmin" ? "Super Admin" : "Admin"}
                              </Badge>
                            </div>
                            <p className="mt-1 text-sm text-foreground">{log.description}</p>
                            <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                              <span className="font-medium">{log.userName}</span>
                              <span>-</span>
                              <span>{format(log.createdAt, "HH:mm:ss", { locale: id })}</span>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
