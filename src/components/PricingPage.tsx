import React, { useState } from 'react';
import {
  Lang,
  PricingPackage,
  buildPackageWhatsAppShareUrl,
  getSoftwareDownloadHref,
  getSoftwareDriveViewHref,
} from '../data/digiwebStore';

interface PricingPageProps {
  lang: Lang;
  searchQuery: string;
  brandTitle: string;
  packages: PricingPackage[];
  onOpenBookModal: (service?: string) => void;
  onTrackSoftwareDownload?: (item: {
    itemId: string;
    itemType: 'service' | 'package';
    itemName: string;
  }) => void;
}

export const PricingPage: React.FC<PricingPageProps> = ({
  lang,
  searchQuery,
  brandTitle,
  packages,
  onOpenBookModal,
  onTrackSoftwareDownload,
}) => {
  const isMr = lang === 'mr';
  const [selectedPkg, setSelectedPkg] = useState<PricingPackage | null>(null);

  const pricingShareBaseUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?view=pricing` : '';

  const filteredPackages = packages.filter((pkg) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      pkg.nameMr.toLowerCase().includes(q) ||
      pkg.nameEn.toLowerCase().includes(q) ||
      pkg.descMr.toLowerCase().includes(q)
    );
  });

  return (
    <main className="bg-[#F6F8FB] min-h-[78vh]">
      <section className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 sm:py-10 text-center max-w-3xl">
          <p className="text-xs font-semibold text-[#1E74C5] uppercase tracking-wide mb-1">
            {isMr ? 'पारदर्शक दरपत्रक' : 'Transparent Packages'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#0F294A] font-khand mb-2">
            {isMr ? 'व्यवसाय पॅकेजेस (Pricing)' : 'Business Digital Packages'}
          </h1>
          <p className="text-sm text-slate-600">
            {isMr
              ? 'तुमच्या व्यवसाय, शाळा किंवा सेल्स टीमच्या गरजेनुसार सर्वोत्तम पॅकेज निवडा, WhatsApp वर शेअर करा किंवा सॉफ्टवेअर डाउनलोड करा.'
              : 'Choose the best customized plan, share directly on WhatsApp with website link, or download linked software.'}
          </p>
        </div>
      </section>

      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10">
        {filteredPackages.length === 0 ? (
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-12 text-center">
            <p className="text-sm text-slate-600">
              {isMr ? 'कोणतीही पॅकेजेस आढळली नाहीत.' : 'No packages found.'}
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPackages.map((pkg) => {
              const downloadHref = getSoftwareDownloadHref(pkg.softwareDownloadUrl);
              const driveViewHref = getSoftwareDriveViewHref(pkg.softwareDownloadUrl);
              const shareHref = buildPackageWhatsAppShareUrl(
                pkg,
                brandTitle,
                pricingShareBaseUrl,
                lang
              );

              return (
                <div
                  key={pkg.id}
                  onClick={() => setSelectedPkg(pkg)}
                  className={`bg-white rounded-xl p-6 sm:p-7 flex flex-col justify-between border transition-all cursor-pointer ${
                    pkg.highlight
                      ? 'border-[#F26A1B] shadow-md'
                      : 'border-[#E2E8F0] shadow-xs hover:shadow-md hover:border-[#1E74C5]/40'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h2 className="text-xl font-bold text-[#0F294A] font-khand">
                        {isMr ? pkg.nameMr : pkg.nameEn}
                      </h2>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {pkg.highlight && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#F26A1B] animate-popular-blink text-white text-[11px] font-semibold">
                            {isMr ? 'लोकप्रिय' : 'Popular'}
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-3xl sm:text-4xl font-bold text-[#0F294A] font-num mb-2">
                      {isMr ? pkg.priceMr : pkg.priceEn}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600 mb-5 leading-relaxed">
                      {isMr ? pkg.descMr : pkg.descEn}
                    </p>

                    <ul className="space-y-2.5 mb-6 pt-4 border-t border-[#E2E8F0]">
                      {(isMr ? pkg.featuresMr : pkg.featuresEn).map((feat, i) => (
                        <li
                          key={i}
                          className="text-xs sm:text-sm text-slate-700 flex items-start gap-2.5"
                        >
                          <i className="fa-solid fa-circle-check text-[#22C55E] text-xs mt-1" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div
                    className="space-y-2.5 pt-2"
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
                              itemId: pkg.id,
                              itemType: 'package',
                              itemName: pkg.nameMr || pkg.nameEn,
                            })
                          }
                          className={`w-full py-3 px-4 text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2 ${
                            pkg.highlight
                              ? 'bg-[#F26A1B] hover:bg-[#d95b12] text-white'
                              : 'bg-[#1E74C5] hover:bg-[#175ea3] text-white'
                          }`}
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
                                itemId: pkg.id,
                                itemType: 'package',
                                itemName: pkg.nameMr || pkg.nameEn,
                              })
                            }
                            className="w-full py-2 px-3 bg-[#F6F8FB] hover:bg-slate-200/70 border border-[#E2E8F0] text-[#0F294A] text-[11px] font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors"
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
                        onClick={() => onOpenBookModal(pkg.nameMr)}
                        className={`w-full py-3 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                          pkg.highlight
                            ? 'bg-[#F26A1B] hover:bg-[#d95b12] text-white'
                            : 'bg-[#0F294A] hover:bg-[#173a66] text-white'
                        }`}
                      >
                        {isMr ? 'हे पॅकेज बुक करा' : 'Book This Package'}
                      </button>
                    )}

                    <a
                      href={shareHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 px-3 bg-[#25D366]/12 hover:bg-[#25D366]/20 border border-[#25D366]/35 text-[#128C7E] text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <i className="fa-brands fa-whatsapp text-base text-[#25D366]" />
                      <span>{isMr ? 'WhatsApp वर शेअर करा' : 'Share on WhatsApp'}</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Package Detail & Software Download Modal */}
      {selectedPkg && (
        <div
          className="fixed inset-0 z-50 bg-[#0F294A]/65 flex items-center justify-center p-4"
          onClick={() => setSelectedPkg(null)}
        >
          <div
            className="bg-white border border-[#E2E8F0] rounded-2xl shadow-xl max-w-lg w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0F294A] text-white px-6 py-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] text-sky-300 font-semibold uppercase tracking-wide">
                  {isMr ? 'पॅकेज तपशील व सॉफ्टवेअर डाउनलोड' : 'Package Details & Download'}
                </p>
                <h3 className="text-xl font-bold font-khand">
                  {isMr ? selectedPkg.nameMr : selectedPkg.nameEn}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPkg(null)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-3xl font-bold text-[#0F294A] font-num">
                  {isMr ? selectedPkg.priceMr : selectedPkg.priceEn}
                </p>
                {selectedPkg.highlight && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F26A1B] animate-popular-blink text-white text-xs font-semibold">
                    {isMr ? 'लोकप्रिय पॅकेज' : 'Popular'}
                  </span>
                )}
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">
                {isMr ? selectedPkg.descMr : selectedPkg.descEn}
              </p>

              <ul className="space-y-2 pt-3 border-t border-[#E2E8F0]">
                {(isMr ? selectedPkg.featuresMr : selectedPkg.featuresEn).map((feat, idx) => (
                  <li key={idx} className="text-xs sm:text-sm text-slate-700 flex items-start gap-2">
                    <i className="fa-solid fa-circle-check text-[#22C55E] text-xs mt-1" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              {getSoftwareDownloadHref(selectedPkg.softwareDownloadUrl) ? (
                <div className="space-y-2">
                  <a
                    href={getSoftwareDownloadHref(selectedPkg.softwareDownloadUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      onTrackSoftwareDownload?.({
                        itemId: selectedPkg.id,
                        itemType: 'package',
                        itemName: selectedPkg.nameMr || selectedPkg.nameEn,
                      })
                    }
                    className="w-full py-3 px-4 bg-[#1E74C5] hover:bg-[#175ea3] text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors"
                  >
                    <i className="fa-solid fa-cloud-arrow-down text-base" />
                    <span>
                      {isMr ? 'सॉफ्टवेअर डाउनलोड करा (थेट डाउनलोड)' : 'Download Software (Direct)'}
                    </span>
                  </a>
                  {getSoftwareDriveViewHref(selectedPkg.softwareDownloadUrl) && (
                    <>
                      <a
                        href={getSoftwareDriveViewHref(selectedPkg.softwareDownloadUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          onTrackSoftwareDownload?.({
                            itemId: selectedPkg.id,
                            itemType: 'package',
                            itemName: selectedPkg.nameMr || selectedPkg.nameEn,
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
                    ? 'या पॅकेजसाठी Admin पॅनेलमधून Google Drive सॉफ्टवेअर लिंक जोडता येते.'
                    : 'No software Drive link attached to this package yet.'}
                </div>
              )}

              <div
                className={`grid gap-2.5 pt-1 ${
                  getSoftwareDownloadHref(selectedPkg.softwareDownloadUrl)
                    ? 'grid-cols-1'
                    : 'sm:grid-cols-2'
                }`}
              >
                <a
                  href={buildPackageWhatsAppShareUrl(
                    selectedPkg,
                    brandTitle,
                    pricingShareBaseUrl,
                    lang
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <i className="fa-brands fa-whatsapp text-lg" />
                  <span>{isMr ? 'WhatsApp वर शेअर करा' : 'Share on WhatsApp'}</span>
                </a>

                {!getSoftwareDownloadHref(selectedPkg.softwareDownloadUrl) && (
                  <button
                    type="button"
                    onClick={() => {
                      const name = selectedPkg.nameMr;
                      setSelectedPkg(null);
                      onOpenBookModal(name);
                    }}
                    className="w-full py-2.5 px-4 bg-[#F26A1B] hover:bg-[#d95b12] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    {isMr ? 'हे पॅकेज बुक करा' : 'Book This Package'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
