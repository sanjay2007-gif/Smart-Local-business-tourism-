import React, { useState, useRef, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ChevronDown, Menu, X, User, Briefcase, ShieldCheck, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Navbar: React.FC = () => {
  const { profile, loading, signInWithGoogle, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b ${
      isActive
        ? 'text-[#163829] border-[#163829]'
        : 'text-[#526057] border-transparent hover:text-[#17211B]'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-[#F7F5F0]/95 backdrop-blur-sm border-b border-stone-200/90">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text wordmark */}
        <Link
          to="/"
          className="font-display text-2xl font-semibold tracking-tight text-[#163829] whitespace-nowrap shrink-0"
        >
          TourNest
        </Link>

        {/* Zone 2: Concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Main navigation">
          <NavLink to="/destinations" className={navClass}>
            Destinations
          </NavLink>
          <NavLink to="/listings" className={navClass}>
            Stays & Guides
          </NavLink>
          <NavLink to="/itinerary" className={navClass}>
            Trip Planner
          </NavLink>
          <NavLink to="/business-dashboard" className={navClass}>
            List Your Place
          </NavLink>
          {profile?.role === 'admin' && (
            <NavLink to="/admin" className={navClass}>
              Admin
            </NavLink>
          )}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          {loading ? (
            <div className="h-9 w-24 rounded-lg bg-[#EFECE4] animate-pulse" />
          ) : profile ? (
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#17211B] bg-white border border-stone-200 rounded-lg hover:bg-[#EFECE4] transition-colors whitespace-nowrap shrink-0"
              >
                <span className="max-w-[130px] truncate">{profile.fullName}</span>
                <ChevronDown className="w-4 h-4 text-[#526057]" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white border border-stone-200 rounded-lg shadow-lg py-1.5 z-50">
                  <div className="px-4 py-2 border-b border-stone-100">
                    <p className="text-xs font-medium text-[#526057] truncate">{profile.email}</p>
                    <p className="text-xs text-[#163829] font-semibold capitalize mt-0.5">
                      {profile.role.replace('_', ' ')}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate('/tourist-dashboard');
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-[#17211B] hover:bg-[#F7F5F0] text-left"
                  >
                    <User className="w-4 h-4 text-[#526057]" />
                    <span>Tourist Dashboard</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate('/business-dashboard');
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-[#17211B] hover:bg-[#F7F5F0] text-left"
                  >
                    <Briefcase className="w-4 h-4 text-[#526057]" />
                    <span>Business Dashboard</span>
                  </button>

                  {profile.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        navigate('/admin');
                      }}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-[#17211B] hover:bg-[#F7F5F0] text-left"
                    >
                      <ShieldCheck className="w-4 h-4 text-[#163829]" />
                      <span>Admin Console</span>
                    </button>
                  )}

                  <div className="border-t border-stone-100 mt-1 pt-1">
                    <button
                      type="button"
                      onClick={async () => {
                        setMenuOpen(false);
                        await logout();
                        navigate('/');
                      }}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-700 hover:bg-red-50 text-left"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="px-4 py-2 text-sm font-medium text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-[#17211B] hover:bg-[#EFECE4]"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden bg-white border-t border-stone-200 px-4 py-4 space-y-2">
          <Link
            to="/destinations"
            onClick={() => setMobileOpen(false)}
            className="block py-2 text-sm font-medium text-[#17211B]"
          >
            Destinations
          </Link>
          <Link
            to="/listings"
            onClick={() => setMobileOpen(false)}
            className="block py-2 text-sm font-medium text-[#17211B]"
          >
            Stays & Guides
          </Link>
          <Link
            to="/itinerary"
            onClick={() => setMobileOpen(false)}
            className="block py-2 text-sm font-medium text-[#17211B]"
          >
            Trip Planner
          </Link>
          <Link
            to="/business-dashboard"
            onClick={() => setMobileOpen(false)}
            className="block py-2 text-sm font-medium text-[#17211B]"
          >
            List Your Place
          </Link>
          {profile?.role === 'admin' && (
            <Link
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-medium text-[#163829]"
            >
              Admin Console
            </Link>
          )}
        </div>
      )}
    </header>
  );
};
