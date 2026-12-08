import React, { useState } from 'react';
import {
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  LogOut,
  MailCheck,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { OfficerProfile } from '../types/portal';
import { ActiveView } from './Header';

interface AuthPortalProps {
  currentUser: User | null;
  userRole: 'guest' | 'customer' | 'officer' | 'admin';
  officerProfile: OfficerProfile | null;
  onNavigateView: (view: ActiveView) => void;
  onAuthRefreshed: () => Promise<void>;
}

export const AuthPortal: React.FC<AuthPortalProps> = ({
  currentUser,
  userRole,
  officerProfile,
  onNavigateView,
  onAuthRefreshed,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [needsEmailProviderSetup, setNeedsEmailProviderSetup] = useState(false);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('popup-closed-by-user')) {
        setErrorMsg('Google लॉगिन विंडो बंद केली गेली. कृपया पुन्हा प्रयत्न करा.');
      } else {
        setErrorMsg(`Google लॉगिन अयशस्वी: ${msg}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMsg('कृपया ईमेल आणि पासवर्ड प्रविष्ट करा.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    setInfoMsg('');
    setNeedsEmailProviderSetup(false);
    try {
      await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setNeedsEmailProviderSetup(true);
        setErrorMsg(
          'Firebase Console मध्ये Email/Password Sign-in अद्याप सुरू केलेले नाही.'
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setErrorMsg(
          'ईमेल किंवा पासवर्ड चुकीचा आहे. (किंवा तुमच्या नोंदणीकृत Google ईमेलने थेट Google लॉगिन करा).'
        );
      } else {
        setErrorMsg('लॉगिन करताना त्रुटी आली. कृपया पुन्हा प्रयत्न करा.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!currentUser) return;
    setLoading(true);
    setErrorMsg('');
    try {
      await sendEmailVerification(currentUser);
      setInfoMsg('व्हेरिफिकेशन ईमेल तुमच्या इनबॉक्समध्ये पाठवला आहे. कृपया ईमेलमधील लिंकवर क्लिक करा.');
    } catch {
      setErrorMsg('ईमेल पाठवताना अडचण आली. काही वेळाने पुन्हा प्रयत्न करा.');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerified = async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      await currentUser.reload();
      await onAuthRefreshed();
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    onNavigateView('public');
  };

  return (
    <main className="max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <button
        type="button"
        onClick={() => onNavigateView('public')}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>मुख्य पोर्टलवर परत जा</span>
      </button>

      {currentUser && !currentUser.emailVerified ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-lg mx-auto">
          <MailCheck className="w-10 h-10 text-amber-600 mb-3" />
          <h1 className="text-xl font-bold text-slate-900 mb-2">
            ईमेल पडताळणी (Verification) आवश्यक आहे
          </h1>
          <p className="text-sm text-slate-600 mb-5 leading-relaxed">
            तुम्ही <strong className="text-slate-900">{currentUser.email}</strong> वरून साइन इन केले आहे. सुरक्षिततेसाठी कृपया तुमच्या ईमेलवर आलेली व्हेरिफिकेशन लिंक क्लिक करा.
          </p>
          {infoMsg && (
            <div className="bg-teal-50 border border-teal-200 rounded-lg p-3 text-xs text-teal-900 mb-4">
              {infoMsg}
            </div>
          )}
          {errorMsg && (
            <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 text-xs text-rose-800 mb-4">
              {errorMsg}
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={loading}
              onClick={handleCheckVerified}
              className="px-4 py-2.5 bg-teal-700 text-white text-sm font-semibold rounded-lg hover:bg-teal-800 cursor-pointer"
            >
              मी व्हेरिफाय केले आहे, पुढे जा
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={handleResendVerification}
              className="px-4 py-2.5 bg-white border border-slate-300 text-slate-800 text-sm font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              व्हेरिफिकेशन ईमेल पुन्हा पाठवा
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2.5 text-sm text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              साइन आऊट
            </button>
          </div>
        </div>
      ) : currentUser ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-xl mx-auto">
          <div className="flex items-start justify-between gap-4 pb-6 border-b border-slate-200">
            <div>
              <p className="text-xs font-semibold text-teal-800 mb-1">
                सक्रिय खाते
              </p>
              <h1 className="text-xl font-bold text-slate-900">
                {currentUser.displayName || officerProfile?.name || currentUser.email}
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">{currentUser.email}</p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>लॉग आऊट</span>
            </button>
          </div>

          <div className="pt-6 space-y-4">
            {userRole === 'admin' && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-teal-700" />
                    <span>अ‍ॅडमिन अधिकार सक्रिय आहेत</span>
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    विभाग, उत्पादने, सेल्स ऑफिसर नेमणूक, विक्री मंजुरी व पगार सेटलमेंट व्यवस्थापित करा.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateView('admin')}
                  className="px-4 py-2.5 bg-teal-700 text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  अ‍ॅडमिन पॅनेल उघडा
                </button>
              </div>
            )}

            {officerProfile && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-teal-700" />
                    <span>
                      सेल्स ऑफिसर · {officerProfile.taluka}, {officerProfile.district}
                    </span>
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    वॉलेट शिल्लक: ₹{officerProfile.walletBalance.toLocaleString('en-IN')} · कोड: {officerProfile.officerCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateView('officer')}
                  className="px-4 py-2.5 bg-slate-900 text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  ऑफिसर डॅशबोर्ड
                </button>
              </div>
            )}

            {userRole === 'customer' && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-teal-700" />
                    <span>ग्राहक खाते सक्रिय</span>
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    तुम्ही आता सेवा खरेदी करू शकता आणि तुमच्या ऑर्डरची स्थिती पाहू शकता.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateView('public')}
                  className="px-4 py-2.5 bg-teal-700 text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  सेवा पहा
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid md:grid-cols-12 gap-6 items-stretch">
          {/* Sales Officer Email & Password Login */}
          <div className="md:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            <div className="flex items-center gap-2 text-teal-800 text-xs font-semibold mb-2">
              <KeyRound className="w-4 h-4" />
              <span>तालुका सेल्स ऑफिसर लॉगिन</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 mb-2">
              लॉगिन व पासवर्डने प्रवेश करा
            </h1>
            <p className="text-sm text-slate-600 mb-6">
              अ‍ॅडमिनने दिलेला ईमेल व पासवर्ड वापरून तुमच्या तालुका डॅशबोर्डवर प्रवेश करा.
            </p>

            <form onSubmit={handleEmailPasswordLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  अधिकृत ईमेल (Login ID)
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="officer@mahadigitalseva.in"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  पासवर्ड
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              {errorMsg && (
                <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 text-xs text-rose-800">
                  {errorMsg}
                </div>
              )}

              {needsEmailProviderSetup && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-xs text-amber-900 space-y-1.5">
                  <p className="font-semibold">
                    Firebase Console मध्ये Email/Password सुरू करण्याची पद्धत:
                  </p>
                  <p>1. Firebase Console &gt; Authentication &gt; Sign-in method उघडा.</p>
                  <p>2. &quot;Email/Password&quot; निवडा आणि Enable करून Save करा.</p>
                  <p>3. तोपर्यंत तुम्ही नोंदणीकृत ईमेलने उजवीकडील Google लॉगिन देखील वापरू शकता.</p>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
              >
                {loading ? 'प्रवेश होत आहे...' : 'पासवर्डने लॉगिन करा'}
              </button>
            </form>
          </div>

          {/* Google Sign-In for Admin, Officers & Customers */}
          <div className="md:col-span-5 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-teal-800 mb-2">
                त्वरित सुरक्षित लॉगिन
              </p>
              <h2 className="text-xl font-bold text-slate-900 mb-2">
                अ‍ॅडमिन व Google साइन इन
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                मुख्य अ‍ॅडमिन, नोंदणीकृत Google ईमेल असलेले सेल्स ऑफिसर आणि ऑनलाईन ऑर्डर देणारे ग्राहक एका क्लिकवर साइन इन करू शकतात.
              </p>
            </div>

            <div className="space-y-4">
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleSignIn}
                className="w-full py-3 px-4 bg-teal-700 text-white text-sm font-semibold rounded-lg hover:bg-teal-800 transition-colors cursor-pointer disabled:opacity-60"
              >
                Google खात्याने साइन इन करा
              </button>
              <p className="text-xs text-slate-500 leading-relaxed">
                नोंद: सेल्स ऑफिसर म्हणून प्रवेश मिळवण्यासाठी अ‍ॅडमिनने तुमचा ईमेल पोर्टलवर नोंदवलेला असणे आवश्यक आहे.
              </p>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
