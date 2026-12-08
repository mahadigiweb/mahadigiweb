import React, { useEffect, useState } from 'react';
import {
  AppView,
  Lang,
  MAHARASHTRA_DISTRICTS_LIST,
  PortalService,
} from '../data/digiwebStore';

interface BookServiceModalProps {
  isOpen: boolean;
  lang: Lang;
  services: PortalService[];
  defaultService?: string;
  onClose: () => void;
  onSubmitInquiry: (data: {
    name: string;
    phone: string;
    district: string;
    service: string;
  }) => void;
  onSwitchView: (view: AppView) => void;
}

export const BookServiceModal: React.FC<BookServiceModalProps> = ({
  isOpen,
  lang,
  services,
  defaultService,
  onClose,
  onSubmitInquiry,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [district, setDistrict] = useState('पुणे');
  const [service, setService] = useState(
    defaultService || services[0]?.titleMr || 'कस्टम वेब पोर्टल्स आणि ई-कॉमर्स'
  );
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (defaultService) {
      setService(defaultService);
    } else if (services[0]?.titleMr) {
      setService(services[0].titleMr);
    }
  }, [defaultService, services]);

  if (!isOpen) return null;
  const isMr = lang === 'mr';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    onSubmitInquiry({
      name: name.trim(),
      phone: phone.trim(),
      district,
      service,
    });
    setSubmitted(true);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0F294A]/60 flex items-center justify-center p-4">
      <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-xl max-w-md w-full overflow-hidden">
        <div className="bg-[#0F294A] text-white px-6 py-4 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold font-khand">
              {isMr ? 'सेवा चौकशी व बुकिंग' : 'Service Inquiry & Booking'}
            </h3>
            <p className="text-xs text-slate-300">
              {isMr ? '३-७ दिवसांत कस्टमाइज्ड डिलिव्हरी' : '3–7 Days Customized Delivery'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSubmitted(false);
              onClose();
            }}
            className="p-1.5 text-slate-300 hover:text-white rounded-lg cursor-pointer"
          >
            <i className="fa-solid fa-xmark text-base" />
          </button>
        </div>

        <div className="p-6">
          {submitted ? (
            <div className="text-center py-4">
              <div className="w-12 h-12 rounded-full bg-green-100 text-[#22C55E] flex items-center justify-center mx-auto mb-3">
                <i className="fa-solid fa-check text-xl" />
              </div>
              <h4 className="text-lg font-bold text-[#0F294A] mb-1 font-khand">
                {isMr ? 'तुमची चौकशी नोंदवली गेली!' : 'Inquiry Submitted Successfully!'}
              </h4>
              <p className="text-sm text-slate-600 mb-5">
                {isMr
                  ? `${district} जिल्ह्यातील आमचे प्रतिनिधी लवकरच तुमच्याशी संपर्क साधतील.`
                  : `Our representative for ${district} will contact you shortly.`}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setName('');
                  setPhone('');
                  onClose();
                }}
                className="px-5 py-2.5 bg-[#0F294A] text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                {isMr ? 'बंद करा' : 'Close'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                  {isMr ? 'तुमचे पूर्ण नाव' : 'Full Name'}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isMr ? 'उदा. अमोल कुलकर्णी' : 'e.g. Amol Kulkarni'}
                  className="w-full px-3.5 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                    {isMr ? 'मोबाईल नंबर' : 'Mobile Number'}
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="98XXXXXXXX"
                    className="w-full px-3.5 py-2 text-sm font-num bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                    {isMr ? 'जिल्हा' : 'District'}
                  </label>
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                  >
                    {MAHARASHTRA_DISTRICTS_LIST.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                  {isMr ? 'आवश्यक सेवा निवडा' : 'Select Service'}
                </label>
                <select
                  value={service}
                  onChange={(e) => setService(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                >
                  {services.map((svc) => (
                    <option key={svc.id} value={svc.titleMr}>
                      {isMr ? svc.titleMr : svc.titleEn}
                    </option>
                  ))}
                  {defaultService && !services.some((s) => s.titleMr === defaultService) && (
                    <option value={defaultService}>{defaultService}</option>
                  )}
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-[#F26A1B] hover:bg-[#d95b12] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {isMr ? 'चौकशी पाठवा' : 'Submit Inquiry'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
