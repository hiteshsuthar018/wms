import type { Metadata } from 'next';
import './globals.css';
import Navbar from '@/components/Navbar';
import { AuthProvider } from '@/hooks/useAuth';

export const metadata: Metadata = {
  title: 'UptimeChain — Decentralized Uptime Monitoring',
  description: 'Earn ETH by monitoring websites on the decentralized uptime network',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen grid-bg">
        <AuthProvider>
          <Navbar />
          <main>{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
