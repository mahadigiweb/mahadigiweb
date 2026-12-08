import React, { useEffect, useState } from 'react';
import { sendPasswordResetEmail, signInWithPopup, signOut } from 'firebase/auth';
import {
  Executive,
  hashOfficerPassword,
  Lang,
  MAHARASHTRA_DISTRICTS_LIST,
} from '../data/digiwebStore';
import { auth, googleProvider } from '../lib/firebase';

export interface AdminGoogleUser {
  email: string;
  name: string;
  photoURL?: string;
}

interface SalesLoginPageProps {
  lang: Lang;
  executives: Executive[];
  authorizedAdminEmails: string[];
  initialTab?: 'officer' | 'admin';
  authNotice?: string;
  onLoginAsOfficer: (executiveId: string) => void;
  onRegisterOfficer: (data: {
    nameMr: string;
    districtMr: string;
    talukaMr: string;
    phone: string;
    email: string;
    password: string;
  }) => Promise<Executive>;
  onResetOfficerPassword: (
    loginIdOrEmail: string,
    phone: string,
    newPassword: string
  ) => Promise<{ ok: boolean; message: string }>;
  onGoogleAdminAuthenticated: (user: AdminGoogleUser) => void;
}

type OfficerMode = 'login' | 'register' | 'reset';

export const SalesLoginPage: React.FC<SalesLoginPageProps> = ({
  lang,
  executives,
  authorizedAdminEmails,
  initialTab = 'officer',
  authNotice = '',
  onLoginAsOfficer,
  onRegisterOfficer,
  onResetOfficerPassword,
  onGoogleAdminAuthenticated,
}) => {
  const isMr = lang === 'mr';
  const [roleTab, setRoleTab] = useState<'officer' | 'admin'>(initialTab);
  const [officerMode, setOfficerMode] = useState<OfficerMode>('login');

  useEffect(() => {
    setRoleTab(initialTab);
  }, [initialTab]);

  // Officer Login State
  const [loginIdentifier, setLoginIdentifier] = useState(
    executives[0]?.loginId || 'MDW-PUN-101'
  );
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Officer Registration State
  const [regName, setRegName] = useState('');
  const [regDistrict, setRegDistrict] = useState('कोल्हापूर');
  const [regTaluka, setRegTaluka] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [registeredOfficer, setRegisteredOfficer] = useState<Executive | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  // Officer Password Reset State
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetPhone, setResetPhone] = useState('');
  const [resetNewPass, setResetNewPass] = useState('');
  const [resetConfirmPass, setResetConfirmPass] = useState('');

  // Admin Google Login & Password Reset State
  const [adminResetEmail, setAdminResetEmail] = useState(
    authorizedAdminEmails[0] || 'mydigiweb111@gmail.com'
  );
  const [showAdminReset, setShowAdminReset] = useState(false);

  // Feedback State
  const [busy, setBusy] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [successText, setSuccessText] = useState('');

  const clearFeedback = () => {
    setErrorText('');
    setSuccessText('');
  };

  const handleOfficerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const idQuery = loginIdentifier.trim().toLowerCase();
    if (!idQuery || !loginPassword) {
      setErrorText(
        isMr ? 'कृपया लॉगिन आयडी आणि पासवर्ड टाका.' : 'Please enter Login ID and password.'
      );
      return;
    }

    setBusy(true);
    try {
      const matched = executives.find(
        (ex) =>
          ex.loginId.toLowerCase() === idQuery ||
          ex.email.toLowerCase() === idQuery ||
          ex.code.toLowerCase() === idQuery
      );

      if (!matched) {
        setErrorText(
          isMr
            ? 'हा लॉगिन आयडी किंवा ईमेल नोंदणीकृत नाही.'
            : 'No Sales Officer found with that Login ID or email.'
        );
        return;
      }

      const computedHash = await hashOfficerPassword(loginPassword, matched.loginId);
      if (computedHash !== matched.passwordHash) {
        setErrorText(
          isMr
            ? 'चुकीचा पासवर्ड! कृपया तपासा किंवा "पासवर्ड रीसेट" वापरा.'
            : 'Incorrect password. Try again or use Reset Password.'
        );
        return;
      }

      if (matched.approvalStatus === 'Pending') {
        setErrorText(
          isMr
            ? `तुमची नोंदणी (${matched.loginId}) Admin मंजुरीच्या प्रतीक्षेत आहे. Admin ने मंजुरी दिल्यानंतर लॉगिन करता येईल.`
            : `Registration (${matched.loginId}) is pending Admin approval.`
        );
        return;
      }

      if (matched.approvalStatus === 'Rejected') {
        setErrorText(
          isMr
            ? `तुमची नोंदणी (${matched.loginId}) Admin ने नाकारली आहे.`
            : `Registration (${matched.loginId}) was rejected by Admin.`
        );
        return;
      }

      if (!matched.isActive) {
        setErrorText(
          isMr
            ? `तुमचे खाते (${matched.loginId}) सध्या Admin कडून निष्क्रिय (Inactive) केले आहे. कृपया Admin शी संपर्क साधा.`
            : `Your account (${matched.loginId}) is currently Inactive. Contact Admin.`
        );
        return;
      }

      onLoginAsOfficer(matched.id);
    } finally {
      setBusy(false);
    }
  };

  const handleOfficerRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    setRegisteredOfficer(null);

    if (!regName.trim() || !regTaluka.trim() || !regPhone.trim() || !regEmail.trim()) {
      setErrorText(
        isMr ? 'कृपया सर्व आवश्यक माहिती भरा.' : 'Please complete all required fields.'
      );
      return;
    }

    const digitsOnly = regPhone.replace(/\D/g, '');
    if (digitsOnly.length < 10) {
      setErrorText(
        isMr ? 'कृपया वैध १० अंकी मोबाईल नंबर टाका.' : 'Enter a valid 10-digit mobile number.'
      );
      return;
    }

    if (regPassword.length < 6) {
      setErrorText(
        isMr
          ? 'पासवर्ड किमान ६ अक्षरांचा असावा.'
          : 'Password must be at least 6 characters.'
      );
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setErrorText(
        isMr ? 'दोन्ही पासवर्ड जुळत नाहीत.' : 'Passwords do not match.'
      );
      return;
    }

    const emailExists = executives.some(
      (ex) => ex.email.toLowerCase() === regEmail.trim().toLowerCase()
    );
    if (emailExists) {
      setErrorText(
        isMr
          ? 'हा ईमेल आधीच नोंदणीकृत आहे. लॉगिन किंवा पासवर्ड रीसेट वापरा.'
          : 'This email is already registered.'
      );
      return;
    }

    setBusy(true);
    try {
      const created = await onRegisterOfficer({
        nameMr: regName.trim(),
        districtMr: regDistrict,
        talukaMr: regTaluka.trim(),
        phone: regPhone.trim(),
        email: regEmail.trim().toLowerCase(),
        password: regPassword,
      });
      setRegisteredOfficer(created);
      setLoginIdentifier(created.loginId);
      setRegName('');
      setRegTaluka('');
      setRegPhone('');
      setRegEmail('');
      setRegPassword('');
      setRegConfirmPassword('');
      setSuccessText(
        isMr
          ? `नोंदणी यशस्वी! तुमचा ऑटो-जनरेटेड Login ID: ${created.loginId}`
          : `Registered successfully! Your auto-generated Login ID: ${created.loginId}`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleOfficerResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!resetIdentifier.trim() || !resetPhone.trim()) {
      setErrorText(
        isMr
          ? 'कृपया तुमचा Login ID व नोंदणीकृत मोबाईल नंबर टाका.'
          : 'Enter your Login ID and registered mobile number.'
      );
      return;
    }
    if (resetNewPass.length < 6) {
      setErrorText(
        isMr
          ? 'नवीन पासवर्ड किमान ६ अक्षरांचा असावा.'
          : 'New password must be at least 6 characters.'
      );
      return;
    }
    if (resetNewPass !== resetConfirmPass) {
      setErrorText(
        isMr ? 'नवीन पासवर्ड व पुष्टी पासवर्ड जुळत नाहीत.' : 'New passwords do not match.'
      );
      return;
    }

    setBusy(true);
    try {
      const res = await onResetOfficerPassword(
        resetIdentifier.trim(),
        resetPhone.trim(),
        resetNewPass
      );
      if (!res.ok) {
        setErrorText(res.message);
        return;
      }
      setSuccessText(res.message);
      setLoginIdentifier(resetIdentifier.trim().toUpperCase());
      setResetNewPass('');
      setResetConfirmPass('');
      setOfficerMode('login');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleAdminSignIn = async () => {
    clearFeedback();
    setBusy(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const email = (result.user.email || '').toLowerCase();
      const allowed = authorizedAdminEmails.map((em) => em.toLowerCase());

      if (!email || !allowed.includes(email)) {
        await signOut(auth);
        setErrorText(
          isMr
            ? `प्रवेश नाकारला: "${email || 'Unknown'}" हा अधिकृत Admin Google ID नाही. कृपया अधिकृत Admin Google खात्याने लॉगिन करा.`
            : `Access denied for "${email}". Sign in with an authorized Admin Google account.`
        );
        return;
      }

      onGoogleAdminAuthenticated({
        email,
        name: result.user.displayName || 'Portal Admin',
        photoURL: result.user.photoURL || undefined,
      });
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorText(
          isMr ? 'Google साइन-इन पॉपअप बंद केले गेले.' : 'Google sign-in popup was closed.'
        );
      } else if (code === 'auth/popup-blocked') {
        setErrorText(
          isMr
            ? 'ब्राउझरने पॉपअप ब्लॉक केले आहे. कृपया पॉपअप परवानगी देऊन पुन्हा प्रयत्न करा.'
            : 'Browser blocked the sign-in popup. Allow popups and try again.'
        );
      } else {
        setErrorText(
          isMr
            ? 'Google लॉगिन दरम्यान तांत्रिक अडचण आली. कृपया पुन्हा प्रयत्न करा.'
            : 'Google Sign-In failed. Please try again.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAdminPasswordResetEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const targetEmail = adminResetEmail.trim().toLowerCase();
    if (!targetEmail) {
      setErrorText(isMr ? 'कृपया Admin Google ईमेल टाका.' : 'Enter Admin email address.');
      return;
    }

    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, targetEmail);
      setSuccessText(
        isMr
          ? `${targetEmail} वर पासवर्ड रीसेट लिंक पाठवली आहे. Google खात्याचा पासवर्ड बदलण्यासाठी खालील Google Account Recovery लिंकदेखील वापरू शकता.`
          : `Password reset email sent to ${targetEmail}. You can also use Google Account Recovery below.`
      );
    } catch {
      setSuccessText(
        isMr
          ? `Google ID (${targetEmail}) चा पासवर्ड बदलण्यासाठी खालील "Google Account Recovery" बटणावर क्लिक करा.`
          : `Use the Google Account Recovery link below to reset your Google ID (${targetEmail}) password.`
      );
    } finally {
      setBusy(false);
    }
  };

  const copyLoginId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2500);
    } catch {
      // Clipboard blocked in some browsers
    }
  };

  const approvedDemoOfficers = executives
    .filter((ex) => ex.approvalStatus === 'Approved' && ex.isActive)
    .slice(0, 3);

  return (
    <main className="bg-[#F6F8FB] min-h-[78vh] py-8 sm:py-12">
      <div className="max-w-[1040px] mx-auto px-4 sm:px-6">
        {authNotice && (
          <div className="mb-5 bg-[#FEF3C7] border border-[#F59E0B]/40 text-[#92400e] rounded-xl px-4 py-3 text-xs sm:text-sm font-semibold flex items-center gap-2.5">
            <i className="fa-solid fa-lock text-[#D97706]" />
            <span>{authNotice}</span>
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Main Auth Card */}
          <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl shadow-xs p-5 sm:p-8">
            <p className="text-xs font-semibold text-[#F26A1B] uppercase tracking-wide mb-1">
              {isMr ? 'सुरक्षित पोर्टल प्रवेशद्वार' : 'Secure Portal Authentication'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0F294A] font-khand mb-1.5">
              {isMr ? 'सेल्स टीम नोंदणी, लॉगिन व प्रशासक प्रवेश' : 'Sales Officer & Admin Access'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mb-5">
              {isMr
                ? 'सेल्स ऑफिसर नवीन नोंदणी करू शकतात (ऑटो Login ID मिळेल), तर Admin Google ID द्वारे प्रवेश करतील.'
                : 'Officers can register with auto-generated Login IDs; Admins authenticate via Google ID.'}
            </p>

            {/* Primary Role Selector */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg mb-5">
              <button
                type="button"
                onClick={() => {
                  setRoleTab('officer');
                  clearFeedback();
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
                  clearFeedback();
                }}
                className={`py-2.5 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                  roleTab === 'admin'
                    ? 'bg-[#0F294A] text-white'
                    : 'text-slate-600 hover:text-[#0F294A]'
                }`}
              >
                <i className="fa-brands fa-google mr-1.5" />
                {isMr ? 'प्रशासक (Google Login)' : 'Admin (Google ID)'}
              </button>
            </div>

            {roleTab === 'officer' ? (
              <div>
                {/* Officer Sub-tabs: Login / Register / Reset */}
                <div className="grid grid-cols-3 gap-1.5 mb-5">
                  <button
                    type="button"
                    onClick={() => {
                      setOfficerMode('login');
                      clearFeedback();
                    }}
                    className={`py-2 px-2 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                      officerMode === 'login'
                        ? 'bg-[#EBF4FF] text-[#1E74C5] border-[#1E74C5]/35'
                        : 'bg-[#F6F8FB] text-slate-600 border-[#E2E8F0]'
                    }`}
                  >
                    <i className="fa-solid fa-right-to-bracket mr-1" />
                    {isMr ? 'लॉगिन' : 'Login'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOfficerMode('register');
                      setRegisteredOfficer(null);
                      clearFeedback();
                    }}
                    className={`py-2 px-2 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                      officerMode === 'register'
                        ? 'bg-[#FFF5EE] text-[#F26A1B] border-[#F26A1B]/40'
                        : 'bg-[#F6F8FB] text-slate-600 border-[#E2E8F0]'
                    }`}
                  >
                    <i className="fa-solid fa-user-plus mr-1" />
                    {isMr ? 'नवीन नोंदणी' : 'Register'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOfficerMode('reset');
                      clearFeedback();
                    }}
                    className={`py-2 px-2 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                      officerMode === 'reset'
                        ? 'bg-[#EBF4FF] text-[#0F294A] border-[#0F294A]/30'
                        : 'bg-[#F6F8FB] text-slate-600 border-[#E2E8F0]'
                    }`}
                  >
                    <i className="fa-solid fa-key mr-1" />
                    {isMr ? 'पासवर्ड रीसेट' : 'Reset Password'}
                  </button>
                </div>

                {/* MODE 1: OFFICER LOGIN */}
                {officerMode === 'login' && (
                  <form onSubmit={handleOfficerLogin} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                        {isMr ? 'ऑटो-जनरेटेड Login ID किंवा ईमेल' : 'Login ID or Email'}
                      </label>
                      <input
                        type="text"
                        required
                        value={loginIdentifier}
                        onChange={(e) => setLoginIdentifier(e.target.value)}
                        placeholder="MDW-PUN-101"
                        className="w-full px-3.5 py-2.5 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1E74C5]"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-[#0F294A]">
                          {isMr ? 'पासवर्ड' : 'Password'}
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setOfficerMode('reset');
                            setResetIdentifier(loginIdentifier);
                            clearFeedback();
                          }}
                          className="text-[11px] font-semibold text-[#1E74C5] hover:underline cursor-pointer"
                        >
                          {isMr ? 'पासवर्ड विसरलात?' : 'Forgot Password?'}
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          type={showLoginPass ? 'text' : 'password'}
                          required
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full px-3.5 py-2.5 pr-10 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1E74C5]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPass((v) => !v)}
                          aria-label="Toggle password visibility"
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0F294A] cursor-pointer"
                        >
                          <i className={`fa-solid ${showLoginPass ? 'fa-eye-slash' : 'fa-eye'} text-xs`} />
                        </button>
                      </div>
                    </div>

                    {errorText && (
                      <div className="text-xs text-[#EF4444] bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
                        <i className="fa-solid fa-circle-exclamation mt-0.5 shrink-0" />
                        <span>{errorText}</span>
                      </div>
                    )}

                    {successText && (
                      <div className="text-xs text-[#15803d] bg-[#22C55E]/10 border border-[#22C55E]/30 rounded-lg p-3 flex items-start gap-2">
                        <i className="fa-solid fa-circle-check mt-0.5 shrink-0" />
                        <span>{successText}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-3 bg-[#F26A1B] hover:bg-[#d95b12] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      {busy
                        ? isMr
                          ? 'तपासत आहे...'
                          : 'Verifying...'
                        : isMr
                        ? 'सेल्स ऑफिसर डॅशबोर्ड उघडा'
                        : 'Sign In to Officer Dashboard'}
                    </button>

                    <p className="text-center text-xs text-slate-500 pt-1">
                      {isMr ? 'नवीन तालुका सेल्स ऑफिसर आहात?' : 'New Taluka Sales Officer?'}{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setOfficerMode('register');
                          clearFeedback();
                        }}
                        className="font-semibold text-[#1E74C5] hover:underline cursor-pointer"
                      >
                        {isMr ? 'येथे नोंदणी करा →' : 'Register Here →'}
                      </button>
                    </p>
                  </form>
                )}

                {/* MODE 2: OFFICER SELF-REGISTRATION */}
                {officerMode === 'register' && (
                  <div className="space-y-4">
                    {registeredOfficer ? (
                      <div className="bg-[#DCFCE7]/60 border border-[#22C55E]/40 rounded-xl p-5 space-y-3">
                        <div className="flex items-center gap-2 text-[#15803d] font-bold text-base font-khand">
                          <i className="fa-solid fa-circle-check text-lg" />
                          <span>
                            {isMr
                              ? 'सेल्स ऑफिसर नोंदणी यशस्वी!'
                              : 'Sales Officer Registration Submitted!'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">
                          {isMr
                            ? 'तुमचा युनिक Login ID ऑटोमॅटिक तयार झाला आहे. हा ID जपून ठेवा. Admin कडून मंजुरी (Approval) मिळाल्यावर व खाते Active झाल्यावर तुम्ही लॉगिन करू शकाल.'
                            : 'Your unique Login ID has been auto-generated. Once Admin approves and activates your account, you can sign in.'}
                        </p>
                        <div className="bg-white border border-[#22C55E]/40 rounded-lg p-3.5 flex items-center justify-between gap-3">
                          <div>
                            <p className="text-[11px] font-semibold text-slate-500">
                              {isMr ? 'तुमचा Login ID (Auto-Generated)' : 'Your Login ID'}
                            </p>
                            <p className="text-xl font-bold font-en text-[#0F294A] tracking-wide">
                              {registeredOfficer.loginId}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyLoginId(registeredOfficer.loginId)}
                            className="px-3 py-1.5 bg-[#0F294A] text-white text-xs font-semibold rounded-lg cursor-pointer shrink-0"
                          >
                            <i className="fa-regular fa-copy mr-1" />
                            {copiedId ? (isMr ? 'कॉपी झाले' : 'Copied') : isMr ? 'कॉपी करा' : 'Copy'}
                          </button>
                        </div>
                        <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                          <span>
                            {isMr ? 'स्थिती:' : 'Status:'}{' '}
                            <strong className="text-[#D97706]">
                              {isMr ? 'Admin मंजुरी प्रतीक्षेत (Pending)' : 'Pending Admin Approval'}
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setOfficerMode('login');
                              setRegisteredOfficer(null);
                              clearFeedback();
                            }}
                            className="font-semibold text-[#1E74C5] hover:underline cursor-pointer"
                          >
                            {isMr ? 'लॉगिन पेजवर जा →' : 'Go to Login →'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handleOfficerRegister} className="space-y-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                            {isMr ? 'पूर्ण नाव *' : 'Full Name *'}
                          </label>
                          <input
                            type="text"
                            required
                            value={regName}
                            onChange={(e) => setRegName(e.target.value)}
                            placeholder={isMr ? 'उदा. अमोल संतोष जाधव' : 'e.g. Amol Santosh Jadhav'}
                            className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                              {isMr ? 'जिल्हा *' : 'District *'}
                            </label>
                            <select
                              value={regDistrict}
                              onChange={(e) => setRegDistrict(e.target.value)}
                              className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                            >
                              {MAHARASHTRA_DISTRICTS_LIST.map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                              {isMr ? 'तालुका *' : 'Taluka *'}
                            </label>
                            <input
                              type="text"
                              required
                              value={regTaluka}
                              onChange={(e) => setRegTaluka(e.target.value)}
                              placeholder={isMr ? 'उदा. करवीर' : 'e.g. Karveer'}
                              className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                              {isMr ? 'मोबाईल नंबर *' : 'Mobile Number *'}
                            </label>
                            <input
                              type="tel"
                              required
                              value={regPhone}
                              onChange={(e) => setRegPhone(e.target.value)}
                              placeholder="98XXXXXXXX"
                              className="w-full px-3 py-2 text-sm font-num bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                              {isMr ? 'ईमेल आयडी *' : 'Email ID *'}
                            </label>
                            <input
                              type="email"
                              required
                              value={regEmail}
                              onChange={(e) => setRegEmail(e.target.value)}
                              placeholder="name@example.com"
                              className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                              {isMr ? 'पासवर्ड सेट करा * (किमान ६ अक्षरे)' : 'Set Password *'}
                            </label>
                            <input
                              type="password"
                              required
                              minLength={6}
                              value={regPassword}
                              onChange={(e) => setRegPassword(e.target.value)}
                              placeholder="••••••"
                              className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                              {isMr ? 'पासवर्ड पुष्टी करा *' : 'Confirm Password *'}
                            </label>
                            <input
                              type="password"
                              required
                              minLength={6}
                              value={regConfirmPassword}
                              onChange={(e) => setRegConfirmPassword(e.target.value)}
                              placeholder="••••••"
                              className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                            />
                          </div>
                        </div>

                        <div className="bg-[#EBF4FF] border border-[#1E74C5]/25 rounded-lg p-2.5 text-[11px] text-[#0F294A] flex items-center gap-2">
                          <i className="fa-solid fa-wand-magic-sparkles text-[#1E74C5]" />
                          <span>
                            {isMr
                              ? 'तुमचा Login ID (उदा. MDW-KOP-104) नोंदणीनंतर ऑटोमॅटिक तयार होईल.'
                              : 'Your district-coded Login ID (e.g. MDW-KOP-104) will be auto-generated.'}
                          </span>
                        </div>

                        {errorText && (
                          <p className="text-xs text-[#EF4444] bg-red-50 border border-red-200 rounded-lg p-2.5">
                            {errorText}
                          </p>
                        )}

                        <button
                          type="submit"
                          disabled={busy}
                          className="w-full py-3 bg-[#F26A1B] hover:bg-[#d95b12] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                        >
                          {busy
                            ? isMr
                              ? 'नोंदणी होत आहे...'
                              : 'Registering...'
                            : isMr
                            ? 'नोंदणी सबमिट करा व Login ID मिळवा'
                            : 'Register & Generate Login ID'}
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {/* MODE 3: OFFICER PASSWORD RESET */}
                {officerMode === 'reset' && (
                  <form onSubmit={handleOfficerResetPassword} className="space-y-3.5">
                    <div className="bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg p-3 text-xs text-slate-600">
                      {isMr
                        ? 'पासवर्ड रीसेट करण्यासाठी तुमचा Login ID (किंवा ईमेल) आणि नोंदणीकृत मोबाईल नंबर टाकून नवीन पासवर्ड सेट करा.'
                        : 'Verify your Login ID (or email) and registered mobile number to set a new password.'}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                          {isMr ? 'Login ID किंवा ईमेल *' : 'Login ID or Email *'}
                        </label>
                        <input
                          type="text"
                          required
                          value={resetIdentifier}
                          onChange={(e) => setResetIdentifier(e.target.value)}
                          placeholder="MDW-PUN-101"
                          className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                          {isMr ? 'नोंदणीकृत मोबाईल नंबर *' : 'Registered Mobile *'}
                        </label>
                        <input
                          type="tel"
                          required
                          value={resetPhone}
                          onChange={(e) => setResetPhone(e.target.value)}
                          placeholder="9823011223"
                          className="w-full px-3 py-2 text-sm font-num bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                          {isMr ? 'नवीन पासवर्ड *' : 'New Password *'}
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={resetNewPass}
                          onChange={(e) => setResetNewPass(e.target.value)}
                          placeholder="••••••"
                          className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                          {isMr ? 'नवीन पासवर्ड पुष्टी *' : 'Confirm New Password *'}
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={resetConfirmPass}
                          onChange={(e) => setResetConfirmPass(e.target.value)}
                          placeholder="••••••"
                          className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                        />
                      </div>
                    </div>

                    {errorText && (
                      <p className="text-xs text-[#EF4444] bg-red-50 border border-red-200 rounded-lg p-2.5">
                        {errorText}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-3 bg-[#0F294A] hover:bg-[#173a66] text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      {busy
                        ? isMr
                          ? 'अपडेट होत आहे...'
                          : 'Resetting...'
                        : isMr
                        ? 'नवीन पासवर्ड जतन करा'
                        : 'Update Password'}
                    </button>
                  </form>
                )}
              </div>
            ) : (
              /* ADMIN GOOGLE ID LOGIN & PASSWORD RESET */
              <div className="space-y-4">
                <div className="bg-[#F6F8FB] border border-[#E2E8F0] rounded-xl p-5 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[#0F294A] text-white flex items-center justify-center text-lg shrink-0">
                      <i className="fa-brands fa-google" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-[#0F294A] font-khand">
                        {isMr ? 'प्रशासक Google ID प्रमाणीकरण' : 'Admin Google ID Sign-In'}
                      </h2>
                      <p className="text-xs text-slate-600">
                        {isMr
                          ? 'Admin डॅशबोर्डवर प्रवेश केवळ अधिकृत Google खात्याद्वारेच दिला जातो.'
                          : 'Admin Dashboard is strictly protected via authorized Google ID.'}
                      </p>
                    </div>
                  </div>

                  <div className="text-xs bg-white border border-[#E2E8F0] rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-slate-500">
                      {isMr ? 'अधिकृत Admin Google ID:' : 'Authorized Admin Google ID:'}
                    </span>
                    <span className="font-en font-semibold text-[#0F294A] truncate">
                      {authorizedAdminEmails[0] || 'mydigiweb111@gmail.com'}
                    </span>
                  </div>

                  {errorText && (
                    <div className="text-xs text-[#EF4444] bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
                      <i className="fa-solid fa-circle-exclamation mt-0.5 shrink-0" />
                      <span>{errorText}</span>
                    </div>
                  )}

                  {successText && (
                    <div className="text-xs text-[#15803d] bg-[#22C55E]/10 border border-[#22C55E]/30 rounded-lg p-3 flex items-start gap-2">
                      <i className="fa-solid fa-circle-check mt-0.5 shrink-0" />
                      <span>{successText}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleGoogleAdminSignIn}
                    className="w-full py-3 px-4 bg-[#0F294A] hover:bg-[#173a66] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2.5"
                  >
                    <i className="fa-brands fa-google text-[#F26A1B] text-base" />
                    <span>
                      {busy
                        ? isMr
                          ? 'Google पडताळणी सुरू आहे...'
                          : 'Signing in with Google...'
                        : isMr
                        ? 'Google ID ने Admin लॉगिन करा'
                        : 'Sign in with Google ID'}
                    </span>
                  </button>
                </div>

                {/* Admin Password Reset / Google Account Recovery */}
                <div className="border border-[#E2E8F0] rounded-xl p-4">
                  <button
                    type="button"
                    onClick={() => setShowAdminReset((v) => !v)}
                    className="w-full flex items-center justify-between text-xs font-semibold text-[#0F294A] cursor-pointer"
                  >
                    <span>
                      <i className="fa-solid fa-key text-[#1E74C5] mr-1.5" />
                      {isMr
                        ? 'Admin पासवर्ड रीसेट / Google Account Recovery'
                        : 'Admin Password Reset / Google Recovery'}
                    </span>
                    <i className={`fa-solid ${showAdminReset ? 'fa-chevron-up' : 'fa-chevron-down'}`} />
                  </button>

                  {showAdminReset && (
                    <form onSubmit={handleAdminPasswordResetEmail} className="mt-3 pt-3 border-t border-[#E2E8F0] space-y-3">
                      <p className="text-[11px] text-slate-600">
                        {isMr
                          ? 'Admin खात्याचा पासवर्ड रीसेट करण्यासाठी ईमेलवर रीसेट लिंक पाठवा किंवा थेट Google Account Recovery वापरा.'
                          : 'Send a reset link to your Admin email or open Google Account Recovery.'}
                      </p>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="email"
                          required
                          value={adminResetEmail}
                          onChange={(e) => setAdminResetEmail(e.target.value)}
                          className="flex-1 px-3 py-2 text-xs font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                        />
                        <button
                          type="submit"
                          disabled={busy}
                          className="px-4 py-2 bg-[#1E74C5] hover:bg-[#175ea3] text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          {isMr ? 'रीसेट लिंक पाठवा' : 'Send Reset Link'}
                        </button>
                      </div>
                      <a
                        href="https://accounts.google.com/signin/recovery"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F26A1B] hover:underline"
                      >
                        <i className="fa-solid fa-arrow-up-right-from-square text-[11px]" />
                        <span>
                          {isMr
                            ? 'Google Account Password Recovery उघडा'
                            : 'Open Google Account Password Recovery'}
                        </span>
                      </a>
                    </form>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Information & Quick Demo Fill Card */}
          <div className="lg:col-span-5 bg-[#0F294A] text-white rounded-xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <h2 className="text-xl font-bold font-khand mb-2">
                {isMr ? 'नोंदणी व प्रवेश नियम' : 'Access & Registration Guide'}
              </h2>
              <ul className="space-y-2.5 text-xs text-slate-300 leading-relaxed mb-6">
                <li className="flex items-start gap-2">
                  <i className="fa-solid fa-circle-check text-[#22C55E] mt-0.5 shrink-0" />
                  <span>
                    {isMr
                      ? 'प्रत्येक नवीन सेल्स ऑफिसर नोंदणीवेळी ऑटोमॅटिक युनिक Login ID (उदा. MDW-KOP-104) तयार होतो.'
                      : 'Each Sales Officer registration auto-generates a unique district Login ID.'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <i className="fa-solid fa-user-check text-[#F26A1B] mt-0.5 shrink-0" />
                  <span>
                    {isMr
                      ? 'Admin ने नोंदणी मंजूर (Approve) व खाते सक्रिय (Active) केल्यानंतरच सेल्स ऑफिसर डॅशबोर्ड सुरू होतो.'
                      : 'Admin approval and Active status are required before officer login.'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <i className="fa-brands fa-google text-[#1E74C5] mt-0.5 shrink-0" />
                  <span>
                    {isMr
                      ? 'Admin लॉगिन केवळ अधिकृत Google ID द्वारे सुरक्षित केलेले आहे.'
                      : 'Admin portal is authenticated exclusively via authorized Google ID.'}
                  </span>
                </li>
              </ul>

              <div className="pt-4 border-t border-white/15">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-300 mb-2.5">
                  {isMr
                    ? 'डेमो ऑफिसर खाती (पासवर्ड: maha@2026)'
                    : 'Demo Officer Accounts (Password: maha@2026)'}
                </p>
                <div className="space-y-2">
                  {approvedDemoOfficers.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => {
                        setRoleTab('officer');
                        setOfficerMode('login');
                        setLoginIdentifier(ex.loginId);
                        setLoginPassword('maha@2026');
                        clearFeedback();
                      }}
                      className="w-full px-3.5 py-2.5 text-left bg-white/10 hover:bg-[#1E74C5] border border-white/15 rounded-lg transition-colors cursor-pointer flex items-center justify-between"
                    >
                      <div>
                        <p className="text-xs sm:text-sm font-semibold text-white">
                          {isMr ? ex.nameMr : ex.nameEn}
                        </p>
                        <p className="text-[11px] text-slate-300">
                          {isMr ? ex.districtMr : ex.districtEn} ·{' '}
                          <span className="font-en font-semibold text-amber-300">
                            {ex.loginId}
                          </span>
                        </p>
                      </div>
                      <span className="text-[11px] font-semibold text-sky-200 shrink-0">
                        {isMr ? 'भरा' : 'Fill'} <i className="fa-solid fa-arrow-right ml-1" />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setRoleTab('admin');
                clearFeedback();
                handleGoogleAdminSignIn();
              }}
              className="mt-6 w-full py-3 px-4 bg-[#F26A1B] hover:bg-[#d95b12] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <i className="fa-brands fa-google" />
              <span>{isMr ? 'Google ID ने Admin लॉगिन' : 'Admin Google Sign-In'}</span>
            </button>
          </div>
        </div>
      </div>
    </main>
  );
};
