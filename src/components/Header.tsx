import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';

export type ActiveView = 'public' | 'auth' | 'officer' | 'admin';

interface HeaderProps {
  portalTitle: string;
  activeView: ActiveView;
  userRole: 'guest' | 'customer' | 'officer' | 'admin';
  onNavigateView: (view: ActiveView) => void;
  onScrollToSection: (sectionId: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  portalTitle,
  activeView,
  userRole,
  onNavigateView,
  onScrollToSection,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (sectionId: string) => {
    setMobileMenuOpen(false);
    if (activeView !== 'public') {
      onNavigateView('public');
      setTimeout(() => onScrollToSection(sectionId), 80);
    } else {
      onScrollToSection(sectionId);
    }
  };

  const handlePrimaryAction = () => {
    setMobileMenuOpen(false);
    if (userRole === 'admin') {
      onNavigateView(activeView === 'admin' ? 'public' : 'admin');
    } else if (userRole === 'officer') {
      onNavigateView(activeView === 'officer' ? 'public' : 'officer');
    } else if (userRole === 'customer') {
      onNavigateView(activeView === 'auth' ? 'public' : 'auth');
    } else {
      onNavigateView('auth');
    }
  };

  const primaryActionLabel =
    userRole === 'admin'
      ? activeView === 'admin'
        ? 'मुख्य पोर्टल'
        : 'अ‍ॅडमिन पॅनेल'
      : userRole === 'officer'
      ? activeView === 'officer'
        ? 'मुख्य पोर्टल'
        : 'ऑफिसर डॅशबोर्ड'
      : userRole === 'customer'
      ? activeView === 'auth'
        ? 'मुख्य पोर्टल'
        : 'माझे खाते'
      : 'लॉगिन करा';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onNavigateView('public');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer hover:text-teal-800 transition-colors"
        >
          {portalTitle}
        </button>

        {/* Zone 2: 4 Single-line Nav Links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => handleNavClick('catalog')}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            खरेदी करा
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('updates')}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            ताज्या अपडेट्स
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('representative')}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            प्रतिनिधी शोधा
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('track-order')}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            ऑर्डर स्थिती
          </button>
        </nav>

        {/* Zone 3: 1 Primary Action + Mobile Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handlePrimaryAction}
            className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {primaryActionLabel}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="मेनू उघडा"
            className="md:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-t border-slate-200 px-4 py-3 space-y-1">
          <button
            type="button"
            onClick={() => handleNavClick('catalog')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            खरेदी करा
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('updates')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            ताज्या अपडेट्स
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('representative')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            प्रतिनिधी शोधा
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('track-order')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            ऑर्डर स्थिती तपासा
          </button>
        </div>
      )}
    </header>
  );
};
