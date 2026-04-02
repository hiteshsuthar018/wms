'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { useState } from 'react';

export default function Navbar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    router.push('/');
  };

  const navLink = (href: string, label: string) => (
    <Link
      href={href}
      className={`text-sm font-medium transition-colors px-3 py-1.5 rounded-md ${
        pathname === href
          ? 'text-[#00d4ff] bg-[rgba(0,212,255,0.1)]'
          : 'text-slate-400 hover:text-slate-200'
      }`}
    >
      {label}
    </Link>
  );

  return (
    <nav className="sticky top-0 z-50 border-b border-[rgba(0,212,255,0.1)]"
      style={{ background: 'rgba(3,7,18,0.85)', backdropFilter: 'blur(12px)' }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 group">
          <div className="w-7 h-7 rounded-md flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #00d4ff, #9b59ff)' }}>
            <span className="text-xs font-bold text-white">⬡</span>
          </div>
          <span className="font-bold text-lg tracking-tight">
            <span className="text-white">Uptime</span>
            <span style={{ color: '#00d4ff' }}>Chain</span>
          </span>
        </Link>

        {/* Nav links */}
        <div className="hidden md:flex items-center gap-1">
          {navLink('/', 'Home')}
          {user?.role === 'client' && navLink('/client', 'Dashboard')}
          {navLink('/worker', 'Worker')}
        </div>

        {/* Auth section */}
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <span className="hidden sm:block text-xs font-mono text-slate-500 bg-[var(--dark-700)] px-2 py-1 rounded">
                {user.role === 'client' ? '👤' : '⚙️'} {user.email.split('@')[0]}
              </span>
              <button onClick={handleLogout} className="btn-outline text-sm py-1.5 px-4">
                Logout
              </button>
            </>
          ) : (
            <>
              <Link href="/auth/login" className="btn-outline text-sm py-1.5 px-4">Login</Link>
              <Link href="/auth/register" className="btn-primary text-sm py-1.5 px-4">Sign Up</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
