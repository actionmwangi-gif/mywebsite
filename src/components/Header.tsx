import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogIn, LogOut, Menu, Plus, X } from 'lucide-react';
import type { AppRoute } from '../lib/router';
import { CHURCH_LOGO_URL } from '../lib/videoUtils';
import type { MinistryItem } from '../types/media';

interface HeaderProps {
  currentRoute: AppRoute;
  ministries: MinistryItem[];
  logoUrl?: string;
  isSignedIn: boolean;
  isAdmin: boolean;
  authReady: boolean;
  onNavigate: (path: string) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenUpload: () => void;
}

export function Header({
  currentRoute,
  ministries,
  logoUrl,
  isSignedIn,
  isAdmin,
  authReady,
  onNavigate,
  onSignIn,
  onSignOut,
  onOpenUpload,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [fellowshipsOpen, setFellowshipsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setFellowshipsOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setFellowshipsOpen(false);
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const isFellowshipsActive =
    currentRoute.name === 'fellowships' || currentRoute.name === 'fellowship-detail';

  const navLinks: Array<{ path: string; label: string; routeName: AppRoute['name'] }> = [
    { path: '/videos', label: 'Videos', routeName: 'videos' },
    { path: '/events', label: 'Events', routeName: 'events' },
    { path: '/prayer', label: 'Prayer', routeName: 'prayer' },
    { path: '/give', label: 'Give', routeName: 'give' },
    { path: '/visit', label: 'Visit', routeName: 'visit' },
  ];

  const handleLinkClick = (path: string) => {
    setFellowshipsOpen(false);
    setMobileMenuOpen(false);
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-sky-200/80 shadow-xs">
      <div
        className="h-1 w-full bg-gradient-to-r from-[#0B1F44] via-[#1D4ED8] to-[#0EA5E9]"
        aria-hidden="true"
      />
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Logo + Single-line Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('/');
          }}
          className="inline-flex items-center gap-2.5 font-display text-lg lg:text-xl font-semibold tracking-tight text-[#0B1F44] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded-lg"
        >
          <img
            src={logoUrl || CHURCH_LOGO_URL}
            alt="Full Gospel Churches of Kenya — Shiloh Worship Centre logo"
            className="w-10 h-10 rounded-full object-contain shrink-0"
          />
          <span>FGCK Shiloh Nakuru</span>
        </a>

        {/* Zone 2: Concise Single-line Multipage Navigation */}
        <nav
          aria-label="Main navigation"
          className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium text-slate-600"
        >
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('/');
            }}
            className={`transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded px-1 py-1 ${
              currentRoute.name === 'home'
                ? 'text-blue-700 font-semibold underline underline-offset-8 decoration-2 decoration-blue-700'
                : 'hover:text-blue-700'
            }`}
          >
            Home
          </a>

          {/* Fellowships Dropdown */}
          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setFellowshipsOpen((prev) => !prev)}
              aria-expanded={fellowshipsOpen}
              aria-haspopup="true"
              className={`inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded px-1 py-1 ${
                isFellowshipsActive
                  ? 'text-blue-700 font-semibold underline underline-offset-8 decoration-2 decoration-blue-700'
                  : 'hover:text-blue-700'
              }`}
            >
              <span>Fellowships</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  fellowshipsOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {fellowshipsOpen && (
              <div
                role="menu"
                aria-label="Fellowship pages"
                className="absolute left-0 top-full mt-2 w-72 bg-white rounded-2xl border border-sky-200 shadow-xl py-2 z-50"
              >
                <a
                  href="/fellowships"
                  role="menuitem"
                  onClick={(e) => {
                    e.preventDefault();
                    handleLinkClick('/fellowships');
                  }}
                  className={`block px-4 py-2.5 text-sm font-semibold border-b border-slate-100 transition-colors ${
                    currentRoute.name === 'fellowships'
                      ? 'bg-sky-50 text-blue-800'
                      : 'text-[#0B1F44] hover:bg-sky-50 hover:text-blue-800'
                  }`}
                >
                  All Fellowships Directory →
                </a>
                <div className="py-1 max-h-80 overflow-y-auto">
                  {ministries.map((m) => {
                    const mPath = `/fellowships/${encodeURIComponent(m.id)}`;
                    const isActive =
                      currentRoute.name === 'fellowship-detail' && currentRoute.id === m.id;
                    return (
                      <a
                        key={m.id}
                        href={mPath}
                        role="menuitem"
                        onClick={(e) => {
                          e.preventDefault();
                          handleLinkClick(mPath);
                        }}
                        className={`block px-4 py-2 transition-colors ${
                          isActive
                            ? 'bg-blue-50 text-blue-800 font-semibold'
                            : 'text-slate-700 hover:bg-sky-50 hover:text-blue-800'
                        }`}
                      >
                        <span className="block text-sm leading-snug">{m.name}</span>
                        {m.meetingTime && (
                          <span className="block text-[11px] text-slate-500 mt-0.5 truncate">
                            {m.meetingTime}
                          </span>
                        )}
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {navLinks.map((link) => {
            const isActive = currentRoute.name === link.routeName;
            return (
              <a
                key={link.path}
                href={link.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(link.path);
                }}
                className={`transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded px-1 py-1 ${
                  isActive
                    ? 'text-blue-700 font-semibold underline underline-offset-8 decoration-2 decoration-blue-700'
                    : 'hover:text-blue-700'
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          {!authReady ? (
            <div className="h-10 w-24 rounded-lg bg-blue-50 animate-pulse" aria-hidden="true" />
          ) : isAdmin ? (
            <button
              type="button"
              onClick={onOpenUpload}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Post Video</span>
            </button>
          ) : isSignedIn ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-blue-900 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Sign In</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-slate-700 hover:bg-blue-50 transition-colors cursor-pointer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-blue-100 bg-white px-5 py-4 space-y-1 max-h-[80vh] overflow-y-auto">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('/');
            }}
            className={`block py-2.5 px-3 text-sm rounded-lg ${
              currentRoute.name === 'home'
                ? 'bg-blue-50 text-blue-800 font-semibold'
                : 'text-slate-700 font-medium hover:bg-blue-50'
            }`}
          >
            Home
          </a>

          <div className="pt-1 pb-1">
            <a
              href="/fellowships"
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick('/fellowships');
              }}
              className={`block py-2.5 px-3 text-sm rounded-lg ${
                currentRoute.name === 'fellowships'
                  ? 'bg-blue-50 text-blue-800 font-semibold'
                  : 'text-slate-700 font-medium hover:bg-blue-50'
              }`}
            >
              Fellowships (All)
            </a>
            <div className="pl-5 mt-1 space-y-0.5 border-l border-sky-200 ml-4">
              {ministries.map((m) => {
                const mPath = `/fellowships/${encodeURIComponent(m.id)}`;
                const isActive =
                  currentRoute.name === 'fellowship-detail' && currentRoute.id === m.id;
                return (
                  <a
                    key={m.id}
                    href={mPath}
                    onClick={(e) => {
                      e.preventDefault();
                      handleLinkClick(mPath);
                    }}
                    className={`block py-2 px-2.5 text-xs rounded-lg ${
                      isActive
                        ? 'bg-sky-50 text-blue-800 font-semibold'
                        : 'text-slate-600 hover:bg-sky-50 hover:text-blue-800'
                    }`}
                  >
                    {m.name}
                  </a>
                );
              })}
            </div>
          </div>

          {navLinks.map((link) => {
            const isActive = currentRoute.name === link.routeName;
            return (
              <a
                key={link.path}
                href={link.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(link.path);
                }}
                className={`block py-2.5 px-3 text-sm rounded-lg ${
                  isActive
                    ? 'bg-blue-50 text-blue-800 font-semibold'
                    : 'text-slate-700 font-medium hover:bg-blue-50'
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </div>
      )}
    </header>
  );
}
