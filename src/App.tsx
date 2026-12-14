import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { AdminView } from './components/AdminView';
import { DemosPage } from './components/DemosPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomePage } from './components/HomePage';
import { BookServiceModal } from './components/PortalModals';
import { PricingPage } from './components/PricingPage';
import { AdminGoogleUser, SalesLoginPage } from './components/SalesLoginPage';
import { SalesOfficerView } from './components/SalesOfficerView';
import { ServicesPage } from './components/ServicesPage';
import { TopBar } from './components/TopBar';
import {
  AppView,
  BrandSettings,
  DigitalDemo,
  DownloadStats,
  EMPTY_DOWNLOAD_STATS,
  EMPTY_VISITOR_STATS,
  Executive,
  hashAdminPassword,
  hashOfficerPassword,
  HeroSlide,
  INITIAL_PORTAL_STATE,
  Lang,
  loadPortalState,
  PayoutRecord,
  PortalService,
  PortalState,
  PricingPackage,
  savePortalState,
  ServiceInquiry,
  TaskType,
  VisitorStats,
  WorkLogEntry,
  calculateOfficerCommission,
  formatWhatsAppHref,
  getWorkCommission,
} from './data/digiwebStore';
import { ADMIN_EMAIL, auth, googleProvider } from './lib/firebase';
import {
  approveWorkInFirestore,
  completeInquiryInFirestore,
  createInquiryInFirestore,
  createWorkLogInFirestore,
  ensureSeededInFirestore,
  fetchDownloadStatsFromFirestore,
  fetchVisitorStatsFromFirestore,
  generateUniqueLoginIdInFirestore,
  lookupOfficerByIdentifierInFirestore,
  recordPortalVisitInFirestore,
  recordSoftwareDownloadInFirestore,
  registerOfficerInFirestore,
  rejectWorkInFirestore,
  resetPortalToDefaultsInFirestore,
  saveAdminAccessToFirestore,
  saveBrandConfigToFirestore,
  settlePayrollInFirestore,
  subscribeAdminPortalData,
  subscribeOfficerSessionData,
  subscribePublicPortalData,
  syncDemosToFirestore,
  syncPackagesToFirestore,
  syncServicesToFirestore,
  syncSlidesToFirestore,
  updateExecutiveAdminStatusInFirestore,
  updateOfficerPasswordInFirestore,
} from './lib/portalFirestore';

function mergeExecutivesById(current: Executive[], incoming: Executive[]): Executive[] {
  const map = new Map<string, Executive>();
  current.forEach((ex) => map.set(ex.id, ex));
  incoming.forEach((ex) => map.set(ex.id, ex));
  return Array.from(map.values());
}

function getInitialPublicView(): AppView {
  try {
    const viewParam = new URLSearchParams(window.location.search).get('view');
    if (
      viewParam === 'home' ||
      viewParam === 'services' ||
      viewParam === 'demos' ||
      viewParam === 'pricing' ||
      viewParam === 'sales-login'
    ) {
      return viewParam;
    }
  } catch {
    // Ignore URL parsing errors
  }
  return 'home';
}

function DigiwebPortalApp() {
  const [lang, setLang] = useState<Lang>('mr');
  const [activeView, setActiveView] = useState<AppView>(() => getInitialPublicView());
  const [searchQuery, setSearchQuery] = useState('');
  const [state, setState] = useState<PortalState>(() => loadPortalState());
  const stateRef = useRef<PortalState>(state);
  stateRef.current = state;

  const [activeOfficerId, setActiveOfficerId] = useState<string>(
    () => loadPortalState().executives[0]?.id || 'exec_rahul'
  );
  const [loggedInOfficerId, setLoggedInOfficerId] = useState<string | null>(null);
  const loggedInOfficerIdRef = useRef<string | null>(null);
  loggedInOfficerIdRef.current = loggedInOfficerId;
  const [adminUser, setAdminUser] = useState<AdminGoogleUser | null>(null);
  const [firebaseCloudAdmin, setFirebaseCloudAdmin] = useState(false);
  const [loginDefaultTab, setLoginDefaultTab] = useState<'officer' | 'admin'>('officer');
  const [authNotice, setAuthNotice] = useState('');

  // Booking Modal
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [bookDefaultService, setBookDefaultService] = useState<string | undefined>(undefined);

  // Website Visitor & Software Download Analytics State
  const [visitorStats, setVisitorStats] = useState<VisitorStats>(EMPTY_VISITOR_STATS);
  const [visitorStatsLoading, setVisitorStatsLoading] = useState(false);
  const [downloadStats, setDownloadStats] = useState<DownloadStats>(EMPTY_DOWNLOAD_STATS);
  const [downloadStatsLoading, setDownloadStatsLoading] = useState(false);

  const refreshVisitorStats = async () => {
    setVisitorStatsLoading(true);
    try {
      const stats = await fetchVisitorStatsFromFirestore();
      setVisitorStats(stats);
    } catch (err) {
      console.warn('Visitor stats fetch skipped:', err);
    } finally {
      setVisitorStatsLoading(false);
    }
  };

  const refreshDownloadStats = async () => {
    setDownloadStatsLoading(true);
    try {
      const stats = await fetchDownloadStatsFromFirestore();
      setDownloadStats(stats);
    } catch (err) {
      console.warn('Download stats fetch skipped:', err);
    } finally {
      setDownloadStatsLoading(false);
    }
  };

  const handleTrackSoftwareDownload = (item: {
    itemId: string;
    itemType: 'service' | 'package';
    itemName: string;
  }) => {
    void recordSoftwareDownloadInFirestore(item).then((recorded) => {
      if (!recorded) return;
      setDownloadStats((prev) => {
        const existingIdx = prev.topItems.findIndex(
          (t) => t.itemName === recorded.itemName && t.itemType === recorded.itemType
        );
        const nextTop = [...prev.topItems];
        if (existingIdx >= 0) {
          nextTop[existingIdx] = {
            ...nextTop[existingIdx],
            count: nextTop[existingIdx].count + 1,
          };
        } else {
          nextTop.unshift({
            itemName: recorded.itemName,
            itemType: recorded.itemType,
            count: 1,
          });
        }
        nextTop.sort((a, b) => b.count - a.count);
        return {
          ...prev,
          totalDownloads: prev.totalDownloads + 1,
          todayDownloads: prev.todayDownloads + 1,
          topItems: nextTop.slice(0, 8),
          recentDownloads: [recorded, ...prev.recentDownloads].slice(0, 15),
        };
      });
    });
  };

  useEffect(() => {
    savePortalState(state);
  }, [state]);

  // Record one privacy-safe website visit per browser session
  useEffect(() => {
    void recordPortalVisitInFirestore(getInitialPublicView()).then((recorded) => {
      if (!recorded) return;
      setVisitorStats((prev) => ({
        ...prev,
        totalVisits: prev.totalVisits + 1,
        uniqueVisitors: prev.uniqueVisitors + (recorded.isUniqueVisitor ? 1 : 0),
        todayVisits: prev.todayVisits + 1,
        mobileVisits: prev.mobileVisits + (recorded.deviceType === 'mobile' ? 1 : 0),
        desktopVisits: prev.desktopVisits + (recorded.deviceType === 'desktop' ? 1 : 0),
        recentVisits: [recorded, ...prev.recentVisits].slice(0, 15),
      }));
    });
  }, []);

  // 1. Public Real-Time Firestore Subscription (CMS, Slides, Services, Pricing, Demos, Admin Access Hash)
  useEffect(() => {
    const unsub = subscribePublicPortalData({
      onConfig: (brand, baseExecutiveCount) => {
        setState((prev) => ({ ...prev, brand, baseExecutiveCount }));
      },
      onAdminAccess: (authorizedAdminEmails, adminPasswordHash) => {
        setState((prev) => ({
          ...prev,
          authorizedAdminEmails: authorizedAdminEmails.length
            ? authorizedAdminEmails
            : prev.authorizedAdminEmails,
          adminPasswordHash: adminPasswordHash || prev.adminPasswordHash,
        }));
      },
      onSlides: (heroSlides) => {
        setState((prev) => ({ ...prev, heroSlides }));
      },
      onServices: (services) => {
        setState((prev) => ({ ...prev, services }));
      },
      onPackages: (packages) => {
        setState((prev) => ({ ...prev, packages }));
      },
      onDemos: (demos) => {
        setState((prev) => ({ ...prev, demos }));
      },
    });
    return () => unsub();
  }, []);

  // 2. Listen to Firebase Google Auth session for Admin Cloud Authority
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (loggedInOfficerIdRef.current) {
        setFirebaseCloudAdmin(false);
        return;
      }
      const rawEmail = fbUser?.email || fbUser?.providerData?.[0]?.email || '';
      if (fbUser && rawEmail && fbUser.emailVerified !== false) {
        const lower = rawEmail.toLowerCase();
        const allowed = new Set([
          ADMIN_EMAIL.toLowerCase(),
          ...stateRef.current.authorizedAdminEmails.map((em) => em.toLowerCase()),
        ]);
        if (allowed.has(lower)) {
          setFirebaseCloudAdmin(true);
          setAdminUser({
            email: lower,
            name: fbUser.displayName || 'Portal Admin',
            photoURL: fbUser.photoURL || undefined,
          });
          return;
        }
      }
      setFirebaseCloudAdmin(false);
    });
    return () => unsub();
  }, [state.authorizedAdminEmails]);

  // 3. Seed Firestore once on first Google Admin login & subscribe to full Admin Collections
  useEffect(() => {
    if (!firebaseCloudAdmin) return;

    void ensureSeededInFirestore(stateRef.current).catch((err) => {
      console.error('Seed check error:', err);
    });

    const unsub = subscribeAdminPortalData({
      onExecutives: (executives) => {
        setState((prev) => ({ ...prev, executives }));
      },
      onWorkLogs: (workLogs) => {
        setState((prev) => ({ ...prev, workLogs }));
      },
      onPayouts: (payouts) => {
        setState((prev) => ({ ...prev, payouts }));
      },
      onInquiries: (inquiries) => {
        setState((prev) => ({ ...prev, inquiries }));
      },
    });

    void refreshVisitorStats();
    void refreshDownloadStats();

    return () => unsub();
  }, [firebaseCloudAdmin]);

  // 4. Sales Officer Real-Time Session Subscription (Balance, Approval, Active Status, Work Logs, Payouts)
  useEffect(() => {
    if (!loggedInOfficerId || firebaseCloudAdmin) return;

    const unsub = subscribeOfficerSessionData(loggedInOfficerId, {
      onExecutive: (exec) => {
        setState((prev) => ({
          ...prev,
          executives: mergeExecutivesById(prev.executives, [exec]),
        }));
      },
      onWorkLogs: (officerLogs) => {
        setState((prev) => {
          const otherLogs = prev.workLogs.filter((w) => w.executiveId !== loggedInOfficerId);
          return { ...prev, workLogs: [...officerLogs, ...otherLogs] };
        });
      },
      onPayouts: (officerPayouts) => {
        setState((prev) => {
          const otherPayouts = prev.payouts.filter((p) => p.executiveId !== loggedInOfficerId);
          return { ...prev, payouts: [...officerPayouts, ...otherPayouts] };
        });
      },
    });
    return () => unsub();
  }, [loggedInOfficerId, firebaseCloudAdmin]);

  // Automatically sign out an officer if Admin marks their account Inactive
  useEffect(() => {
    if (!loggedInOfficerId) return;
    const current = state.executives.find((ex) => ex.id === loggedInOfficerId);
    if (!current || !current.isActive || current.approvalStatus !== 'Approved') {
      setLoggedInOfficerId(null);
      if (activeView === 'officer' && !adminUser) {
        setLoginDefaultTab('officer');
        setAuthNotice(
          lang === 'mr'
            ? 'तुमचे सेल्स ऑफिसर खाते निष्क्रिय केले गेले आहे. Admin शी संपर्क साधा.'
            : 'Your officer account is currently Inactive.'
        );
        setActiveView('sales-login');
      }
    }
  }, [state.executives, loggedInOfficerId, activeView, adminUser, lang]);

  const activeOfficer =
    state.executives.find((ex) => ex.id === (loggedInOfficerId || activeOfficerId)) ||
    state.executives[0];

  const switchView = (view: AppView) => {
    if (view === 'admin' && loggedInOfficerId && !adminUser) {
      setAuthNotice(
        lang === 'mr'
          ? 'सेल्स मॅनेजर प्रवेश केवळ स्वतःच्या डॅशबोर्डपुरता मर्यादित आहे. Admin डॅशबोर्ड उघडता येणार नाही.'
          : 'Sales Officer sessions cannot access the Admin portal.'
      );
      setActiveView('officer');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (view === 'admin' && !adminUser) {
      setLoginDefaultTab('admin');
      setAuthNotice(
        lang === 'mr'
          ? 'Admin डॅशबोर्डवर जाण्यासाठी अधिकृत Google ID ने लॉगिन करणे आवश्यक आहे.'
          : 'Please sign in with an authorized Google ID to open Admin Dashboard.'
      );
      setActiveView('sales-login');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (view === 'officer' && !loggedInOfficerId && !adminUser) {
      setLoginDefaultTab('officer');
      setAuthNotice(
        lang === 'mr'
          ? 'सेल्स ऑफिसर डॅशबोर्डसाठी तुमच्या Login ID व पासवर्डने लॉगिन करा.'
          : 'Please sign in with your Officer Login ID and password.'
      );
      setActiveView('sales-login');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setAuthNotice('');
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // --- Reconnect Google Cloud Sync inside Admin Dashboard ---
  const handleConnectCloudGoogle = async (): Promise<{ ok: boolean; message?: string }> => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const email = (
        result.user.email ||
        result.user.providerData?.[0]?.email ||
        ''
      ).toLowerCase();
      const allowed = new Set([
        ADMIN_EMAIL.toLowerCase(),
        ...state.authorizedAdminEmails.map((e) => e.toLowerCase()),
      ]);
      if (!email || !allowed.has(email)) {
        await signOut(auth);
        return {
          ok: false,
          message:
            lang === 'mr'
              ? `प्रवेश नाकारला: ${email || 'Unknown'} हा अधिकृत Admin Google ID नाही.`
              : `Access denied for ${email}.`,
        };
      }
      setFirebaseCloudAdmin(true);
      setAdminUser({
        email,
        name: result.user.displayName || 'Portal Admin',
        photoURL: result.user.photoURL || undefined,
      });
      return {
        ok: true,
        message:
          lang === 'mr'
            ? 'Google Cloud Sync यशस्वीरित्या सुरू झाले!'
            : 'Google Cloud Sync is now active!',
      };
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      return {
        ok: false,
        message:
          code === 'auth/unauthorized-domain'
            ? lang === 'mr'
              ? `डोमेन (${window.location.hostname}) Firebase मध्ये Authorized Domains मध्ये जोडा.`
              : `Add ${window.location.hostname} to Firebase Console Authorized Domains.`
            : lang === 'mr'
            ? `Google Sync सुरू होऊ शकले नाही (${code || 'error'}).`
            : `Could not start Google Sync (${code || 'error'}).`,
      };
    }
  };

  // --- CMS Handlers ---
  const handleUpdateBrand = (brand: BrandSettings) => {
    setState((prev) => ({ ...prev, brand }));
    if (firebaseCloudAdmin) {
      void saveBrandConfigToFirestore(brand, stateRef.current.baseExecutiveCount);
    }
  };

  const handleSaveHeroSlides = (heroSlides: HeroSlide[]) => {
    setState((prev) => ({ ...prev, heroSlides }));
    if (firebaseCloudAdmin) {
      void syncSlidesToFirestore(heroSlides);
    }
  };

  const handleSaveServices = (services: PortalService[]) => {
    setState((prev) => ({ ...prev, services }));
    if (firebaseCloudAdmin) {
      void syncServicesToFirestore(services);
    }
  };

  const handleSavePackages = (packages: PricingPackage[]) => {
    setState((prev) => ({ ...prev, packages }));
    if (firebaseCloudAdmin) {
      void syncPackagesToFirestore(packages);
    }
  };

  const handleSaveDemos = (demos: DigitalDemo[]) => {
    setState((prev) => ({ ...prev, demos }));
    if (firebaseCloudAdmin) {
      void syncDemosToFirestore(demos);
    }
  };

  // --- Sales Team & Payroll Handlers ---
  const handleSubmitWork = (entry: {
    executiveId: string;
    workDate: string;
    taskType: TaskType;
    district: string;
    clientName: string;
    amount: number;
    proofNote: string;
  }) => {
    const newEntry: WorkLogEntry = {
      id: `WRK-${Date.now().toString().slice(-6)}-${Math.floor(10 + Math.random() * 89)}`,
      executiveId: entry.executiveId,
      workDate: entry.workDate,
      taskType: entry.taskType,
      district: entry.district,
      clientName: entry.clientName,
      amount: entry.amount,
      commissionAmount: calculateOfficerCommission(entry.amount),
      proofNote: entry.proofNote,
      status: 'Pending',
      rejectionReason: '',
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    };

    setState((prev) => ({
      ...prev,
      workLogs: [newEntry, ...prev.workLogs],
    }));

    void createWorkLogInFirestore(newEntry).catch((err) => {
      console.warn('Firestore work log create skipped or deferred:', err);
    });
  };

  const handleApproveWork = (workId: string) => {
    const targetWork = stateRef.current.workLogs.find((w) => w.id === workId);
    const targetExec = targetWork
      ? stateRef.current.executives.find((ex) => ex.id === targetWork.executiveId)
      : undefined;

    if (!targetWork || targetWork.status !== 'Pending') return;
    const commission = getWorkCommission(targetWork);

    setState((prev) => ({
      ...prev,
      workLogs: prev.workLogs.map((w) =>
        w.id === workId ? { ...w, status: 'Approved', commissionAmount: commission } : w
      ),
      executives: prev.executives.map((ex) =>
        ex.id === targetWork.executiveId
          ? { ...ex, payableBalance: ex.payableBalance + commission }
          : ex
      ),
    }));

    if (firebaseCloudAdmin && targetExec) {
      void approveWorkInFirestore(targetWork, targetExec);
    }
  };

  const handleRejectWork = (workId: string, reason: string) => {
    setState((prev) => ({
      ...prev,
      workLogs: prev.workLogs.map((w) =>
        w.id === workId ? { ...w, status: 'Rejected', rejectionReason: reason } : w
      ),
    }));

    if (firebaseCloudAdmin) {
      void rejectWorkInFirestore(workId, reason);
    }
  };

  const handleSettlePayroll = (
    targetExecutiveId: string | 'ALL',
    reference: string,
    note: string
  ) => {
    const today = new Date().toISOString().slice(0, 10);
    const settledPairs: { executive: Executive; payout: PayoutRecord }[] = [];

    stateRef.current.executives.forEach((ex, idx) => {
      const shouldSettle =
        (targetExecutiveId === 'ALL' || ex.id === targetExecutiveId) &&
        ex.payableBalance > 0;
      if (!shouldSettle) return;
      settledPairs.push({
        executive: ex,
        payout: {
          id: `PAY-${Date.now().toString().slice(-5)}-${idx + 1}`,
          executiveId: ex.id,
          executiveName: ex.nameMr,
          district: ex.districtMr,
          amount: ex.payableBalance,
          settledDate: today,
          reference,
          note,
        },
      });
    });

    if (settledPairs.length === 0) return;

    const newPayouts = settledPairs.map((p) => p.payout);
    const settledIds = new Set(settledPairs.map((p) => p.executive.id));

    setState((prev) => ({
      ...prev,
      executives: prev.executives.map((ex) =>
        settledIds.has(ex.id)
          ? {
              ...ex,
              totalSettled: ex.totalSettled + ex.payableBalance,
              payableBalance: 0,
            }
          : ex
      ),
      payouts: [...newPayouts, ...prev.payouts],
    }));

    if (firebaseCloudAdmin) {
      void settlePayrollInFirestore(settledPairs);
    }
  };

  const handleAddExecutive = async (execData: {
    nameMr: string;
    nameEn: string;
    districtMr: string;
    talukaMr: string;
    phone: string;
    email: string;
    password: string;
  }): Promise<Executive> => {
    const loginId = await generateUniqueLoginIdInFirestore(
      execData.districtMr,
      stateRef.current.executives
    );
    const passwordHash = await hashOfficerPassword(execData.password, loginId);
    const newExec: Executive = {
      id: `exec_${Date.now()}`,
      nameMr: execData.nameMr,
      nameEn: execData.nameEn,
      districtMr: execData.districtMr,
      districtEn: execData.districtMr,
      talukaMr: execData.talukaMr,
      code: loginId,
      loginId,
      passwordHash,
      approvalStatus: 'Approved',
      registeredAt: new Date().toISOString().slice(0, 10),
      phone: execData.phone,
      email: execData.email,
      payableBalance: 0,
      totalSettled: 0,
      isActive: true,
    };

    setState((prev) => ({
      ...prev,
      executives: [newExec, ...prev.executives],
    }));

    if (firebaseCloudAdmin) {
      await registerOfficerInFirestore(newExec);
    }
    return newExec;
  };

  const handleRegisterOfficer = async (data: {
    nameMr: string;
    districtMr: string;
    talukaMr: string;
    phone: string;
    email: string;
    password: string;
  }): Promise<Executive> => {
    const loginId = await generateUniqueLoginIdInFirestore(
      data.districtMr,
      stateRef.current.executives
    );
    const passwordHash = await hashOfficerPassword(data.password, loginId);
    const newExec: Executive = {
      id: `exec_${Date.now()}`,
      nameMr: data.nameMr,
      nameEn: data.nameMr,
      districtMr: data.districtMr,
      districtEn: data.districtMr,
      talukaMr: data.talukaMr,
      code: loginId,
      loginId,
      passwordHash,
      approvalStatus: 'Pending',
      registeredAt: new Date().toISOString().slice(0, 10),
      phone: data.phone,
      email: data.email,
      payableBalance: 0,
      totalSettled: 0,
      isActive: false,
    };

    await registerOfficerInFirestore(newExec);

    setState((prev) => ({
      ...prev,
      executives: [newExec, ...prev.executives],
    }));
    return newExec;
  };

  const handleResetOfficerPassword = async (
    loginIdOrEmail: string,
    phone: string,
    newPassword: string
  ): Promise<{ ok: boolean; message: string }> => {
    const needle = loginIdOrEmail.trim().toLowerCase();
    let matched = await lookupOfficerByIdentifierInFirestore(loginIdOrEmail).catch(() => null);
    if (!matched) {
      matched =
        stateRef.current.executives.find(
          (ex) =>
            ex.loginId.toLowerCase() === needle ||
            ex.email.toLowerCase() === needle ||
            ex.code.toLowerCase() === needle
        ) || null;
    }

    if (!matched) {
      return {
        ok: false,
        message:
          lang === 'mr'
            ? 'या Login ID किंवा ईमेलचा सेल्स ऑफिसर सापडला नाही.'
            : 'No Sales Officer found with that Login ID or email.',
      };
    }

    const inputDigits = phone.replace(/\D/g, '').slice(-10);
    const storedDigits = matched.phone.replace(/\D/g, '').slice(-10);
    if (!inputDigits || inputDigits !== storedDigits) {
      return {
        ok: false,
        message:
          lang === 'mr'
            ? 'नोंदणीकृत मोबाईल नंबर जुळत नाही. कृपया तपासा.'
            : 'Registered mobile number does not match.',
      };
    }

    const newHash = await hashOfficerPassword(newPassword, matched.loginId);
    try {
      await updateOfficerPasswordInFirestore(matched, newHash);
    } catch {
      // Fallback for unseeded local demo account
    }

    setState((prev) => ({
      ...prev,
      executives: mergeExecutivesById(prev.executives, [
        { ...matched, passwordHash: newHash },
      ]),
    }));

    return {
      ok: true,
      message:
        lang === 'mr'
          ? `${matched.loginId} साठी नवीन पासवर्ड जतन केला आहे! आता लॉगिन करा.`
          : `Password updated for ${matched.loginId}! Sign in now.`,
    };
  };

  const handleChangeOwnPassword = async (
    executiveId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<{ ok: boolean; message: string }> => {
    const target = stateRef.current.executives.find((ex) => ex.id === executiveId);
    if (!target) {
      return { ok: false, message: 'Account not found.' };
    }
    const currHash = await hashOfficerPassword(currentPassword, target.loginId);
    if (currHash !== target.passwordHash) {
      return {
        ok: false,
        message: lang === 'mr' ? 'सध्याचा पासवर्ड चुकीचा आहे.' : 'Current password is incorrect.',
      };
    }
    const nextHash = await hashOfficerPassword(newPassword, target.loginId);
    try {
      await updateOfficerPasswordInFirestore(target, nextHash);
    } catch {
      // Fallback for unseeded local demo account
    }

    setState((prev) => ({
      ...prev,
      executives: prev.executives.map((ex) =>
        ex.id === executiveId ? { ...ex, passwordHash: nextHash } : ex
      ),
    }));
    return {
      ok: true,
      message: lang === 'mr' ? 'पासवर्ड यशस्वीरित्या बदलला!' : 'Password changed successfully!',
    };
  };

  const handleApproveOfficerRegistration = (executiveId: string) => {
    const target = stateRef.current.executives.find((ex) => ex.id === executiveId);
    if (!target) return;
    const updated: Executive = { ...target, approvalStatus: 'Approved', isActive: true };

    setState((prev) => ({
      ...prev,
      executives: prev.executives.map((ex) => (ex.id === executiveId ? updated : ex)),
    }));
    if (firebaseCloudAdmin) {
      void updateExecutiveAdminStatusInFirestore(updated);
    }
  };

  const handleRejectOfficerRegistration = (executiveId: string) => {
    const target = stateRef.current.executives.find((ex) => ex.id === executiveId);
    if (!target) return;
    const updated: Executive = { ...target, approvalStatus: 'Rejected', isActive: false };

    setState((prev) => ({
      ...prev,
      executives: prev.executives.map((ex) => (ex.id === executiveId ? updated : ex)),
    }));
    if (firebaseCloudAdmin) {
      void updateExecutiveAdminStatusInFirestore(updated);
    }
  };

  const handleToggleOfficerActive = (executiveId: string) => {
    const target = stateRef.current.executives.find((ex) => ex.id === executiveId);
    if (!target) return;
    const updated: Executive = { ...target, isActive: !target.isActive };

    setState((prev) => ({
      ...prev,
      executives: prev.executives.map((ex) => (ex.id === executiveId ? updated : ex)),
    }));
    if (firebaseCloudAdmin) {
      void updateExecutiveAdminStatusInFirestore(updated);
    }
  };

  const handleAdminResetOfficerPassword = async (executiveId: string, newPassword: string) => {
    const target = stateRef.current.executives.find((ex) => ex.id === executiveId);
    if (!target) return;
    const nextHash = await hashOfficerPassword(newPassword, target.loginId);
    const updated: Executive = { ...target, passwordHash: nextHash };

    setState((prev) => ({
      ...prev,
      executives: prev.executives.map((ex) => (ex.id === executiveId ? updated : ex)),
    }));
    if (firebaseCloudAdmin) {
      await updateExecutiveAdminStatusInFirestore(updated);
    }
  };

  const handleUpdateAuthorizedAdminEmails = (emails: string[]) => {
    if (emails.length === 0) return;
    setState((prev) => ({ ...prev, authorizedAdminEmails: emails }));
    if (firebaseCloudAdmin) {
      void saveAdminAccessToFirestore(emails, stateRef.current.adminPasswordHash);
    }
  };

  const handleResetAdminPortalPassword = async (newPassword: string) => {
    const nextHash = await hashAdminPassword(newPassword);
    setState((prev) => ({ ...prev, adminPasswordHash: nextHash }));
    if (firebaseCloudAdmin) {
      await saveAdminAccessToFirestore(stateRef.current.authorizedAdminEmails, nextHash);
    }
  };

  const handleLogoutAdmin = async () => {
    try {
      await signOut(auth);
    } catch {
      // Ignore signOut failures
    }
    setFirebaseCloudAdmin(false);
    setAdminUser(null);
    setActiveView('home');
  };

  const handleLogoutOfficer = () => {
    setLoggedInOfficerId(null);
    setActiveView('home');
  };

  const handleSubmitInquiry = (data: {
    name: string;
    phone: string;
    district: string;
    service: string;
  }) => {
    const inquiry: ServiceInquiry = {
      id: `INQ-${Date.now()}`,
      ...data,
      status: 'Pending',
      completedAt: '',
      adminNote: '',
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      inquiries: [inquiry, ...prev.inquiries],
    }));
    void createInquiryInFirestore(inquiry).catch((err) => {
      console.warn('Firestore inquiry save skipped:', err);
    });
  };

  const handleCompleteInquiry = (inquiryId: string, adminNote = '') => {
    const completedAt = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      inquiries: prev.inquiries.map((inq) =>
        inq.id === inquiryId
          ? { ...inq, status: 'Completed', completedAt, adminNote }
          : inq
      ),
    }));
    if (firebaseCloudAdmin) {
      void completeInquiryInFirestore(inquiryId, adminNote);
    }
  };

  const handleResetDemoData = () => {
    setState(INITIAL_PORTAL_STATE);
    setActiveOfficerId(INITIAL_PORTAL_STATE.executives[0].id);
    if (firebaseCloudAdmin) {
      void resetPortalToDefaultsInFirestore();
    }
  };

  const pendingCount =
    state.workLogs.filter((w) => w.status === 'Pending').length +
    state.inquiries.filter((i) => (i.status || 'Pending') !== 'Completed').length;
  const isDashboard = activeView === 'admin' || activeView === 'officer';
  const isPureOfficerSession = Boolean(loggedInOfficerId && !adminUser);
  const whatsappHref = formatWhatsAppHref(state.brand.whatsappNumber);

  return (
    <div
      className={`min-h-screen bg-[#F6F8FB] text-[#0F294A] flex flex-col ${
        isDashboard ? '' : 'pb-16 lg:pb-0'
      }`}
    >
      <TopBar
        lang={lang}
        brand={state.brand}
        activeView={activeView}
        searchQuery={searchQuery}
        activeOfficer={activeOfficer}
        adminUser={adminUser}
        isOfficerLoggedIn={Boolean(loggedInOfficerId)}
        pendingCount={pendingCount}
        onChangeLang={setLang}
        onChangeView={switchView}
        onSearchChange={setSearchQuery}
        onOpenBookModal={() => {
          setBookDefaultService(undefined);
          setBookModalOpen(true);
        }}
      />

      <div className="flex-1">
        {activeView === 'home' && (
          <HomePage
            lang={lang}
            brandTitle={lang === 'mr' ? state.brand.titleMr : state.brand.titleEn}
            slides={state.heroSlides}
            services={state.services}
            onSwitchView={switchView}
            onOpenBookModal={(svc) => {
              setBookDefaultService(svc);
              setBookModalOpen(true);
            }}
            onTrackSoftwareDownload={handleTrackSoftwareDownload}
          />
        )}

        {activeView === 'services' && (
          <ServicesPage
            lang={lang}
            searchQuery={searchQuery}
            brandTitle={lang === 'mr' ? state.brand.titleMr : state.brand.titleEn}
            services={state.services}
            onOpenBookModal={(svc) => {
              setBookDefaultService(svc);
              setBookModalOpen(true);
            }}
            onSwitchView={switchView}
            onTrackSoftwareDownload={handleTrackSoftwareDownload}
          />
        )}

        {activeView === 'demos' && (
          <DemosPage
            lang={lang}
            searchQuery={searchQuery}
            demos={state.demos}
            onOpenBookModal={(svc) => {
              setBookDefaultService(svc);
              setBookModalOpen(true);
            }}
          />
        )}

        {activeView === 'pricing' && (
          <PricingPage
            lang={lang}
            searchQuery={searchQuery}
            brandTitle={lang === 'mr' ? state.brand.titleMr : state.brand.titleEn}
            packages={state.packages}
            onOpenBookModal={(svc) => {
              setBookDefaultService(svc);
              setBookModalOpen(true);
            }}
            onTrackSoftwareDownload={handleTrackSoftwareDownload}
          />
        )}

        {activeView === 'sales-login' && (
          <SalesLoginPage
            lang={lang}
            executives={state.executives}
            authorizedAdminEmails={state.authorizedAdminEmails}
            adminPasswordHash={state.adminPasswordHash}
            initialTab={loginDefaultTab}
            authNotice={authNotice}
            officerLockedSession={
              isPureOfficerSession
                ? { loginId: activeOfficer.loginId, nameMr: activeOfficer.nameMr }
                : null
            }
            onGoOfficerDashboard={() => switchView('officer')}
            onLogoutOfficer={handleLogoutOfficer}
            onLoginAsOfficer={(execId, syncedExecutive) => {
              if (syncedExecutive) {
                setState((prev) => ({
                  ...prev,
                  executives: mergeExecutivesById(prev.executives, [syncedExecutive]),
                }));
              }
              setAdminUser(null);
              setFirebaseCloudAdmin(false);
              void signOut(auth).catch(() => {});
              setLoggedInOfficerId(execId);
              setActiveOfficerId(execId);
              setAuthNotice('');
              setActiveView('officer');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onRegisterOfficer={handleRegisterOfficer}
            onResetOfficerPassword={handleResetOfficerPassword}
            onGoogleAdminAuthenticated={(user, viaFirebaseGoogle) => {
              setLoggedInOfficerId(null);
              setAdminUser(user);
              if (viaFirebaseGoogle) {
                setFirebaseCloudAdmin(true);
              }
              setAuthNotice('');
              setActiveView('admin');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onResetAdminPortalPassword={handleResetAdminPortalPassword}
          />
        )}

        {activeView === 'officer' && (
          <SalesOfficerView
            lang={lang}
            searchQuery={searchQuery}
            executives={state.executives}
            activeOfficer={activeOfficer}
            isAdminViewing={Boolean(adminUser)}
            workLogs={state.workLogs}
            payouts={state.payouts}
            onSelectOfficer={setActiveOfficerId}
            onSubmitWork={handleSubmitWork}
            onChangeOwnPassword={handleChangeOwnPassword}
            onLogoutOfficer={handleLogoutOfficer}
            onSwitchView={switchView}
          />
        )}

        {activeView === 'admin' && adminUser && !isPureOfficerSession && (
          <AdminView
            lang={lang}
            searchQuery={searchQuery}
            adminUser={adminUser}
            isCloudSyncActive={firebaseCloudAdmin}
            onConnectCloudGoogle={handleConnectCloudGoogle}
            authorizedAdminEmails={state.authorizedAdminEmails}
            brand={state.brand}
            heroSlides={state.heroSlides}
            services={state.services}
            packages={state.packages}
            demos={state.demos}
            baseExecutiveCount={state.baseExecutiveCount}
            executives={state.executives}
            workLogs={state.workLogs}
            payouts={state.payouts}
            inquiries={state.inquiries}
            visitorStats={visitorStats}
            visitorStatsLoading={visitorStatsLoading}
            onRefreshVisitorStats={refreshVisitorStats}
            downloadStats={downloadStats}
            downloadStatsLoading={downloadStatsLoading}
            onRefreshDownloadStats={refreshDownloadStats}
            onUpdateBrand={handleUpdateBrand}
            onSaveHeroSlides={handleSaveHeroSlides}
            onSaveServices={handleSaveServices}
            onSavePackages={handleSavePackages}
            onSaveDemos={handleSaveDemos}
            onApproveWork={handleApproveWork}
            onRejectWork={handleRejectWork}
            onSettlePayroll={handleSettlePayroll}
            onCompleteInquiry={handleCompleteInquiry}
            onAddExecutive={handleAddExecutive}
            onApproveOfficerRegistration={handleApproveOfficerRegistration}
            onRejectOfficerRegistration={handleRejectOfficerRegistration}
            onToggleOfficerActive={handleToggleOfficerActive}
            onAdminResetOfficerPassword={handleAdminResetOfficerPassword}
            onUpdateAuthorizedAdminEmails={handleUpdateAuthorizedAdminEmails}
            onResetAdminPortalPassword={handleResetAdminPortalPassword}
            onLogoutAdmin={handleLogoutAdmin}
            onResetDemoData={handleResetDemoData}
            onSwitchView={switchView}
          />
        )}
      </div>

      {/* Unified Footer */}
      <footer className="bg-white border-t border-[#E2E8F0] py-5">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>
            © <span className="font-num">2026</span>{' '}
            <strong className="text-[#0F294A] font-khand text-sm">
              {lang === 'mr' ? state.brand.titleMr : state.brand.titleEn}
            </strong>{' '}
            —{' '}
            {lang === 'mr' ? state.brand.subtitleMr : state.brand.subtitleEn}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => switchView('home')}
              className="hover:text-[#0F294A] cursor-pointer"
            >
              {lang === 'mr' ? 'मुखपृष्ठ' : 'Home'}
            </button>
            <button
              type="button"
              onClick={() => switchView('services')}
              className="hover:text-[#0F294A] cursor-pointer"
            >
              {lang === 'mr' ? 'आपल्या सेवा' : 'Services'}
            </button>
            <button
              type="button"
              onClick={() => switchView('demos')}
              className="hover:text-[#0F294A] cursor-pointer"
            >
              {lang === 'mr' ? 'डेमो' : 'Demos'}
            </button>
            <button
              type="button"
              onClick={() => switchView('pricing')}
              className="hover:text-[#0F294A] cursor-pointer"
            >
              {lang === 'mr' ? 'पॅकेजेस' : 'Pricing'}
            </button>
            <button
              type="button"
              onClick={() => switchView('sales-login')}
              className="hover:text-[#0F294A] cursor-pointer"
            >
              {lang === 'mr' ? 'सेल्स लॉगिन' : 'Sales Login'}
            </button>
            {!isPureOfficerSession && (
              <button
                type="button"
                onClick={() => switchView('admin')}
                className="hover:text-[#0F294A] font-semibold cursor-pointer"
              >
                Admin
              </button>
            )}
          </div>
        </div>
      </footer>

      {!isDashboard && whatsappHref && (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={lang === 'mr' ? 'WhatsApp वर संपर्क साधा' : 'Contact on WhatsApp'}
          className="fixed right-4 bottom-20 lg:bottom-6 lg:right-6 z-40 inline-flex items-center gap-2.5 bg-[#25D366] hover:bg-[#1ebe5d] text-white font-semibold px-3.5 py-3 lg:px-4 lg:py-3 rounded-full shadow-lg border border-white/30 transition-transform hover:scale-105"
        >
          <i className="fa-brands fa-whatsapp text-2xl leading-none" />
          <span className="hidden sm:inline text-xs sm:text-sm font-semibold whitespace-nowrap">
            {lang === 'mr' ? 'WhatsApp संपर्क' : 'WhatsApp'}
          </span>
        </a>
      )}

      <BookServiceModal
        isOpen={bookModalOpen}
        lang={lang}
        services={state.services}
        defaultService={bookDefaultService}
        onClose={() => setBookModalOpen(false)}
        onSubmitInquiry={handleSubmitInquiry}
        onSwitchView={switchView}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DigiwebPortalApp />
    </ErrorBoundary>
  );
}
