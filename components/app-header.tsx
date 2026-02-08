"use client"

import React, { useState } from "react"
import { usePathname } from "next/navigation"
import { LogIn, Eye, EyeOff, LogOut, Shield, User, Wallet } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { useAuth } from "@/contexts/auth-context"

const pageTitles: Record<string, { title: string; description: string }> = {
  "/": { title: "Dashboard", description: "Ringkasan keuangan kas kelas" },
  "/siswa": { title: "Data Siswa", description: "Kelola data siswa kelas" },
  "/pembayaran": { title: "Pembayaran", description: "Catat pembayaran kas mingguan" },
  "/pemasukan": { title: "Uang Masuk", description: "Kelola pemasukan dari berbagai sumber" },
  "/pengeluaran": { title: "Pengeluaran", description: "Kelola pengeluaran kas kelas" },
  "/laporan": { title: "Laporan", description: "Laporan keuangan dan grafik" },
  "/anak-rajin": { title: "Anak Rajin", description: "Siswa yang Rajin bayar" },
  "/anak-malas": { title: "Anak Malas", description: "Siswa Yg males Bayar" },
  "/kelola-admin": { title: "Kelola Admin", description: "Manajemen akun admin" },
}

export function AppHeader() {
  const pathname = usePathname()
  const pageInfo = pageTitles[pathname] || { title: "Dashboard", description: "" }
  const { user, loading, error, signIn, signOut } = useAuth()
  
  const [isLoginOpen, setIsLoginOpen] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    setLoginError(null)
    
    try {
      await signIn(email, password)
      setIsLoginOpen(false)
      setEmail("")
      setPassword("")
    } catch {
      setLoginError(error || "Login gagal")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleLogout = async () => {
    await signOut()
  }

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
  }

  const getRoleBadgeVariant = (role: string) => {
    return role === "superadmin" ? "default" : "secondary"
  }

  const getRoleLabel = (role: string) => {
    return role === "superadmin" ? "Super Admin" : "Admin"
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background px-4 md:h-16 md:px-6">
      <div className="flex items-center gap-3">
        {/* Mobile logo */}
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary md:hidden">
          <Wallet className="h-4 w-4 text-primary-foreground" />
        </div>
        <div>
          <h1 className="text-base font-semibold text-foreground md:text-xl">{pageInfo.title}</h1>
          <p className="hidden text-sm text-muted-foreground md:block">{pageInfo.description}</p>
        </div>
      </div>
      
      {loading ? (
        <div className="h-9 w-24 animate-pulse rounded-md bg-muted" />
      ) : user ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="flex items-center gap-3 px-3">
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-primary text-primary-foreground text-sm">
                  {getInitials(user.nama || user.email)}
                </AvatarFallback>
              </Avatar>
              <div className="hidden text-left md:block">
                <p className="text-sm font-medium">{user.nama || user.email}</p>
                <Badge variant={getRoleBadgeVariant(user.role)} className="mt-0.5 text-xs">
                  {user.role === "superadmin" ? (
                    <Shield className="mr-1 h-3 w-3" />
                  ) : (
                    <User className="mr-1 h-3 w-3" />
                  )}
                  {getRoleLabel(user.role)}
                </Badge>
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium">{user.nama || "User"}</p>
                <p className="text-xs text-muted-foreground">{user.email}</p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={handleLogout}>
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <Dialog open={isLoginOpen} onOpenChange={setIsLoginOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" className="gap-2 bg-transparent">
              <LogIn className="h-4 w-4" />
              Login
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Login</DialogTitle>
              <DialogDescription>
                Masuk ke akun Anda untuk mengelola kas kelas
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleLogin}>
              <div className="grid gap-4 py-4">
                {loginError && (
                  <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                    {loginError}
                  </div>
                )}
                <div className="grid gap-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="nama@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Masukkan password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button type="submit" disabled={isSubmitting} className="w-full">
                  {isSubmitting ? "Memproses..." : "Login"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </header>
  )
}
