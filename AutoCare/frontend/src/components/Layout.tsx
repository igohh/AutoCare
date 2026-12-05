import { useState } from 'react';
import { Car, LayoutDashboard, LogOut, Menu, Wrench, Bell, BarChart3, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Link, useRouter } from '@/lib/router';

const navItems = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/vehicles', label: 'Vehicles', icon: Car },
  { path: '/services', label: 'Service Records', icon: Wrench },
  { path: '/reminders', label: 'Reminders', icon: Bell },
  { path: '/reports', label: 'Reports', icon: BarChart3 },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useAuth();
  const { path, navigate } = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  const isActive = (itemPath: string) =>
    path === itemPath || (itemPath === '/vehicles' && path.startsWith('/vehicles'));

  const handleSignOut = async () => {
    setMenuOpen(false);
    await signOut();
    navigate('/signin');
  };

  const NavLinks = ({ onNavigate }: { onNavigate?: () => void }) => (
    <>
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.path}
            to={item.path}
            className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              isActive(item.path)
                ? 'bg-blue-50 text-blue-700'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
      {onNavigate && <div onClick={onNavigate} className="hidden" />}
    </>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-sm font-bold leading-tight text-slate-900">AutoCare Tracker</span>
              <span className="block text-[11px] leading-tight text-slate-500">Vehicle maintenance</span>
            </div>
          </div>

          <nav className="hidden items-center gap-1 md:flex">
            <NavLinks />
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden text-right sm:block">
              <p className="max-w-[180px] truncate text-xs font-medium text-slate-700">{user?.email}</p>
              <p className="text-[11px] text-slate-400">Signed in</p>
            </div>
            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
            <button
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav className="border-t border-slate-200 bg-white px-4 pb-4 pt-2 md:hidden">
            <div className="flex flex-col gap-1" onClick={() => setMenuOpen(false)}>
              <NavLinks />
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>

      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-400">
        AutoCare Tracker — keep every vehicle road-ready.
      </footer>
    </div>
  );
}
