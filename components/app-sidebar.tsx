"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard,
  Users,
  Wallet,
  TrendingUp,
  TrendingDown,
  FileText,
  Award,
  AlertCircle,
  History,
  Lock,
  MoreHorizontal,
  TableProperties,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useAuth } from "@/contexts/auth-context"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { useState } from "react"

// Menu yang bisa diakses tanpa login
const publicMenuItems = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Pembayaran", href: "/pembayaran", icon: Wallet },
  { name: "Anak Rajin", href: "/anak-rajin", icon: Award },
  { name: "Anak Malas", href: "/anak-malas", icon: AlertCircle },
]

// Menu yang butuh login
const protectedMenuItems = [
  { name: "Tabel Bayar", href: "/tabel", icon: TableProperties },
  { name: "Data Siswa", href: "/siswa", icon: Users },
  { name: "Uang Masuk", href: "/pemasukan", icon: TrendingUp },
  { name: "Pengeluaran", href: "/pengeluaran", icon: TrendingDown },
  { name: "Laporan", href: "/laporan", icon: FileText },
  { name: "Log Aktivitas", href: "/log", icon: History },
]

// Menu untuk bottom navigation mobile (4 utama + more)
const mobileNavItems = [
  { name: "Home", href: "/", icon: LayoutDashboard },
  { name: "Bayar", href: "/pembayaran", icon: Wallet },
  { name: "Rajin", href: "/anak-rajin", icon: Award },
  { name: "Malas", href: "/anak-malas", icon: AlertCircle },
]

export function AppSidebar() {
  const pathname = usePathname()
  const { user } = useAuth()
  const [moreSheetOpen, setMoreSheetOpen] = useState(false)

  return (
    <>
      {/* Desktop Sidebar - Hidden on mobile */}
      <aside className="fixed left-0 top-0 z-40 hidden h-screen w-64 border-r border-border bg-sidebar md:block">
        <div className="flex h-16 items-center border-b border-border px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <Wallet className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-sidebar-foreground">XPPLG</h1>
              <p className="text-xs text-muted-foreground">Manajemen Keuangan</p>
            </div>
          </div>
        </div>
        <nav className="flex flex-col gap-1 p-4">
          {/* Public Menu - Always visible */}
          {publicMenuItems.map((item) => {
            const isActive = pathname === item.href
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                )}
              >
                <item.icon className="h-5 w-5" />
                {item.name}
              </Link>
            )
          })}

          {/* Protected Menu - Only visible when logged in */}
          {user ? (
            <>
              <div className="my-2 border-t border-border" />
              {protectedMenuItems.map((item) => {
                const isActive = pathname === item.href
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-sidebar-accent text-sidebar-accent-foreground"
                        : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    )}
                  >
                    <item.icon className="h-5 w-5" />
                    {item.name}
                  </Link>
                )
              })}
            </>
          ) : (
            <>
              <div className="my-2 border-t border-border" />
              <div className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2.5 text-xs text-muted-foreground">
                <Lock className="h-4 w-4" />
                <span>Login untuk akses menu lainnya</span>
              </div>
            </>
          )}
        </nav>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background md:hidden">
        <div className="flex items-center justify-around py-2">
          {mobileNavItems.map((item) => {
            const isActive = pathname === item.href
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-1 px-3 py-1.5 text-xs font-medium transition-colors",
                  isActive
                    ? "text-primary"
                    : "text-muted-foreground"
                )}
              >
                <item.icon className={cn("h-5 w-5", isActive && "text-primary")} />
                <span>{item.name}</span>
              </Link>
            )
          })}
          
          {/* More button with Sheet */}
          <Sheet open={moreSheetOpen} onOpenChange={setMoreSheetOpen}>
            <SheetTrigger asChild>
              <button
                className={cn(
                  "flex flex-col items-center gap-1 px-3 py-1.5 text-xs font-medium transition-colors",
                  "text-muted-foreground"
                )}
              >
                <MoreHorizontal className="h-5 w-5" />
                <span>Lainnya</span>
              </button>
            </SheetTrigger>
            <SheetContent side="bottom" className="h-auto max-h-[80vh] rounded-t-xl">
              <SheetHeader className="text-left">
                <SheetTitle>Menu Lainnya</SheetTitle>
              </SheetHeader>
              <div className="mt-4 grid grid-cols-4 gap-4 pb-6">
                {user ? (
                  <>
                    {protectedMenuItems.map((item) => {
                      const isActive = pathname === item.href
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMoreSheetOpen(false)}
                          className={cn(
                            "flex flex-col items-center gap-2 rounded-xl p-3 text-center transition-colors",
                            isActive
                              ? "bg-primary/10 text-primary"
                              : "text-muted-foreground hover:bg-muted"
                          )}
                        >
                          <div className={cn(
                            "flex h-12 w-12 items-center justify-center rounded-full",
                            isActive ? "bg-primary text-primary-foreground" : "bg-muted"
                          )}>
                            <item.icon className="h-5 w-5" />
                          </div>
                          <span className="text-xs font-medium">{item.name}</span>
                        </Link>
                      )
                    })}
                  </>
                ) : (
                  <div className="col-span-4 flex items-center justify-center gap-2 rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
                    <Lock className="h-4 w-4" />
                    <span>Login untuk akses menu lainnya</span>
                  </div>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </>
  )
}
