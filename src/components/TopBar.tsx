import React, { useState } from 'react';
import { AppView, BrandSettings, Executive, Lang } from '../data/digiwebStore';
import { AdminGoogleUser } from './SalesLoginPage';

interface TopBarProps {
  lang: Lang;
  brand: BrandSettings;
  activeView: AppView;
  searchQuery: string;
  activeOfficer: Executive;
  adminUser: AdminGoogleUser | null;
  isOfficerLoggedIn: boolean;
  pendingCount: number;
  onChangeLang: (lang: Lang) => void;
  onChangeView: (view: AppView) => void;
  onSearchChange: (q: string) => void;
  onOpenBookModal: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  lang,
  brand,
  activeView,
  searchQuery,
  activeOfficer,
  adminUser,
  isOfficerLoggedIn,
  pendingCount,
  onChangeLang,
  onChangeView,
  onSearchChange,
  onOpenBookModal,
}) => {
  const isMr = lang === 'mr';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopSearchOpen, setDesktopSearchOpen] = useState(false);

  const isDashboard = activeView === 'admin' || activeView === 'officer';
  const isPureOfficerSession = isOfficerLoggedIn && !adminUser;

  const navPages: {
    id: AppView;
    icon: string;
    labelMr: string;
    shortMr: string;
    labelEn: string;
  }[] = [
    { id: 'home', icon: 'fa-solid fa-house', labelMr: 'मुख्य पृष्ठ', shortMr: 'मुखपृष्ठ', labelEn: 'Home' },
    { id: 'services', icon: 'fa-solid fa-briefcase', labelMr: 'आपल्या सेवा', shortMr: 'सेवा', labelEn: 'Services' },
    { id: 'demos', icon: 'fa-solid fa-laptop-code', labelMr: 'पोर्टफोलिओ व डेमो', shortMr: 'डेमो', labelEn: 'Demos' },
    { id: 'pricing', icon: 'fa-solid fa-tags', labelMr: 'पॅकेजेस', shortMr: 'पॅकेजेस', labelEn: 'Pricing' },
    { id: 'contact', icon: 'fa-solid fa-phone-volume', labelMr: 'संपर्क', shortMr: 'संपर्क', labelEn: 'Contact' },
    {
      id: 'sales-login',
      icon: 'fa-solid fa-user-shield',
      labelMr: 'सेल्स टीम लॉगिन',
      shortMr: 'लॉगिन',
      labelEn: 'Sales Login',
    },
  ];

  const desktopNavPages: {
    id: AppView;
    labelMr: string;
    labelEn: string;
  }[] = [
    { id: 'home', labelMr: 'मुख्य पृष्ठ', labelEn: 'Home' },
    { id: 'services', labelMr: 'आपल्या सेवा', labelEn: 'Services' },
    { id: 'demos', labelMr: 'डेमो', labelEn: 'Demos' },
    { id: 'pricing', labelMr: 'पॅकेजेस', labelEn: 'Pricing' },
    { id: 'contact', labelMr: 'संपर्क', labelEn: 'Contact' },
    { id: 'sales-login', labelMr: 'सेल्स लॉगिन', labelEn: 'Sales Login' },
  ];

  const handleMobileNav = (view: AppView) => {
    setMobileMenuOpen(false);
    onChangeView(view);
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white border-b border-[#E2E8F0] shadow-xs">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          {/* Left: Editable Brand Logo + Title + Subtitle */}
          <button
            type="button"
            onClick={() => onChangeView('home')}
            className="flex items-center gap-2.5 text-left shrink-0 cursor-pointer min-w-0"
          >
            {brand.logoUrl ? (
              <img
                src={brand.logoUrl}
                alt={isMr ? brand.titleMr : brand.titleEn}
                referrerPolicy="no-referrer"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover border border-[#E2E8F0] bg-white shrink-0"
              />
            ) : (
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#0F294A] flex items-center justify-center relative shrink-0">
                <i
                  className={`${
                    brand.logoIcon || 'fa-solid fa-network-wired'
                  } text-white text-sm sm:text-base`}
                />
                <span className="w-2 h-2 rounded-full bg-[#F26A1B] absolute -top-0.5 -right-0.5 border border-white" />
              </div>
            )}

            <div className="leading-tight min-w-0">
              <span className="text-base sm:text-lg font-bold text-[#0F294A] tracking-tight whitespace-nowrap block font-khand truncate max-w-[165px] sm:max-w-none">
                {isMr ? brand.titleMr : brand.titleEn}
              </span>
              <p className="text-[10px] sm:text-xs font-medium text-slate-500 whitespace-nowrap truncate max-w-[165px] sm:max-w-none">
                {activeView === 'admin'
                  ? isMr
                    ? 'महाराष्ट्र सेल्स मॅनेजमेंट · Admin Portal'
                    : 'Maharashtra Sales Management · Admin'
                  : activeView === 'officer'
                  ? isMr
                    ? `सेल्स ऑफिसर · ${activeOfficer.districtMr}`
                    : `Sales Officer · ${activeOfficer.districtEn}`
                  : isMr
                  ? brand.subtitleMr
                  : brand.subtitleEn}
              </p>
            </div>
          </button>

          {/* Center Zone: Clean Nav Links (Public Pages) OR Search Input (Dashboards) */}
          {isDashboard ? (
            <div className="hidden md:flex items-center relative flex-1 max-w-md mx-4">
              <i className="fa-solid fa-magnifying-glass text-slate-500 text-xs absolute left-3.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={isMr ? 'Search (काम, ऑफिसर किंवा जिल्हा)...' : 'Search tasks, officers...'}
                className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg text-[#0F294A] placeholder:text-slate-500 focus:outline-none focus:border-[#1E74C5] focus:bg-white transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 text-slate-500 hover:text-[#0F294A] cursor-pointer"
                >
                  <i className="fa-solid fa-xmark text-xs" />
                </button>
              )}
            </div>
          ) : (
            <nav className="hidden lg:flex items-center gap-5 text-sm font-medium shrink-0">
              {desktopNavPages.map((page) => {
                const isActive = activeView === page.id;
                return (
                  <button
                    key={page.id}
                    type="button"
                    onClick={() => onChangeView(page.id)}
                    className={`relative py-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isActive
                        ? 'text-[#F26A1B] font-semibold'
                        : 'text-slate-600 hover:text-[#0F294A]'
                    }`}
                  >
                    <span>{isMr ? page.labelMr : page.labelEn}</span>
                    {isActive && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#F26A1B] rounded-full" />
                    )}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Right Controls (Desktop + Compact Mobile) */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Dashboard Pending Chip (Admin only) */}
            {activeView === 'admin' && adminUser && (
              <button
                type="button"
                onClick={() => onChangeView('admin')}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F59E0B]/15 text-[#b45309] text-xs font-semibold font-num cursor-pointer"
              >
                <i className="fa-solid fa-bell text-[11px]" />
                <span>{pendingCount} Pending</span>
              </button>
            )}

            {/* Public Search Toggle (Desktop) */}
            {!isDashboard && (
              <button
                type="button"
                onClick={() => setDesktopSearchOpen((v) => !v)}
                aria-label="Toggle search"
                className="hidden lg:flex w-9 h-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F6F8FB] text-[#0F294A] hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <i className={`fa-solid ${desktopSearchOpen ? 'fa-xmark' : 'fa-magnifying-glass'} text-xs`} />
              </button>
            )}

            {/* Language Toggle */}
            <div className="flex items-center bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => onChangeLang('mr')}
                className={`px-2 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  isMr ? 'bg-[#0F294A] text-white' : 'text-slate-600 hover:text-[#0F294A]'
                }`}
              >
                मराठी
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={`px-2 py-1 text-[11px] sm:text-xs font-semibold font-en rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  !isMr ? 'bg-[#0F294A] text-white' : 'text-slate-600 hover:text-[#0F294A]'
                }`}
              >
                EN
              </button>
            </div>

            {/* Desktop Dashboard Profile / Switchers */}
            {isDashboard ? (
              <div className="hidden sm:flex items-center gap-2">
                {adminUser ? (
                  <button
                    type="button"
                    onClick={() => onChangeView(activeView === 'admin' ? 'officer' : 'admin')}
                    className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-lg bg-[#F6F8FB] border border-[#E2E8F0] hover:border-[#1E74C5] transition-colors cursor-pointer"
                  >
                    <span className="w-7 h-7 rounded-full bg-[#0F294A] text-white flex items-center justify-center text-xs">
                      <i className={`fa-solid ${activeView === 'admin' ? 'fa-shield-halved' : 'fa-user-tie'}`} />
                    </span>
                    <div className="text-left leading-tight">
                      <span className="text-xs font-bold text-[#0F294A] block">
                        {activeView === 'admin'
                          ? adminUser.name.split(' ')[0] || 'Admin'
                          : isMr
                          ? activeOfficer.nameMr.split(' ')[0]
                          : activeOfficer.nameEn.split(' ')[0]}
                      </span>
                      <span className="text-[10px] text-slate-500 block">
                        {activeView === 'admin'
                          ? isMr
                            ? 'ऑफिसर व्ह्यू पहा'
                            : 'Switch to Officer'
                          : isMr
                          ? 'Admin पहा'
                          : 'Switch to Admin'}
                      </span>
                    </div>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-lg bg-[#EBF4FF] border border-[#1E74C5]/25">
                    <span className="w-7 h-7 rounded-full bg-[#1E74C5] text-white flex items-center justify-center text-xs">
                      <i className="fa-solid fa-user-tie" />
                    </span>
                    <div className="text-left leading-tight">
                      <span className="text-xs font-bold text-[#0F294A] block">
                        {isMr ? activeOfficer.nameMr.split(' ')[0] : activeOfficer.nameEn.split(' ')[0]}
                      </span>
                      <span className="text-[10px] font-en font-semibold text-[#1E74C5] block">
                        {activeOfficer.loginId}
                      </span>
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => onChangeView('home')}
                  title={isMr ? 'वेबसाईटवर परत जा' : 'Back to Website'}
                  className="w-9 h-9 rounded-lg border border-[#E2E8F0] hover:bg-red-50 hover:text-[#EF4444] text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <i className="fa-solid fa-house text-sm" />
                </button>
              </div>
            ) : (
              <div className="hidden lg:flex items-center gap-2">
                {isOfficerLoggedIn && (
                  <button
                    type="button"
                    onClick={() => onChangeView('officer')}
                    className="px-3 py-2 text-xs font-semibold text-[#1E74C5] bg-[#EBF4FF] hover:bg-sky-100 border border-[#1E74C5]/25 rounded-lg transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-user-tie" />
                    <span className="font-en">{activeOfficer.loginId}</span>
                  </button>
                )}
                {!isPureOfficerSession && (
                  <button
                    type="button"
                    onClick={() => onChangeView('admin')}
                    className="px-3 py-2 text-xs font-semibold text-[#0F294A] bg-[#F6F8FB] hover:bg-slate-200 border border-[#E2E8F0] rounded-lg transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5"
                  >
                    <i className="fa-brands fa-google text-[#1E74C5]" />
                    <span className="font-en">Admin</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenBookModal}
                  className="px-3.5 py-2 bg-[#0F294A] hover:bg-[#F26A1B] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isMr ? 'चौकशी / बुकिंग' : 'Book Service'}
                </button>
              </div>
            )}

            {/* Mobile Menu Trigger (44x44px hitbox) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Open menu"
              className="lg:hidden min-w-[40px] min-h-[40px] rounded-lg border border-[#E2E8F0] bg-[#F6F8FB] text-[#0F294A] flex items-center justify-center cursor-pointer"
            >
              <i className={`fa-solid ${mobileMenuOpen ? 'fa-xmark' : 'fa-bars'} text-base`} />
            </button>
          </div>
        </div>

        {/* Desktop Expandable Public Search Bar */}
        {!isDashboard && desktopSearchOpen && (
          <div className="hidden lg:block border-t border-[#E2E8F0] bg-[#F6F8FB] py-2.5">
            <div className="max-w-[720px] mx-auto px-4 relative">
              <i className="fa-solid fa-magnifying-glass text-slate-500 text-xs absolute left-7 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={
                  isMr
                    ? 'सेवा, लाईव्ह डेमो किंवा पॅकेज शोधा...'
                    : 'Search services, live demos, or packages...'
                }
                className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg text-[#0F294A] placeholder:text-slate-500 focus:outline-none focus:border-[#1E74C5]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-7 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#0F294A] cursor-pointer"
                >
                  <i className="fa-solid fa-xmark text-xs" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Mobile Slide-down Drawer Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#E2E8F0] bg-white px-4 py-4 space-y-3 shadow-md">
            <div className="relative">
              <i className="fa-solid fa-magnifying-glass text-slate-500 text-xs absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={isMr ? 'सेवा, डेमो किंवा काम शोधा...' : 'Search portal...'}
                className="w-full pl-9 pr-8 py-2.5 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
              />
            </div>

            <div className={`grid ${isPureOfficerSession ? 'grid-cols-1' : 'grid-cols-2'} gap-2`}>
              <button
                type="button"
                onClick={() => handleMobileNav('officer')}
                className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 border cursor-pointer ${
                  activeView === 'officer'
                    ? 'bg-[#1E74C5] text-white border-[#1E74C5]'
                    : 'bg-[#F6F8FB] text-[#0F294A] border-[#E2E8F0]'
                }`}
              >
                <i className="fa-solid fa-user-tie" />
                <span>{isMr ? 'सेल्स ऑफिसर' : 'Sales Officer'}</span>
              </button>
              {!isPureOfficerSession && (
                <button
                  type="button"
                  onClick={() => handleMobileNav('admin')}
                  className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 border cursor-pointer ${
                    activeView === 'admin'
                      ? 'bg-[#0F294A] text-white border-[#0F294A]'
                      : 'bg-[#F6F8FB] text-[#0F294A] border-[#E2E8F0]'
                  }`}
                >
                  <i className="fa-solid fa-shield-halved" />
                  <span>Admin ({pendingCount})</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleMobileNav('contact')}
              className={`w-full min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 border cursor-pointer ${
                activeView === 'contact'
                  ? 'bg-[#020617] text-cyan-300 border-cyan-500/40'
                  : 'bg-[#0F294A]/5 text-[#0F294A] border-[#E2E8F0]'
              }`}
            >
              <i className="fa-solid fa-phone-volume text-[#1E74C5]" />
              <span>{isMr ? 'संपर्क पेज पहा' : 'Contact Page'}</span>
            </button>

            {isDashboard ? (
              <button
                type="button"
                onClick={() => handleMobileNav('home')}
                className="w-full min-h-[44px] px-4 py-2.5 bg-[#0F294A] text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <i className="fa-solid fa-globe" />
                <span>{isMr ? 'मुख्य वेबसाईटवर परत जा' : 'Back to Public Website'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenBookModal();
                }}
                className="w-full min-h-[44px] px-4 py-2.5 bg-[#F26A1B] text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <i className="fa-solid fa-calendar-check" />
                <span>{isMr ? 'चौकशी / सेवा बुकिंग करा' : 'Book Service Now'}</span>
              </button>
            )}
          </div>
        )}
      </header>

      {/* Mobile Fixed Bottom Thumb Navigation Bar (Public Portal Views) */}
      {!isDashboard && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] shadow-[0_-2px_10px_rgba(15,41,74,0.06)]"
        >
          <div className="grid grid-cols-6 h-16">
            {navPages.map((page) => {
              const isActive = activeView === page.id;
              return (
                <button
                  key={page.id}
                  type="button"
                  onClick={() => onChangeView(page.id)}
                  className={`flex flex-col items-center justify-center gap-1 px-1 cursor-pointer transition-colors ${
                    isActive ? 'text-[#F26A1B]' : 'text-slate-500 hover:text-[#0F294A]'
                  }`}
                >
                  <i className={`${page.icon} text-base`} />
                  <span className="text-[10px] font-semibold leading-none truncate max-w-full">
                    {isMr ? page.shortMr : page.labelEn}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
};
