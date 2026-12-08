import React from 'react';
import { Lang, PricingPackage } from '../data/digiwebStore';

interface PricingPageProps {
  lang: Lang;
  searchQuery: string;
  packages: PricingPackage[];
  onOpenBookModal: (service?: string) => void;
}

export const PricingPage: React.FC<PricingPageProps> = ({
  lang,
  searchQuery,
  packages,
  onOpenBookModal,
}) => {
  const isMr = lang === 'mr';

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
              ? 'तुमच्या व्यवसाय, शाळा किंवा सेल्स टीमच्या गरजेनुसार सर्वोत्तम पॅकेज निवडा.'
              : 'Choose the best customized plan for your business, school, or sales team.'}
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
            {filteredPackages.map((pkg) => (
              <div
                key={pkg.id}
                className={`bg-white rounded-xl p-6 sm:p-7 flex flex-col justify-between border transition-shadow ${
                  pkg.highlight
                    ? 'border-[#F26A1B] shadow-md'
                    : 'border-[#E2E8F0] shadow-xs hover:shadow-md'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2 className="text-xl font-bold text-[#0F294A] font-khand">
                      {isMr ? pkg.nameMr : pkg.nameEn}
                    </h2>
                    {pkg.highlight && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F26A1B] text-white text-[11px] font-semibold">
                        {isMr ? 'लोकप्रिय' : 'Popular'}
                      </span>
                    )}
                  </div>
                  <p className="text-3xl sm:text-4xl font-bold text-[#0F294A] font-num mb-2">
                    {isMr ? pkg.priceMr : pkg.priceEn}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-600 mb-6 leading-relaxed">
                    {isMr ? pkg.descMr : pkg.descEn}
                  </p>
                  <ul className="space-y-2.5 mb-7 pt-4 border-t border-[#E2E8F0]">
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
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
};
