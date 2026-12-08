import React, { useMemo, useState } from 'react';
import { DigitalDemo, Lang } from '../data/digiwebStore';

interface DemosPageProps {
  lang: Lang;
  searchQuery: string;
  demos: DigitalDemo[];
  onOpenBookModal: (service?: string) => void;
}

export const DemosPage: React.FC<DemosPageProps> = ({
  lang,
  searchQuery,
  demos,
  onOpenBookModal,
}) => {
  const isMr = lang === 'mr';
  const activeDemos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return demos.filter((d) => {
      if (!d.isActive) return false;
      if (!q) return true;
      return (
        d.titleMr.toLowerCase().includes(q) ||
        d.titleEn.toLowerCase().includes(q) ||
        d.categoryMr.toLowerCase().includes(q) ||
        d.descMr.toLowerCase().includes(q)
      );
    });
  }, [demos, searchQuery]);

  const [selectedDemoId, setSelectedDemoId] = useState<string>(
    () => activeDemos[0]?.id || ''
  );
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');

  const selectedDemo =
    activeDemos.find((d) => d.id === selectedDemoId) || activeDemos[0] || null;

  return (
    <main className="bg-[#F6F8FB] min-h-[78vh]">
      {/* Page Header */}
      <section className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 sm:py-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#F26A1B] uppercase tracking-wide mb-1">
              {isMr ? 'इंटरअ‍ॅक्टिव्ह पोर्टफोलिओ व लाईव्ह टेस्टिंग' : 'Interactive Service Portfolio'}
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-[#0F294A] font-khand">
              {isMr ? 'आमच्या डिजिटल सेवा चेक करा' : 'Check Our Digital Services (Live Demos)'}
            </h1>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              {isMr
                ? 'खालील कोणतीही डिजिटल सेवा निवडा आणि तिचे लाईव्ह HTML कार्यप्रणाली प्रत्यक्ष वापरून तपासा.'
                : 'Select any digital service below and test its live interactive HTML demo directly.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenBookModal(selectedDemo?.titleMr)}
            className="px-4 py-2.5 bg-[#F26A1B] hover:bg-[#d95b12] text-white text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <i className="fa-solid fa-calendar-check mr-1.5" />
            {isMr ? 'अशीच सेवा बनवून घ्या' : 'Order Similar Tool'}
          </button>
        </div>
      </section>

      <section className="max-w-[1440px] mx-auto px-3 sm:px-6 py-6 sm:py-8">
        {activeDemos.length === 0 ? (
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-10 text-center">
            <i className="fa-solid fa-code text-3xl text-slate-400 mb-3" />
            <h2 className="text-lg font-bold text-[#0F294A] mb-1">
              {isMr ? 'सध्या कोणतेही डेमो उपलब्ध नाहीत' : 'No live demos available'}
            </h2>
            <p className="text-sm text-slate-500">
              {isMr
                ? 'Admin पॅनेलमधील "HTML डेमो" विभागातून नवीन लाईव्ह डेमो जोडा.'
                : 'Add HTML demos from the Admin Dashboard.'}
            </p>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-5 sm:gap-6 items-start">
            {/* Left List of Live Service Demos (Horizontal Strip on Mobile, Vertical Stack on Desktop) */}
            <div className="lg:col-span-4 flex lg:flex-col gap-3 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
              {activeDemos.map((demo) => {
                const isSelected = selectedDemo?.id === demo.id;
                return (
                  <button
                    key={demo.id}
                    type="button"
                    onClick={() => setSelectedDemoId(demo.id)}
                    className={`min-w-[250px] lg:min-w-0 w-full text-left rounded-xl p-4 sm:p-5 border transition-all cursor-pointer shrink-0 ${
                      isSelected
                        ? 'bg-[#0F294A] text-white border-[#0F294A] shadow-sm'
                        : 'bg-white text-[#0F294A] border-[#E2E8F0] hover:border-[#1E74C5]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className={`text-[11px] font-semibold ${
                          isSelected ? 'text-[#F26A1B]' : 'text-[#1E74C5]'
                        }`}
                      >
                        {isMr ? demo.categoryMr : demo.categoryEn}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          isSelected ? 'text-[#22C55E]' : 'text-slate-400'
                        }`}
                      >
                        <i className="fa-solid fa-play-circle mr-1" />
                        Live HTML
                      </span>
                    </div>
                    <h2 className="text-base sm:text-lg font-bold font-khand leading-snug mb-1">
                      {isMr ? demo.titleMr : demo.titleEn}
                    </h2>
                    <p
                      className={`text-xs leading-relaxed line-clamp-2 ${
                        isSelected ? 'text-slate-300' : 'text-slate-600'
                      }`}
                    >
                      {isMr ? demo.descMr : demo.descEn}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Right Interactive Sandboxed HTML Demo Viewer */}
            {selectedDemo && (
              <div className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
                <div className="px-4 sm:px-5 py-3.5 bg-[#0F294A] text-white flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] text-[#F26A1B] font-semibold">
                      {isMr ? selectedDemo.categoryMr : selectedDemo.categoryEn}
                    </p>
                    <h3 className="text-base sm:text-lg font-bold font-khand truncate">
                      {isMr ? selectedDemo.titleMr : selectedDemo.titleEn}
                    </h3>
                  </div>

                  <div className="hidden sm:flex items-center gap-2">
                    <div className="flex items-center bg-white/10 rounded-lg p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setPreviewMode('desktop')}
                        className={`px-2.5 py-1 rounded-md cursor-pointer ${
                          previewMode === 'desktop'
                            ? 'bg-[#1E74C5] text-white font-semibold'
                            : 'text-slate-300'
                        }`}
                      >
                        <i className="fa-solid fa-desktop mr-1" />
                        Desktop
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewMode('mobile')}
                        className={`px-2.5 py-1 rounded-md cursor-pointer ${
                          previewMode === 'mobile'
                            ? 'bg-[#1E74C5] text-white font-semibold'
                            : 'text-slate-300'
                        }`}
                      >
                        <i className="fa-solid fa-mobile-screen mr-1" />
                        Mobile
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-3 sm:p-6 bg-[#F6F8FB] flex justify-center">
                  <div
                    className={`bg-white border border-[#E2E8F0] rounded-xl overflow-hidden shadow-sm transition-all ${
                      previewMode === 'mobile' ? 'w-[375px] max-w-full' : 'w-full'
                    }`}
                  >
                    <iframe
                      key={selectedDemo.id}
                      title={selectedDemo.titleEn}
                      srcDoc={selectedDemo.htmlCode}
                      sandbox="allow-scripts"
                      className="w-full h-[360px] sm:h-[440px] border-0 bg-white"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
};
