import React, { useState } from 'react';
import { Executive, Lang } from '../data/digiwebStore';

interface SalesLoginPageProps {
  lang: Lang;
  executives: Executive[];
  onLoginAsOfficer: (executiveId: string) => void;
  onLoginAsAdmin: () => void;
}

export const SalesLoginPage: React.FC<SalesLoginPageProps> = ({
  lang,
  executives,
  onLoginAsOfficer,
  onLoginAsAdmin,
}) => {
  const isMr = lang === 'mr';
  const [roleTab, setRoleTab] = useState<'officer' | 'admin'>('officer');
  const [emailInput, setEmailInput] = useState(
    executives[0]?.email || 'rahul.deshmukh@mahadigiweb.in'
  );
  const [passwordInput, setPasswordInput] = useState('maha@2026');
  const [errorText, setErrorText] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText('');
    if (roleTab === 'admin') {
      if (!emailInput.trim() || !passwordInput.trim()) {
        setErrorText(isMr ? 'कृपया Admin ईमेल आणि पासवर्ड टाका.' : 'Enter Admin credentials.');
        return;
      }
      onLoginAsAdmin();
      return;
    }

    const matched =
      executives.find(
        (ex) => ex.email.toLowerCase() === emailInput.trim().toLowerCase()
      ) || executives[0];
    if (!passwordInput.trim()) {
      setErrorText(isMr ? 'कृपया पासवर्ड टाका.' : 'Please enter password.');
      return;
    }
    onLoginAsOfficer(matched.id);
  };

  return (
    <main className="bg-[#F6F8FB] min-h-[78vh] py-10 sm:py-14">
      <div className="max-w-[960px] mx-auto px-4 sm:px-6">
        <div className="grid md:grid-cols-12 gap-6 items-stretch">
          {/* Left Login Form Card */}
          <div className="md:col-span-7 bg-white border border-[#E2E8F0] rounded-xl shadow-xs p-6 sm:p-8">
            <p className="text-xs font-semibold text-[#F26A1B] uppercase tracking-wide mb-1">
              {isMr ? 'अधिकृत प्रवेशद्वार' : 'Authorized Team Access'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0F294A] font-khand mb-2">
              {isMr ? 'सेल्स टीम व प्रशासक लॉगिन' : 'Sales Team & Admin Login'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mb-6">
              {isMr
                ? 'तुमची भूमिका निवडा आणि ईमेल व पासवर्ड वापरून डॅशबोर्डवर प्रवेश करा.'
                : 'Select your role and sign in with your assigned email and password.'}
            </p>

            {/* Role Tabs */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg mb-5">
              <button
                type="button"
                onClick={() => {
                  setRoleTab('officer');
                  setEmailInput(executives[0]?.email || 'rahul.deshmukh@mahadigiweb.in');
                  setErrorText('');
                }}
                className={`py-2.5 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                  roleTab === 'officer'
                    ? 'bg-[#1E74C5] text-white'
                    : 'text-slate-600 hover:text-[#0F294A]'
                }`}
              >
                <i className="fa-solid fa-user-tie mr-1.5" />
                {isMr ? 'सेल्स ऑफिसर' : 'Sales Officer'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoleTab('admin');
                  setEmailInput('admin@mahadigiweb.in');
                  setErrorText('');
                }}
                className={`py-2.5 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                  roleTab === 'admin'
                    ? 'bg-[#0F294A] text-white'
                    : 'text-slate-600 hover:text-[#0F294A]'
                }`}
              >
                <i className="fa-solid fa-shield-halved mr-1.5" />
                {isMr ? 'प्रशासक (Admin)' : 'Admin'}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                  {isMr ? 'लॉगिन ईमेल / आयडी' : 'Login Email / ID'}
                </label>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1E74C5]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                  {isMr ? 'पासवर्ड' : 'Password'}
                </label>
                <input
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1E74C5]"
                />
              </div>

              {errorText && (
                <p className="text-xs text-[#EF4444] bg-red-50 border border-red-200 rounded-lg p-2.5">
                  {errorText}
                </p>
              )}

              <button
                type="submit"
                className="w-full py-3 bg-[#F26A1B] hover:bg-[#d95b12] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {roleTab === 'admin'
                  ? isMr
                    ? 'Admin डॅशबोर्ड उघडा'
                    : 'Open Admin Dashboard'
                  : isMr
                  ? 'सेल्स ऑफिसर डॅशबोर्ड उघडा'
                  : 'Open Sales Officer Dashboard'}
              </button>
            </form>
          </div>

          {/* Right Quick Access Card */}
          <div className="md:col-span-5 bg-[#0F294A] text-white rounded-xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <h2 className="text-xl font-bold font-khand mb-2">
                {isMr ? 'त्वरित डॅशबोर्ड प्रवेश (Quick Access)' : 'Quick Team Login'}
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed mb-5">
                {isMr
                  ? 'महाराष्ट्रातील नोंदणीकृत तालुका सेल्स ऑफिसर किंवा Admin खात्यातून त्वरित प्रवेश करा.'
                  : 'Instant sign-in for registered Maharashtra Taluka Sales Officers or Admin.'}
              </p>

              <div className="space-y-2.5">
                {executives.slice(0, 4).map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => onLoginAsOfficer(ex.id)}
                    className="w-full px-4 py-2.5 text-left bg-white/10 hover:bg-[#1E74C5] border border-white/15 rounded-lg transition-colors cursor-pointer flex items-center justify-between"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {isMr ? ex.nameMr : ex.nameEn}
                      </p>
                      <p className="text-[11px] text-slate-300">
                        {isMr ? ex.districtMr : ex.districtEn} ·{' '}
                        <span className="font-en">{ex.code}</span>
                      </p>
                    </div>
                    <i className="fa-solid fa-arrow-right text-xs text-slate-300" />
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onLoginAsAdmin}
              className="mt-6 w-full py-3 px-4 bg-[#F26A1B] hover:bg-[#d95b12] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <i className="fa-solid fa-shield-halved" />
              <span>{isMr ? 'Admin पॅनेल लॉगिन' : 'Admin Panel Login'}</span>
            </button>
          </div>
        </div>
      </div>
    </main>
  );
};
