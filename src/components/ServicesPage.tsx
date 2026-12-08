import React from 'react';
import { AppView, Lang, PortalService } from '../data/digiwebStore';

interface ServicesPageProps {
  lang: Lang;
  searchQuery: string;
  services: PortalService[];
  onOpenBookModal: (service?: string) => void;
  onSwitchView: (view: AppView) => void;
}

export const ServicesPage: React.FC<ServicesPageProps> = ({
  lang,
  searchQuery,
  services,
  onOpenBookModal,
  onSwitchView,
}) => {
  const isMr = lang === 'mr';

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
                ? 'महाराष्ट्रातील व्यवसाय, शाळा आणि संस्थांसाठी कस्टमाइज्ड डिजिटल सेवा. Admin पॅनेलमधून या सेवा कधीही अपडेट करता येतात.'
                : 'Customized digital services for businesses, schools, and teams across Maharashtra.'}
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
            <i className="fa-solid fa-layer-group text-3xl text-slate-400 mb-3" />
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
            {filteredServices.map((svc) => (
              <div
                key={svc.id}
                className="bg-white border border-[#E2E8F0] rounded-xl p-6 shadow-xs hover:shadow-md hover:border-[#1E74C5]/40 transition-all flex flex-col justify-between"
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
                  <p className="text-sm text-slate-600 leading-relaxed mb-6">
                    {isMr ? svc.descMr : svc.descEn}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenBookModal(svc.titleMr)}
                  className="w-full py-2.5 px-4 bg-[#0F294A] hover:bg-[#F26A1B] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  {isMr ? 'ही सेवा बुक करा' : 'Book This Service'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
};
