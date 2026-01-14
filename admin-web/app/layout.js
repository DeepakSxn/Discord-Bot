import './globals.css'

export const metadata = {
  title: 'Discord Bot Admin',
  description: 'Admin console for Discord AI Bot',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
