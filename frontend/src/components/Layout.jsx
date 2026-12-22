import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Home,
  FilePlus2,
  Building2,
  LayoutDashboard,
  Siren,
  Search,
  LogOut,
  LogIn,
  Menu,
  X,
  Globe,
  Cpu,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export function AppShell({ children, sidebarTitle, sidebarSubtitle, sidebarItems = [] }) {
  const { language, setLanguage, t, currentUser, logout, backendOnline } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9]">
      {/* Top Prototype Notice Bar */}
      <div className="bg-[#071426] text-slate-300 text-xs px-4 py-1.5 flex items-center justify-between gap-2 border-b border-white/10">
        <span className="truncate font-medium">
          {t.demoBadge}
        </span>
        <span className="inline-flex items-center gap-1.5 shrink-0">
          <Cpu className={`w-3.5 h-3.5 ${backendOnline ? 'text-emerald-400' : 'text-amber-400'}`} />
          <span className={backendOnline ? 'text-emerald-300' : 'text-amber-300'}>
            {backendOnline ? 'Live FastAPI ML Server' : 'In-Browser ML Engine'}
          </span>
        </span>
      </div>

      {/* Main Header */}
      <header className="bg-[#0B1F3A] text-white sticky top-0 z-40 shadow-sm border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {sidebarItems.length > 0 && (
              <button
                onClick={() => setMobileOpen(!mobileOpen)}
                className="lg:hidden p-2 rounded-lg hover:bg-white/10 text-white"
                aria-label="Toggle menu"
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            )}
            <Link to="/" className="flex items-center gap-2.5 shrink-0">
              <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center shadow-inner">
                <ShieldCheck className="w-5 h-5 text-white" />
              </div>
              <div className="leading-tight">
                <div className="font-bold tracking-tight text-base">CIVIC AI</div>
                <div className="text-[10px] text-slate-300 hidden sm:block">AP Civic Grievance Prototype</div>
              </div>
            </Link>
          </div>

          <nav className="hidden xl:flex items-center gap-1 text-sm font-medium">
            <NavLink to="/" active={location.pathname === '/'} icon={Home}>{t.navHome}</NavLink>
            <NavLink to="/track" active={location.pathname.startsWith('/track')} icon={Search}>{t.navTrack}</NavLink>
            <NavLink to="/citizen" active={location.pathname.startsWith('/citizen')} icon={FilePlus2}>{t.navCitizen}</NavLink>
            <NavLink to="/departments" active={location.pathname.startsWith('/department')} icon={Building2}>{t.navDepartments}</NavLink>
            <NavLink to="/admin" active={location.pathname.startsWith('/admin')} icon={LayoutDashboard}>{t.navAdmin}</NavLink>
            <NavLink to="/emergency" active={location.pathname.startsWith('/emergency')} icon={Siren} danger>{t.navEmergency}</NavLink>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Language Switcher */}
            <div className="flex items-center gap-1 bg-white/10 rounded-lg px-2 py-1 text-xs">
              <Globe className="w-3.5 h-3.5 text-slate-300 hidden sm:block" />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="bg-transparent text-white font-medium focus:outline-none cursor-pointer"
                aria-label="Language"
              >
                <option value="en" className="text-slate-900">EN</option>
                <option value="te" className="text-slate-900">తెలుగు</option>
                <option value="hi" className="text-slate-900">हिन्दी</option>
              </select>
            </div>

            {currentUser ? (
              <div className="flex items-center gap-2">
                <div className="hidden md:block text-right leading-tight">
                  <div className="text-xs font-semibold truncate max-w-[140px]">{currentUser.name}</div>
                  <div className="text-[10px] text-slate-300 capitalize">{currentUser.role.replace('_', ' ')}</div>
                </div>
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold transition"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{t.navSignIn}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Body with optional Sidebar */}
      <div className="flex-1 flex max-w-[1440px] w-full mx-auto">
        {sidebarItems.length > 0 && (
          <>
            {/* Desktop Sidebar */}
            <aside className="hidden lg:flex flex-col w-64 shrink-0 bg-white border-r border-slate-200 p-4 gap-1">
              {sidebarTitle && (
                <div className="px-3 pb-3 mb-2 border-b border-slate-100">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400">{sidebarSubtitle || 'Workspace'}</div>
                  <div className="text-sm font-bold text-[#0B1F3A] mt-0.5 leading-snug">{sidebarTitle}</div>
                </div>
              )}
              {sidebarItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={item.onClick}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition cursor-pointer text-left ${
                      item.active
                        ? 'bg-[#0B1F3A] text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      {Icon && <Icon className="w-4 h-4 shrink-0" />}
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${item.active ? 'bg-white/20 text-white' : 'bg-blue-100 text-blue-700'}`}>
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </aside>

            {/* Mobile Drawer */}
            {mobileOpen && (
              <div className="fixed inset-0 z-50 lg:hidden flex">
                <div className="fixed inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
                <aside className="relative w-72 max-w-[85vw] bg-white h-full p-4 flex flex-col gap-1 shadow-xl z-10 overflow-y-auto">
                  <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100">
                    <span className="font-bold text-[#0B1F3A] text-sm">{sidebarTitle || 'Navigation'}</span>
                    <button onClick={() => setMobileOpen(false)} className="p-1 text-slate-500">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  {sidebarItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          item.onClick();
                          setMobileOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                          item.active ? 'bg-[#0B1F3A] text-white' : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          {Icon && <Icon className="w-4 h-4" />}
                          {item.label}
                        </span>
                        {item.badge > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-700">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </aside>
              </div>
            )}
          </>
        )}

        <main className="flex-1 min-w-0 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}

function NavLink({ to, active, icon: Icon, danger, children }) {
  return (
    <Link
      to={to}
      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg transition whitespace-nowrap ${
        active
          ? danger
            ? 'bg-red-600 text-white'
            : 'bg-white/15 text-white'
          : danger
            ? 'text-red-200 hover:bg-red-600/20 hover:text-white'
            : 'text-slate-200 hover:bg-white/10 hover:text-white'
      }`}
    >
      <Icon className="w-4 h-4" />
      <span>{children}</span>
    </Link>
  );
}
