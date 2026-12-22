import React from 'react';
import { LANGUAGE_OPTIONS, useI18n } from '../i18n/translations';
import type { AuthUser } from '../types/academy';

export type MainView = 'overview' | 'courses' | 'contact' | 'portal';

interface TopBarProps {
  activeView: MainView;
  onNavigate: (view: MainView) => void;
  user: AuthUser | null;
  onSignOut: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onNavigate,
  user,
  onSignOut,
}) => {
  const { language, setLanguage, t } = useI18n();

  const navItems: { id: Exclude<MainView, 'portal'>; label: string }[] = [
    { id: 'overview', label: t.nav.overview },
    { id: 'courses', label: t.nav.courses },
    { id: 'contact', label: t.nav.contact },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E2E6EE]">
      <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('overview')}
          className="font-display text-lg font-bold tracking-tight text-[#0F172A] hover:text-[#1B4396] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1B4396]"
        >
          Hadouch Academy
        </button>

        {/* Zone 2: Landing navigation links (Overview, Courses, Contact Us) */}
        <nav
          aria-label={t.nav.primaryNav}
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1B4396] ${
                  isActive
                    ? 'text-[#1B4396] font-semibold'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-[#1B4396]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language Switcher (EN / FR / AR) + Portal Action */}
        <div className="flex items-center gap-3 shrink-0">
          <div
            role="group"
            aria-label="Language"
            className="flex items-center p-0.5 bg-[#EFF2F7] border border-[#E2E6EE] rounded-lg"
          >
            {LANGUAGE_OPTIONS.map((opt) => {
              const selected = language === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  title={opt.label}
                  aria-pressed={selected}
                  className={`px-2 py-1 text-[11px] font-mono rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selected
                      ? 'bg-white text-[#1B4396] font-semibold shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {opt.short}
                </button>
              );
            })}
          </div>

          {user && activeView === 'portal' ? (
            <button
              type="button"
              onClick={onSignOut}
              title={user.name}
              className="px-4 py-2 text-xs font-semibold text-[#0F172A] bg-[#F1F4F9] border border-[#D8DFE9] rounded-lg hover:bg-[#E7ECF4] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4396]"
            >
              {t.nav.signOut}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('portal')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4396] ${
                activeView === 'portal'
                  ? 'bg-[#0F172A] text-white'
                  : 'bg-[#1B4396] text-white hover:bg-[#153578]'
              }`}
            >
              {user ? `${t.nav.portal} · ${user.name.split(' ')[0]}` : t.nav.portal}
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden flex items-center justify-between gap-2 px-4 py-2 border-t border-[#E2E6EE] overflow-x-auto bg-white"
      >
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#1B4396]/10 text-[#1B4396] font-semibold'
                  : 'text-[#475569]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
