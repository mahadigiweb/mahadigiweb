import React, { useState } from 'react';
import {
  AppView,
  Lang,
  PortalService,
  buildServiceWhatsAppShareUrl,
  getSoftwareDownloadHref,
  getSoftwareDriveViewHref,
} from '../data/digiwebStore';

interface ServicesPageProps {
  lang: Lang;
  searchQuery: string;
  brandTitle: string;
  services: PortalService[];
  onOpenBookModal: (service?: string) => void;
  onSwitchView: (view: AppView) => void;
  onTrackSoftwareDownload?: (item: {
    itemId: string;
    itemType: 'service' | 'package';
    itemName: string;
  }) => void;
}

export const ServicesPage: React.FC<ServicesPageProps> = ({
  lang,
  searchQuery,
  brandTitle,
  services,
  onOpenBookModal,
  onSwitchView,
  onTrackSoftwareDownload,
}) => {
  const isMr = lang === 'mr';
  const [selectedService, setSelectedService] = useState<PortalService | null>(null);

  const servicesShareBaseUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?view=services` : '';

  const filteredServices = services.filter((s) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      s.titleMr.toLowerCase().includes(q) ||
      s.titleEn.toLowerCase().includes(q) ||
      s.descMr.toLowerCase().includes(q) ||
      s.descEn.toLowerCase().includes(q) ||
      s.tagMr.toLowerCase().includes(q)
    );
  });

  return (
    <main className="bg-[#F6F8FB] min-h-[78vh]">
      <section className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 sm:py-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#1E74C5] uppercase tracking-wide mb-1">
              {isMr ? 'अधिकृत सेवा विभाग' : 'Official Services Directory'}
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-[#0F294A] font-khand">
              {isMr ? 'आमच्या प्रमुख डिजिटल सेवा' : 'Our Digital Services'}
            </h1>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              {isMr
                ? 'कोणत्याही सेवेवर क्लिक करून सविस्तर माहिती पहा, लिंक केलेले सॉफ्टवेअर डाउनलोड करा किंवा सेवा बुक करा.'
                : 'Click any service card to view full details, download linked software from Google Drive, or book now.'}
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onSwitchView('demos')}
              className="px-4 py-2.5 bg-[#F6F8FB] hover:bg-slate-200 text-[#0F294A] border border-[#E2E8F0] text-xs sm:text-sm font-semibold rounded-lg cursor-pointer"
            >
              {isMr ? 'लाईव्ह डेमो पहा' : 'View Live Demos'}
            </button>
            <button
              type="button"
              onClick={() => onOpenBookModal()}
              className="px-4 py-2.5 bg-[#F26A1B] hover:bg-[#d95b12] text-white text-xs sm:text-sm font-semibold rounded-lg cursor-pointer"
            >
              {isMr ? 'सेवा बुक करा' : 'Book Service'}
            </button>
          </div>
        </div>
      </section>

      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10">
        {filteredServices.length === 0 ? (
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-12 text-center">
            <i className="fa-solid fa-layer-group text-3xl text-slate-500 mb-3" />
            <h2 className="text-lg font-bold text-[#0F294A] mb-1">
              {isMr ? 'कोणत्याही सेवा आढळल्या नाहीत' : 'No services found'}
            </h2>
            <p className="text-sm text-slate-500">
              {isMr
                ? 'शोध शब्द बदलून पहा किंवा Admin पॅनेलमधून नवीन सेवा जोडा.'
                : 'Try adjusting your search or add services from the Admin dashboard.'}
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredServices.map((svc) => {
              const downloadHref = getSoftwareDownloadHref(svc.softwareDownloadUrl);
              const driveViewHref = getSoftwareDriveViewHref(svc.softwareDownloadUrl);
              return (
                <div
                  key={svc.id}
                  onClick={() => setSelectedService(svc)}
                  className="bg-white border border-[#E2E8F0] rounded-xl p-6 shadow-xs hover:shadow-md hover:border-[#1E74C5]/40 transition-all flex flex-col justify-between cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div
                        className="w-11 h-11 rounded-lg flex items-center justify-center text-white text-lg"
                        style={{ backgroundColor: svc.accent || '#1E74C5' }}
                      >
                        <i className={svc.icon || 'fa-solid fa-globe'} />
                      </div>
                      <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#F6F8FB] border border-[#E2E8F0] text-[#0F294A]">
                        {isMr ? svc.tagMr : svc.tagEn}
                      </span>
                    </div>
                    <h2 className="text-xl font-bold text-[#0F294A] mb-2 leading-snug font-khand">
                      {isMr ? svc.titleMr : svc.titleEn}
                    </h2>
                    <p className="text-sm text-slate-600 leading-relaxed mb-5">
                      {isMr ? svc.descMr : svc.descEn}
                    </p>
                  </div>

                  <div
                    className="space-y-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {downloadHref ? (
                      <>
                        <a
                          href={downloadHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            onTrackSoftwareDownload?.({
                              itemId: svc.id,
                              itemType: 'service',
                              itemName: svc.titleMr || svc.titleEn,
                            })
                          }
                          className="w-full py-2.5 px-4 bg-[#1E74C5] hover:bg-[#175ea3] text-white text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
                        >
                          <i className="fa-solid fa-cloud-arrow-down" />
                          <span>{isMr ? 'सॉफ्टवेअर डाउनलोड करा' : 'Download Software'}</span>
                        </a>
                        {driveViewHref && (
                          <a
                            href={driveViewHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              onTrackSoftwareDownload?.({
                                itemId: svc.id,
                                itemType: 'service',
                                itemName: svc.titleMr || svc.titleEn,
                              })
                            }
                            className="w-full py-1.5 px-3 bg-[#F6F8FB] hover:bg-slate-200/70 border border-[#E2E8F0] text-[#0F294A] text-[11px] font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <i className="fa-brands fa-google-drive text-[#1E74C5]" />
                            <span>
                              {isMr ? 'Google Drive मध्ये उघडा (पर्यायी)' : 'Open in Google Drive'}
                            </span>
                          </a>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSelectedService(svc)}
                        className="w-full py-2.5 px-4 bg-[#0F294A] hover:bg-[#F26A1B] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        {isMr ? 'ही सेवा बुक करा' : 'Book This Service'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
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
                  href={buildServiceWhatsAppShareUrl(
                    selectedService,
                    brandTitle,
                    servicesShareBaseUrl,
                    lang
                  )}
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
