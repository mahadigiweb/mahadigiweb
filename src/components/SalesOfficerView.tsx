import React, { useMemo, useState } from 'react';
import {
  AppView,
  Executive,
  Lang,
  MAHARASHTRA_DISTRICTS_LIST,
  PayoutRecord,
  TASK_TYPE_EN,
  TaskStatus,
  TaskType,
  WorkLogEntry,
  calculateOfficerCommission,
  getWorkCommission,
} from '../data/digiwebStore';

interface SalesOfficerViewProps {
  lang: Lang;
  searchQuery: string;
  executives: Executive[];
  activeOfficer: Executive;
  isAdminViewing?: boolean;
  workLogs: WorkLogEntry[];
  payouts: PayoutRecord[];
  onSelectOfficer: (executiveId: string) => void;
  onSubmitWork: (entry: {
    executiveId: string;
    workDate: string;
    taskType: TaskType;
    district: string;
    clientName: string;
    amount: number;
    proofNote: string;
  }) => void;
  onChangeOwnPassword: (
    executiveId: string,
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; message: string }>;
  onLogoutOfficer: () => void;
  onSwitchView: (view: AppView) => void;
}

type OfficerNavTab = 'dashboard' | 'submit' | 'worklog' | 'salary' | 'security';

function toMarathiDigits(input: string | number): string {
  const map: Record<string, string> = {
    '0': '०',
    '1': '१',
    '2': '२',
    '3': '३',
    '4': '४',
    '5': '५',
    '6': '६',
    '7': '७',
    '8': '८',
    '9': '९',
  };
  return String(input).replace(/[0-9]/g, (d) => map[d] || d);
}

export const SalesOfficerView: React.FC<SalesOfficerViewProps> = ({
  lang,
  searchQuery,
  executives,
  activeOfficer,
  isAdminViewing = false,
  workLogs,
  payouts,
  onSelectOfficer,
  onSubmitWork,
  onChangeOwnPassword,
  onLogoutOfficer,
  onSwitchView,
}) => {
  const isMr = lang === 'mr';
  const [activeTab, setActiveTab] = useState<OfficerNavTab>('dashboard');
  const [statusFilter, setStatusFilter] = useState<'All' | TaskStatus>('All');

  // Form states
  const [workDate, setWorkDate] = useState('2026-12-08');
  const [taskType, setTaskType] = useState<TaskType>('नवीन ग्राहक नोंदणी');
  const [district, setDistrict] = useState(activeOfficer.districtMr);
  const [clientName, setClientName] = useState('');
  const [amount, setAmount] = useState('2000');
  const [proofNote, setProofNote] = useState('');
  const [submitBanner, setSubmitBanner] = useState('');

  // Password Change States
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmNewPass, setConfirmNewPass] = useState('');
  const [passMsg, setPassMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [passBusy, setPassBusy] = useState(false);

  const officerLogs = useMemo(
    () => workLogs.filter((w) => w.executiveId === activeOfficer.id),
    [workLogs, activeOfficer.id]
  );

  const officerPayouts = useMemo(
    () => payouts.filter((p) => p.executiveId === activeOfficer.id),
    [payouts, activeOfficer.id]
  );

  const pendingCount = useMemo(
    () => officerLogs.filter((w) => w.status === 'Pending').length,
    [officerLogs]
  );

  const approvedCount = useMemo(
    () => officerLogs.filter((w) => w.status === 'Approved').length,
    [officerLogs]
  );

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return officerLogs.filter((w) => {
      if (statusFilter !== 'All' && w.status !== statusFilter) return false;
      if (!q) return true;
      return (
        w.clientName.toLowerCase().includes(q) ||
        w.taskType.toLowerCase().includes(q) ||
        w.district.toLowerCase().includes(q) ||
        w.proofNote.toLowerCase().includes(q) ||
        w.id.toLowerCase().includes(q)
      );
    });
  }, [officerLogs, statusFilter, searchQuery]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Math.max(0, Number(amount) || 0);
    if (!clientName.trim() || numericAmount <= 0 || !proofNote.trim()) return;
    const expectedCommission = calculateOfficerCommission(numericAmount);

    onSubmitWork({
      executiveId: activeOfficer.id,
      workDate,
      taskType,
      district,
      clientName: clientName.trim(),
      amount: numericAmount,
      proofNote: proofNote.trim(),
    });

    setClientName('');
    setProofNote('');
    setAmount('2000');
    setSubmitBanner(
      isMr
        ? `काम नोंदवले! विक्री ₹${numericAmount.toLocaleString('en-IN')} चे १०% कमिशन (₹${expectedCommission.toLocaleString('en-IN')}) Admin मंजुरीनंतर जमा होईल.`
        : `Work submitted! 10% commission (₹${expectedCommission.toLocaleString('en-IN')}) on ₹${numericAmount.toLocaleString('en-IN')} sale will credit upon Admin approval.`
    );
    setTimeout(() => setSubmitBanner(''), 5500);
  };

  const renderStatusBadge = (status: TaskStatus) => {
    if (status === 'Approved') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#22C55E]/15 text-[#15803d]">
          <i className="fa-solid fa-circle-check text-[10px]" />
          <span>{isMr ? 'मंजूर' : 'Approved'}</span>
        </span>
      );
    }
    if (status === 'Rejected') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EF4444]/15 text-[#b91c1c]">
          <i className="fa-solid fa-circle-xmark text-[10px]" />
          <span>{isMr ? 'नाकारले' : 'Rejected'}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F59E0B]/15 text-[#b45309]">
        <i className="fa-solid fa-clock text-[10px]" />
        <span>{isMr ? 'प्रलंबित' : 'Pending'}</span>
      </span>
    );
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    if (newPass.length < 6) {
      setPassMsg({
        ok: false,
        text: isMr ? 'नवीन पासवर्ड किमान ६ अक्षरांचा असावा.' : 'Password must be at least 6 characters.',
      });
      return;
    }
    if (newPass !== confirmNewPass) {
      setPassMsg({
        ok: false,
        text: isMr ? 'नवीन पासवर्ड आणि पुष्टी जुळत नाहीत.' : 'New passwords do not match.',
      });
      return;
    }
    setPassBusy(true);
    try {
      const res = await onChangeOwnPassword(activeOfficer.id, currPass, newPass);
      setPassMsg({ ok: res.ok, text: res.message });
      if (res.ok) {
        setCurrPass('');
        setNewPass('');
        setConfirmNewPass('');
      }
    } finally {
      setPassBusy(false);
    }
  };

  const sidebarItems: { id: OfficerNavTab; icon: string; mr: string; en: string }[] = [
    { id: 'dashboard', icon: 'fa-solid fa-table-columns', mr: 'माझा डॅशबोर्ड', en: 'My Dashboard' },
    { id: 'submit', icon: 'fa-solid fa-plus-circle', mr: 'नवीन काम नोंदवा', en: 'Submit Work' },
    { id: 'worklog', icon: 'fa-solid fa-list-check', mr: 'माझी कामाची नोंद', en: 'My Work Log' },
    { id: 'salary', icon: 'fa-solid fa-wallet', mr: 'माझा पगार व हिशेब', en: 'My Salary & Payouts' },
    { id: 'security', icon: 'fa-solid fa-key', mr: 'पासवर्ड बदला / रीसेट', en: 'Change Password' },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-6">
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        {/* Mobile Horizontal Tab Bar (< lg) */}
        <div className="w-full lg:hidden bg-white border border-[#E2E8F0] rounded-xl p-2 shadow-xs">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {sidebarItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#EBF4FF] text-[#1E74C5] border border-[#1E74C5]/25'
                      : 'text-slate-600 hover:bg-[#F6F8FB]'
                  }`}
                >
                  <i className={item.icon} />
                  <span>{isMr ? item.mr : item.en}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Left Sidebar matching Unified Admin Shell */}
        <aside className="hidden lg:block w-64 shrink-0 bg-white border border-[#E2E8F0] rounded-xl shadow-xs p-3 sticky top-20">
          <div className="px-3 py-3 border-b border-[#E2E8F0] mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#1E74C5] block">
              {isMr ? 'सेल्स ऑफिसर पोर्टल' : 'Sales Officer Portal'}
            </span>
            <h2 className="text-lg font-bold text-[#0F294A] mt-0.5 font-khand">
              {isMr ? activeOfficer.nameMr : activeOfficer.nameEn}
            </h2>
            <p className="text-xs text-slate-500">
              {isMr ? activeOfficer.districtMr : activeOfficer.districtEn} ·{' '}
              <span className="font-en font-semibold text-[#0F294A]">{activeOfficer.loginId}</span>
            </p>
            <span
              className={`mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                activeOfficer.isActive
                  ? 'bg-[#22C55E]/15 text-[#15803d]'
                  : 'bg-[#EF4444]/15 text-[#b91c1c]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  activeOfficer.isActive ? 'bg-[#22C55E]' : 'bg-[#EF4444]'
                }`}
              />
              {activeOfficer.isActive ? (isMr ? 'सक्रिय (Active)' : 'Active') : isMr ? 'निष्क्रिय (Inactive)' : 'Inactive'}
            </span>
          </div>

          <div className="space-y-1">
            {sidebarItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#EBF4FF] text-[#1E74C5] border border-[#1E74C5]/20'
                      : 'text-slate-600 hover:bg-[#F6F8FB] hover:text-[#0F294A] border border-transparent'
                  }`}
                >
                  <i className={`${item.icon} w-4 text-center`} />
                  <span>{isMr ? item.mr : item.en}</span>
                </button>
              );
            })}
          </div>

          <div className="border-t border-[#E2E8F0] pt-3 mt-3 space-y-1">
            <button
              type="button"
              onClick={() => onSwitchView('home')}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-semibold rounded-lg text-[#0F294A] hover:bg-[#F6F8FB] cursor-pointer"
            >
              <i className="fa-solid fa-arrow-left w-4 text-center text-[#F26A1B]" />
              <span>{isMr ? 'वेबसाईटवर परत जा' : 'Back to Website'}</span>
            </button>
            <button
              type="button"
              onClick={onLogoutOfficer}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-semibold rounded-lg text-[#EF4444] hover:bg-red-50 cursor-pointer"
            >
              <i className="fa-solid fa-right-from-bracket w-4 text-center" />
              <span>{isMr ? 'लॉगआउट करा' : 'Sign Out'}</span>
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 w-full min-w-0 space-y-5">
          {/* Top Workspace Header */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#0F294A] font-khand leading-tight">
                {isMr ? 'सेल्स ऑफिसर डॅशबोर्ड' : 'Sales Officer Dashboard'}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {isMr
                  ? 'विक्री केलेल्या उत्पादनाच्या रकमेच्या १०% पगार/कमिशन Admin मंजुरीनंतर जमा होते.'
                  : '10% of approved product sales credits directly to your Payable Balance until monthly payroll reset.'}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {isAdminViewing ? (
                <>
                  <label className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                    {isMr ? 'ऑफिसर:' : 'Officer:'}
                  </label>
                  <select
                    value={activeOfficer.id}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      onSelectOfficer(nextId);
                      const found = executives.find((ex) => ex.id === nextId);
                      if (found) setDistrict(found.districtMr);
                    }}
                    className="px-3 py-2 text-xs sm:text-sm font-semibold bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg text-[#0F294A] max-w-full"
                  >
                    {executives.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {isMr ? `${ex.nameMr} (${ex.loginId})` : `${ex.nameEn} (${ex.loginId})`}
                      </option>
                    ))}
                  </select>
                </>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1.5 bg-[#EBF4FF] text-[#0F294A] border border-[#1E74C5]/25 rounded-lg text-xs font-en font-bold">
                    ID: {activeOfficer.loginId}
                  </span>
                  <button
                    type="button"
                    onClick={onLogoutOfficer}
                    className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-[#EF4444] text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <i className="fa-solid fa-right-from-bracket mr-1" />
                    {isMr ? 'लॉगआउट' : 'Logout'}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Top 4 KPI Cards matching Unified Design */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center text-xs shrink-0">
                    <i className="fa-solid fa-wallet" />
                  </span>
                  <span className="text-xs font-semibold text-slate-700 leading-snug">
                    {isMr ? 'चालू देय पगार' : 'Current Payable'}
                  </span>
                </div>
                <i className="fa-solid fa-arrow-trend-up text-[#22C55E] text-xs shrink-0" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-[#0F294A] font-num">
                ₹{activeOfficer.payableBalance.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {isMr ? 'सेटलमेंटनंतर ₹० वर रिसेट' : 'Resets to ₹0 on payout'}
              </p>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[#FEF3C7] text-[#D97706] flex items-center justify-center text-xs shrink-0">
                    <i className="fa-solid fa-hourglass-half" />
                  </span>
                  <span className="text-xs font-semibold text-slate-700 leading-snug">
                    {isMr ? 'मंजुरी प्रलंबित कामे' : 'Pending Tasks'}
                  </span>
                </div>
                <i className="fa-solid fa-clock text-[#F59E0B] text-xs shrink-0" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-[#F26A1B] font-num">
                {isMr ? toMarathiDigits(pendingCount) : pendingCount}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {isMr ? 'Admin तपासणी प्रतीक्षेत' : 'Awaiting Admin review'}
              </p>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[#EBF4FF] text-[#1E74C5] flex items-center justify-center text-xs shrink-0">
                    <i className="fa-solid fa-circle-check" />
                  </span>
                  <span className="text-xs font-semibold text-slate-700 leading-snug">
                    {isMr ? 'मंजूर झालेली कामे' : 'Approved Tasks'}
                  </span>
                </div>
                <i className="fa-solid fa-circle-check text-[#22C55E] text-xs shrink-0" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-[#0F294A] font-num">
                {isMr ? toMarathiDigits(approvedCount) : approvedCount}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {isMr ? 'या महिन्यातील मंजूर नोंदी' : 'Verified this month'}
              </p>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center text-xs shrink-0">
                    <i className="fa-solid fa-indian-rupee-sign" />
                  </span>
                  <span className="text-xs font-semibold text-slate-700 leading-snug">
                    {isMr ? 'एकूण मिळालेला पगार' : 'Total Settled'}
                  </span>
                </div>
                <i className="fa-solid fa-circle-check text-[#22C55E] text-xs shrink-0" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-[#0F294A] font-num">
                ₹{activeOfficer.totalSettled.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {isMr ? 'आतापर्यंत जमा रक्कम' : 'Lifetime settled'}
              </p>
            </div>
          </div>

          {submitBanner && (
            <div className="bg-[#22C55E]/10 border border-[#22C55E]/30 rounded-xl px-4 py-3 text-sm font-medium text-[#15803d] flex items-center justify-between gap-3">
              <span>
                <i className="fa-solid fa-circle-check mr-2" />
                {submitBanner}
              </span>
              <button type="button" onClick={() => setSubmitBanner('')} className="cursor-pointer shrink-0">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
          )}

          {/* Submit Work Form Card */}
          {(activeTab === 'dashboard' || activeTab === 'submit') && (
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-6 shadow-xs">
              <div className="mb-4 pb-3 border-b border-[#E2E8F0]">
                <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                  <i className="fa-solid fa-file-circle-plus text-[#F26A1B] mr-2" />
                  {isMr ? 'नवीन काम नोंदवा (Submit Work)' : 'Submit New Field Work'}
                </h2>
                <p className="text-xs text-slate-500">
                  {isMr
                    ? 'नोंदवलेले काम थेट Admin मंजुरी क्युमध्ये दिसेल.'
                    : 'Submitted work immediately enters the Admin Pending Approvals Queue.'}
                </p>
              </div>

              <form onSubmit={handleFormSubmit} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                    {isMr ? 'कामाचा दिनांक' : 'Work Date'}
                  </label>
                  <input
                    type="date"
                    required
                    value={workDate}
                    onChange={(e) => setWorkDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-num bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                    {isMr ? 'कामाचा प्रकार' : 'Task Type'}
                  </label>
                  <select
                    value={taskType}
                    onChange={(e) => setTaskType(e.target.value as TaskType)}
                    className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                  >
                    {(Object.keys(TASK_TYPE_EN) as TaskType[]).map((t) => (
                      <option key={t} value={t}>
                        {isMr ? t : TASK_TYPE_EN[t]}
                      </option>
                    ))}
                  </select>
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

                <div>
                  <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                    {isMr ? 'ग्राहक / दुकानाचे नाव' : 'Client / Shop Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder={isMr ? 'उदा. शिवनेरी कृषी केंद्र' : 'e.g. Shivneri Agro Center'}
                    className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                    {isMr ? 'विक्री केलेल्या उत्पादनाची रक्कम (₹)' : 'Sold Product Amount (₹)'}
                  </label>
                  <input
                    type="number"
                    min={100}
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-num bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                    {isMr ? 'पुरावा टीप / संदर्भ क्र.' : 'Proof Note / Reference'}
                  </label>
                  <input
                    type="text"
                    required
                    value={proofNote}
                    onChange={(e) => setProofNote(e.target.value)}
                    placeholder={isMr ? 'उदा. पावती क्र. #PUN-412' : 'e.g. Receipt #PUN-412'}
                    className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <div className="bg-[#DCFCE7]/60 border border-[#22C55E]/35 rounded-lg px-3.5 py-2 text-xs text-[#0F294A] flex items-center gap-2">
                    <i className="fa-solid fa-percent text-[#16A34A]" />
                    <span>
                      {isMr ? (
                        <>
                          विक्री: <strong className="font-num">₹{(Number(amount) || 0).toLocaleString('en-IN')}</strong>{' '}
                          → तुमचा १०% पगार / कमिशन:{' '}
                          <strong className="font-num text-[#15803d] text-sm">
                            ₹{calculateOfficerCommission(Number(amount) || 0).toLocaleString('en-IN')}
                          </strong>
                        </>
                      ) : (
                        <>
                          Sale: <strong className="font-num">₹{(Number(amount) || 0).toLocaleString('en-IN')}</strong>{' '}
                          → Your 10% Commission:{' '}
                          <strong className="font-num text-[#15803d] text-sm">
                            ₹{calculateOfficerCommission(Number(amount) || 0).toLocaleString('en-IN')}
                          </strong>
                        </>
                      )}
                    </span>
                  </div>
                  <button
                    type="submit"
                    className="min-h-[46px] w-full sm:w-auto px-6 py-2.5 bg-[#F26A1B] hover:bg-[#d95b12] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2 shrink-0"
                  >
                    <i className="fa-solid fa-paper-plane" />
                    <span>{isMr ? 'काम मंजुरीसाठी पाठवा' : 'Submit Work for Approval'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* My Work Log Table + Mobile Card List */}
          {(activeTab === 'dashboard' || activeTab === 'worklog') && (
            <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                    {isMr ? 'माझी कामाची नोंद (My Work Log)' : 'My Work Log'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {isMr ? 'सर्व नोंदवलेल्या कामांची सद्यस्थिती' : 'Live status of all submitted work'}
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg overflow-x-auto no-scrollbar">
                  {(['All', 'Pending', 'Approved', 'Rejected'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                        statusFilter === st
                          ? 'bg-[#0F294A] text-white'
                          : 'text-slate-600 hover:text-[#0F294A]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {filteredLogs.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  {isMr ? 'या विभागात कामाची नोंद उपलब्ध नाही.' : 'No work entries found.'}
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#F6F8FB] border-b border-[#E2E8F0] text-xs text-slate-600">
                        <tr>
                          <th className="py-3 px-4 font-semibold">{isMr ? 'दिनांक / ID' : 'Date / ID'}</th>
                          <th className="py-3 px-4 font-semibold">{isMr ? 'कामाचा प्रकार व ग्राहक' : 'Task & Client'}</th>
                          <th className="py-3 px-4 font-semibold">{isMr ? 'जिल्हा व पुरावा' : 'District & Proof'}</th>
                          <th className="py-3 px-4 font-semibold text-right">
                            {isMr ? '१०% पगार / विक्री' : '10% Pay / Sale'}
                          </th>
                          <th className="py-3 px-4 font-semibold">{isMr ? 'स्थिती' : 'Status'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {filteredLogs.map((row) => {
                          const commission = getWorkCommission(row);
                          return (
                            <tr key={row.id} className="hover:bg-[#F6F8FB]/70">
                              <td className="py-3 px-4 whitespace-nowrap">
                                <p className="text-xs font-num font-semibold text-[#0F294A]">{row.id}</p>
                                <p className="text-[11px] font-num text-slate-500">{row.workDate}</p>
                              </td>
                              <td className="py-3 px-4">
                                <p className="font-semibold text-[#0F294A]">
                                  {isMr ? row.taskType : TASK_TYPE_EN[row.taskType]}
                                </p>
                                <p className="text-xs text-slate-600">{row.clientName}</p>
                                {row.rejectionReason && (
                                  <p className="text-[11px] text-[#EF4444] mt-0.5">
                                    {isMr ? 'कारण: ' : 'Reason: '}
                                    {row.rejectionReason}
                                  </p>
                                )}
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-600">
                                <p className="font-semibold text-[#0F294A]">{row.district}</p>
                                <p>{row.proofNote}</p>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <p className="font-num font-bold text-[#15803d]">
                                  +₹{commission.toLocaleString('en-IN')}
                                </p>
                                <p className="text-[11px] font-num text-slate-500">
                                  {isMr ? 'विक्री:' : 'Sale:'} ₹{row.amount.toLocaleString('en-IN')}
                                </p>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                {renderStatusBadge(row.status)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card List */}
                  <div className="md:hidden divide-y divide-[#E2E8F0]">
                    {filteredLogs.map((row) => {
                      const commission = getWorkCommission(row);
                      return (
                        <div key={row.id} className="p-4 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-[#0F294A]">
                                {isMr ? row.taskType : TASK_TYPE_EN[row.taskType]}
                              </p>
                              <p className="text-xs text-slate-500 font-num">
                                {row.id} · {row.workDate} · {row.district}
                              </p>
                            </div>
                            {renderStatusBadge(row.status)}
                          </div>
                          <div className="flex items-center justify-between text-xs pt-1">
                            <span className="text-slate-600 truncate max-w-[55%]">{row.clientName}</span>
                            <div className="text-right font-num">
                              <span className="font-bold text-sm text-[#15803d] block">
                                +₹{commission.toLocaleString('en-IN')} (10%)
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {isMr ? 'विक्री:' : 'Sale:'} ₹{row.amount.toLocaleString('en-IN')}
                              </span>
                            </div>
                          </div>
                        {row.rejectionReason && (
                          <p className="text-[11px] text-[#EF4444] bg-red-50 px-2.5 py-1.5 rounded-lg">
                            {isMr ? 'कारण: ' : 'Reason: '}
                            {row.rejectionReason}
                          </p>
                        )}
                      </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Payout History Table + Mobile List */}
          {(activeTab === 'dashboard' || activeTab === 'salary') && (
            <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-[#E2E8F0]">
                <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                  {isMr ? 'माझा पगार व सेटलमेंट इतिहास (Payout History)' : 'Salary Payout History'}
                </h2>
                <p className="text-xs text-slate-500">
                  {isMr
                    ? 'Admin ने मासिक पगार जमा करून बॅलन्स ₹० केल्याची नोंद'
                    : 'Record of settled monthly payouts and balance resets'}
                </p>
              </div>

              {officerPayouts.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  {isMr ? 'अद्याप कोणताही पगार सेटलमेंट इतिहास नाही.' : 'No payout records yet.'}
                </div>
              ) : (
                <>
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#F6F8FB] border-b border-[#E2E8F0] text-xs text-slate-600">
                        <tr>
                          <th className="py-3 px-4 font-semibold">{isMr ? 'दिनांक' : 'Settled Date'}</th>
                          <th className="py-3 px-4 font-semibold">{isMr ? 'संदर्भ क्रमांक' : 'Reference'}</th>
                          <th className="py-3 px-4 font-semibold">{isMr ? 'तपशील' : 'Note'}</th>
                          <th className="py-3 px-4 font-semibold text-right">{isMr ? 'जमा रक्कम' : 'Settled Amount'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {officerPayouts.map((pay) => (
                          <tr key={pay.id} className="hover:bg-[#F6F8FB]/70">
                            <td className="py-3 px-4 font-num text-xs text-slate-600">
                              {pay.settledDate}
                            </td>
                            <td className="py-3 px-4 font-num text-xs font-semibold text-[#1E74C5]">
                              {pay.reference}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-700">{pay.note}</td>
                            <td className="py-3 px-4 text-right font-num font-bold text-[#22C55E]">
                              ₹{pay.amount.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="md:hidden divide-y divide-[#E2E8F0]">
                    {officerPayouts.map((pay) => (
                      <div key={pay.id} className="p-4 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-num font-semibold text-[#1E74C5]">{pay.reference}</p>
                          <p className="text-xs text-slate-600 mt-0.5">{pay.note}</p>
                          <p className="text-[11px] font-num text-slate-400">{pay.settledDate}</p>
                        </div>
                        <span className="font-num font-bold text-sm text-[#22C55E]">
                          ₹{pay.amount.toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Change / Reset Password Tab */}
          {activeTab === 'security' && (
            <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-xs p-5 sm:p-6 max-w-lg">
              <h2 className="text-lg font-bold text-[#0F294A] font-khand mb-1">
                <i className="fa-solid fa-key text-[#F26A1B] mr-2" />
                {isMr ? 'माझा पासवर्ड बदला / रीसेट करा' : 'Change / Reset My Password'}
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                {isMr
                  ? `तुमचा Login ID: ${activeOfficer.loginId} · नवीन पासवर्ड किमान ६ अक्षरांचा ठेवा.`
                  : `Login ID: ${activeOfficer.loginId} · New password must be at least 6 characters.`}
              </p>

              <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                    {isMr ? 'सध्याचा पासवर्ड' : 'Current Password'}
                  </label>
                  <input
                    type="password"
                    required
                    value={currPass}
                    onChange={(e) => setCurrPass(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                    {isMr ? 'नवीन पासवर्ड' : 'New Password'}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                    {isMr ? 'नवीन पासवर्ड पुष्टी करा' : 'Confirm New Password'}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmNewPass}
                    onChange={(e) => setConfirmNewPass(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                  />
                </div>

                {passMsg && (
                  <p
                    className={`text-xs rounded-lg p-2.5 border ${
                      passMsg.ok
                        ? 'bg-[#22C55E]/10 border-[#22C55E]/30 text-[#15803d]'
                        : 'bg-red-50 border-red-200 text-[#EF4444]'
                    }`}
                  >
                    {passMsg.text}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={passBusy}
                  className="min-h-[44px] px-5 py-2.5 bg-[#0F294A] hover:bg-[#173a66] text-white text-xs sm:text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {passBusy
                    ? isMr
                      ? 'जतन होत आहे...'
                      : 'Updating...'
                    : isMr
                    ? 'पासवर्ड अपडेट करा'
                    : 'Update Password'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
