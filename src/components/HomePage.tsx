import React, { useEffect, useState } from 'react';
import {
  AppView,
  HeroSlide,
  Lang,
  PortalService,
  buildPortalWhatsAppShareUrl,
  buildServiceWhatsAppShareUrl,
  getSoftwareDownloadHref,
  getSoftwareDriveViewHref,
} from '../data/digiwebStore';

interface HomePageProps {
  lang: Lang;
  brandTitle: string;
  slides: HeroSlide[];
  services: PortalService[];
  onSwitchView: (view: AppView) => void;
  onOpenBookModal: (service?: string) => void;
  onTrackSoftwareDownload?: (item: {
    itemId: string;
    itemType: 'service' | 'package';
    itemName: string;
  }) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  lang,
  brandTitle,
  slides,
  services,
  onSwitchView,
  onOpenBookModal,
  onTrackSoftwareDownload,
}) => {
  const isMr = lang === 'mr';
  const [linkCopied, setLinkCopied] = useState(false);
  const sortedSlides = [...slides].sort((a, b) => a.order - b.order);
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [failedSlides, setFailedSlides] = useState<Record<string, boolean>>({});
  const [selectedService, setSelectedService] = useState<PortalService | null>(null);
  const shareUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?view=services` : '';

  useEffect(() => {
    if (activeIndex >= sortedSlides.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, sortedSlides.length]);

  useEffect(() => {
    if (!autoPlay || sortedSlides.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % sortedSlides.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [autoPlay, sortedSlides.length]);

  const currentSlide = sortedSlides[activeIndex] || sortedSlides[0];

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + sortedSlides.length) % sortedSlides.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % sortedSlides.length);
  };

  const previewServices = services.slice(0, 4);

  return (
    <main className="bg-[#F6F8FB]">
      {/* Hero Section (Light Soft Sky-Slate Canvas matching Reference Interface) */}
      <section className="bg-gradient-to-br from-[#F8FAFC] via-[#F2F7FC] to-[#EBF3FB] border-b border-[#E2E8F0]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 sm:py-12 lg:py-14">
          <div className="grid lg:grid-cols-12 gap-7 lg:gap-10 items-center">
            {/* Left Column */}
            <div className="lg:col-span-6">
              <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-bold text-[#0F294A] leading-[1.15] mb-3.5 font-khand">
                {isMr
                  ? 'महाराष्ट्रातील व्यवसाय, शाळा आणि टीम्ससाठी कस्टमाइज्ड डिजिटल सोल्युशन्स!'
                  : 'Customized Digital Solutions for Maharashtra Businesses, Schools & Teams!'}
              </h1>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-6 max-w-xl">
                {isMr
                  ? 'वेबसाईट डेव्हलपमेंट, ऑटोमेशन टूल्स, डेटा मॅनेजमेंट आणि संपूर्ण महाराष्ट्र सेल्स टीम मॅनेजमेंट सिस्टीम — एकाच ठिकाणी!'
                  : 'Website development, automation tools, data management, and a unified Maharashtra sales team management system — all in one place!'}
              </p>

              {/* Hero CTAs */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-6">
                <button
                  type="button"
                  onClick={() => onSwitchView('demos')}
                  className="min-h-[46px] px-5 py-3 bg-[#F26A1B] hover:bg-[#d95b12] text-white text-sm font-semibold rounded-lg transition-colors shadow-xs inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <i className="fa-solid fa-laptop-code" />
                  <span>{isMr ? 'फ्री डेमो पहा (View Live Demos)' : 'View Live Demos'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenBookModal()}
                  className="min-h-[46px] px-5 py-3 bg-[#0F294A] hover:bg-[#173a66] text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <i className="fa-solid fa-phone-volume" />
                  <span>{isMr ? 'आताच संपर्क करा (Contact Us)' : 'Contact Us'}</span>
                </button>
              </div>

              {/* 4 Checkmark Highlights Strip */}
              <div className="bg-white/85 border border-[#E2E8F0] rounded-xl px-4 py-3 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-x-4 gap-y-2">
                {[
                  { mr: '३-७ दिवसांत डिलिव्हरी', en: '3–7 Days Delivery' },
                  { mr: 'मराठी व इंग्रजी सपोर्ट', en: 'Marathi & English Support' },
                  { mr: '१००% कस्टमाइज्ड', en: '100% Customized' },
                  { mr: 'मोबाईल-फ्रेंडली डिझाईन', en: 'Mobile-Friendly Design' },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className="text-xs font-semibold text-[#0F294A] flex items-center gap-1.5"
                  >
                    <span className="w-4 h-4 rounded-full bg-[#22C55E]/15 text-[#15803d] inline-flex items-center justify-center text-[10px] shrink-0">
                      ✓
                    </span>
                    <span className="truncate">{isMr ? item.mr : item.en}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column: Clean Light-Framed Interactive Presentation / Slideshow */}
            <div className="lg:col-span-6">
              <div className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-sm">
                <div className="px-4 py-2.5 bg-white border-b border-[#E2E8F0] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#0F294A]">
                    <i className="fa-solid fa-images text-[#F26A1B]" />
                    <span>
                      {isMr ? 'डिजिटल प्रेझेंटेशन' : 'Digital Presentation'}
                    </span>
                    <span className="text-slate-500 font-num">
                      · {activeIndex + 1}/{sortedSlides.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAutoPlay((p) => !p)}
                      className="min-h-[34px] px-2.5 py-1 rounded-md bg-[#F6F8FB] hover:bg-slate-200 text-[11px] font-semibold text-[#0F294A] border border-[#E2E8F0] cursor-pointer"
                    >
                      <i className={`fa-solid ${autoPlay ? 'fa-pause' : 'fa-play'} mr-1`} />
                      <span>{autoPlay ? (isMr ? 'थांबवा' : 'Pause') : isMr ? 'सुरू' : 'Play'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePrev}
                      aria-label={isMr ? 'मागील स्लाइड' : 'Previous slide'}
                      className="w-8 h-8 rounded-md bg-[#F6F8FB] hover:bg-slate-200 border border-[#E2E8F0] flex items-center justify-center text-xs text-[#0F294A] cursor-pointer"
                    >
                      <i className="fa-solid fa-chevron-left" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      aria-label={isMr ? 'पुढील स्लाइड' : 'Next slide'}
                      className="w-8 h-8 rounded-md bg-[#F6F8FB] hover:bg-slate-200 border border-[#E2E8F0] flex items-center justify-center text-xs text-[#0F294A] cursor-pointer"
                    >
                      <i className="fa-solid fa-chevron-right" />
                    </button>
                  </div>
                </div>

                {currentSlide && (
                  <div className="relative aspect-[16/10] sm:aspect-[16/9] bg-slate-100">
                    {!failedSlides[currentSlide.id] && currentSlide.imageUrl ? (
                      <img
                        src={currentSlide.imageUrl}
                        alt={
                          isMr
                            ? `${currentSlide.titleMr} — ${currentSlide.captionMr}`
                            : `${currentSlide.titleEn} — ${currentSlide.captionEn}`
                        }
                        decoding="async"
                        fetchPriority="high"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedSlides((prev) => ({
                            ...prev,
                            [currentSlide.id]: true,
                          }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-[#0F294A] to-[#1E74C5] text-white text-center">
                        <i className="fa-solid fa-photo-film text-3xl text-[#F26A1B] mb-2" />
                        <p className="text-base font-bold font-khand">
                          {isMr ? currentSlide.titleMr : currentSlide.titleEn}
                        </p>
                      </div>
                    )}

                    {/* Measured Contrast Caption Scrim */}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F294A]/90 via-[#0F294A]/55 to-transparent p-4 sm:p-5 pt-12 text-white">
                      <h3 className="text-lg sm:text-xl font-bold font-khand leading-tight">
                        {isMr ? currentSlide.titleMr : currentSlide.titleEn}
                      </h3>
                      <p className="text-xs text-slate-200 line-clamp-2 mt-0.5">
                        {isMr ? currentSlide.captionMr : currentSlide.captionEn}
                      </p>

                      <div className="flex items-center gap-1.5 mt-3">
                        {sortedSlides.map((slide, idx) => (
                          <button
                            key={slide.id}
                            type="button"
                            aria-label={`Slide ${idx + 1}`}
                            onClick={() => setActiveIndex(idx)}
                            className={`h-1.5 rounded-full transition-all cursor-pointer ${
                              idx === activeIndex
                                ? 'w-7 bg-[#F26A1B]'
                                : 'w-2.5 bg-white/45 hover:bg-white/80'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Services Row ("आमच्या प्रमुख डिजिटल सेवा (Our Key Digital Services)") */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0F294A] font-khand">
            {isMr
              ? 'आमच्या प्रमुख डिजिटल सेवा (Our Key Digital Services)'
              : 'Our Key Digital Services'}
          </h2>
          <button
            type="button"
            onClick={() => onSwitchView('services')}
            className="text-xs sm:text-sm font-semibold text-[#1E74C5] hover:text-[#F26A1B] whitespace-nowrap cursor-pointer"
          >
            {isMr ? 'सर्व सेवा पहा →' : 'View All →'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {previewServices.map((svc) => {
            const hasDownload = Boolean(getSoftwareDownloadHref(svc.softwareDownloadUrl));
            return (
              <button
                key={svc.id}
                type="button"
                onClick={() => setSelectedService(svc)}
                className="text-left bg-white border border-[#E2E8F0] hover:border-[#1E74C5] rounded-xl p-5 shadow-xs hover:shadow-md transition-all cursor-pointer flex items-start gap-3.5 group"
              >
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center text-white text-lg shrink-0 mt-0.5"
                  style={{ backgroundColor: svc.accent || '#1E74C5' }}
                >
                  <i className={svc.icon || 'fa-solid fa-globe'} />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base sm:text-lg font-bold text-[#0F294A] group-hover:text-[#1E74C5] leading-snug mb-1 font-khand">
                    {isMr ? svc.titleMr : svc.titleEn}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                    {isMr ? svc.descMr : svc.descEn}
                  </p>
                  {hasDownload && (
                    <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E74C5]">
                      <i className="fa-solid fa-cloud-arrow-down" />
                      {isMr ? 'सॉफ्टवेअर डाउनलोड उपलब्ध' : 'Software Download'}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bottom White Highlight & 4 Stats Strip (Matching Reference Screenshot) */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 pb-8 sm:pb-12">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-3.5 max-w-xl">
            <div className="w-10 h-10 rounded-xl bg-[#F26A1B]/10 text-[#F26A1B] flex items-center justify-center shrink-0">
              <i className="fa-solid fa-bullhorn text-base" />
            </div>
            <div>
              <p className="text-sm sm:text-base font-semibold text-[#0F294A] leading-snug">
                {isMr
                  ? 'महाराष्ट्र सेल्स एक्झिक्युटिव्ह मॅनेजमेंट सिस्टीम आता उपलब्ध! एक्झिक्युटिव्ह लॉगिन, काम मंजुरी आणि ऑटोमॅटिक पे-आउट.'
                  : 'Maharashtra Sales Executive Management System Now Live — Officer Login, Work Approvals & Automatic Payout Reset!'}
              </p>
              <div className="flex flex-wrap items-center gap-3 mt-2">
                <button
                  type="button"
                  onClick={() => onSwitchView('demos')}
                  className="text-xs font-bold text-[#F26A1B] hover:underline cursor-pointer"
                >
                  {isMr ? 'डिजिटल सेवा डेमो पहा →' : 'Explore Digital Demos →'}
                </button>
                <span className="text-slate-400" aria-hidden="true">|</span>
                <button
                  type="button"
                  onClick={() => onSwitchView('sales-login')}
                  className="text-xs font-bold text-[#1E74C5] hover:underline cursor-pointer"
                >
                  {isMr ? 'सेल्स टीम लॉगिन →' : 'Sales Team Login →'}
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-[#E2E8F0] lg:pl-6 shrink-0">
            <div>
              <p className="text-2xl font-bold text-[#0F294A] font-num">
                {isMr ? '५००+' : '500+'}
              </p>
              <p className="text-[11px] text-slate-500">
                {isMr ? 'आनंदी ग्राहक' : 'Happy Clients'}
              </p>
            </div>
            <div>
              <p className="text-2xl font-bold text-[#0F294A] font-num">
                {isMr ? '३६' : '36'}
              </p>
              <p className="text-[11px] text-slate-500">
                {isMr ? 'जिल्हे कव्हरेज' : 'Districts Covered'}
              </p>
            </div>
            <div>
              <p className="text-2xl font-bold text-[#0F294A] font-num">
                {isMr ? '५०+' : '50+'}
              </p>
              <p className="text-[11px] text-slate-500">
                {isMr ? 'लाईव्ह टूल्स व डेमो' : 'Live Tools & Demos'}
              </p>
            </div>
            <div>
              <p className="text-2xl font-bold text-[#0F294A] font-num">
                {isMr ? '२४/७' : '24/7'}
              </p>
              <p className="text-[11px] text-slate-500">
                {isMr ? 'मराठी सपोर्ट' : 'Marathi Support'}
              </p>
            </div>
          </div>
        </div>

        {/* Share & Business Growth Strip */}
        <div className="mt-5 bg-gradient-to-r from-[#0F294A] to-[#173d6e] text-white rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <p className="text-xs font-semibold text-sky-300 uppercase tracking-wide">
              {isMr ? 'व्यवसाय प्रसार व शेअर करा' : 'Share & Grow Reach'}
            </p>
            <h3 className="text-lg sm:text-xl font-bold font-khand">
              {isMr
                ? 'आपल्या मित्र, उद्योजक आणि व्यावसायिकांसोबत हे पोर्टल शेअर करा!'
                : 'Share this digital portal with businesses, schools & dealers across Maharashtra!'}
            </h3>
            <p className="text-xs text-slate-200">
              {isMr
                ? 'फक्त एका क्लिकमध्ये WhatsApp वर वेबसाईट लिंक व सेवांची माहिती पाठवा आणि आमच्याशी जोडले जा.'
                : 'Share our portal link directly on WhatsApp or copy the website URL to promote digital services.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={buildPortalWhatsAppShareUrl(
                brandTitle,
                typeof window !== 'undefined' ? window.location.origin : '',
                lang
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-4 py-2.5 bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-2 transition-colors"
            >
              <i className="fa-brands fa-whatsapp text-lg" />
              <span>{isMr ? 'WhatsApp वर शेअर करा' : 'Share on WhatsApp'}</span>
            </a>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && navigator.clipboard) {
                  void navigator.clipboard.writeText(window.location.origin);
                  setLinkCopied(true);
                  setTimeout(() => setLinkCopied(false), 2500);
                }
              }}
              className="min-h-[42px] px-4 py-2.5 bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <i className={`fa-solid ${linkCopied ? 'fa-check text-[#22C55E]' : 'fa-link'}`} />
              <span>
                {linkCopied
                  ? isMr
                    ? 'लिंक कॉपी झाली!'
                    : 'Link Copied!'
                  : isMr
                  ? 'वेबसाईट लिंक कॉपी करा'
                  : 'Copy Website Link'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Service Details & Software Download Modal */}
      {selectedService && (
        <div
          className="fixed inset-0 z-50 bg-[#0F294A]/65 flex items-center justify-center p-4"
          onClick={() => setSelectedService(null)}
        >
          <div
            className="bg-white border border-[#E2E8F0] rounded-2xl shadow-xl max-w-lg w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0F294A] text-white px-6 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: selectedService.accent || '#1E74C5' }}
                >
                  <i className={selectedService.icon || 'fa-solid fa-globe'} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-sky-300 font-semibold">
                    {isMr ? selectedService.tagMr : selectedService.tagEn}
                  </p>
                  <h3 className="text-lg font-bold font-khand truncate">
                    {isMr ? selectedService.titleMr : selectedService.titleEn}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0 cursor-pointer"
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-600 leading-relaxed">
                {isMr ? selectedService.descMr : selectedService.descEn}
              </p>

              {getSoftwareDownloadHref(selectedService.softwareDownloadUrl) ? (
                <div className="space-y-2">
                  <a
                    href={getSoftwareDownloadHref(selectedService.softwareDownloadUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      onTrackSoftwareDownload?.({
                        itemId: selectedService.id,
                        itemType: 'service',
                        itemName: selectedService.titleMr || selectedService.titleEn,
                      })
                    }
                    className="w-full py-3 px-4 bg-[#1E74C5] hover:bg-[#175ea3] text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors"
                  >
                    <i className="fa-solid fa-cloud-arrow-down text-base" />
                    <span>
                      {isMr ? 'सॉफ्टवेअर डाउनलोड करा (थेट डाउनलोड)' : 'Download Software (Direct)'}
                    </span>
                  </a>
                  {getSoftwareDriveViewHref(selectedService.softwareDownloadUrl) && (
                    <>
                      <a
                        href={getSoftwareDriveViewHref(selectedService.softwareDownloadUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          onTrackSoftwareDownload?.({
                            itemId: selectedService.id,
                            itemType: 'service',
                            itemName: selectedService.titleMr || selectedService.titleEn,
                          })
                        }
                        className="w-full py-2.5 px-4 bg-[#F6F8FB] hover:bg-slate-200/70 border border-[#E2E8F0] text-[#0F294A] text-xs sm:text-sm font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors"
                      >
                        <i className="fa-brands fa-google-drive text-[#1E74C5] text-base" />
                        <span>
                          {isMr ? 'Google Drive मध्ये उघडा (पर्यायी लिंक)' : 'Open in Google Drive (Fallback)'}
                        </span>
                      </a>
                      <p className="text-[11px] text-slate-500 text-center">
                        {isMr
                          ? 'थेट डाउनलोड सुरू न झाल्यास "Google Drive मध्ये उघडा" वर क्लिक करून डाउनलोड करा.'
                          : 'If direct download does not start, use "Open in Google Drive".'}
                      </p>
                    </>
                  )}
                </div>
              ) : (
                <div className="bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg px-4 py-2.5 text-xs text-slate-500">
                  {isMr
                    ? 'या सेवेसाठी Admin पॅनेलमधून Google Drive सॉफ्टवेअर डाउनलोड लिंक जोडता येते.'
                    : 'No software download link attached to this service yet.'}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
                <a
                  href={buildServiceWhatsAppShareUrl(selectedService, brandTitle, shareUrl, lang)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <i className="fa-brands fa-whatsapp text-lg" />
                  <span>{isMr ? 'WhatsApp वर शेअर करा' : 'Share on WhatsApp'}</span>
                </a>

                <button
                  type="button"
                  onClick={() => {
                    const title = selectedService.titleMr;
                    setSelectedService(null);
                    onOpenBookModal(title);
                  }}
                  className="w-full py-2.5 px-4 bg-[#F26A1B] hover:bg-[#d95b12] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  {isMr ? 'ही सेवा बुक करा' : 'Book This Service'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
