import { useEffect, useState } from 'react';
import { AdminView } from './components/AdminView';
import { DemosPage } from './components/DemosPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomePage } from './components/HomePage';
import { BookServiceModal } from './components/PortalModals';
import { PricingPage } from './components/PricingPage';
import { SalesLoginPage } from './components/SalesLoginPage';
import { SalesOfficerView } from './components/SalesOfficerView';
import { ServicesPage } from './components/ServicesPage';
import { TopBar } from './components/TopBar';
import {
  AppView,
  BrandSettings,
  DigitalDemo,
  Executive,
  HeroSlide,
  INITIAL_PORTAL_STATE,
  Lang,
  loadPortalState,
  PayoutRecord,
  PortalService,
  PortalState,
  PricingPackage,
  savePortalState,
  TaskType,
  WorkLogEntry,
} from './data/digiwebStore';

function DigiwebPortalApp() {
  const [lang, setLang] = useState<Lang>('mr');
  const [activeView, setActiveView] = useState<AppView>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [state, setState] = useState<PortalState>(() => loadPortalState());
  const [activeOfficerId, setActiveOfficerId] = useState<string>(
    () => loadPortalState().executives[0]?.id || 'exec_rahul'
  );

  // Booking Modal
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [bookDefaultService, setBookDefaultService] = useState<string | undefined>(undefined);

  useEffect(() => {
    savePortalState(state);
  }, [state]);

  const activeOfficer =
    state.executives.find((ex) => ex.id === activeOfficerId) || state.executives[0];

  const switchView = (view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // --- CMS Handlers ---
  const handleUpdateBrand = (brand: BrandSettings) => {
    setState((prev) => ({ ...prev, brand }));
  };

  const handleSaveHeroSlides = (heroSlides: HeroSlide[]) => {
    setState((prev) => ({ ...prev, heroSlides }));
  };

  const handleSaveServices = (services: PortalService[]) => {
    setState((prev) => ({ ...prev, services }));
  };

  const handleSavePackages = (packages: PricingPackage[]) => {
    setState((prev) => ({ ...prev, packages }));
  };

  const handleSaveDemos = (demos: DigitalDemo[]) => {
    setState((prev) => ({ ...prev, demos }));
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
      id: `WRK-${Math.floor(1050 + Math.random() * 8900)}`,
      executiveId: entry.executiveId,
      workDate: entry.workDate,
      taskType: entry.taskType,
      district: entry.district,
      clientName: entry.clientName,
      amount: entry.amount,
      proofNote: entry.proofNote,
      status: 'Pending',
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    };

    setState((prev) => ({
      ...prev,
      workLogs: [newEntry, ...prev.workLogs],
    }));
  };

  const handleApproveWork = (workId: string) => {
    setState((prev) => {
      const target = prev.workLogs.find((w) => w.id === workId);
      if (!target || target.status !== 'Pending') return prev;

      return {
        ...prev,
        workLogs: prev.workLogs.map((w) =>
          w.id === workId ? { ...w, status: 'Approved' } : w
        ),
        executives: prev.executives.map((ex) =>
          ex.id === target.executiveId
            ? { ...ex, payableBalance: ex.payableBalance + target.amount }
            : ex
        ),
      };
    });
  };

  const handleRejectWork = (workId: string, reason: string) => {
    setState((prev) => ({
      ...prev,
      workLogs: prev.workLogs.map((w) =>
        w.id === workId ? { ...w, status: 'Rejected', rejectionReason: reason } : w
      ),
    }));
  };

  const handleSettlePayroll = (
    targetExecutiveId: string | 'ALL',
    reference: string,
    note: string
  ) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => {
      const newPayouts: PayoutRecord[] = [];
      const updatedExecutives = prev.executives.map((ex) => {
        const shouldSettle =
          (targetExecutiveId === 'ALL' || ex.id === targetExecutiveId) &&
          ex.payableBalance > 0;
        if (!shouldSettle) return ex;

        newPayouts.push({
          id: `PAY-${Math.floor(1000 + Math.random() * 8999)}`,
          executiveId: ex.id,
          executiveName: ex.nameMr,
          district: ex.districtMr,
          amount: ex.payableBalance,
          settledDate: today,
          reference,
          note,
        });

        return {
          ...ex,
          totalSettled: ex.totalSettled + ex.payableBalance,
          payableBalance: 0,
        };
      });

      if (newPayouts.length === 0) return prev;

      return {
        ...prev,
        executives: updatedExecutives,
        payouts: [...newPayouts, ...prev.payouts],
      };
    });
  };

  const handleAddExecutive = (execData: {
    nameMr: string;
    nameEn: string;
    districtMr: string;
    talukaMr: string;
    phone: string;
    email: string;
  }) => {
    const newExec: Executive = {
      id: `exec_${Date.now()}`,
      nameMr: execData.nameMr,
      nameEn: execData.nameEn,
      districtMr: execData.districtMr,
      districtEn: execData.districtMr,
      talukaMr: execData.talukaMr,
      code: `MH-${Math.floor(100 + Math.random() * 899)}`,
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
  };

  const handleSubmitInquiry = (data: {
    name: string;
    phone: string;
    district: string;
    service: string;
  }) => {
    setState((prev) => ({
      ...prev,
      inquiries: [
        {
          id: `INQ-${Date.now()}`,
          ...data,
          createdAt: new Date().toISOString(),
        },
        ...prev.inquiries,
      ],
    }));
  };

  const handleResetDemoData = () => {
    setState(INITIAL_PORTAL_STATE);
    setActiveOfficerId(INITIAL_PORTAL_STATE.executives[0].id);
  };

  const pendingCount = state.workLogs.filter((w) => w.status === 'Pending').length;
  const isDashboard = activeView === 'admin' || activeView === 'officer';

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
            slides={state.heroSlides}
            services={state.services}
            onSwitchView={switchView}
            onOpenBookModal={(svc) => {
              setBookDefaultService(svc);
              setBookModalOpen(true);
            }}
          />
        )}

        {activeView === 'services' && (
          <ServicesPage
            lang={lang}
            searchQuery={searchQuery}
            services={state.services}
            onOpenBookModal={(svc) => {
              setBookDefaultService(svc);
              setBookModalOpen(true);
            }}
            onSwitchView={switchView}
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
            packages={state.packages}
            onOpenBookModal={(svc) => {
              setBookDefaultService(svc);
              setBookModalOpen(true);
            }}
          />
        )}

        {activeView === 'sales-login' && (
          <SalesLoginPage
            lang={lang}
            executives={state.executives}
            onLoginAsOfficer={(execId) => {
              setActiveOfficerId(execId);
              switchView('officer');
            }}
            onLoginAsAdmin={() => switchView('admin')}
          />
        )}

        {activeView === 'officer' && (
          <SalesOfficerView
            lang={lang}
            searchQuery={searchQuery}
            executives={state.executives}
            activeOfficer={activeOfficer}
            workLogs={state.workLogs}
            payouts={state.payouts}
            onSelectOfficer={setActiveOfficerId}
            onSubmitWork={handleSubmitWork}
            onSwitchView={switchView}
          />
        )}

        {activeView === 'admin' && (
          <AdminView
            lang={lang}
            searchQuery={searchQuery}
            brand={state.brand}
            heroSlides={state.heroSlides}
            services={state.services}
            packages={state.packages}
            demos={state.demos}
            baseExecutiveCount={state.baseExecutiveCount}
            executives={state.executives}
            workLogs={state.workLogs}
            payouts={state.payouts}
            onUpdateBrand={handleUpdateBrand}
            onSaveHeroSlides={handleSaveHeroSlides}
            onSaveServices={handleSaveServices}
            onSavePackages={handleSavePackages}
            onSaveDemos={handleSaveDemos}
            onApproveWork={handleApproveWork}
            onRejectWork={handleRejectWork}
            onSettlePayroll={handleSettlePayroll}
            onAddExecutive={handleAddExecutive}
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
            <button
              type="button"
              onClick={() => switchView('admin')}
              className="hover:text-[#0F294A] font-semibold cursor-pointer"
            >
              Admin
            </button>
          </div>
        </div>
      </footer>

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
