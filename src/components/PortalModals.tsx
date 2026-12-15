import React, { useEffect, useRef, useState } from 'react';
import {
  AppView,
  Lang,
  MAHARASHTRA_DISTRICTS_LIST,
  PortalService,
} from '../data/digiwebStore';
import {
  checkSpamProtection,
  containsSuspiciousSpamText,
  normalizeIndianPhone,
  recordSpamGuardSubmission,
  validateIndianPhone,
} from '../lib/validation';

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
  const [honeypot, setHoneypot] = useState('');
  const [formError, setFormError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const openedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    if (isOpen) {
      openedAtRef.current = Date.now();
      setFormError('');
      setHoneypot('');
    }
  }, [isOpen]);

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
    setFormError('');

    const cleanName = name.trim();
    if (cleanName.length < 2 || cleanName.length > 100) {
      setFormError(
        isMr
          ? 'कृपया किमान २ अक्षरांचे वैध पूर्ण नाव टाका.'
          : 'Please enter a valid full name (2–100 characters).'
      );
      return;
    }

    if (containsSuspiciousSpamText(cleanName)) {
      setFormError(
        isMr
          ? 'नावामध्ये वेबसाईट लिंक किंवा अनावश्यक चिन्हे टाकू नका.'
          : 'Links or invalid characters are not allowed in the name field.'
      );
      return;
    }

    if (!validateIndianPhone(phone)) {
      setFormError(
        isMr
          ? 'कृपया वैध १० अंकी भारतीय मोबाईल नंबर टाका (उदा. 98XXXXXXXX).'
          : 'Please enter a valid 10-digit Indian mobile number starting with 6–9.'
      );
      return;
    }

    const spamCheck = checkSpamProtection({
      key: 'service_inquiry',
      honeypotValue: honeypot,
      formOpenedAt: openedAtRef.current,
      minDwellMs: 1500,
      cooldownMs: 30_000,
      maxPerHour: 5,
    });

    if (!spamCheck.ok) {
      if (spamCheck.reason === 'bot') {
        setSubmitted(true);
        return;
      }
      if (spamCheck.reason === 'too_fast') {
        setFormError(
          isMr
            ? 'कृपया माहिती तपासून पुन्हा सबमिट करा.'
            : 'Please review your details and submit again.'
        );
        return;
      }
      if (spamCheck.reason === 'cooldown') {
        setFormError(
          isMr
            ? `स्पॅम संरक्षणासाठी कृपया ${spamCheck.retryAfterSec} सेकंद थांबून पुन्हा प्रयत्न करा.`
            : `Please wait ${spamCheck.retryAfterSec}s before sending another inquiry.`
        );
        return;
      }
      setFormError(
        isMr
          ? 'एका तासात कमाल चौकशी मर्यादा पूर्ण झाली आहे. कृपया थोड्या वेळाने प्रयत्न करा.'
          : 'Hourly inquiry limit reached. Please try again shortly.'
      );
      return;
    }

    recordSpamGuardSubmission('service_inquiry');
    onSubmitInquiry({
      name: cleanName,
      phone: normalizeIndianPhone(phone),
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
            <p className="text-xs text-slate-200">
              {isMr ? '३-७ दिवसांत कस्टमाइज्ड डिलिव्हरी' : '3–7 Days Customized Delivery'}
            </p>
          </div>
          <button
            type="button"
            aria-label={isMr ? 'बंद करा' : 'Close'}
            onClick={() => {
              setSubmitted(false);
              setFormError('');
              onClose();
            }}
            className="w-9 h-9 flex items-center justify-center text-slate-200 hover:text-white rounded-lg cursor-pointer"
          >
            <i className="fa-solid fa-xmark text-base" />
          </button>
        </div>

        <div className="p-6">
          {submitted ? (
            <div className="text-center py-4">
              <div className="w-12 h-12 rounded-full bg-green-100 text-[#15803d] flex items-center justify-center mx-auto mb-3">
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
                  setFormError('');
                  onClose();
                }}
                className="min-h-[44px] px-5 py-2.5 bg-[#0F294A] text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                {isMr ? 'बंद करा' : 'Close'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
              {/* Hidden Honeypot Field for Anti-Spam Bot Protection */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="inquiry_company_website">Company Website</label>
                <input
                  id="inquiry_company_website"
                  type="text"
                  name="companyWebsite"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                  {isMr ? 'तुमचे पूर्ण नाव *' : 'Full Name *'}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder={isMr ? 'उदा. अमोल कुलकर्णी' : 'e.g. Amol Kulkarni'}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1E74C5]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                    {isMr ? 'मोबाईल नंबर (१० अंक) *' : 'Mobile Number *'}
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    required
                    maxLength={13}
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder="98XXXXXXXX"
                    className="w-full px-3.5 py-2.5 text-sm font-num bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1E74C5]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                    {isMr ? 'जिल्हा *' : 'District *'}
                  </label>
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1E74C5]"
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
                  {isMr ? 'आवश्यक सेवा निवडा *' : 'Select Service *'}
                </label>
                <select
                  value={service}
                  onChange={(e) => setService(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1E74C5]"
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

              {formError && (
                <div
                  role="alert"
                  className="text-xs text-[#b91c1c] bg-red-50 border border-red-200 rounded-lg px-3 py-2.5 flex items-start gap-2"
                >
                  <i className="fa-solid fa-circle-exclamation mt-0.5 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <button
                type="submit"
                className="min-h-[44px] w-full py-2.5 bg-[#F26A1B] hover:bg-[#d95b12] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {isMr ? 'चौकशी पाठवा' : 'Submit Inquiry'}
              </button>

              <p className="text-[11px] text-slate-500 text-center flex items-center justify-center gap-1.5">
                <i className="fa-solid fa-shield-halved text-[#15803d]" />
                <span>
                  {isMr ? 'स्पॅम संरक्षित व सुरक्षित चौकशी फॉर्म' : 'Protected & spam-filtered form'}
                </span>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
