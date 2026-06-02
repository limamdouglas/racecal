import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Race Calendar 2026 — Douglas & Júlia',
  description: 'Calendário de provas e eventos do casal atleta',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Barlow+Condensed:wght@300;400;600;700&family=Space+Mono:wght@400;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  )
}
