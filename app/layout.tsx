import React from "react"
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { AppSidebar } from '@/components/app-sidebar'
import { AppHeader } from '@/components/app-header'
import { Toaster } from '@/components/ui/sonner'
import { AuthProvider } from '@/contexts/auth-context'
import './globals.css'

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: 'Kas Kelas XPPLG',
  description: 'uang kas Xpplg',
  generator: ''
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="id">
      <body className={`font-sans antialiased`}>
        <AuthProvider>
          <div className="flex min-h-screen">
            {/* Sidebar - hidden on mobile, visible on desktop */}
            <AppSidebar />
            {/* Main content - full width on mobile, with margin on desktop */}
            <div className="flex-1 md:ml-64">
              <AppHeader />
              <main className="p-4 pb-24 md:p-6 md:pb-6">
                {children}
              </main>
            </div>
          </div>
          <Toaster richColors position="top-right" />
        </AuthProvider>
        <Analytics />
      </body>
    </html>
  )
}
