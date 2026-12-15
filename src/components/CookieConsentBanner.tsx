import React from 'react';
import { AppView, Lang } from '../data/digiwebStore';
import { CookieConsentChoice } from '../lib/analytics';

interface CookieConsentBannerProps {
  lang: Lang;
  visible: boolean;
  onAcceptAll: () => void;
  onEssentialOnly: () => void;
  onOpenTerms: (view: AppView) => void;
  currentConsent: CookieConsentChoice | null;
}

export const CookieConsentBanner: React.FC<CookieConsentBannerProps> = ({
  lang,
  visible,
  onAcceptAll,
  onEssentialOnly,
  onOpenTerms,
  currentConsent,
}) => {
  if (!visible) return null;
  const isMr = lang === 'mr';

  return (
    <aside
      role="dialog"
      aria-label={isMr ? 'कुकी संमती सूचना' : 'Cookie Consent'}
      className="fixed bottom-20 left-3 right-3 lg:bottom-5 lg:left-6 lg:right-auto lg:max-w-md z-50 bg-white border border-[#CBD5E1] rounded-2xl shadow-xl p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-[#FFF5EE] text-[#F26A1B] flex items-center justify-center shrink-0 mt-0.5">
          <i className="fa-solid fa-cookie-bite text-base" />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-bold text-[#0F294A] font-khand">
              {isMr ? 'कुकीज व गोपनीयता पसंती' : 'Cookies & Privacy Consent'}
            </h2>
            {currentConsent && (
              <span className="text-[10px] font-semibold text-[#15803d] bg-[#DCFCE7] px-2 py-0.5 rounded-md">
                {currentConsent === 'all'
                  ? isMr
                    ? 'सर्व मंजूर'
                    : 'All Accepted'
                  : isMr
                  ? 'फक्त आवश्यक'
                  : 'Essential'}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {isMr
              ? 'वेबसाईटचा वेग, सुरक्षित लॉगिन आणि Google Analytics द्वारे सेवा सुधारण्यासाठी आम्ही कुकीज वापरतो.'
              : 'We use essential cookies for secure portal access and optional Google Analytics cookies to improve performance.'}{' '}
            <button
              type="button"
              onClick={() => onOpenTerms('terms')}
              className="font-semibold text-[#1E74C5] hover:underline cursor-pointer"
            >
              {isMr ? 'अटी व गोपनीयता धोरण पहा' : 'Read Terms & Privacy'}
            </button>
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onAcceptAll}
              className="min-h-[40px] flex-1 px-3.5 py-2 bg-[#0F294A] hover:bg-[#173a66] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              {isMr ? 'सर्व स्वीकारा (Accept All)' : 'Accept All'}
            </button>
            <button
              type="button"
              onClick={onEssentialOnly}
              className="min-h-[40px] flex-1 px-3.5 py-2 bg-[#F6F8FB] hover:bg-slate-200 text-[#0F294A] border border-[#E2E8F0] text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              {isMr ? 'फक्त आवश्यक (Essential)' : 'Essential Only'}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
