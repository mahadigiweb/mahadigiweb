import React, { useEffect, useMemo, useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import {
  AppView,
  BrandSettings,
  DigitalDemo,
  DownloadStats,
  Executive,
  HeroSlide,
  Lang,
  MAHARASHTRA_DISTRICTS_LIST,
  PayoutRecord,
  PortalService,
  PricingPackage,
  ServiceInquiry,
  TASK_TYPE_EN,
  VisitorStats,
  WorkLogEntry,
  buildNextGen3DWhatsAppShareUrl,
  buildPortalWhatsAppShareUrl,
  extractGoogleDriveFileInfo,
  formatWhatsAppHref,
  getSoftwareDownloadHref,
  getWorkCommission,
  sanitizeSoftwareUrl,
} from '../data/digiwebStore';
import { sanitizeGaMeasurementId } from '../lib/analytics';
import { auth } from '../lib/firebase';
import { AdminGoogleUser } from './SalesLoginPage';

interface AdminViewProps {
  lang: Lang;
  searchQuery: string;
  adminUser: AdminGoogleUser;
  isCloudSyncActive: boolean;
  onConnectCloudGoogle: () => Promise<{ ok: boolean; message?: string }>;
  authorizedAdminEmails: string[];
  brand: BrandSettings;
  heroSlides: HeroSlide[];
  services: PortalService[];
  packages: PricingPackage[];
  demos: DigitalDemo[];
  baseExecutiveCount: number;
  executives: Executive[];
  workLogs: WorkLogEntry[];
  payouts: PayoutRecord[];
  inquiries: ServiceInquiry[];
  visitorStats: VisitorStats;
  visitorStatsLoading: boolean;
  onRefreshVisitorStats: () => void;
  downloadStats: DownloadStats;
  downloadStatsLoading: boolean;
  onRefreshDownloadStats: () => void;
  onUpdateBrand: (brand: BrandSettings) => void;
  onSaveHeroSlides: (slides: HeroSlide[]) => void;
  onSaveServices: (services: PortalService[]) => void;
  onSavePackages: (packages: PricingPackage[]) => void;
  onSaveDemos: (demos: DigitalDemo[]) => void;
  onApproveWork: (workId: string) => void;
  onRejectWork: (workId: string, reason: string) => void;
  onSettlePayroll: (executiveId: string | 'ALL', reference: string, note: string) => void;
  onCompleteInquiry: (inquiryId: string, adminNote?: string) => void;
  onAddExecutive: (exec: {
    nameMr: string;
    nameEn: string;
    districtMr: string;
    talukaMr: string;
    phone: string;
    email: string;
    password: string;
  }) => Promise<Executive>;
  onApproveOfficerRegistration: (executiveId: string) => void;
  onRejectOfficerRegistration: (executiveId: string) => void;
  onToggleOfficerActive: (executiveId: string) => void;
  onAdminResetOfficerPassword: (executiveId: string, newPassword: string) => Promise<void>;
  onUpdateAuthorizedAdminEmails: (emails: string[]) => void;
  onResetAdminPortalPassword: (newPassword: string) => Promise<void>;
  onLogoutAdmin: () => void;
  onResetDemoData: () => void;
  onSwitchView: (view: AppView) => void;
}

type AdminNavTab =
  | 'dashboard'
  | 'inquiries'
  | 'executives'
  | 'approvals'
  | 'payroll'
  | 'reports'
  | 'branding'
  | 'services'
  | 'pricing'
  | 'demos'
  | 'settings';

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

function resizeImageFile(
  file: File,
  maxDim: number,
  mimeType: 'image/jpeg' | 'image/png' = 'image/jpeg',
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL(mimeType, quality));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

const SAMPLE_HTML_TEMPLATE = `<!DOCTYPE html>
<html lang="mr">
<head>
<meta charset="UTF-8" />
<style>
  body { font-family: system-ui, sans-serif; background: #F6F8FB; color: #0F294A; margin: 0; padding: 20px; }
  .card { max-width: 520px; margin: 0 auto; background: #fff; border: 1px solid #E2E8F0; border-radius: 12px; padding: 20px; }
  h3 { margin: 0 0 10px; color: #0F294A; }
  input { width: 100%; box-sizing: border-box; padding: 9px 12px; border: 1px solid #CBD5E1; border-radius: 8px; margin: 8px 0 12px; }
  button { background: #F26A1B; color: #fff; border: none; padding: 10px 16px; border-radius: 8px; font-weight: 700; cursor: pointer; }
  .out { margin-top: 14px; padding: 12px; background: #0F294A; color: #fff; border-radius: 8px; font-size: 14px; }
</style>
</head>
<body>
  <div class="card">
    <h3>नवीन डिजिटल सेवा लाईव्ह डेमो</h3>
    <input id="txt" value="महा Digiweb ग्राहक पोर्टल" placeholder="ग्राहक किंवा सेवेचे नाव..." />
    <button onclick="showMsg()">तपासा (Run Demo)</button>
    <div class="out" id="out">तयार आहे — वरील बटणावर क्लिक करा.</div>
  </div>
  <script>
    function showMsg() {
      var v = document.getElementById('txt').value || 'डिजिटल सेवा';
      document.getElementById('out').textContent = '✓ यशस्वीरित्या सुरू झाले: ' + v;
    }
  </script>
</body>
</html>`;

const ICON_OPTIONS = [
  { value: 'fa-solid fa-network-wired', label: 'Network Hub' },
  { value: 'fa-solid fa-globe', label: 'Web Globe' },
  { value: 'fa-solid fa-users-gear', label: 'Sales Team' },
  { value: 'fa-solid fa-school', label: 'School / Institute' },
  { value: 'fa-solid fa-layer-group', label: 'Custom Software' },
  { value: 'fa-solid fa-cart-shopping', label: 'E-Commerce' },
  { value: 'fa-solid fa-seedling', label: 'Agri Tech' },
  { value: 'fa-solid fa-file-invoice', label: 'Billing / GST' },
  { value: 'fa-solid fa-laptop-code', label: 'Digital Portal' },
  { value: 'fa-solid fa-shield-halved', label: 'Enterprise Shield' },
];

const ACCENT_OPTIONS = [
  { value: '#1E74C5', label: 'Blue' },
  { value: '#F26A1B', label: 'Saffron' },
  { value: '#22C55E', label: 'Green' },
  { value: '#0F294A', label: 'Navy' },
];

export const AdminView: React.FC<AdminViewProps> = ({
  lang,
  searchQuery,
  adminUser,
  isCloudSyncActive,
  onConnectCloudGoogle,
  authorizedAdminEmails,
  brand,
  heroSlides,
  services,
  packages,
  demos,
  baseExecutiveCount,
  executives,
  workLogs,
  payouts,
  inquiries,
  visitorStats,
  visitorStatsLoading,
  onRefreshVisitorStats,
  downloadStats,
  downloadStatsLoading,
  onRefreshDownloadStats,
  onUpdateBrand,
  onSaveHeroSlides,
  onSaveServices,
  onSavePackages,
  onSaveDemos,
  onApproveWork,
  onRejectWork,
  onSettlePayroll,
  onCompleteInquiry,
  onAddExecutive,
  onApproveOfficerRegistration,
  onRejectOfficerRegistration,
  onToggleOfficerActive,
  onAdminResetOfficerPassword,
  onUpdateAuthorizedAdminEmails,
  onResetAdminPortalPassword,
  onLogoutAdmin,
  onResetDemoData,
  onSwitchView,
}) => {
  const isMr = lang === 'mr';
  const [activeTab, setActiveTab] = useState<AdminNavTab>('dashboard');
  const [bannerText, setBannerText] = useState('');

  const showBanner = (msg: string) => {
    setBannerText(msg);
    setTimeout(() => setBannerText(''), 4500);
  };

  // --- Brand & Logo Form State ---
  const [brandDraft, setBrandDraft] = useState<BrandSettings>(brand);
  useEffect(() => {
    setBrandDraft(brand);
  }, [brand]);

  // --- Hero Slides CMS State ---
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [slideForm, setSlideForm] = useState({
    titleMr: '',
    titleEn: '',
    captionMr: '',
    captionEn: '',
    imageUrl: '',
  });

  // --- Services CMS State ---
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [serviceForm, setServiceForm] = useState({
    titleMr: '',
    titleEn: '',
    tagMr: 'डिजिटल सेवा',
    tagEn: 'Digital Service',
    descMr: '',
    descEn: '',
    softwareDownloadUrl: '',
    icon: 'fa-solid fa-globe',
    accent: '#1E74C5',
  });

  // --- Pricing CMS State ---
  const [editingPkgId, setEditingPkgId] = useState<string | null>(null);
  const [pkgForm, setPkgForm] = useState({
    nameMr: '',
    nameEn: '',
    priceMr: '₹९,९९९',
    priceEn: '₹9,999',
    descMr: '',
    descEn: '',
    featuresMrText: 'रिस्पॉन्सिव्ह डिझाईन\nमराठी व इंग्रजी सपोर्ट\n३ दिवसांत डिलिव्हरी',
    featuresEnText: 'Responsive design\nMarathi & English support\n3-day delivery',
    softwareDownloadUrl: '',
    highlight: false,
  });

  // --- HTML Demo Builder CMS State ---
  const [editingDemoId, setEditingDemoId] = useState<string | null>(null);
  const [demoForm, setDemoForm] = useState({
    titleMr: '',
    titleEn: '',
    categoryMr: 'वेब टूल',
    categoryEn: 'Web Tool',
    descMr: '',
    descEn: '',
    htmlCode: SAMPLE_HTML_TEMPLATE,
    isActive: true,
  });

  // --- Operational Modals & Forms ---
  const [rejectTarget, setRejectTarget] = useState<WorkLogEntry | null>(null);
  const [rejectReason, setRejectReason] = useState('दस्तऐवज / पावती अपूर्ण आहे.');
  const [settleModalTarget, setSettleModalTarget] = useState<Executive | 'ALL' | null>(null);
  const [settleRef, setSettleRef] = useState(`UTR-MH-${Date.now().toString().slice(-6)}`);
  const [settleNote, setSettleNote] = useState('डिसेंबर २०२६ मासिक पगार सेटलमेंट');

  const [newNameMr, setNewNameMr] = useState('');
  const [newDistrict, setNewDistrict] = useState('कोल्हापूर');
  const [newTaluka, setNewTaluka] = useState('करवीर');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('maha@2026');

  // Officer Password Reset Modal by Admin
  const [resetOfficerTarget, setResetOfficerTarget] = useState<Executive | null>(null);
  const [resetOfficerPass, setResetOfficerPass] = useState('');

  // Customer Inquiry Tab & Completion Modal
  const [inquirySubTab, setInquirySubTab] = useState<'pending' | 'history'>('pending');
  const [completeInquiryTarget, setCompleteInquiryTarget] = useState<ServiceInquiry | null>(null);
  const [completeInquiryNote, setCompleteInquiryNote] = useState('');

  // Admin Google IDs & Reset State
  const [newAdminEmailInput, setNewAdminEmailInput] = useState('');
  const [adminResetBusy, setAdminResetBusy] = useState(false);
  const [newAdminPortalPass, setNewAdminPortalPass] = useState('');
  const [confirmAdminPortalPass, setConfirmAdminPortalPass] = useState('');
  const [gaIdInput, setGaIdInput] = useState(brand.gaMeasurementId || '');
  useEffect(() => {
    setGaIdInput(brand.gaMeasurementId || '');
  }, [brand.gaMeasurementId]);

  const sortedSlides = useMemo(
    () => [...heroSlides].sort((a, b) => a.order - b.order),
    [heroSlides]
  );

  const pendingInquiries = useMemo(
    () => inquiries.filter((inq) => (inq.status || 'Pending') !== 'Completed'),
    [inquiries]
  );

  const completedInquiries = useMemo(
    () => inquiries.filter((inq) => inq.status === 'Completed'),
    [inquiries]
  );

  const filteredPendingInquiries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return pendingInquiries;
    return pendingInquiries.filter(
      (inq) =>
        inq.name.toLowerCase().includes(q) ||
        inq.phone.toLowerCase().includes(q) ||
        inq.district.toLowerCase().includes(q) ||
        inq.service.toLowerCase().includes(q)
    );
  }, [pendingInquiries, searchQuery]);

  const filteredCompletedInquiries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return completedInquiries;
    return completedInquiries.filter(
      (inq) =>
        inq.name.toLowerCase().includes(q) ||
        inq.phone.toLowerCase().includes(q) ||
        inq.district.toLowerCase().includes(q) ||
        inq.service.toLowerCase().includes(q)
    );
  }, [completedInquiries, searchQuery]);

  const pendingRegistrations = useMemo(
    () => executives.filter((ex) => ex.approvalStatus === 'Pending'),
    [executives]
  );

  const totalExecutivesCount = baseExecutiveCount + executives.filter((ex) => ex.isActive).length;
  const pendingLogs = useMemo(
    () => workLogs.filter((w) => w.status === 'Pending'),
    [workLogs]
  );
  const totalPayableSalary = useMemo(
    () => executives.reduce((sum, ex) => sum + ex.payableBalance, 0),
    [executives]
  );
  const totalSettledPayouts = useMemo(
    () => executives.reduce((sum, ex) => sum + ex.totalSettled, 0),
    [executives]
  );

  const filteredPendingLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pendingLogs.filter((w) => {
      if (!q) return true;
      const ex = executives.find((e) => e.id === w.executiveId);
      return (
        w.clientName.toLowerCase().includes(q) ||
        w.district.toLowerCase().includes(q) ||
        w.taskType.toLowerCase().includes(q) ||
        (ex?.nameMr.toLowerCase().includes(q) ?? false) ||
        (ex?.nameEn.toLowerCase().includes(q) ?? false)
      );
    });
  }, [pendingLogs, executives, searchQuery]);

  const districtStats = useMemo(() => {
    const map: Record<
      string,
      { tasks: number; approvedValue: number; approvedCommission: number; pendingValue: number }
    > = {};
    for (const w of workLogs) {
      if (!map[w.district]) {
        map[w.district] = { tasks: 0, approvedValue: 0, approvedCommission: 0, pendingValue: 0 };
      }
      map[w.district].tasks += 1;
      if (w.status === 'Approved') {
        map[w.district].approvedValue += w.amount;
        map[w.district].approvedCommission += getWorkCommission(w);
      }
      if (w.status === 'Pending') map[w.district].pendingValue += w.amount;
    }
    return Object.entries(map);
  }, [workLogs]);

  // --- Operational Handlers ---
  const handleConfirmApprove = (w: WorkLogEntry) => {
    onApproveWork(w.id);
    const ex = executives.find((e) => e.id === w.executiveId);
    const commission = getWorkCommission(w);
    showBanner(
      isMr
        ? `${ex?.nameMr || ''} यांचे काम मंजूर केले! विक्री ₹${w.amount.toLocaleString('en-IN')} चे १०% कमिशन (₹${commission.toLocaleString('en-IN')}) देय पगारात जमा झाले.`
        : `Approved ${w.id}! 10% commission (₹${commission.toLocaleString('en-IN')} on ₹${w.amount.toLocaleString('en-IN')} sale) credited to ${ex?.nameEn || 'officer'}.`
    );
  };

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    onRejectWork(rejectTarget.id, rejectReason.trim() || 'नाकारले');
    setRejectTarget(null);
    showBanner(isMr ? 'काम नाकारले गेले.' : 'Work entry rejected.');
  };

  const handleConfirmSettle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleModalTarget) return;
    const targetId = settleModalTarget === 'ALL' ? 'ALL' : settleModalTarget.id;
    onSettlePayroll(targetId, settleRef.trim(), settleNote.trim());
    setSettleModalTarget(null);
    showBanner(
      isMr
        ? 'पगार जमा केला गेला आणि निवडलेल्या ऑफिसरचा बॅलन्स ₹० वर रीसेट झाला!'
        : 'Payroll settled and payable balance reset to ₹0!'
    );
  };

  const handleCreateExec = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNameMr.trim() || !newPhone.trim() || !newEmail.trim() || newPassword.length < 6) {
      showBanner(
        isMr ? 'कृपया सर्व माहिती व किमान ६ अक्षरांचा पासवर्ड टाका.' : 'Fill all fields & password (6+ chars).'
      );
      return;
    }
    const created = await onAddExecutive({
      nameMr: newNameMr.trim(),
      nameEn: newNameMr.trim(),
      districtMr: newDistrict,
      talukaMr: newTaluka.trim() || newDistrict,
      phone: newPhone.trim(),
      email: newEmail.trim().toLowerCase(),
      password: newPassword,
    });
    setNewNameMr('');
    setNewPhone('');
    setNewEmail('');
    setNewPassword('maha@2026');
    showBanner(
      isMr
        ? `नवीन सेल्स ऑफिसर नियुक्त केले! Login ID: ${created.loginId}`
        : `New Sales Officer appointed! Login ID: ${created.loginId}`
    );
  };

  const handleConfirmOfficerPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetOfficerTarget || resetOfficerPass.length < 6) return;
    await onAdminResetOfficerPassword(resetOfficerTarget.id, resetOfficerPass);
    showBanner(
      isMr
        ? `${resetOfficerTarget.nameMr} (${resetOfficerTarget.loginId}) यांचा पासवर्ड यशस्वीरित्या रीसेट केला!`
        : `Password reset for ${resetOfficerTarget.nameEn} (${resetOfficerTarget.loginId})!`
    );
    setResetOfficerTarget(null);
    setResetOfficerPass('');
  };

  const handleSendAdminResetEmail = async () => {
    setAdminResetBusy(true);
    try {
      await sendPasswordResetEmail(auth, adminUser.email);
      showBanner(
        isMr
          ? `${adminUser.email} वर पासवर्ड रीसेट लिंक पाठवली आहे.`
          : `Password reset link sent to ${adminUser.email}.`
      );
    } catch {
      showBanner(
        isMr
          ? `Google ID (${adminUser.email}) साठी खालील Google Account Recovery लिंक वापरा.`
          : `Use Google Account Recovery link below for ${adminUser.email}.`
      );
    } finally {
      setAdminResetBusy(false);
    }
  };

  // --- Brand & Slides CMS Handlers ---
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageFile(file, 200, 'image/png', 0.9);
      const next = { ...brandDraft, logoUrl: dataUrl };
      setBrandDraft(next);
      onUpdateBrand(next);
      showBanner(isMr ? 'नवीन लोगो अपलोड आणि अपडेट झाला!' : 'Brand logo uploaded and saved!');
    } catch {
      showBanner(isMr ? 'फोटो अपलोड करण्यात अडचण आली.' : 'Could not read image file.');
    }
    e.target.value = '';
  };

  const handleSaveBrandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateBrand(brandDraft);
    showBanner(isMr ? 'ब्रँड नाव व लोगो जतन केले!' : 'Brand settings saved!');
  };

  const handleSlidePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageFile(file, 960, 'image/jpeg', 0.74);
      setSlideForm((prev) => ({ ...prev, imageUrl: dataUrl }));
      showBanner(
        isMr
          ? 'फोटो तयार आहे — आता खाली "स्लाइड जतन करा" बटण दाबा.'
          : 'Photo loaded — click Save Slide to publish.'
      );
    } catch {
      showBanner(isMr ? 'फोटो अपलोड करण्यात अडचण आली.' : 'Failed to process image.');
    }
    e.target.value = '';
  };

  const handleSaveSlideSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!slideForm.titleMr.trim()) return;
    if (editingSlideId) {
      const updated = heroSlides.map((s) =>
        s.id === editingSlideId
          ? {
              ...s,
              titleMr: slideForm.titleMr.trim(),
              titleEn: slideForm.titleEn.trim() || slideForm.titleMr.trim(),
              captionMr: slideForm.captionMr.trim(),
              captionEn: slideForm.captionEn.trim() || slideForm.captionMr.trim(),
              imageUrl: slideForm.imageUrl.trim(),
            }
          : s
      );
      onSaveHeroSlides(updated);
      showBanner(isMr ? 'प्रेझेंटेशन स्लाइड अपडेट झाली!' : 'Presentation slide updated!');
    } else {
      const maxOrder = heroSlides.reduce((m, s) => Math.max(m, s.order), 0);
      const nextSlide: HeroSlide = {
        id: `slide-${Date.now()}`,
        titleMr: slideForm.titleMr.trim(),
        titleEn: slideForm.titleEn.trim() || slideForm.titleMr.trim(),
        captionMr: slideForm.captionMr.trim(),
        captionEn: slideForm.captionEn.trim() || slideForm.captionMr.trim(),
        imageUrl: slideForm.imageUrl.trim(),
        order: maxOrder + 1,
      };
      onSaveHeroSlides([...heroSlides, nextSlide]);
      showBanner(isMr ? 'नवीन प्रेझेंटेशन स्लाइड जोडली!' : 'New slide added to Home presentation!');
    }
    setEditingSlideId(null);
    setSlideForm({ titleMr: '', titleEn: '', captionMr: '', captionEn: '', imageUrl: '' });
  };

  const handleMoveSlide = (idx: number, direction: -1 | 1) => {
    const swapIdx = idx + direction;
    if (swapIdx < 0 || swapIdx >= sortedSlides.length) return;
    const copy = sortedSlides.map((s) => ({ ...s }));
    const temp = copy[idx];
    copy[idx] = copy[swapIdx];
    copy[swapIdx] = temp;
    const reordered = copy.map((s, i) => ({ ...s, order: i + 1 }));
    onSaveHeroSlides(reordered);
  };

  const handleDeleteSlide = (id: string) => {
    if (heroSlides.length <= 1) {
      showBanner(isMr ? 'मुखपृष्ठावर किमान १ स्लाइड असणे आवश्यक आहे.' : 'Keep at least 1 slide.');
      return;
    }
    const next = heroSlides
      .filter((s) => s.id !== id)
      .sort((a, b) => a.order - b.order)
      .map((s, idx) => ({ ...s, order: idx + 1 }));
    onSaveHeroSlides(next);
    if (editingSlideId === id) {
      setEditingSlideId(null);
      setSlideForm({ titleMr: '', titleEn: '', captionMr: '', captionEn: '', imageUrl: '' });
    }
    showBanner(isMr ? 'स्लाइड काढली गेली.' : 'Slide removed.');
  };

  // --- Services CMS Handlers ---
  const handleSaveServiceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceForm.titleMr.trim()) return;
    const cleanDownloadUrl = sanitizeSoftwareUrl(serviceForm.softwareDownloadUrl);
    if (serviceForm.softwareDownloadUrl.trim() && !cleanDownloadUrl) {
      showBanner(
        isMr
          ? 'कृपया वैध Google Drive किंवा https:// सॉफ्टवेअर लिंक टाका.'
          : 'Please enter a valid https:// or Google Drive URL.'
      );
      return;
    }
    if (editingServiceId) {
      const updated = services.map((s) =>
        s.id === editingServiceId
          ? {
              ...s,
              titleMr: serviceForm.titleMr.trim(),
              titleEn: serviceForm.titleEn.trim() || serviceForm.titleMr.trim(),
              tagMr: serviceForm.tagMr.trim() || 'डिजिटल सेवा',
              tagEn: serviceForm.tagEn.trim() || 'Digital Service',
              descMr: serviceForm.descMr.trim(),
              descEn: serviceForm.descEn.trim() || serviceForm.descMr.trim(),
              softwareDownloadUrl: cleanDownloadUrl,
              icon: serviceForm.icon,
              accent: serviceForm.accent,
            }
          : s
      );
      onSaveServices(updated);
      showBanner(isMr ? 'सेवा माहिती व सॉफ्टवेअर लिंक अपडेट केली!' : 'Service updated!');
    } else {
      const newSvc: PortalService = {
        id: `svc-${Date.now()}`,
        titleMr: serviceForm.titleMr.trim(),
        titleEn: serviceForm.titleEn.trim() || serviceForm.titleMr.trim(),
        tagMr: serviceForm.tagMr.trim() || 'डिजिटल सेवा',
        tagEn: serviceForm.tagEn.trim() || 'Digital Service',
        descMr: serviceForm.descMr.trim(),
        descEn: serviceForm.descEn.trim() || serviceForm.descMr.trim(),
        softwareDownloadUrl: cleanDownloadUrl,
        icon: serviceForm.icon,
        accent: serviceForm.accent,
      };
      onSaveServices([...services, newSvc]);
      showBanner(isMr ? 'नवीन सेवा यशस्वीरित्या जोडली!' : 'New service added!');
    }
    setEditingServiceId(null);
    setServiceForm({
      titleMr: '',
      titleEn: '',
      tagMr: 'डिजिटल सेवा',
      tagEn: 'Digital Service',
      descMr: '',
      descEn: '',
      softwareDownloadUrl: '',
      icon: 'fa-solid fa-globe',
      accent: '#1E74C5',
    });
  };

  const handleDeleteService = (id: string) => {
    onSaveServices(services.filter((s) => s.id !== id));
    if (editingServiceId === id) setEditingServiceId(null);
    showBanner(isMr ? 'सेवा हटवली गेली.' : 'Service deleted.');
  };

  // --- Pricing CMS Handlers ---
  const handleSavePackageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgForm.nameMr.trim() || !pkgForm.priceMr.trim()) return;
    const cleanDownloadUrl = sanitizeSoftwareUrl(pkgForm.softwareDownloadUrl);
    if (pkgForm.softwareDownloadUrl.trim() && !cleanDownloadUrl) {
      showBanner(
        isMr
          ? 'कृपया वैध Google Drive किंवा https:// सॉफ्टवेअर लिंक टाका.'
          : 'Please enter a valid https:// or Google Drive URL.'
      );
      return;
    }
    const featuresMr = pkgForm.featuresMrText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const featuresEn = pkgForm.featuresEnText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (editingPkgId) {
      const updated = packages.map((p) =>
        p.id === editingPkgId
          ? {
              ...p,
              nameMr: pkgForm.nameMr.trim(),
              nameEn: pkgForm.nameEn.trim() || pkgForm.nameMr.trim(),
              priceMr: pkgForm.priceMr.trim(),
              priceEn: pkgForm.priceEn.trim() || pkgForm.priceMr.trim(),
              descMr: pkgForm.descMr.trim(),
              descEn: pkgForm.descEn.trim() || pkgForm.descMr.trim(),
              featuresMr: featuresMr.length ? featuresMr : ['कस्टमाइज्ड सेवा'],
              featuresEn: featuresEn.length ? featuresEn : featuresMr,
              softwareDownloadUrl: cleanDownloadUrl,
              highlight: pkgForm.highlight,
            }
          : p
      );
      onSavePackages(updated);
      showBanner(isMr ? 'व्यवसाय पॅकेज अपडेट झाले!' : 'Pricing package updated!');
    } else {
      const newPkg: PricingPackage = {
        id: `pkg-${Date.now()}`,
        nameMr: pkgForm.nameMr.trim(),
        nameEn: pkgForm.nameEn.trim() || pkgForm.nameMr.trim(),
        priceMr: pkgForm.priceMr.trim(),
        priceEn: pkgForm.priceEn.trim() || pkgForm.priceMr.trim(),
        descMr: pkgForm.descMr.trim(),
        descEn: pkgForm.descEn.trim() || pkgForm.descMr.trim(),
        featuresMr: featuresMr.length ? featuresMr : ['कस्टमाइज्ड सेवा'],
        featuresEn: featuresEn.length ? featuresEn : featuresMr,
        softwareDownloadUrl: cleanDownloadUrl,
        highlight: pkgForm.highlight,
      };
      onSavePackages([...packages, newPkg]);
      showBanner(isMr ? 'नवीन पॅकेज जोडले गेले!' : 'New pricing package added!');
    }
    setEditingPkgId(null);
    setPkgForm({
      nameMr: '',
      nameEn: '',
      priceMr: '₹९,९९९',
      priceEn: '₹9,999',
      descMr: '',
      descEn: '',
      featuresMrText: 'रिस्पॉन्सिव्ह डिझाईन\nमराठी व इंग्रजी सपोर्ट\n३ दिवसांत डिलिव्हरी',
      featuresEnText: 'Responsive design\nMarathi & English support\n3-day delivery',
      softwareDownloadUrl: '',
      highlight: false,
    });
  };

  const handleDeletePackage = (id: string) => {
    onSavePackages(packages.filter((p) => p.id !== id));
    if (editingPkgId === id) setEditingPkgId(null);
    showBanner(isMr ? 'पॅकेज काढून टाकले.' : 'Package deleted.');
  };

  // --- HTML Demo Builder CMS Handlers ---
  const handleSaveDemoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!demoForm.titleMr.trim() || !demoForm.htmlCode.trim()) return;
    if (editingDemoId) {
      const updated = demos.map((d) =>
        d.id === editingDemoId
          ? {
              ...d,
              titleMr: demoForm.titleMr.trim(),
              titleEn: demoForm.titleEn.trim() || demoForm.titleMr.trim(),
              categoryMr: demoForm.categoryMr.trim() || 'वेब टूल',
              categoryEn: demoForm.categoryEn.trim() || 'Web Tool',
              descMr: demoForm.descMr.trim(),
              descEn: demoForm.descEn.trim() || demoForm.descMr.trim(),
              htmlCode: demoForm.htmlCode,
              isActive: demoForm.isActive,
            }
          : d
      );
      onSaveDemos(updated);
      showBanner(isMr ? 'HTML डेमो अपडेट केला!' : 'HTML Demo updated!');
    } else {
      const newDemo: DigitalDemo = {
        id: `demo-${Date.now()}`,
        titleMr: demoForm.titleMr.trim(),
        titleEn: demoForm.titleEn.trim() || demoForm.titleMr.trim(),
        categoryMr: demoForm.categoryMr.trim() || 'वेब टूल',
        categoryEn: demoForm.categoryEn.trim() || 'Web Tool',
        descMr: demoForm.descMr.trim(),
        descEn: demoForm.descEn.trim() || demoForm.descMr.trim(),
        htmlCode: demoForm.htmlCode,
        isActive: demoForm.isActive,
      };
      onSaveDemos([newDemo, ...demos]);
      showBanner(isMr ? 'नवीन HTML डेमो पोर्टफोलिओ पेजवर जोडला!' : 'New HTML demo published!');
    }
    setEditingDemoId(null);
    setDemoForm({
      titleMr: '',
      titleEn: '',
      categoryMr: 'वेब टूल',
      categoryEn: 'Web Tool',
      descMr: '',
      descEn: '',
      htmlCode: SAMPLE_HTML_TEMPLATE,
      isActive: true,
    });
  };

  const handleToggleDemoActive = (id: string) => {
    onSaveDemos(demos.map((d) => (d.id === id ? { ...d, isActive: !d.isActive } : d)));
  };

  const handleDeleteDemo = (id: string) => {
    onSaveDemos(demos.filter((d) => d.id !== id));
    if (editingDemoId === id) setEditingDemoId(null);
    showBanner(isMr ? 'HTML डेमो काढला गेला.' : 'HTML Demo removed.');
  };

  const salesSidebarItems: { id: AdminNavTab; icon: string; mr: string; en: string; badge?: number }[] = [
    { id: 'dashboard', icon: 'fa-solid fa-table-columns', mr: 'डॅशबोर्ड', en: 'Dashboard' },
    {
      id: 'inquiries',
      icon: 'fa-solid fa-headset',
      mr: 'ग्राहक चौकशी व हिस्टरी',
      en: 'Inquiries & History',
      badge: pendingInquiries.length || undefined,
    },
    {
      id: 'executives',
      icon: 'fa-solid fa-users',
      mr: 'सेल्स एक्झिक्युटिव्ह',
      en: 'Executives',
      badge: pendingRegistrations.length || undefined,
    },
    {
      id: 'approvals',
      icon: 'fa-solid fa-clipboard-check',
      mr: 'काम मंजुरी',
      en: 'Work Approvals',
      badge: pendingLogs.length || undefined,
    },
    {
      id: 'payroll',
      icon: 'fa-solid fa-money-check-dollar',
      mr: 'मासिक पगार व सेटलमेंट',
      en: 'Monthly Payroll & Reset',
    },
    { id: 'reports', icon: 'fa-solid fa-chart-column', mr: 'जिल्हावार अहवाल', en: 'District Reports' },
  ];

  const cmsSidebarItems: { id: AdminNavTab; icon: string; mr: string; en: string; badge?: number }[] = [
    { id: 'branding', icon: 'fa-solid fa-palette', mr: 'लोगो व प्रेझेंटेशन', en: 'Logo & Slides' },
    { id: 'services', icon: 'fa-solid fa-briefcase', mr: 'सेवा व्यवस्थापन', en: 'Services CMS' },
    { id: 'pricing', icon: 'fa-solid fa-tags', mr: 'पॅकेजेस व्यवस्थापन', en: 'Pricing CMS' },
    { id: 'demos', icon: 'fa-solid fa-code', mr: 'HTML डेमो बिल्डर', en: 'HTML Demos' },
    { id: 'settings', icon: 'fa-solid fa-gear', mr: 'सेटिंग्ज', en: 'Settings' },
  ];

  const allTabs: { id: AdminNavTab; icon: string; mr: string; en: string; badge?: number }[] = [
    ...salesSidebarItems,
    ...cmsSidebarItems,
  ];

  const settlePreviewAmount =
    settleModalTarget === 'ALL'
      ? totalPayableSalary
      : settleModalTarget
      ? settleModalTarget.payableBalance
      : 0;

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-6">
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        {/* Mobile Horizontal Tab Bar (< lg) */}
        <div className="w-full lg:hidden bg-white border border-[#E2E8F0] rounded-xl p-2 shadow-xs">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {allTabs.map((item) => {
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
                  {item.badge !== undefined && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#F26A1B] text-white text-[10px] font-num font-bold">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Left Sidebar matching Reference Screenshot (White Sidebar + Soft Blue Active Highlight) */}
        <aside className="hidden lg:block w-64 shrink-0 bg-white border border-[#E2E8F0] rounded-xl shadow-xs p-3 sticky top-20">
          <div className="space-y-1">
            {salesSidebarItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#EBF4FF] text-[#1E74C5] border border-[#1E74C5]/20'
                      : 'text-slate-600 hover:bg-[#F6F8FB] hover:text-[#0F294A] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 text-left">
                    <i className={`${item.icon} w-4 text-center`} />
                    <span>{isMr ? item.mr : item.en}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span className="w-5 h-5 rounded-full bg-[#F26A1B] text-white text-[11px] font-num font-bold flex items-center justify-center shrink-0">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="my-3 pt-3 border-t border-[#E2E8F0]">
            <p className="px-3 mb-1.5 text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
              {isMr ? 'वेबसाईट CMS व्यवस्थापन' : 'Website CMS'}
            </p>
            <div className="space-y-1">
              {cmsSidebarItems.map((item) => {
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
          </div>

          <div className="border-t border-[#E2E8F0] pt-3 mt-1 space-y-1">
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
              onClick={onLogoutAdmin}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-semibold rounded-lg text-[#EF4444] hover:bg-red-50 cursor-pointer"
            >
              <i className="fa-solid fa-right-from-bracket w-4 text-center" />
              <span>{isMr ? 'Admin लॉगआउट' : 'Admin Logout'}</span>
            </button>
          </div>
        </aside>

        {/* Main Admin Workspace */}
        <div className="flex-1 w-full min-w-0 space-y-5">
          {/* Page Title Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#0F294A] font-khand leading-tight">
                {isMr ? 'Dashboard' : 'Admin Dashboard'}
              </h1>
              <p className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                <span>
                  {isMr
                    ? 'सेल्स टीम नोंदणी मंजुरी, काम तपासणी, पगार ₹० सेटलमेंट व CMS'
                    : 'Officer approvals, work reviews, payroll ₹0 reset & CMS'}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EBF4FF] text-[#1E74C5] font-en font-semibold text-[11px]">
                  <i className="fa-brands fa-google text-[10px]" />
                  {adminUser.email}
                </span>
                {isCloudSyncActive ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#22C55E]/15 text-[#15803d] font-semibold text-[11px]">
                    <i className="fa-solid fa-cloud-check text-[10px]" />
                    {isMr ? 'Cloud Sync Active' : 'Cloud Sync Active'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#b45309] font-semibold text-[11px]">
                    <i className="fa-solid fa-triangle-exclamation text-[10px]" />
                    {isMr ? 'Local Mode (Google Sync आवश्यक)' : 'Local Mode (Google Sign-In needed for Cloud Save)'}
                  </span>
                )}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {pendingInquiries.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setInquirySubTab('pending');
                    setActiveTab('inquiries');
                  }}
                  className="min-h-[38px] px-3 py-1.5 bg-[#EBF4FF] hover:bg-sky-100 border border-[#1E74C5]/35 text-[#1E74C5] text-xs font-semibold rounded-lg cursor-pointer"
                >
                  <i className="fa-solid fa-headset mr-1.5" />
                  {isMr
                    ? `${pendingInquiries.length} नवीन ग्राहक चौकशी`
                    : `${pendingInquiries.length} New Inquiries`}
                </button>
              )}
              {pendingRegistrations.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('executives')}
                  className="min-h-[38px] px-3 py-1.5 bg-[#FFF5EE] hover:bg-orange-100 border border-[#F26A1B]/35 text-[#F26A1B] text-xs font-semibold rounded-lg cursor-pointer"
                >
                  <i className="fa-solid fa-user-clock mr-1.5" />
                  {isMr
                    ? `${pendingRegistrations.length} नवीन नोंदणी मंजुरी बाकी`
                    : `${pendingRegistrations.length} Pending Officers`}
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveTab('branding')}
                className="min-h-[38px] px-3 py-1.5 bg-white hover:bg-[#F6F8FB] border border-[#E2E8F0] text-[#0F294A] text-xs font-semibold rounded-lg cursor-pointer"
              >
                <i className="fa-solid fa-palette text-[#F26A1B] mr-1.5" />
                {isMr ? 'लोगो व स्लाइड्स बदला' : 'Edit Logo & Slides'}
              </button>
              <button
                type="button"
                onClick={() => onSwitchView('officer')}
                className="min-h-[38px] px-3.5 py-1.5 bg-[#1E74C5] hover:bg-[#175ea3] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <i className="fa-solid fa-user-tie mr-1.5" />
                {isMr ? 'ऑफिसर व्ह्यू' : 'Officer View'}
              </button>
            </div>
          </div>

          {!isCloudSyncActive && (
            <div className="bg-[#FEF3C7] border border-[#F59E0B]/40 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-[#92400e] space-y-1">
                <p className="font-bold">
                  <i className="fa-solid fa-cloud-arrow-up mr-1.5" />
                  {isMr
                    ? 'सर्व डिव्हाइसवर डेटा सेव्ह करण्यासाठी Google ID ने Admin सत्र सत्यापित करा'
                    : 'Verify Google Admin session to sync changes across all devices'}
                </p>
                <p>
                  {isMr
                    ? `जर हा डोमेन (${window.location.hostname}) नवीन असेल तर Firebase Console → Authentication → Settings → Authorized domains मध्ये जोडून खालील बटण दाबा.`
                    : `If using a custom/Vercel domain (${window.location.hostname}), add it in Firebase Console → Authentication → Settings → Authorized domains, then click Connect Google Sync.`}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await onConnectCloudGoogle();
                  if (res.message) showBanner(res.message);
                }}
                className="min-h-[38px] px-4 py-2 bg-[#0F294A] hover:bg-[#173a66] text-white text-xs font-semibold rounded-lg shrink-0 cursor-pointer"
              >
                <i className="fa-brands fa-google text-[#F26A1B] mr-1.5" />
                {isMr ? 'Google Cloud Sync सुरू करा' : 'Connect Google Sync'}
              </button>
            </div>
          )}

          {/* Top 4 KPI Cards matching Reference Screenshot */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[#EBF4FF] text-[#1E74C5] flex items-center justify-center text-xs shrink-0">
                    <i className="fa-solid fa-users" />
                  </span>
                  <span className="text-xs font-semibold text-slate-700 leading-snug">
                    {isMr ? 'एकूण सेल्स एक्झिक्युटिव्ह' : 'Total Executives'}
                  </span>
                </div>
                <i className="fa-solid fa-arrow-trend-up text-[#22C55E] text-xs shrink-0" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-[#0F294A] font-num">
                {isMr ? toMarathiDigits(totalExecutivesCount) : totalExecutivesCount}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {isMr ? 'संपूर्ण ३६ जिल्ह्यांत सक्रिय' : 'Active across 36 districts'}
              </p>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[#FEF3C7] text-[#D97706] flex items-center justify-center text-xs shrink-0">
                    <i className="fa-solid fa-clock" />
                  </span>
                  <span className="text-xs font-semibold text-slate-700 leading-snug">
                    {isMr ? 'मंजुरी प्रलंबित कामे' : 'Pending Approvals'}
                  </span>
                </div>
                <i className="fa-solid fa-triangle-exclamation text-[#F59E0B] text-xs shrink-0" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-[#F26A1B] font-num">
                {isMr ? `${toMarathiDigits(pendingLogs.length)} प्रलंबित` : pendingLogs.length}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {isMr ? 'तपासणी व मंजुरी प्रतीक्षेत' : 'Needs review action'}
              </p>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[#EBF4FF] text-[#1E74C5] flex items-center justify-center text-xs shrink-0">
                    <i className="fa-solid fa-wallet" />
                  </span>
                  <span className="text-xs font-semibold text-slate-700 leading-snug">
                    {isMr ? 'देय एकूण पगार' : 'Total Payable Salary'}
                  </span>
                </div>
                <i className="fa-solid fa-arrow-trend-up text-[#22C55E] text-xs shrink-0" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-[#0F294A] font-num">
                ₹{totalPayableSalary.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {isMr ? 'या महिन्याचा जमा पगार' : 'Approved unpaid balance'}
              </p>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center text-xs shrink-0">
                    <i className="fa-solid fa-money-bill-wave" />
                  </span>
                  <span className="text-xs font-semibold text-slate-700 leading-snug">
                    {isMr ? 'एकूण सेटल पेमेंट' : 'Total Settled Payouts'}
                  </span>
                </div>
                <i className="fa-solid fa-circle-check text-[#22C55E] text-sm shrink-0" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-[#0F294A] font-num">
                ₹{totalSettledPayouts.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {isMr ? 'आतापर्यंत अदा पगार' : 'Cumulative paid salaries'}
              </p>
            </div>
          </div>

          {bannerText && (
            <div className="bg-[#22C55E]/10 border border-[#22C55E]/30 rounded-xl px-4 py-3 text-sm font-medium text-[#15803d] flex items-center justify-between gap-3">
              <span>
                <i className="fa-solid fa-circle-check mr-2" />
                {bannerText}
              </span>
              <button type="button" onClick={() => setBannerText('')} className="cursor-pointer shrink-0">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
          )}

          {/* DASHBOARD TAB (Matches Reference Image 1 Layout + Mobile Card Adaptation) */}
          {activeTab === 'dashboard' && (
            <div className="grid xl:grid-cols-12 gap-5 items-start">
              {/* Left Wide Card: Pending Approvals Queue */}
              <div className="xl:col-span-7 bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                      {isMr ? 'प्रलंबित कामे मंजुरी क्यु (Pending Approvals Queue)' : 'Pending Approvals Queue'}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {isMr
                        ? 'मंजूर केल्यास विक्री रकमेच्या १०% कमिशन ऑफिसरच्या देय पगारात जमा होते.'
                        : 'Approving credits 10% of the product sale amount to the officer payable balance.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('approvals')}
                      className="px-2.5 py-1.5 bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg text-xs font-semibold text-[#0F294A] hover:bg-slate-200 cursor-pointer"
                    >
                      <i className="fa-regular fa-calendar-check mr-1 text-[#1E74C5]" />
                      {isMr ? 'सर्व यादी' : 'Full Log'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('executives')}
                      className="px-2.5 py-1.5 bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg text-xs font-semibold text-[#0F294A] hover:bg-slate-200 cursor-pointer"
                    >
                      + {isMr ? 'ऑफिसर जोडा' : 'Add Officer'}
                    </button>
                  </div>
                </div>

                {filteredPendingLogs.length === 0 ? (
                  <div className="p-10 text-center">
                    <i className="fa-solid fa-check-double text-3xl text-[#22C55E] mb-2" />
                    <p className="text-sm font-semibold text-[#0F294A]">
                      {isMr ? 'सर्व प्रलंबित कामे पूर्ण झाली आहेत!' : 'All pending tasks are cleared!'}
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead className="bg-[#F6F8FB] border-b border-[#E2E8F0] text-xs text-slate-600">
                          <tr>
                            <th className="py-3 px-4 font-semibold">
                              {isMr ? 'एक्झिक्युटिव्ह' : 'Executive'}
                            </th>
                            <th className="py-3 px-3 font-semibold">{isMr ? 'जिल्हा' : 'District'}</th>
                            <th className="py-3 px-3 font-semibold">{isMr ? 'कामाचा प्रकार' : 'Task Type'}</th>
                            <th className="py-3 px-3 font-semibold text-right">
                              {isMr ? '१०% देय / विक्री' : '10% Credit / Sale'}
                            </th>
                            <th className="py-3 px-3 font-semibold">{isMr ? 'पुरावा' : 'Proof'}</th>
                            <th className="py-3 px-4 font-semibold text-right">
                              {isMr ? 'कृती' : 'Action'}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0]">
                          {filteredPendingLogs.map((w) => {
                            const exec = executives.find((e) => e.id === w.executiveId);
                            const commission = getWorkCommission(w);
                            return (
                              <tr key={w.id} className="hover:bg-[#F6F8FB]/70">
                                <td className="py-3.5 px-4">
                                  <p className="font-semibold text-[#0F294A]">
                                    {isMr ? exec?.nameMr : exec?.nameEn}
                                  </p>
                                  <p className="text-[11px] font-num text-slate-500">
                                    #{exec?.code || w.id}
                                  </p>
                                </td>
                                <td className="py-3.5 px-3 text-slate-700 font-medium">
                                  {w.district}
                                </td>
                                <td className="py-3.5 px-3">
                                  <p className="font-semibold text-[#0F294A]">
                                    {isMr ? w.taskType : TASK_TYPE_EN[w.taskType]}
                                  </p>
                                  <p className="text-[11px] text-slate-500 line-clamp-1">
                                    {w.clientName}
                                  </p>
                                </td>
                                <td className="py-3.5 px-3 text-right whitespace-nowrap">
                                  <p className="font-num font-bold text-[#15803d]">
                                    ₹{commission.toLocaleString('en-IN')}
                                  </p>
                                  <p className="text-[11px] font-num text-slate-500">
                                    {isMr ? 'विक्री:' : 'Sale:'} ₹{w.amount.toLocaleString('en-IN')}
                                  </p>
                                </td>
                                <td className="py-3.5 px-3">
                                  <span className="inline-flex items-center gap-1 text-xs text-slate-700">
                                    <span>{isMr ? 'फोटो/बिल' : 'Doc'}</span>
                                    <i className="fa-solid fa-circle-check text-[#22C55E]" />
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                  <div className="inline-flex flex-col gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleConfirmApprove(w)}
                                      className="px-3 py-1 bg-[#22C55E] hover:bg-[#16a34a] text-white text-[11px] font-semibold rounded-md transition-colors cursor-pointer"
                                    >
                                      {isMr ? 'मंजूर करा (Approve)' : 'Approve'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRejectTarget(w);
                                        setRejectReason('दस्तऐवज / पावती अपूर्ण आहे.');
                                      }}
                                      className="px-3 py-1 bg-[#EF4444] hover:bg-[#dc2626] text-white text-[11px] font-semibold rounded-md transition-colors cursor-pointer"
                                    >
                                      {isMr ? 'नाकारा (Reject)' : 'Reject'}
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Clean Card Stack */}
                    <div className="md:hidden divide-y divide-[#E2E8F0]">
                      {filteredPendingLogs.map((w) => {
                        const exec = executives.find((e) => e.id === w.executiveId);
                        const commission = getWorkCommission(w);
                        return (
                          <div key={w.id} className="p-4 space-y-3">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="font-bold text-sm text-[#0F294A]">
                                  {isMr ? exec?.nameMr : exec?.nameEn}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {w.district} · <span className="font-num">{w.workDate}</span>
                                </p>
                              </div>
                              <div className="text-right font-num">
                                <span className="text-base font-bold text-[#15803d] block">
                                  +₹{commission.toLocaleString('en-IN')} (10%)
                                </span>
                                <span className="text-[11px] text-slate-500">
                                  {isMr ? 'विक्री:' : 'Sale:'} ₹{w.amount.toLocaleString('en-IN')}
                                </span>
                              </div>
                            </div>

                            <div className="bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg p-2.5 text-xs">
                              <p className="font-semibold text-[#0F294A]">
                                {isMr ? w.taskType : TASK_TYPE_EN[w.taskType]}
                              </p>
                              <p className="text-slate-600 mt-0.5">{w.clientName}</p>
                              <p className="text-[#1E74C5] font-medium mt-1">
                                <i className="fa-solid fa-paperclip mr-1" />
                                {w.proofNote}
                              </p>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => handleConfirmApprove(w)}
                                className="min-h-[44px] bg-[#22C55E] hover:bg-[#16a34a] text-white text-xs font-semibold rounded-lg cursor-pointer"
                              >
                                <i className="fa-solid fa-check mr-1" />
                                {isMr ? 'मंजूर करा' : 'Approve'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectTarget(w);
                                  setRejectReason('दस्तऐवज / पावती अपूर्ण आहे.');
                                }}
                                className="min-h-[44px] bg-[#EF4444] hover:bg-[#dc2626] text-white text-xs font-semibold rounded-lg cursor-pointer"
                              >
                                <i className="fa-solid fa-xmark mr-1" />
                                {isMr ? 'नाकारा' : 'Reject'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              {/* Right Card: Monthly Payroll Settlement & Reset to ₹0 (Matching Reference Image 1) */}
              <div className="xl:col-span-5 bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-[#E2E8F0]">
                  <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                    {isMr
                      ? 'मासिक पगार सेटलमेंट व खाते ₹० रीसेट'
                      : 'Monthly Payroll Settlement & Reset to ₹0'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isMr ? '(Monthly Payroll Settlement & Reset to ₹0)' : 'Settle officer wallet balances'}
                  </p>
                </div>

                <div className="p-4 sm:p-5 space-y-4">
                  {/* Amber Highlight Banner matching Reference Screenshot */}
                  <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-3.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-[#0F294A]">
                        {isMr ? 'मासिक पगार वाटप व बॅलन्स रीसेट' : 'Monthly Salary Payout & Balance Reset'}
                      </p>
                      <p className="text-[11px] text-slate-600">
                        (Monthly Salary Payout &amp; Balance Reset)
                      </p>
                    </div>
                    <div className="w-10 h-10 rounded-lg bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
                      <i className="fa-solid fa-building-columns text-base" />
                    </div>
                  </div>

                  {/* Executive Balances Table */}
                  <div className="border border-[#E2E8F0] rounded-xl overflow-hidden">
                    <div className="px-3.5 py-2.5 bg-[#F6F8FB] border-b border-[#E2E8F0] flex items-center justify-between text-xs font-semibold text-slate-600">
                      <span>{isMr ? 'एक्झिक्युटिव्ह' : 'Executive'}</span>
                      <span>{isMr ? 'चालू देय पगार (Current Balance)' : 'Current Balance'}</span>
                    </div>
                    <div className="divide-y divide-[#E2E8F0]">
                      {executives.map((ex) => (
                        <div
                          key={ex.id}
                          className="px-3.5 py-3 flex items-center justify-between gap-3 hover:bg-[#F6F8FB]/60"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-[#0F294A] truncate">
                              {isMr ? `${ex.nameMr} (${ex.districtMr})` : `${ex.nameEn} (${ex.districtEn})`}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-sm sm:text-base font-bold font-num text-[#0F294A]">
                              ₹{ex.payableBalance.toLocaleString('en-IN')}
                            </span>
                            <button
                              type="button"
                              disabled={ex.payableBalance <= 0}
                              onClick={() => {
                                setSettleModalTarget(ex);
                                setSettleRef(`UTR-MH-${Date.now().toString().slice(-6)}`);
                              }}
                              className="px-2.5 py-1 bg-[#F6F8FB] hover:bg-[#0F294A] hover:text-white border border-[#E2E8F0] text-[#0F294A] text-[11px] font-semibold rounded-md disabled:opacity-35 cursor-pointer"
                            >
                              ₹0
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Prominent Teal/Blue CTA matching Reference Screenshot */}
                  <button
                    type="button"
                    disabled={totalPayableSalary <= 0}
                    onClick={() => {
                      setSettleModalTarget('ALL');
                      setSettleRef(`UTR-BATCH-${Date.now().toString().slice(-5)}`);
                    }}
                    className="w-full min-h-[48px] py-3 px-4 bg-[#16749F] hover:bg-[#115c7e] text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors disabled:opacity-40 cursor-pointer"
                  >
                    {isMr
                      ? `पगार जमा करा आणि बॅलन्स ₹० करा (₹${totalPayableSalary.toLocaleString('en-IN')})`
                      : `Settle Payout & Reset Balance to ₹0 (₹${totalPayableSalary.toLocaleString('en-IN')})`}
                  </button>

                  <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg px-3 py-2 text-[11px] text-[#1E40AF] flex items-center gap-2">
                    <i className="fa-solid fa-circle-info shrink-0" />
                    <span>
                      {isMr
                        ? 'टीप: पेमेंट बँक/UPI द्वारे होईल व चालू शिल्लक ₹० केली जाईल.'
                        : 'Note: Payout transfers via Bank/UPI and resets wallet balance to ₹0.'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Full-width Live Customer Inquiries Card right on Dashboard */}
              <div className="xl:col-span-12 bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                        {isMr
                          ? `ग्राहक चौकशी विभाग (${pendingInquiries.length} प्रलंबित)`
                          : `Customer Inquiries (${pendingInquiries.length} Pending)`}
                      </h2>
                      {pendingInquiries.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-[#F26A1B] text-white text-[11px] font-num font-bold">
                          {pendingInquiries.length}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {isMr
                        ? 'कस्टमरने पोर्टलवरून पाठवलेल्या नवीन चौकशी येथे दिसतात. पूर्ण झाल्यावर त्या चौकशी हिस्टरीमध्ये जातात.'
                        : 'New customer inquiries appear live here. Completed inquiries move automatically to Inquiry History.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setInquirySubTab('pending');
                        setActiveTab('inquiries');
                      }}
                      className="px-3 py-1.5 bg-[#F6F8FB] border border-[#E2E8F0] hover:bg-slate-200 rounded-lg text-xs font-semibold text-[#0F294A] cursor-pointer"
                    >
                      <i className="fa-solid fa-headset mr-1.5 text-[#1E74C5]" />
                      {isMr ? 'सर्व चौकशी' : 'All Inquiries'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInquirySubTab('history');
                        setActiveTab('inquiries');
                      }}
                      className="px-3 py-1.5 bg-[#DCFCE7] hover:bg-green-200 border border-green-300 rounded-lg text-xs font-semibold text-[#15803d] cursor-pointer"
                    >
                      <i className="fa-solid fa-clock-rotate-left mr-1.5" />
                      {isMr
                        ? `चौकशी हिस्टरी (${completedInquiries.length})`
                        : `History (${completedInquiries.length})`}
                    </button>
                  </div>
                </div>

                {filteredPendingInquiries.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    <i className="fa-solid fa-inbox text-2xl text-slate-500 mb-2 block" />
                    {isMr
                      ? 'सध्या कोणतीही प्रलंबित ग्राहक चौकशी नाही.'
                      : 'No pending customer inquiries right now.'}
                  </div>
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {filteredPendingInquiries.slice(0, 6).map((inq) => {
                      const waUrl = formatWhatsAppHref(inq.phone);
                      return (
                        <div
                          key={inq.id}
                          className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-[#F6F8FB]/70"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm text-[#0F294A]">{inq.name}</span>
                              <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#b45309] text-[10px] font-bold">
                                {isMr ? 'नवीन चौकशी' : 'Pending'}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-[#EBF4FF] text-[#1E74C5] text-[11px] font-semibold">
                                {inq.district}
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-[#F26A1B]">{inq.service}</p>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                              <a
                                href={`tel:${inq.phone}`}
                                className="font-num font-semibold text-[#0F294A] hover:text-[#1E74C5] inline-flex items-center gap-1"
                              >
                                <i className="fa-solid fa-phone text-[10px]" />
                                {inq.phone}
                              </a>
                              {waUrl && (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[#15803d] font-semibold hover:underline inline-flex items-center gap-1"
                                >
                                  <i className="fa-brands fa-whatsapp" />
                                  WhatsApp
                                </a>
                              )}
                              <span className="text-[11px] font-num text-slate-500">
                                {new Date(inq.createdAt).toLocaleString(isMr ? 'mr-IN' : 'en-IN')}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setCompleteInquiryTarget(inq);
                                setCompleteInquiryNote('');
                              }}
                              className="min-h-[38px] px-4 py-2 bg-[#22C55E] hover:bg-[#16a34a] text-white text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5"
                            >
                              <i className="fa-solid fa-circle-check" />
                              <span>{isMr ? 'चौकशी पूर्ण केली' : 'Mark Completed'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Full-width Website Visitor Analytics Card on Dashboard */}
              <div className="xl:col-span-12 bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                        {isMr
                          ? 'वेबसाईट व्हिजिटर्स व ट्रॅफिक विश्लेषण (Website Visitors)'
                          : 'Website Visitors & Traffic Analytics'}
                      </h2>
                      <span className="px-2 py-0.5 rounded-full bg-[#EBF4FF] text-[#1E74C5] text-[11px] font-num font-bold">
                        {isMr
                          ? `${toMarathiDigits(visitorStats.totalVisits)} भेटी`
                          : `${visitorStats.totalVisits} Visits`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {isMr
                        ? 'वेबसाईटवर किती जणांनी भेट दिली, आजचे व्हिजिटर्स आणि मोबाईल/डेस्कटॉप वापरकर्त्यांची थेट आकडेवारी.'
                        : 'Live count of total visits, unique visitors, today visits, and device breakdown.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onRefreshVisitorStats}
                    disabled={visitorStatsLoading || !isCloudSyncActive}
                    className="min-h-[36px] px-3 py-1.5 bg-[#F6F8FB] hover:bg-slate-200 border border-[#E2E8F0] rounded-lg text-xs font-semibold text-[#0F294A] disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <i
                      className={`fa-solid fa-rotate-right text-[#1E74C5] ${
                        visitorStatsLoading ? 'animate-spin' : ''
                      }`}
                    />
                    <span>{isMr ? 'आकडेवारी रिफ्रेश करा' : 'Refresh Stats'}</span>
                  </button>
                </div>

                <div className="p-4 sm:p-5 space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-[#F6F8FB] border border-[#E2E8F0] rounded-xl p-3.5">
                      <p className="text-[11px] font-semibold text-slate-500">
                        {isMr ? 'एकूण वेबसाईट भेटी' : 'Total Website Visits'}
                      </p>
                      <p className="text-2xl font-bold text-[#0F294A] font-num mt-1">
                        {isMr
                          ? toMarathiDigits(visitorStats.totalVisits.toLocaleString('en-IN'))
                          : visitorStats.totalVisits.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="bg-[#EBF4FF]/70 border border-[#1E74C5]/20 rounded-xl p-3.5">
                      <p className="text-[11px] font-semibold text-[#1E74C5]">
                        {isMr ? 'युनिक व्हिजिटर्स (Unique)' : 'Unique Visitors'}
                      </p>
                      <p className="text-2xl font-bold text-[#1E74C5] font-num mt-1">
                        {isMr
                          ? toMarathiDigits(visitorStats.uniqueVisitors.toLocaleString('en-IN'))
                          : visitorStats.uniqueVisitors.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="bg-[#DCFCE7]/60 border border-[#22C55E]/25 rounded-xl p-3.5">
                      <p className="text-[11px] font-semibold text-[#15803d]">
                        {isMr ? 'आजच्या भेटी (Today)' : "Today's Visits"}
                      </p>
                      <p className="text-2xl font-bold text-[#15803d] font-num mt-1">
                        {isMr
                          ? toMarathiDigits(visitorStats.todayVisits.toLocaleString('en-IN'))
                          : visitorStats.todayVisits.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="bg-[#FFF5EE] border border-[#F26A1B]/25 rounded-xl p-3.5">
                      <p className="text-[11px] font-semibold text-[#c2410c]">
                        {isMr ? 'मोबाईल / डेस्कटॉप' : 'Mobile / Desktop'}
                      </p>
                      <p className="text-lg sm:text-xl font-bold text-[#0F294A] font-num mt-1">
                        {isMr
                          ? `${toMarathiDigits(visitorStats.mobileVisits)} / ${toMarathiDigits(visitorStats.desktopVisits)}`
                          : `${visitorStats.mobileVisits} / ${visitorStats.desktopVisits}`}
                      </p>
                    </div>
                  </div>

                  {visitorStats.recentVisits.length > 0 && (
                    <div className="border border-[#E2E8F0] rounded-xl overflow-hidden">
                      <div className="px-3.5 py-2 bg-[#F6F8FB] border-b border-[#E2E8F0] text-xs font-semibold text-slate-600 flex items-center justify-between">
                        <span>{isMr ? 'ताज्या वेबसाईट भेटी (Recent Visits)' : 'Recent Visits'}</span>
                        {visitorStats.lastRefreshedAt && (
                          <span className="text-[11px] font-num text-slate-500">
                            {new Date(visitorStats.lastRefreshedAt).toLocaleTimeString(
                              isMr ? 'mr-IN' : 'en-IN'
                            )}
                          </span>
                        )}
                      </div>
                      <div className="divide-y divide-[#E2E8F0]">
                        {visitorStats.recentVisits.slice(0, 6).map((v) => (
                          <div
                            key={v.id}
                            className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-md bg-[#EBF4FF] text-[#1E74C5] flex items-center justify-center text-[11px]">
                                <i
                                  className={
                                    v.deviceType === 'mobile'
                                      ? 'fa-solid fa-mobile-screen'
                                      : 'fa-solid fa-desktop'
                                  }
                                />
                              </span>
                              <span className="font-semibold text-[#0F294A] capitalize">
                                {v.page}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                  v.isUniqueVisitor
                                    ? 'bg-[#DCFCE7] text-[#15803d]'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {v.isUniqueVisitor
                                  ? isMr
                                    ? 'नवीन व्हिजिटर'
                                    : 'New Visitor'
                                  : isMr
                                  ? 'पुन्हा भेट'
                                  : 'Returning'}
                              </span>
                            </div>
                            <span className="font-num text-[11px] text-slate-500">
                              {new Date(v.createdAt).toLocaleString(isMr ? 'mr-IN' : 'en-IN')}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Software Downloads & Business Growth Cards on Dashboard */}
              <div className="xl:col-span-6 bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                        {isMr
                          ? 'सॉफ्टवेअर डाउनलोड रिपोर्ट (Software Downloads)'
                          : 'Software Downloads Analytics'}
                      </h2>
                      <span className="px-2 py-0.5 rounded-full bg-[#EBF4FF] text-[#1E74C5] text-[11px] font-num font-bold">
                        {isMr
                          ? `${toMarathiDigits(downloadStats.totalDownloads)} डाउनलोड्स`
                          : `${downloadStats.totalDownloads} Downloads`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {isMr
                        ? 'ग्राहकांनी सेवा व पॅकेजमधून किती वेळा सॉफ्टवेअर डाउनलोड केले याची थेट नोंद.'
                        : 'Live counter of software downloads across services & packages.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onRefreshDownloadStats}
                    disabled={downloadStatsLoading || !isCloudSyncActive}
                    className="min-h-[36px] px-3 py-1.5 bg-[#F6F8FB] hover:bg-slate-200 border border-[#E2E8F0] rounded-lg text-xs font-semibold text-[#0F294A] disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <i
                      className={`fa-solid fa-rotate-right text-[#1E74C5] ${
                        downloadStatsLoading ? 'animate-spin' : ''
                      }`}
                    />
                    <span>{isMr ? 'रिफ्रेश' : 'Refresh'}</span>
                  </button>
                </div>

                <div className="p-4 sm:p-5 space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-[#EBF4FF]/70 border border-[#1E74C5]/20 rounded-xl p-3.5">
                      <p className="text-[11px] font-semibold text-[#1E74C5]">
                        {isMr ? 'एकूण सॉफ्टवेअर डाउनलोड्स' : 'Total Software Downloads'}
                      </p>
                      <p className="text-2xl font-bold text-[#0F294A] font-num mt-1">
                        {isMr
                          ? toMarathiDigits(downloadStats.totalDownloads.toLocaleString('en-IN'))
                          : downloadStats.totalDownloads.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="bg-[#DCFCE7]/60 border border-[#22C55E]/25 rounded-xl p-3.5">
                      <p className="text-[11px] font-semibold text-[#15803d]">
                        {isMr ? 'आजचे डाउनलोड्स (Today)' : "Today's Downloads"}
                      </p>
                      <p className="text-2xl font-bold text-[#15803d] font-num mt-1">
                        {isMr
                          ? toMarathiDigits(downloadStats.todayDownloads.toLocaleString('en-IN'))
                          : downloadStats.todayDownloads.toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>

                  {downloadStats.topItems.length > 0 ? (
                    <div className="border border-[#E2E8F0] rounded-xl overflow-hidden">
                      <div className="px-3.5 py-2 bg-[#F6F8FB] border-b border-[#E2E8F0] text-xs font-semibold text-slate-600">
                        {isMr ? 'कोणते सॉफ्टवेअर सर्वाधिक डाउनलोड झाले' : 'Most Downloaded Software'}
                      </div>
                      <div className="divide-y divide-[#E2E8F0]">
                        {downloadStats.topItems.slice(0, 5).map((item, idx) => (
                          <div
                            key={`${item.itemType}-${idx}`}
                            className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0 flex items-center gap-2">
                              <span className="w-6 h-6 rounded-md bg-[#EBF4FF] text-[#1E74C5] flex items-center justify-center text-[11px] shrink-0">
                                <i className="fa-solid fa-cloud-arrow-down" />
                              </span>
                              <span className="font-semibold text-[#0F294A] truncate">
                                {item.itemName}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold shrink-0">
                                {item.itemType === 'package'
                                  ? isMr
                                    ? 'पॅकेज'
                                    : 'Package'
                                  : isMr
                                  ? 'सेवा'
                                  : 'Service'}
                              </span>
                            </div>
                            <span className="font-num font-bold text-[#1E74C5] shrink-0">
                              {isMr
                                ? `${toMarathiDigits(item.count)} वेळा`
                                : `${item.count}x`}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-[#F6F8FB] border border-[#E2E8F0] rounded-xl p-4 text-center text-xs text-slate-500">
                      {isMr
                        ? 'अजून कोणतेही सॉफ्टवेअर डाउनलोड नोंदवले गेले नाही. ग्राहक डाउनलोड बटणावर क्लिक करताच आकडेवारी येथे दिसेल.'
                        : 'No software downloads recorded yet. Counts update automatically when users click Download Software.'}
                    </div>
                  )}
                </div>
              </div>

              {/* Business Growth & Maximum Reach Promotion Card */}
              <div className="xl:col-span-6 bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-[#E2E8F0] bg-gradient-to-r from-[#0F294A] to-[#173d6e] text-white">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold font-khand">
                        {isMr
                          ? 'व्यवसाय प्रसिद्धी व ग्राहक वाढ केंद्र (Business Growth)'
                          : 'Business Promotion & Reach Hub'}
                      </h2>
                      <p className="text-xs text-sky-200">
                        {isMr
                          ? 'जास्तीत जास्त लोकांपर्यंत पोहोचण्यासाठी तयार मार्केटिंग टूल्स आणि कृती आराखडा'
                          : 'Ready-to-use promotion tools to grow your brand reach across Maharashtra'}
                      </p>
                    </div>
                    <i className="fa-solid fa-bullhorn text-2xl text-[#F26A1B]" />
                  </div>
                </div>

                <div className="p-4 sm:p-5 space-y-4">
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <a
                      href={buildPortalWhatsAppShareUrl(
                        isMr ? brand.titleMr : brand.titleEn,
                        typeof window !== 'undefined' ? window.location.origin : '',
                        lang
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-4 py-2.5 bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <i className="fa-brands fa-whatsapp text-base" />
                      <span>{isMr ? 'WhatsApp ग्रुप/स्टेटसवर पाठवा' : 'Share on WhatsApp'}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof window === 'undefined' || !navigator.clipboard) return;
                        const promoMsg = isMr
                          ? `🚀 *${brand.titleMr}* — आपल्या व्यवसाय, शाळा आणि ऑफिससाठी कस्टम वेबसाईट, सॉफ्टवेअर डाउनलोड व सेल्स टीम मॅनेजमेंट!\n🌐 आजच भेट द्या: ${window.location.origin}`
                          : `🚀 *${brand.titleEn}* — Custom websites, software downloads & sales team automation!\n🌐 Visit now: ${window.location.origin}`;
                        void navigator.clipboard.writeText(promoMsg);
                        showBanner(
                          isMr
                            ? 'जाहिरात पोस्ट व वेबसाईट लिंक कॉपी झाली! आता WhatsApp/Facebook/Instagram वर पेस्ट करा.'
                            : 'Promotional post & link copied!'
                        );
                      }}
                      className="min-h-[42px] px-4 py-2.5 bg-[#0F294A] hover:bg-[#173a66] text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <i className="fa-solid fa-copy" />
                      <span>{isMr ? 'जाहिरात पोस्ट कॉपी करा' : 'Copy Promo Post & Link'}</span>
                    </button>
                  </div>

                  {/* Independent Next-Gen 3D Showcase Share Controls */}
                  <div className="bg-[#0F172A] text-white rounded-xl p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-cyan-300">
                          {isMr
                            ? 'स्वतंत्र संपर्क (Contact) पेज शेअर करा'
                            : 'Share Standalone Contact Page'}
                        </p>
                        <p className="text-[11px] text-slate-300">
                          {isMr
                            ? 'ही लिंक स्वतंत्र संपर्क पेज म्हणून थेट WhatsApp वर पाठवता येते.'
                            : 'Share the Contact page independently via WhatsApp or direct URL.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSwitchView('contact')}
                        className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        {isMr ? 'संपर्क पेज पहा →' : 'Open Contact Page →'}
                      </button>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2">
                      <a
                        href={buildNextGen3DWhatsAppShareUrl(
                          isMr ? brand.titleMr : brand.titleEn,
                          typeof window !== 'undefined'
                            ? `${window.location.origin}/?view=contact`
                            : '/?view=contact',
                          lang
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[38px] px-3 py-2 bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <i className="fa-brands fa-whatsapp text-sm" />
                        <span>{isMr ? 'संपर्क पेज WhatsApp शेअर' : 'Share Contact on WhatsApp'}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          if (typeof window === 'undefined' || !navigator.clipboard) return;
                          const url = `${window.location.origin}/?view=contact`;
                          void navigator.clipboard.writeText(url);
                          showBanner(
                            isMr
                              ? 'संपर्क पेजची स्वतंत्र लिंक कॉपी झाली!'
                              : 'Contact independent page URL copied!'
                          );
                        }}
                        className="min-h-[38px] px-3 py-2 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <i className="fa-solid fa-link" />
                        <span>{isMr ? 'संपर्क पेज लिंक कॉपी करा' : 'Copy Contact Page Link'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-3.5 space-y-2 text-xs text-[#0F294A]">
                    <p className="font-bold flex items-center gap-1.5 text-[#b45309]">
                      <i className="fa-solid fa-rocket" />
                      <span>
                        {isMr
                          ? 'व्यवसाय प्रसिद्ध करण्यासाठी ५ प्रभावी मार्ग:'
                          : '5 Practical Ways to Reach Maximum Customers:'}
                      </span>
                    </p>
                    <ul className="space-y-1.5 text-slate-700 leading-relaxed">
                      <li className="flex items-start gap-2">
                        <span className="text-[#F26A1B] font-bold">१.</span>
                        <span>
                          {isMr
                            ? 'प्रत्येक पॅकेज व सेवेवर असलेले "WhatsApp वर शेअर करा" बटण ३६ जिल्ह्यांतील सेल्स ऑफिसर्सना रोज स्टेटस व ग्रुपवर टाकायला सांगा.'
                            : 'Have Sales Officers share service/package WhatsApp cards daily in local business groups.'}
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-[#F26A1B] font-bold">२.</span>
                        <span>
                          {isMr
                            ? 'मोफत डेमो व Google Drive सॉफ्टवेअर डाउनलोड लिंकमुळे ग्राहक लगेच आकर्षित होतात व चौकशी पाठवतात.'
                            : 'Use Live Demos & Free Software Downloads as a lead magnet to drive inquiries.'}
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-[#F26A1B] font-bold">३.</span>
                        <span>
                          {isMr
                            ? 'Google Business Profile तयार करून त्यावर ही वेबसाईट लिंक जोडा, त्यामुळे Google Search मध्ये व्यवसाय प्रथम दिसेल.'
                            : 'Add this website URL to Google Business Profile so local customers find you on Google Search & Maps.'}
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-[#F26A1B] font-bold">४.</span>
                        <span>
                          {isMr
                            ? 'Facebook, Instagram Reels आणि YouTube Shorts मध्ये ३० सेकंदांचा डेमो व्हिडिओ टाकून बायोमध्ये वेबसाईट लिंक द्या.'
                            : 'Post short 30-sec software demo reels on Instagram/Facebook/YouTube with this portal link.'}
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-[#F26A1B] font-bold">५.</span>
                        <span>
                          {isMr
                            ? 'वेबसाईटवर आलेल्या प्रत्येक ग्राहक चौकशीला त्वरित WhatsApp वर संपर्क करून फॉलो-अप घ्या.'
                            : 'Follow up instantly on WhatsApp with every inquiry received on the Admin Dashboard.'}
                        </span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: CUSTOMER INQUIRIES & HISTORY */}
          {activeTab === 'inquiries' && (
            <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                    {isMr ? 'ग्राहक चौकशी व हिस्टरी व्यवस्थापन' : 'Customer Inquiries & History'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {isMr
                      ? 'प्रलंबित ग्राहक चौकशी पूर्ण करा; पूर्ण झालेल्या सर्व चौकशी हिस्टरीमध्ये सुरक्षित राहतील.'
                      : 'Complete pending customer inquiries to archive them in Inquiry History.'}
                  </p>
                </div>
                <div className="inline-flex bg-[#F6F8FB] border border-[#E2E8F0] rounded-xl p-1 gap-1 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setInquirySubTab('pending')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      inquirySubTab === 'pending'
                        ? 'bg-[#0F294A] text-white'
                        : 'text-slate-600 hover:text-[#0F294A]'
                    }`}
                  >
                    {isMr ? `प्रलंबित चौकशी (${filteredPendingInquiries.length})` : `Pending (${filteredPendingInquiries.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInquirySubTab('history')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      inquirySubTab === 'history'
                        ? 'bg-[#22C55E] text-white'
                        : 'text-slate-600 hover:text-[#0F294A]'
                    }`}
                  >
                    <i className="fa-solid fa-clock-rotate-left mr-1.5" />
                    {isMr ? `चौकशी हिस्टरी (${filteredCompletedInquiries.length})` : `History (${filteredCompletedInquiries.length})`}
                  </button>
                </div>
              </div>

              {inquirySubTab === 'pending' ? (
                filteredPendingInquiries.length === 0 ? (
                  <div className="p-12 text-center text-sm text-slate-500">
                    <i className="fa-solid fa-check-double text-3xl text-[#22C55E] mb-2 block" />
                    {isMr ? 'सर्व ग्राहक चौकशी पूर्ण झाल्या आहेत!' : 'All customer inquiries are completed!'}
                  </div>
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {filteredPendingInquiries.map((inq) => {
                      const waUrl = formatWhatsAppHref(inq.phone);
                      return (
                        <div
                          key={inq.id}
                          className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F6F8FB]/70"
                        >
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-base text-[#0F294A]">{inq.name}</span>
                              <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#b45309] text-[10px] font-bold">
                                {isMr ? 'प्रलंबित' : 'Pending'}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-[#EBF4FF] text-[#1E74C5] text-[11px] font-semibold">
                                {inq.district}
                              </span>
                            </div>
                            <p className="text-xs sm:text-sm font-semibold text-[#F26A1B]">
                              <i className="fa-solid fa-briefcase mr-1.5" />
                              {inq.service}
                            </p>
                            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                              <a
                                href={`tel:${inq.phone}`}
                                className="font-num font-semibold text-[#0F294A] hover:text-[#1E74C5] inline-flex items-center gap-1"
                              >
                                <i className="fa-solid fa-phone text-[10px]" />
                                {inq.phone}
                              </a>
                              {waUrl && (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[#15803d] font-semibold hover:underline inline-flex items-center gap-1"
                                >
                                  <i className="fa-brands fa-whatsapp" />
                                  WhatsApp
                                </a>
                              )}
                              <span className="text-[11px] font-num text-slate-500">
                                {isMr ? 'पाठवली:' : 'Submitted:'}{' '}
                                {new Date(inq.createdAt).toLocaleString(isMr ? 'mr-IN' : 'en-IN')}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setCompleteInquiryTarget(inq);
                              setCompleteInquiryNote('');
                            }}
                            className="min-h-[40px] px-4 py-2 bg-[#22C55E] hover:bg-[#16a34a] text-white text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0"
                          >
                            <i className="fa-solid fa-circle-check" />
                            <span>{isMr ? 'चौकशी पूर्ण केली' : 'Complete Inquiry'}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : filteredCompletedInquiries.length === 0 ? (
                <div className="p-12 text-center text-sm text-slate-500">
                  <i className="fa-solid fa-clock-rotate-left text-3xl text-slate-500 mb-2 block" />
                  {isMr ? 'अद्याप चौकशी हिस्टरीमध्ये कोणतीही नोंद नाही.' : 'No completed inquiries in history yet.'}
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {filteredCompletedInquiries.map((inq) => (
                    <div
                      key={inq.id}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F6F8FB]/40"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm sm:text-base text-[#0F294A]">{inq.name}</span>
                          <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803d] text-[10px] font-bold">
                            <i className="fa-solid fa-check mr-1" />
                            {isMr ? 'पूर्ण झाले (History)' : 'Completed'}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#EBF4FF] text-[#1E74C5] text-[11px] font-semibold">
                            {inq.district}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm font-semibold text-[#0F294A]">{inq.service}</p>
                        {inq.adminNote && (
                          <p className="text-xs text-slate-600 bg-white border border-[#E2E8F0] rounded-lg px-2.5 py-1 inline-block">
                            {isMr ? 'नोंद: ' : 'Note: '}
                            {inq.adminNote}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 pt-0.5">
                          <span className="font-num font-semibold text-[#0F294A]">{inq.phone}</span>
                          <span className="font-num">
                            {isMr ? 'आली:' : 'Received:'}{' '}
                            {new Date(inq.createdAt).toLocaleString(isMr ? 'mr-IN' : 'en-IN')}
                          </span>
                          {inq.completedAt && (
                            <span className="font-num text-[#15803d] font-medium">
                              {isMr ? 'पूर्ण केली:' : 'Completed:'}{' '}
                              {new Date(inq.completedAt).toLocaleString(isMr ? 'mr-IN' : 'en-IN')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: BRANDING & HERO PRESENTATION SLIDES */}
          {activeTab === 'branding' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 sm:p-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-[#E2E8F0]">
                  <div>
                    <h2 className="text-xl font-bold text-[#0F294A] font-khand">
                      {isMr
                        ? 'मुखपृष्ठ लोगो व पोर्टल शीर्षक बदला'
                        : 'Change Portal Logo & Title'}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {isMr
                        ? 'येथील बदल थेट मुख्य हेडरमध्ये "महा Digiweb Portal" च्या ठिकाणी लागू होतात.'
                        : 'Changes apply immediately to the top navigation header across all pages.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 px-4 py-2 bg-[#F6F8FB] border border-[#E2E8F0] rounded-xl">
                    {brandDraft.logoUrl ? (
                      <img
                        src={brandDraft.logoUrl}
                        alt={isMr ? `${brandDraft.titleMr} लोगो पूर्वावलोकन` : `${brandDraft.titleEn} logo preview`}
                        loading="lazy"
                        decoding="async"
                        className="w-10 h-10 rounded-xl object-cover border border-[#E2E8F0]"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-[#0F294A] flex items-center justify-center relative">
                        <i className={`${brandDraft.logoIcon} text-white text-base`} />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#F26A1B] absolute -top-0.5 -right-0.5 border-2 border-white" />
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-bold text-[#0F294A] font-khand">
                        {isMr ? brandDraft.titleMr : brandDraft.titleEn}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {isMr ? brandDraft.subtitleMr : brandDraft.subtitleEn}
                      </p>
                    </div>
                  </div>
                </div>

                <form onSubmit={handleSaveBrandSubmit} className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                      {isMr ? 'पोर्टल शीर्षक (मराठी)' : 'Portal Title (Marathi)'}
                    </label>
                    <input
                      type="text"
                      required
                      value={brandDraft.titleMr}
                      onChange={(e) => setBrandDraft({ ...brandDraft, titleMr: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                      {isMr ? 'पोर्टल शीर्षक (English)' : 'Portal Title (English)'}
                    </label>
                    <input
                      type="text"
                      required
                      value={brandDraft.titleEn}
                      onChange={(e) => setBrandDraft({ ...brandDraft, titleEn: e.target.value })}
                      className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                      {isMr ? 'उपशीर्षक (मराठी)' : 'Subtitle (Marathi)'}
                    </label>
                    <input
                      type="text"
                      value={brandDraft.subtitleMr}
                      onChange={(e) =>
                        setBrandDraft({ ...brandDraft, subtitleMr: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                      {isMr ? 'उपशीर्षक (English)' : 'Subtitle (English)'}
                    </label>
                    <input
                      type="text"
                      value={brandDraft.subtitleEn}
                      onChange={(e) =>
                        setBrandDraft({ ...brandDraft, subtitleEn: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                      {isMr ? 'कस्टम लोगो फोटो अपलोड करा' : 'Upload Custom Logo Image'}
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="min-h-[40px] px-3 py-2 bg-[#1E74C5] hover:bg-[#175ea3] text-white text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5">
                        <i className="fa-solid fa-upload" />
                        <span>{isMr ? 'फोटो निवडा' : 'Choose Image'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleLogoUpload}
                          className="hidden"
                        />
                      </label>
                      {brandDraft.logoUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = { ...brandDraft, logoUrl: '' };
                            setBrandDraft(next);
                            onUpdateBrand(next);
                          }}
                          className="min-h-[40px] px-3 py-2 bg-red-50 text-[#EF4444] border border-red-200 text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          {isMr ? 'फोटो काढा' : 'Remove Photo'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                      {isMr ? 'किंवा लोगो URL / आयकॉन निवडा' : 'Or Logo Image URL / Icon'}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={brandDraft.logoUrl}
                        onChange={(e) =>
                          setBrandDraft({ ...brandDraft, logoUrl: e.target.value })
                        }
                        placeholder="https://..."
                        className="w-full px-3 py-2 text-xs font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                      />
                      <select
                        value={brandDraft.logoIcon}
                        onChange={(e) =>
                          setBrandDraft({ ...brandDraft, logoIcon: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                      >
                        {ICON_OPTIONS.map((ic) => (
                          <option key={ic.value} value={ic.value}>
                            {ic.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="md:col-span-2 bg-[#F0FDF4] border border-[#22C55E]/30 rounded-xl p-4">
                    <label className="block text-xs font-bold text-[#0F294A] mb-1">
                      <i className="fa-brands fa-whatsapp text-[#25D366] text-sm mr-1.5" />
                      {isMr
                        ? 'WhatsApp संपर्क क्रमांक (वेबसाईटवरील Floating WhatsApp आयकॉनसाठी)'
                        : 'WhatsApp Contact Number (Floating Contact Button)'}
                    </label>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <input
                        type="tel"
                        value={brandDraft.whatsappNumber}
                        onChange={(e) =>
                          setBrandDraft({ ...brandDraft, whatsappNumber: e.target.value })
                        }
                        placeholder="919876543210"
                        className="flex-1 px-3 py-2 text-sm font-num bg-white border border-[#E2E8F0] rounded-lg"
                      />
                      <span className="text-[11px] text-slate-600 shrink-0">
                        {isMr
                          ? 'देश कोडसह नंबर टाका (उदा. 919876543210)'
                          : 'Include country code (e.g. 919876543210)'}
                      </span>
                    </div>
                  </div>

                  <div className="md:col-span-2 flex justify-end pt-2">
                    <button
                      type="submit"
                      className="min-h-[44px] w-full sm:w-auto px-5 py-2.5 bg-[#F26A1B] hover:bg-[#d95b12] text-white text-xs sm:text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      <i className="fa-solid fa-floppy-disk mr-1.5" />
                      {isMr ? 'लोगो, नाव व WhatsApp नंबर जतन करा' : 'Save Brand & WhatsApp Settings'}
                    </button>
                  </div>
                </form>
              </div>

              {/* Hero Presentation Slideshow CMS */}
              <div className="grid lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-5 sm:p-6 shadow-xs">
                  <h2 className="text-lg font-bold text-[#0F294A] mb-1 font-khand">
                    {editingSlideId
                      ? isMr
                        ? 'प्रेझेंटेशन स्लाइड संपादित करा'
                        : 'Edit Presentation Slide'
                      : isMr
                      ? 'मुखपृष्ठावर नवीन प्रेझेंटेशन फोटो जोडा'
                      : 'Add Home Presentation Photo'}
                  </h2>
                  <p className="text-xs text-slate-500 mb-4">
                    {isMr
                      ? 'फोटो अपलोड करा किंवा लिंक टाकून मुख्यपृष्ठावरील स्लाइडशो अपडेट करा.'
                      : 'Upload photos or paste URLs to update the Home slideshow.'}
                  </p>

                  <form onSubmit={handleSaveSlideSubmit} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                        {isMr ? 'स्लाइड शीर्षक (मराठी)' : 'Slide Title (Marathi)'}
                      </label>
                      <input
                        type="text"
                        required
                        value={slideForm.titleMr}
                        onChange={(e) => setSlideForm({ ...slideForm, titleMr: e.target.value })}
                        placeholder={isMr ? 'उदा. स्मार्ट स्कूल डिजिटल पोर्टल' : 'Slide title'}
                        className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                        {isMr ? 'स्लाइड शीर्षक (English)' : 'Slide Title (English)'}
                      </label>
                      <input
                        type="text"
                        value={slideForm.titleEn}
                        onChange={(e) => setSlideForm({ ...slideForm, titleEn: e.target.value })}
                        placeholder="English slide title"
                        className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                        {isMr ? 'वर्णन / कॅप्शन (मराठी)' : 'Caption (Marathi)'}
                      </label>
                      <input
                        type="text"
                        value={slideForm.captionMr}
                        onChange={(e) => setSlideForm({ ...slideForm, captionMr: e.target.value })}
                        placeholder={isMr ? 'थोडक्यात माहिती...' : 'Short description...'}
                        className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                        {isMr ? 'फोटो अपलोड करा किंवा URL टाका' : 'Upload Photo or Image URL'}
                      </label>
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mb-2">
                        <label className="min-h-[40px] px-3 py-2 bg-[#1E74C5] hover:bg-[#175ea3] text-white text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0">
                          <i className="fa-solid fa-image" />
                          <span>{isMr ? 'फोटो अपलोड' : 'Upload Photo'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleSlidePhotoUpload}
                            className="hidden"
                          />
                        </label>
                        <input
                          type="text"
                          value={slideForm.imageUrl}
                          onChange={(e) => setSlideForm({ ...slideForm, imageUrl: e.target.value })}
                          placeholder="/src/assets/images/... किंवा URL"
                          className="w-full px-3 py-2 text-xs font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                        />
                      </div>
                      {slideForm.imageUrl && (
                        <img
                          src={slideForm.imageUrl}
                          alt={slideForm.titleMr || (isMr ? 'स्लाइड फोटो पूर्वावलोकन' : 'Slide image preview')}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-28 object-cover rounded-lg border border-[#E2E8F0]"
                        />
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="submit"
                        className="min-h-[44px] flex-1 py-2.5 bg-[#0F294A] hover:bg-[#173a66] text-white text-xs sm:text-sm font-semibold rounded-lg cursor-pointer"
                      >
                        {editingSlideId
                          ? isMr
                            ? 'स्लाइड अपडेट करा'
                            : 'Update Slide'
                          : isMr
                          ? '+ स्लाइड जोडा'
                          : '+ Add Slide'}
                      </button>
                      {editingSlideId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSlideId(null);
                            setSlideForm({
                              titleMr: '',
                              titleEn: '',
                              captionMr: '',
                              captionEn: '',
                              imageUrl: '',
                            });
                          }}
                          className="min-h-[44px] px-4 py-2.5 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          {isMr ? 'रद्द' : 'Cancel'}
                        </button>
                      )}
                    </div>
                  </form>
                </div>

                <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
                  <div className="p-4 sm:p-5 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
                    <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                      {isMr
                        ? `मुखपृष्ठ प्रेझेंटेशन स्लाइड्स (${sortedSlides.length})`
                        : `Home Presentation Slides (${sortedSlides.length})`}
                    </h2>
                    <button
                      type="button"
                      onClick={() => onSwitchView('home')}
                      className="text-xs font-semibold text-[#1E74C5] hover:underline cursor-pointer"
                    >
                      {isMr ? 'मुखपृष्ठावर तपासा →' : 'Preview on Home →'}
                    </button>
                  </div>

                  <div className="divide-y divide-[#E2E8F0]">
                    {sortedSlides.map((slide, idx) => (
                      <div key={slide.id} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <img
                            src={slide.imageUrl}
                            alt={isMr ? `${slide.titleMr} — ${slide.captionMr}` : `${slide.titleEn} — ${slide.captionEn}`}
                            loading="lazy"
                            decoding="async"
                            className="w-20 h-14 rounded-lg object-cover border border-[#E2E8F0] bg-slate-100 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-[#0F294A] truncate">
                              <span className="font-num text-[#F26A1B] mr-1.5">#{idx + 1}</span>
                              {isMr ? slide.titleMr : slide.titleEn}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {isMr ? slide.captionMr : slide.captionEn}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveSlide(idx, -1)}
                            title="Move Up"
                            className="w-8 h-8 rounded border border-[#E2E8F0] text-slate-600 hover:bg-[#F6F8FB] disabled:opacity-30 cursor-pointer text-xs"
                          >
                            <i className="fa-solid fa-arrow-up" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sortedSlides.length - 1}
                            onClick={() => handleMoveSlide(idx, 1)}
                            title="Move Down"
                            className="w-8 h-8 rounded border border-[#E2E8F0] text-slate-600 hover:bg-[#F6F8FB] disabled:opacity-30 cursor-pointer text-xs"
                          >
                            <i className="fa-solid fa-arrow-down" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSlideId(slide.id);
                              setSlideForm({
                                titleMr: slide.titleMr,
                                titleEn: slide.titleEn,
                                captionMr: slide.captionMr,
                                captionEn: slide.captionEn,
                                imageUrl: slide.imageUrl,
                              });
                            }}
                            className="px-3 py-1.5 bg-[#1E74C5]/10 text-[#1E74C5] text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            {isMr ? 'बदला' : 'Edit'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSlide(slide.id)}
                            className="px-3 py-1.5 bg-red-50 text-[#EF4444] text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            {isMr ? 'हटवा' : 'Delete'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: MANAGE SERVICES */}
          {activeTab === 'services' && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-5 sm:p-6 shadow-xs">
                <h2 className="text-lg font-bold text-[#0F294A] mb-1 font-khand">
                  {editingServiceId
                    ? isMr
                      ? 'सेवा अपडेट करा'
                      : 'Edit Service'
                    : isMr
                    ? '"आपल्या सेवा" मध्ये नवीन सेवा जोडा'
                    : 'Add New Service'}
                </h2>
                <p className="text-xs text-slate-500 mb-4">
                  {isMr
                    ? 'येथे जोडलेल्या व हटवलेल्या सेवा तात्काळ "आपल्या सेवा (Services)" पेजवर दिसतात.'
                    : 'Services added or removed here sync immediately to the Services page.'}
                </p>

                <form onSubmit={handleSaveServiceSubmit} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                      {isMr ? 'सेवेचे नाव (मराठी)' : 'Service Title (Marathi)'}
                    </label>
                    <input
                      type="text"
                      required
                      value={serviceForm.titleMr}
                      onChange={(e) =>
                        setServiceForm({ ...serviceForm, titleMr: e.target.value })
                      }
                      placeholder={isMr ? 'उदा. स्मार्ट बिलिंग सॉफ्टवेअर' : 'Service title'}
                      className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                      {isMr ? 'सेवेचे नाव (English)' : 'Service Title (English)'}
                    </label>
                    <input
                      type="text"
                      value={serviceForm.titleEn}
                      onChange={(e) =>
                        setServiceForm({ ...serviceForm, titleEn: e.target.value })
                      }
                      placeholder="English title"
                      className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                        {isMr ? 'टॅग / श्रेणी' : 'Tag (MR)'}
                      </label>
                      <input
                        type="text"
                        value={serviceForm.tagMr}
                        onChange={(e) =>
                          setServiceForm({ ...serviceForm, tagMr: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                        Tag (EN)
                      </label>
                      <input
                        type="text"
                        value={serviceForm.tagEn}
                        onChange={(e) =>
                          setServiceForm({ ...serviceForm, tagEn: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                      {isMr ? 'वर्णन (मराठी)' : 'Description (Marathi)'}
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={serviceForm.descMr}
                      onChange={(e) =>
                        setServiceForm({ ...serviceForm, descMr: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                      Description (English)
                    </label>
                    <textarea
                      rows={2}
                      value={serviceForm.descEn}
                      onChange={(e) =>
                        setServiceForm({ ...serviceForm, descEn: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                        {isMr ? 'आयकॉन' : 'Icon'}
                      </label>
                      <select
                        value={serviceForm.icon}
                        onChange={(e) =>
                          setServiceForm({ ...serviceForm, icon: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                      >
                        {ICON_OPTIONS.map((ic) => (
                          <option key={ic.value} value={ic.value}>
                            {ic.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                        {isMr ? 'कार्ड रंग' : 'Accent Color'}
                      </label>
                      <select
                        value={serviceForm.accent}
                        onChange={(e) =>
                          setServiceForm({ ...serviceForm, accent: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                      >
                        {ACCENT_OPTIONS.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                      <i className="fa-brands fa-google-drive text-[#1E74C5] mr-1" />
                      {isMr
                        ? 'सॉफ्टवेअर डाउनलोड लिंक (Google Drive URL)'
                        : 'Software Download Link (Google Drive URL)'}
                    </label>
                    <input
                      type="text"
                      inputMode="url"
                      value={serviceForm.softwareDownloadUrl}
                      onChange={(e) =>
                        setServiceForm({ ...serviceForm, softwareDownloadUrl: e.target.value })
                      }
                      placeholder="https://drive.google.com/file/d/FILE_ID/view?usp=sharing"
                      className="w-full px-3 py-2 text-xs font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                    />
                    {serviceForm.softwareDownloadUrl.trim() && (() => {
                      const clean = sanitizeSoftwareUrl(serviceForm.softwareDownloadUrl);
                      const driveInfo = extractGoogleDriveFileInfo(clean);
                      const dlHref = getSoftwareDownloadHref(clean);
                      if (!clean) {
                        return (
                          <p className="text-[11px] text-[#EF4444] font-semibold mt-1.5">
                            {isMr
                              ? 'अवैध लिंक आहे! कृपया योग्य https:// किंवा Google Drive फाईल लिंक पेस्ट करा.'
                              : 'Invalid URL. Paste a valid https:// or Google Drive file link.'}
                          </p>
                        );
                      }
                      return (
                        <div className="mt-2 p-2.5 rounded-lg bg-[#EBF4FF]/70 border border-[#1E74C5]/25 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-[#15803d]">
                              <i className="fa-solid fa-circle-check mr-1" />
                              {driveInfo
                                ? isMr
                                  ? `Google Drive फाईल ओळखली (${driveInfo.fileId.slice(0, 12)}...)`
                                  : `Drive File Detected (${driveInfo.fileId.slice(0, 12)}...)`
                                : isMr
                                ? 'डाउनलोड लिंक वैध आहे'
                                : 'Valid download URL'}
                            </span>
                            <a
                              href={dlHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-0.5 rounded bg-[#1E74C5] text-white font-semibold hover:bg-[#175ea3]"
                            >
                              {isMr ? 'लिंक तपासा (Open & Download)' : 'Test Link'}
                            </a>
                          </div>
                        </div>
                      );
                    })()}
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-1.5">
                      <i className="fa-solid fa-circle-info mr-1 text-amber-600" />
                      {isMr
                        ? 'महत्त्वाचे (404 टाळण्यासाठी): Google Drive मधील फाईलवर Share → General Access मध्ये "Anyone with the link (Viewer)" सेट ठेवा, तरच कस्टमरला डाउनलोड करता येईल.'
                        : 'Important (Avoid 404): Set Google Drive General Access to "Anyone with the link (Viewer)".'}
                    </p>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="submit"
                      className="min-h-[44px] flex-1 py-2.5 bg-[#F26A1B] hover:bg-[#d95b12] text-white text-xs sm:text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      {editingServiceId
                        ? isMr
                          ? 'सेवा अपडेट करा'
                          : 'Update Service'
                        : isMr
                        ? '+ नवीन सेवा जोडा'
                        : '+ Add Service'}
                    </button>
                    {editingServiceId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingServiceId(null);
                          setServiceForm({
                            titleMr: '',
                            titleEn: '',
                            tagMr: 'डिजिटल सेवा',
                            tagEn: 'Digital Service',
                            descMr: '',
                            descEn: '',
                            softwareDownloadUrl: '',
                            icon: 'fa-solid fa-globe',
                            accent: '#1E74C5',
                          });
                        }}
                        className="min-h-[44px] px-4 py-2.5 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        {isMr ? 'रद्द' : 'Cancel'}
                      </button>
                    )}
                  </div>
                </form>
              </div>

              <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-[#E2E8F0] flex items-center justify-between">
                  <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                    {isMr ? `उपलब्ध सेवा यादी (${services.length})` : `Active Services (${services.length})`}
                  </h2>
                  <button
                    type="button"
                    onClick={() => onSwitchView('services')}
                    className="text-xs font-semibold text-[#1E74C5] hover:underline cursor-pointer"
                  >
                    {isMr ? 'सेवा पेज पहा →' : 'View Services Page →'}
                  </button>
                </div>
                <div className="divide-y divide-[#E2E8F0]">
                  {services.map((svc) => (
                    <div
                      key={svc.id}
                      className={`p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                        editingServiceId === svc.id ? 'bg-[#EBF4FF]/40' : ''
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className="w-10 h-10 rounded-lg flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: svc.accent }}
                        >
                          <i className={svc.icon} />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-sm text-[#0F294A]">
                              {isMr ? svc.titleMr : svc.titleEn}
                            </p>
                            {svc.softwareDownloadUrl && (
                              <a
                                href={getSoftwareDownloadHref(svc.softwareDownloadUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DCFCE7] hover:bg-[#bbf7d0] text-[#15803d] text-[10px] font-semibold"
                              >
                                <i className="fa-solid fa-download" />
                                {isMr ? 'सॉफ्टवेअर लिंक तपासा' : 'Test Software Link'}
                              </a>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {isMr ? svc.descMr : svc.descEn}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingServiceId(svc.id);
                            setServiceForm({
                              titleMr: svc.titleMr,
                              titleEn: svc.titleEn,
                              tagMr: svc.tagMr,
                              tagEn: svc.tagEn,
                              descMr: svc.descMr,
                              descEn: svc.descEn,
                              softwareDownloadUrl: svc.softwareDownloadUrl || '',
                              icon: svc.icon,
                              accent: svc.accent,
                            });
                          }}
                          className="px-3 py-1.5 bg-[#1E74C5]/10 text-[#1E74C5] text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          {isMr ? 'बदला' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteService(svc.id)}
                          className="px-3 py-1.5 bg-red-50 text-[#EF4444] text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          {isMr ? 'हटवा' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: MANAGE PRICING PACKAGES */}
          {activeTab === 'pricing' && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-5 sm:p-6 shadow-xs">
                <h2 className="text-lg font-bold text-[#0F294A] mb-1 font-khand">
                  {editingPkgId
                    ? isMr
                      ? 'व्यवसाय पॅकेज अपडेट करा'
                      : 'Update Pricing Package'
                    : isMr
                    ? 'नवीन व्यवसाय पॅकेज जोडा'
                    : 'Add Pricing Package'}
                </h2>
                <p className="text-xs text-slate-500 mb-4">
                  {isMr
                    ? 'पॅकेजेस (Pricing) पेजवरील दर व वैशिष्ट्ये येथून बदला.'
                    : 'Update rates and features displayed on the Pricing page.'}
                </p>

                <form onSubmit={handleSavePackageSubmit} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                        {isMr ? 'पॅकेज नाव (मराठी)' : 'Package Name (MR)'}
                      </label>
                      <input
                        type="text"
                        required
                        value={pkgForm.nameMr}
                        onChange={(e) => setPkgForm({ ...pkgForm, nameMr: e.target.value })}
                        placeholder={isMr ? 'उदा. स्कूल गोल्ड प्लॅन' : 'Plan name'}
                        className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                        Package Name (EN)
                      </label>
                      <input
                        type="text"
                        value={pkgForm.nameEn}
                        onChange={(e) => setPkgForm({ ...pkgForm, nameEn: e.target.value })}
                        className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                        {isMr ? 'किंमत (मराठी)' : 'Price (MR)'}
                      </label>
                      <input
                        type="text"
                        required
                        value={pkgForm.priceMr}
                        onChange={(e) => setPkgForm({ ...pkgForm, priceMr: e.target.value })}
                        className="w-full px-3 py-2 text-sm font-num bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                        Price (EN)
                      </label>
                      <input
                        type="text"
                        value={pkgForm.priceEn}
                        onChange={(e) => setPkgForm({ ...pkgForm, priceEn: e.target.value })}
                        className="w-full px-3 py-2 text-sm font-num bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                        {isMr ? 'थोडक्यात वर्णन (मराठी)' : 'Short Description (MR)'}
                      </label>
                      <input
                        type="text"
                        value={pkgForm.descMr}
                        onChange={(e) => setPkgForm({ ...pkgForm, descMr: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                        Short Description (EN)
                      </label>
                      <input
                        type="text"
                        value={pkgForm.descEn}
                        onChange={(e) => setPkgForm({ ...pkgForm, descEn: e.target.value })}
                        className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                      {isMr ? 'वैशिष्ट्ये (प्रत्येक ओळीत एक - मराठी)' : 'Features (One per line - MR)'}
                    </label>
                    <textarea
                      rows={3}
                      value={pkgForm.featuresMrText}
                      onChange={(e) => setPkgForm({ ...pkgForm, featuresMrText: e.target.value })}
                      className="w-full px-3 py-2 text-xs bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                      Features (One per line - EN)
                    </label>
                    <textarea
                      rows={2}
                      value={pkgForm.featuresEnText}
                      onChange={(e) => setPkgForm({ ...pkgForm, featuresEnText: e.target.value })}
                      className="w-full px-3 py-2 text-xs font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                      <i className="fa-brands fa-google-drive text-[#1E74C5] mr-1" />
                      {isMr
                        ? 'सॉफ्टवेअर डाउनलोड लिंक (Google Drive URL)'
                        : 'Software Download Link (Google Drive URL)'}
                    </label>
                    <input
                      type="text"
                      inputMode="url"
                      value={pkgForm.softwareDownloadUrl}
                      onChange={(e) =>
                        setPkgForm({ ...pkgForm, softwareDownloadUrl: e.target.value })
                      }
                      placeholder="https://drive.google.com/file/d/FILE_ID/view?usp=sharing"
                      className="w-full px-3 py-2 text-xs font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                    />
                    {pkgForm.softwareDownloadUrl.trim() && (() => {
                      const clean = sanitizeSoftwareUrl(pkgForm.softwareDownloadUrl);
                      const driveInfo = extractGoogleDriveFileInfo(clean);
                      const dlHref = getSoftwareDownloadHref(clean);
                      if (!clean) {
                        return (
                          <p className="text-[11px] text-[#EF4444] font-semibold mt-1.5">
                            {isMr
                              ? 'अवैध लिंक आहे! कृपया योग्य https:// किंवा Google Drive फाईल लिंक पेस्ट करा.'
                              : 'Invalid URL. Paste a valid https:// or Google Drive file link.'}
                          </p>
                        );
                      }
                      return (
                        <div className="mt-2 p-2.5 rounded-lg bg-[#EBF4FF]/70 border border-[#1E74C5]/25 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-[#15803d]">
                              <i className="fa-solid fa-circle-check mr-1" />
                              {driveInfo
                                ? isMr
                                  ? `Google Drive फाईल ओळखली (${driveInfo.fileId.slice(0, 12)}...)`
                                  : `Drive File Detected (${driveInfo.fileId.slice(0, 12)}...)`
                                : isMr
                                ? 'डाउनलोड लिंक वैध आहे'
                                : 'Valid download URL'}
                            </span>
                            <a
                              href={dlHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-0.5 rounded bg-[#1E74C5] text-white font-semibold hover:bg-[#175ea3]"
                            >
                              {isMr ? 'लिंक तपासा (Open & Download)' : 'Test Link'}
                            </a>
                          </div>
                        </div>
                      );
                    })()}
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-1.5">
                      <i className="fa-solid fa-circle-info mr-1 text-amber-600" />
                      {isMr
                        ? 'महत्त्वाचे (404 टाळण्यासाठी): Google Drive मधील फाईलवर Share → General Access मध्ये "Anyone with the link (Viewer)" सेट ठेवा, तरच कस्टमरला डाउनलोड करता येईल.'
                        : 'Important (Avoid 404): Set Google Drive General Access to "Anyone with the link (Viewer)".'}
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#0F294A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pkgForm.highlight}
                      onChange={(e) => setPkgForm({ ...pkgForm, highlight: e.target.checked })}
                      className="rounded"
                    />
                    <span>{isMr ? '"लोकप्रिय (Popular)" म्हणून हायलाइट करा' : 'Highlight as Popular'}</span>
                  </label>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="submit"
                      className="min-h-[44px] flex-1 py-2.5 bg-[#F26A1B] hover:bg-[#d95b12] text-white text-xs sm:text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      {editingPkgId
                        ? isMr
                          ? 'पॅकेज अपडेट करा'
                          : 'Update Package'
                        : isMr
                        ? '+ नवीन पॅकेज जोडा'
                        : '+ Add Package'}
                    </button>
                    {editingPkgId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPkgId(null);
                          setPkgForm({
                            nameMr: '',
                            nameEn: '',
                            priceMr: '₹९,९९९',
                            priceEn: '₹9,999',
                            descMr: '',
                            descEn: '',
                            featuresMrText: 'रिस्पॉन्सिव्ह डिझाईन\nमराठी व इंग्रजी सपोर्ट\n३ दिवसांत डिलिव्हरी',
                            featuresEnText: 'Responsive design\nMarathi & English support\n3-day delivery',
                            softwareDownloadUrl: '',
                            highlight: false,
                          });
                        }}
                        className="min-h-[44px] px-4 py-2.5 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        {isMr ? 'रद्द' : 'Cancel'}
                      </button>
                    )}
                  </div>
                </form>
              </div>

              <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-[#E2E8F0] flex items-center justify-between">
                  <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                    {isMr ? `व्यवसाय पॅकेजेस (${packages.length})` : `Packages (${packages.length})`}
                  </h2>
                  <button
                    type="button"
                    onClick={() => onSwitchView('pricing')}
                    className="text-xs font-semibold text-[#1E74C5] hover:underline cursor-pointer"
                  >
                    {isMr ? 'पॅकेजेस पेज पहा →' : 'View Pricing Page →'}
                  </button>
                </div>
                <div className="divide-y divide-[#E2E8F0]">
                  {packages.map((pkg) => (
                    <div
                      key={pkg.id}
                      className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        editingPkgId === pkg.id ? 'bg-[#EBF4FF]/40' : ''
                      }`}
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-sm text-[#0F294A]">
                            {isMr ? pkg.nameMr : pkg.nameEn}
                          </p>
                          {pkg.highlight && (
                            <span className="px-2 py-0.5 bg-[#F26A1B] text-white text-[10px] font-bold rounded-full">
                              Popular
                            </span>
                          )}
                          {pkg.softwareDownloadUrl && (
                            <a
                              href={getSoftwareDownloadHref(pkg.softwareDownloadUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DCFCE7] hover:bg-[#bbf7d0] text-[#15803d] text-[10px] font-semibold"
                            >
                              <i className="fa-solid fa-download" />
                              {isMr ? 'सॉफ्टवेअर लिंक तपासा' : 'Test Software Link'}
                            </a>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          <span className="font-bold font-num text-[#0F294A] mr-2">
                            {isMr ? pkg.priceMr : pkg.priceEn}
                          </span>
                          {isMr ? pkg.descMr : pkg.descEn}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPkgId(pkg.id);
                            setPkgForm({
                              nameMr: pkg.nameMr,
                              nameEn: pkg.nameEn,
                              priceMr: pkg.priceMr,
                              priceEn: pkg.priceEn,
                              descMr: pkg.descMr,
                              descEn: pkg.descEn,
                              featuresMrText: pkg.featuresMr.join('\n'),
                              featuresEnText: pkg.featuresEn.join('\n'),
                              softwareDownloadUrl: pkg.softwareDownloadUrl || '',
                              highlight: pkg.highlight,
                            });
                          }}
                          className="px-3 py-1.5 bg-[#1E74C5]/10 text-[#1E74C5] text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          {isMr ? 'बदला' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePackage(pkg.id)}
                          className="px-3 py-1.5 bg-red-50 text-[#EF4444] text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          {isMr ? 'हटवा' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: HTML DEMO BUILDER */}
          {activeTab === 'demos' && (
            <div className="space-y-6">
              <div className="grid xl:grid-cols-12 gap-6 items-start">
                <div className="xl:col-span-7 bg-white border border-[#E2E8F0] rounded-xl p-5 sm:p-6 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div>
                      <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                        {editingDemoId
                          ? isMr
                            ? 'HTML डेमो संपादित करा'
                            : 'Edit Live HTML Demo'
                          : isMr
                          ? '"आमच्या डिजिटल सेवा चेक करा" अंतर्गत नवीन HTML डेमो जोडा'
                          : 'Add New Digital Service HTML Demo'}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {isMr
                          ? 'येथे जोडलेले HTML/CSS/JS कोड थेट पोर्टफोलिओ व डेमो पेजवर इंटरअ‍ॅक्टिव्ह चालतात.'
                          : 'Custom HTML/CSS/JS demos appear live on the Portfolio & Demos page.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDemoForm((prev) => ({ ...prev, htmlCode: SAMPLE_HTML_TEMPLATE }))
                      }
                      className="px-3 py-1.5 bg-[#F6F8FB] border border-[#E2E8F0] hover:bg-slate-200 text-xs font-semibold text-[#0F294A] rounded-lg cursor-pointer"
                    >
                      <i className="fa-solid fa-wand-magic-sparkles mr-1 text-[#F26A1B]" />
                      {isMr ? 'नमुना HTML टेम्पलेट भरा' : 'Load Sample Template'}
                    </button>
                  </div>

                  <form onSubmit={handleSaveDemoSubmit} className="space-y-3">
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                          {isMr ? 'डेमो शीर्षक (मराठी)' : 'Demo Title (MR)'}
                        </label>
                        <input
                          type="text"
                          required
                          value={demoForm.titleMr}
                          onChange={(e) => setDemoForm({ ...demoForm, titleMr: e.target.value })}
                          placeholder={isMr ? 'उदा. ग्राहक EMI कॅल्क्युलेटर' : 'Demo title'}
                          className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                          Title (English)
                        </label>
                        <input
                          type="text"
                          value={demoForm.titleEn}
                          onChange={(e) => setDemoForm({ ...demoForm, titleEn: e.target.value })}
                          className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                          {isMr ? 'श्रेणी (मराठी)' : 'Category (MR)'}
                        </label>
                        <input
                          type="text"
                          value={demoForm.categoryMr}
                          onChange={(e) =>
                            setDemoForm({ ...demoForm, categoryMr: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                          {isMr ? 'थोडक्यात माहिती (मराठी)' : 'Description (MR)'}
                        </label>
                        <input
                          type="text"
                          value={demoForm.descMr}
                          onChange={(e) => setDemoForm({ ...demoForm, descMr: e.target.value })}
                          className="w-full px-3 py-2 text-xs bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                        {isMr ? 'HTML / CSS / JS कोड' : 'HTML / CSS / JS Code'}
                      </label>
                      <textarea
                        rows={8}
                        required
                        value={demoForm.htmlCode}
                        onChange={(e) => setDemoForm({ ...demoForm, htmlCode: e.target.value })}
                        className="w-full px-3 py-2 text-xs font-mono bg-[#0F294A] text-slate-100 border border-[#E2E8F0] rounded-lg"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <label className="flex items-center gap-2 text-xs font-semibold text-[#0F294A] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={demoForm.isActive}
                          onChange={(e) => setDemoForm({ ...demoForm, isActive: e.target.checked })}
                        />
                        <span>{isMr ? 'डेमो पेजवर लाईव्ह दाखवा' : 'Show Live on Demos Page'}</span>
                      </label>
                      <div className="flex gap-2">
                        {editingDemoId && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingDemoId(null);
                              setDemoForm({
                                titleMr: '',
                                titleEn: '',
                                categoryMr: 'वेब टूल',
                                categoryEn: 'Web Tool',
                                descMr: '',
                                descEn: '',
                                htmlCode: SAMPLE_HTML_TEMPLATE,
                                isActive: true,
                              });
                            }}
                            className="min-h-[44px] px-4 py-2.5 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            {isMr ? 'रद्द' : 'Cancel'}
                          </button>
                        )}
                        <button
                          type="submit"
                          className="min-h-[44px] px-5 py-2.5 bg-[#F26A1B] hover:bg-[#d95b12] text-white text-xs sm:text-sm font-semibold rounded-lg cursor-pointer"
                        >
                          {editingDemoId
                            ? isMr
                              ? 'HTML डेमो अपडेट करा'
                              : 'Update Demo'
                            : isMr
                            ? '+ नवीन HTML डेमो जोडा'
                            : '+ Publish HTML Demo'}
                        </button>
                      </div>
                    </div>
                  </form>
                </div>

                <div className="xl:col-span-5 bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
                  <div className="px-4 py-3 bg-[#0F294A] text-white flex items-center justify-between">
                    <span className="text-xs font-semibold">
                      <i className="fa-solid fa-eye text-[#F26A1B] mr-1.5" />
                      {isMr ? 'तात्काळ लाईव्ह HTML प्रिव्ह्यू' : 'Instant Live HTML Preview'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSwitchView('demos')}
                      className="text-[11px] text-sky-300 hover:text-white cursor-pointer"
                    >
                      {isMr ? 'डेमो पेज पहा →' : 'Open Demos Page →'}
                    </button>
                  </div>
                  <div className="p-3 bg-[#F6F8FB]">
                    <iframe
                      title="Admin HTML Demo Preview"
                      srcDoc={demoForm.htmlCode}
                      sandbox="allow-scripts"
                      className="w-full h-[340px] bg-white border border-[#E2E8F0] rounded-lg"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-[#E2E8F0]">
                  <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                    {isMr ? `प्रकाशीत डिजिटल सेवा डेमो (${demos.length})` : `Published Digital Demos (${demos.length})`}
                  </h2>
                </div>
                <div className="divide-y divide-[#E2E8F0]">
                  {demos.map((demo) => (
                    <div key={demo.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#0F294A]">
                            {isMr ? demo.titleMr : demo.titleEn}
                          </span>
                          <span className="text-xs text-[#1E74C5] font-semibold">
                            · {isMr ? demo.categoryMr : demo.categoryEn}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              demo.isActive
                                ? 'bg-[#22C55E]/15 text-[#15803d]'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {demo.isActive ? 'Live' : 'Hidden'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {isMr ? demo.descMr : demo.descEn}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleDemoActive(demo.id)}
                          className="px-3 py-1.5 bg-[#F6F8FB] border border-[#E2E8F0] text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          {demo.isActive ? (isMr ? 'लपवा' : 'Hide') : isMr ? 'लाईव्ह करा' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDemoId(demo.id);
                            setDemoForm({
                              titleMr: demo.titleMr,
                              titleEn: demo.titleEn,
                              categoryMr: demo.categoryMr,
                              categoryEn: demo.categoryEn,
                              descMr: demo.descMr,
                              descEn: demo.descEn,
                              htmlCode: demo.htmlCode,
                              isActive: demo.isActive,
                            });
                          }}
                          className="px-3 py-1.5 bg-[#1E74C5]/10 text-[#1E74C5] text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          {isMr ? 'बदला' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDemo(demo.id)}
                          className="px-3 py-1.5 bg-red-50 text-[#EF4444] text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          {isMr ? 'हटवा' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: EXECUTIVES (Registrations Approval, Active/Inactive Control, Password Reset) */}
          {activeTab === 'executives' && (
            <div className="space-y-6">
              {/* Pending Officer Registrations Approval Queue */}
              {pendingRegistrations.length > 0 && (
                <div className="bg-white border-2 border-[#F59E0B]/40 rounded-xl shadow-xs overflow-hidden">
                  <div className="p-4 sm:p-5 bg-[#FEF3C7]/45 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                        <i className="fa-solid fa-user-clock text-[#F26A1B] mr-2" />
                        {isMr
                          ? `नवीन सेल्स ऑफिसर नोंदणी मंजुरी (${pendingRegistrations.length})`
                          : `Pending Sales Officer Registrations (${pendingRegistrations.length})`}
                      </h2>
                      <p className="text-xs text-slate-600">
                        {isMr
                          ? 'मंजूर (Approve) केल्यावर संबंधित ऑफिसरचे खाते आपोआप सक्रिय (Active) होईल.'
                          : 'Approving automatically activates the officer Login ID.'}
                      </p>
                    </div>
                  </div>
                  <div className="divide-y divide-[#E2E8F0]">
                    {pendingRegistrations.map((ex) => (
                      <div
                        key={ex.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-[#0F294A]">{ex.nameMr}</p>
                            <span className="px-2 py-0.5 bg-[#EBF4FF] text-[#1E74C5] text-[11px] font-en font-bold rounded-md">
                              {ex.loginId}
                            </span>
                            <span className="px-2 py-0.5 bg-[#FEF3C7] text-[#b45309] text-[10px] font-bold rounded-full">
                              Pending
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mt-1">
                            {ex.talukaMr}, {ex.districtMr} · <span className="font-num">{ex.phone}</span> ·{' '}
                            <span className="font-en">{ex.email}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onApproveOfficerRegistration(ex.id);
                              showBanner(
                                isMr
                                  ? `${ex.nameMr} (${ex.loginId}) यांची नोंदणी मंजूर व सक्रिय केली!`
                                  : `${ex.nameEn} (${ex.loginId}) approved & activated!`
                              );
                            }}
                            className="min-h-[38px] px-3.5 py-1.5 bg-[#22C55E] hover:bg-[#16a34a] text-white text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            <i className="fa-solid fa-check mr-1" />
                            {isMr ? 'मंजूर व सक्रिय करा' : 'Approve & Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onRejectOfficerRegistration(ex.id);
                              showBanner(isMr ? 'नोंदणी नाकारली गेली.' : 'Registration rejected.');
                            }}
                            className="min-h-[38px] px-3.5 py-1.5 bg-[#EF4444] hover:bg-[#dc2626] text-white text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            <i className="fa-solid fa-xmark mr-1" />
                            {isMr ? 'नाकारा' : 'Reject'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-5 sm:p-6 shadow-xs">
                  <h2 className="text-lg font-bold text-[#0F294A] mb-1 font-khand">
                    {isMr ? 'नवीन सेल्स ऑफिसर नेमा' : 'Appoint New Sales Officer'}
                  </h2>
                  <p className="text-xs text-slate-500 mb-4">
                    {isMr
                      ? 'Login ID ऑटोमॅटिक तयार होईल व पासवर्ड सेट करता येईल.'
                      : 'Login ID is auto-generated and officer is immediately activated.'}
                  </p>
                  <form onSubmit={handleCreateExec} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                        {isMr ? 'पूर्ण नाव' : 'Full Name'}
                      </label>
                      <input
                        type="text"
                        required
                        value={newNameMr}
                        onChange={(e) => setNewNameMr(e.target.value)}
                        placeholder={isMr ? 'उदा. अमोल जाधव' : 'e.g. Amol Jadhav'}
                        className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                          {isMr ? 'जिल्हा' : 'District'}
                        </label>
                        <select
                          value={newDistrict}
                          onChange={(e) => setNewDistrict(e.target.value)}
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
                          {isMr ? 'तालुका' : 'Taluka'}
                        </label>
                        <input
                          type="text"
                          value={newTaluka}
                          onChange={(e) => setNewTaluka(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                          {isMr ? 'मोबाईल' : 'Phone'}
                        </label>
                        <input
                          type="tel"
                          required
                          value={newPhone}
                          onChange={(e) => setNewPhone(e.target.value)}
                          placeholder="+91 98XXXXXXXX"
                          className="w-full px-3 py-2 text-sm font-num bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                          {isMr ? 'ईमेल' : 'Email'}
                        </label>
                        <input
                          type="email"
                          required
                          value={newEmail}
                          onChange={(e) => setNewEmail(e.target.value)}
                          placeholder="officer@mahadigiweb.in"
                          className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                        {isMr ? 'प्रारंभिक पासवर्ड (किमान ६ अक्षरे)' : 'Initial Password'}
                      </label>
                      <input
                        type="text"
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                      />
                    </div>
                    <button
                      type="submit"
                      className="min-h-[44px] w-full py-2.5 bg-[#0F294A] hover:bg-[#173a66] text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      {isMr ? 'ऑफिसर नेमा व Login ID तयार करा' : 'Appoint & Generate Login ID'}
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
                  <div className="p-4 sm:p-5 border-b border-[#E2E8F0] flex items-center justify-between">
                    <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                      {isMr ? `सेल्स ऑफिसर यादी (${executives.length})` : `Sales Officers (${executives.length})`}
                    </h2>
                    <span className="text-xs text-slate-500 font-num">
                      Active: {executives.filter((e) => e.isActive).length} / {executives.length}
                    </span>
                  </div>
                  <div className="divide-y divide-[#E2E8F0]">
                    {executives.map((ex) => (
                      <div key={ex.id} className="p-4 space-y-2.5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-bold text-[#0F294A]">
                                {isMr ? ex.nameMr : ex.nameEn}
                              </p>
                              <span className="text-xs font-en font-bold text-[#1E74C5] bg-[#EBF4FF] px-2 py-0.5 rounded-md">
                                {ex.loginId}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  ex.approvalStatus === 'Pending'
                                    ? 'bg-[#FEF3C7] text-[#b45309]'
                                    : ex.approvalStatus === 'Rejected'
                                    ? 'bg-red-100 text-[#b91c1c]'
                                    : ex.isActive
                                    ? 'bg-[#22C55E]/15 text-[#15803d]'
                                    : 'bg-slate-200 text-slate-600'
                                }`}
                              >
                                {ex.approvalStatus === 'Pending'
                                  ? 'Pending'
                                  : ex.approvalStatus === 'Rejected'
                                  ? 'Rejected'
                                  : ex.isActive
                                  ? isMr
                                    ? 'सक्रिय (Active)'
                                    : 'Active'
                                  : isMr
                                  ? 'निष्क्रिय (Inactive)'
                                  : 'Inactive'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 truncate mt-0.5">
                              {ex.talukaMr}, {ex.districtMr} · <span className="font-num">{ex.phone}</span>
                            </p>
                          </div>
                          <div className="text-left sm:text-right font-num shrink-0">
                            <p className="text-sm font-bold text-[#0F294A]">
                              ₹{ex.payableBalance.toLocaleString('en-IN')}
                            </p>
                            <p className="text-[11px] text-[#22C55E]">
                              Settled: ₹{ex.totalSettled.toLocaleString('en-IN')}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {ex.approvalStatus === 'Pending' ? (
                            <button
                              type="button"
                              onClick={() => onApproveOfficerRegistration(ex.id)}
                              className="px-3 py-1.5 bg-[#22C55E] text-white text-xs font-semibold rounded-lg cursor-pointer"
                            >
                              {isMr ? 'मंजूर व सक्रिय करा' : 'Approve & Activate'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                onToggleOfficerActive(ex.id);
                                showBanner(
                                  ex.isActive
                                    ? isMr
                                      ? `${ex.nameMr} (${ex.loginId}) यांना निष्क्रिय (Inactive) केले.`
                                      : `${ex.nameEn} deactivated.`
                                    : isMr
                                    ? `${ex.nameMr} (${ex.loginId}) यांना सक्रिय (Active) केले.`
                                    : `${ex.nameEn} activated.`
                                );
                              }}
                              className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer border ${
                                ex.isActive
                                  ? 'bg-red-50 hover:bg-red-100 text-[#EF4444] border-red-200'
                                  : 'bg-[#DCFCE7] hover:bg-green-200 text-[#15803d] border-green-300'
                              }`}
                            >
                              <i
                                className={`fa-solid ${
                                  ex.isActive ? 'fa-user-slash' : 'fa-user-check'
                                } mr-1`}
                              />
                              {ex.isActive
                                ? isMr
                                  ? 'निष्क्रिय करा (Inactive)'
                                  : 'Deactivate'
                                : isMr
                                ? 'सक्रिय करा (Active)'
                                : 'Activate'}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setResetOfficerTarget(ex);
                              setResetOfficerPass('');
                            }}
                            className="px-3 py-1.5 bg-[#F6F8FB] hover:bg-slate-200 border border-[#E2E8F0] text-[#0F294A] text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            <i className="fa-solid fa-key text-[#1E74C5] mr-1" />
                            {isMr ? 'पासवर्ड रीसेट करा' : 'Reset Password'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: WORK APPROVALS FULL LIST */}
          {activeTab === 'approvals' && (
            <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-[#E2E8F0]">
                <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                  {isMr ? 'सर्व कामांची मंजुरी यादी' : 'Complete Work Approvals Log'}
                </h2>
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F6F8FB] border-b border-[#E2E8F0] text-xs text-slate-600">
                    <tr>
                      <th className="py-3 px-4 font-semibold">{isMr ? 'ऑफिसर' : 'Executive'}</th>
                      <th className="py-3 px-4 font-semibold">{isMr ? 'काम व ग्राहक' : 'Task & Client'}</th>
                      <th className="py-3 px-4 font-semibold text-right">
                        {isMr ? '१०% देय / विक्री' : '10% Pay / Sale'}
                      </th>
                      <th className="py-3 px-4 font-semibold">{isMr ? 'स्थिती / कृती' : 'Status / Action'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {workLogs.map((w) => {
                      const ex = executives.find((e) => e.id === w.executiveId);
                      const commission = getWorkCommission(w);
                      return (
                        <tr key={w.id}>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[#0F294A]">{ex?.nameMr}</p>
                            <p className="text-xs text-slate-500">
                              {w.district} · {w.workDate}
                            </p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[#0F294A]">{w.taskType}</p>
                            <p className="text-xs text-slate-600">
                              {w.clientName} · {w.proofNote}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <p className="font-num font-bold text-[#15803d]">
                              ₹{commission.toLocaleString('en-IN')}
                            </p>
                            <p className="text-[11px] font-num text-slate-500">
                              {isMr ? 'विक्री:' : 'Sale:'} ₹{w.amount.toLocaleString('en-IN')}
                            </p>
                          </td>
                          <td className="py-3 px-4">
                            {w.status === 'Pending' ? (
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleConfirmApprove(w)}
                                  className="px-2.5 py-1 bg-[#22C55E] text-white text-xs font-semibold rounded-md cursor-pointer"
                                >
                                  {isMr ? 'मंजूर' : 'Approve'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRejectTarget(w)}
                                  className="px-2.5 py-1 bg-[#EF4444] text-white text-xs font-semibold rounded-md cursor-pointer"
                                >
                                  {isMr ? 'नाकारा' : 'Reject'}
                                </button>
                              </div>
                            ) : (
                              <span
                                className={`text-xs font-bold ${
                                  w.status === 'Approved' ? 'text-[#22C55E]' : 'text-[#EF4444]'
                                }`}
                              >
                                {w.status}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden divide-y divide-[#E2E8F0]">
                {workLogs.map((w) => {
                  const ex = executives.find((e) => e.id === w.executiveId);
                  const commission = getWorkCommission(w);
                  return (
                    <div key={w.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-sm text-[#0F294A]">{ex?.nameMr}</p>
                          <p className="text-xs text-slate-500">
                            {w.district} · {w.workDate}
                          </p>
                        </div>
                        <div className="text-right font-num">
                          <span className="font-bold text-sm text-[#15803d] block">
                            +₹{commission.toLocaleString('en-IN')} (10%)
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {isMr ? 'विक्री:' : 'Sale:'} ₹{w.amount.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs font-semibold text-[#0F294A]">{w.taskType}</p>
                      <p className="text-xs text-slate-600">{w.clientName}</p>
                      {w.status === 'Pending' ? (
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleConfirmApprove(w)}
                            className="min-h-[42px] bg-[#22C55E] text-white text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            {isMr ? 'मंजूर करा' : 'Approve'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectTarget(w)}
                            className="min-h-[42px] bg-[#EF4444] text-white text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            {isMr ? 'नाकारा' : 'Reject'}
                          </button>
                        </div>
                      ) : (
                        <p
                          className={`text-xs font-bold ${
                            w.status === 'Approved' ? 'text-[#22C55E]' : 'text-[#EF4444]'
                          }`}
                        >
                          {w.status}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB: PAYROLL HISTORY */}
          {activeTab === 'payroll' && (
            <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                  {isMr ? 'मासिक पगार सेटलमेंट इतिहास' : 'Monthly Payroll Settlement History'}
                </h2>
                <button
                  type="button"
                  disabled={totalPayableSalary <= 0}
                  onClick={() => setSettleModalTarget('ALL')}
                  className="px-4 py-2 bg-[#16749F] text-white text-xs font-semibold rounded-lg disabled:opacity-40 cursor-pointer"
                >
                  {isMr ? 'सर्व थकबाकी ₹० सेटल करा' : 'Settle All to ₹0'}
                </button>
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F6F8FB] border-b border-[#E2E8F0] text-xs text-slate-600">
                    <tr>
                      <th className="py-3 px-4 font-semibold">{isMr ? 'दिनांक' : 'Date'}</th>
                      <th className="py-3 px-4 font-semibold">{isMr ? 'ऑफिसर व जिल्हा' : 'Executive'}</th>
                      <th className="py-3 px-4 font-semibold">{isMr ? 'संदर्भ' : 'Reference'}</th>
                      <th className="py-3 px-4 font-semibold text-right">{isMr ? 'रक्कम' : 'Amount'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {payouts.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-4 font-num text-xs text-slate-600">{p.settledDate}</td>
                        <td className="py-3 px-4 font-semibold text-[#0F294A]">
                          {p.executiveName} ({p.district})
                        </td>
                        <td className="py-3 px-4 font-num text-xs text-[#1E74C5]">{p.reference}</td>
                        <td className="py-3 px-4 text-right font-num font-bold text-[#22C55E]">
                          ₹{p.amount.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="md:hidden divide-y divide-[#E2E8F0]">
                {payouts.map((p) => (
                  <div key={p.id} className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-sm text-[#0F294A]">
                        {p.executiveName} ({p.district})
                      </p>
                      <p className="text-xs font-num text-slate-500">
                        {p.settledDate} · {p.reference}
                      </p>
                    </div>
                    <span className="font-bold font-num text-sm text-[#22C55E]">
                      ₹{p.amount.toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB: DISTRICT REPORTS */}
          {activeTab === 'reports' && (
            <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-xs p-4 sm:p-6">
              <h2 className="text-lg font-bold text-[#0F294A] mb-4 font-khand">
                {isMr ? 'जिल्हावार विक्री व कामगिरी अहवाल' : 'District-wise Performance Report'}
              </h2>
              <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-[#F6F8FB] border-b border-[#E2E8F0] text-xs text-slate-600">
                    <tr>
                      <th className="py-3 px-3 sm:px-4 font-semibold">{isMr ? 'जिल्हा' : 'District'}</th>
                      <th className="py-3 px-3 sm:px-4 font-semibold text-right">{isMr ? 'नोंदी' : 'Tasks'}</th>
                      <th className="py-3 px-3 sm:px-4 font-semibold text-right">{isMr ? 'मंजूर विक्री' : 'Approved Sales'}</th>
                      <th className="py-3 px-3 sm:px-4 font-semibold text-right">{isMr ? '१०% देय कमिशन' : '10% Commission'}</th>
                      <th className="py-3 px-3 sm:px-4 font-semibold text-right">{isMr ? 'प्रलंबित विक्री' : 'Pending'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {districtStats.map(([dist, stat]) => (
                      <tr key={dist}>
                        <td className="py-3 px-3 sm:px-4 font-semibold text-[#0F294A]">{dist}</td>
                        <td className="py-3 px-3 sm:px-4 text-right font-num">{stat.tasks}</td>
                        <td className="py-3 px-3 sm:px-4 text-right font-num font-bold text-[#0F294A]">
                          ₹{stat.approvedValue.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 sm:px-4 text-right font-num font-bold text-[#22C55E]">
                          ₹{stat.approvedCommission.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 sm:px-4 text-right font-num font-semibold text-[#F59E0B]">
                          ₹{stat.pendingValue.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: SETTINGS (Admin Google ID Security, Password Reset, Demo Reset) */}
          {activeTab === 'settings' && (
            <div className="grid lg:grid-cols-2 gap-6 items-start">
              {/* Admin Google Security & Password Reset */}
              <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-xs p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                      <i className="fa-brands fa-google text-[#F26A1B] mr-2" />
                      {isMr ? 'Admin Google ID व पासवर्ड रीसेट' : 'Admin Google ID & Password Reset'}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {isMr
                        ? 'सध्या लॉगिन असलेला Google ID व अधिकृत Admin यादी'
                        : 'Current signed-in Admin Google account & authorized list'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onLogoutAdmin}
                    className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-[#EF4444] text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <i className="fa-solid fa-right-from-bracket mr-1" />
                    {isMr ? 'लॉगआउट' : 'Sign Out'}
                  </button>
                </div>

                <div className="bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg p-3.5 text-xs space-y-1">
                  <p className="text-slate-500">{isMr ? 'सक्रिय Google Admin:' : 'Signed-in Admin:'}</p>
                  <p className="font-bold text-[#0F294A] text-sm">{adminUser.name}</p>
                  <p className="font-en font-semibold text-[#1E74C5]">{adminUser.email}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={adminResetBusy}
                    onClick={handleSendAdminResetEmail}
                    className="px-4 py-2 bg-[#1E74C5] hover:bg-[#175ea3] text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <i className="fa-solid fa-key mr-1.5" />
                    {adminResetBusy
                      ? isMr
                        ? 'पाठवत आहे...'
                        : 'Sending...'
                      : isMr
                      ? 'Admin पासवर्ड रीसेट लिंक पाठवा'
                      : 'Send Password Reset Email'}
                  </button>
                  <a
                    href="https://accounts.google.com/signin/recovery"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 bg-[#F6F8FB] border border-[#E2E8F0] hover:bg-slate-200 text-[#0F294A] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-arrow-up-right-from-square text-[#F26A1B]" />
                    <span>{isMr ? 'Google Account Recovery' : 'Google Account Recovery'}</span>
                  </a>
                </div>

                <div className="border-t border-[#E2E8F0] pt-4 space-y-2.5">
                  <p className="text-xs font-bold text-[#0F294A]">
                    {isMr ? 'अधिकृत Admin Google IDs' : 'Authorized Admin Google Emails'}
                  </p>
                  <div className="space-y-1.5">
                    {authorizedAdminEmails.map((em) => (
                      <div
                        key={em}
                        className="flex items-center justify-between px-3 py-2 bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg text-xs"
                      >
                        <span className="font-en font-semibold text-[#0F294A]">{em}</span>
                        {authorizedAdminEmails.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateAuthorizedAdminEmails(
                                authorizedAdminEmails.filter((item) => item !== em)
                              )
                            }
                            className="text-[#EF4444] hover:underline font-semibold cursor-pointer"
                          >
                            {isMr ? 'काढा' : 'Remove'}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      value={newAdminEmailInput}
                      onChange={(e) => setNewAdminEmailInput(e.target.value)}
                      placeholder="second-admin@gmail.com"
                      className="flex-1 px-3 py-2 text-xs font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = newAdminEmailInput.trim().toLowerCase();
                        if (!clean || !clean.includes('@')) return;
                        if (!authorizedAdminEmails.includes(clean)) {
                          onUpdateAuthorizedAdminEmails([...authorizedAdminEmails, clean]);
                          setNewAdminEmailInput('');
                          showBanner(
                            isMr ? `${clean} Admin यादीत जोडला!` : `${clean} added to Admins!`
                          );
                        }
                      }}
                      className="px-3.5 py-2 bg-[#0F294A] text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      + {isMr ? 'जोडा' : 'Add'}
                    </button>
                  </div>
                </div>

                {/* Change Admin Portal Password */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (newAdminPortalPass.length < 6) {
                      showBanner(
                        isMr
                          ? 'नवीन पासवर्ड किमान ६ अक्षरांचा असावा.'
                          : 'Password must be at least 6 characters.'
                      );
                      return;
                    }
                    if (newAdminPortalPass !== confirmAdminPortalPass) {
                      showBanner(
                        isMr ? 'दोन्ही पासवर्ड जुळत नाहीत.' : 'Passwords do not match.'
                      );
                      return;
                    }
                    await onResetAdminPortalPassword(newAdminPortalPass);
                    setNewAdminPortalPass('');
                    setConfirmAdminPortalPass('');
                    showBanner(
                      isMr ? 'Admin पोर्टल पासवर्ड यशस्वीरित्या बदलला!' : 'Admin portal password updated!'
                    );
                  }}
                  className="border-t border-[#E2E8F0] pt-4 space-y-2.5"
                >
                  <p className="text-xs font-bold text-[#0F294A]">
                    {isMr ? 'Admin पोर्टल पासवर्ड बदला / रीसेट करा' : 'Change Admin Portal Password'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newAdminPortalPass}
                      onChange={(e) => setNewAdminPortalPass(e.target.value)}
                      placeholder={isMr ? 'नवीन पासवर्ड (६+ अक्षरे)' : 'New password'}
                      className="w-full px-3 py-2 text-xs font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                    />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmAdminPortalPass}
                      onChange={(e) => setConfirmAdminPortalPass(e.target.value)}
                      placeholder={isMr ? 'पासवर्ड पुष्टी करा' : 'Confirm password'}
                      className="w-full px-3 py-2 text-xs font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#0F294A] hover:bg-[#173a66] text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    {isMr ? 'Admin पासवर्ड अपडेट करा' : 'Update Admin Password'}
                  </button>
                </form>
              </div>

              {/* Right Column: Google Analytics 4 Setup & Demo Reset */}
              <div className="space-y-6">
                <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-xs p-5 sm:p-6">
                  <div className="flex items-center gap-2.5 mb-1.5">
                    <div className="w-9 h-9 rounded-lg bg-[#FFF5EE] text-[#F26A1B] flex items-center justify-center shrink-0">
                      <i className="fa-solid fa-chart-line" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-[#0F294A] font-khand">
                        {isMr ? 'Google Analytics (GA4) सेटअप' : 'Google Analytics (GA4) Setup'}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {isMr
                          ? 'Cookie Consent संमतीनंतर सर्व पेज व्ह्यू व डाउनलोड इव्हेंट्स Google Analytics वर पाठवले जातील.'
                          : 'Tracks page views, inquiries, and downloads automatically after user cookie consent.'}
                      </p>
                    </div>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const trimmed = gaIdInput.trim().toUpperCase();
                      const clean = sanitizeGaMeasurementId(trimmed);
                      if (trimmed && !clean) {
                        showBanner(
                          isMr
                            ? 'वैध Google Analytics ID टाका (उदा. G-XXXXXXXXXX).'
                            : 'Enter a valid GA4 Measurement ID (e.g. G-XXXXXXXXXX).'
                        );
                        return;
                      }
                      onUpdateBrand({ ...brand, gaMeasurementId: clean });
                      showBanner(
                        clean
                          ? isMr
                            ? `Google Analytics (${clean}) यशस्वीरित्या जतन केले!`
                            : `Google Analytics (${clean}) saved!`
                          : isMr
                          ? 'Google Analytics ID काढून टाकला आहे.'
                          : 'Google Analytics ID cleared.'
                      );
                    }}
                    className="mt-4 space-y-3"
                  >
                    <div>
                      <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                        {isMr ? 'GA4 Measurement ID' : 'GA4 Measurement ID'}
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={gaIdInput}
                          onChange={(e) => setGaIdInput(e.target.value.toUpperCase())}
                          placeholder="G-XXXXXXXXXX"
                          maxLength={32}
                          className="flex-1 px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                        />
                        <button
                          type="submit"
                          className="min-h-[40px] px-4 py-2 bg-[#1E74C5] hover:bg-[#175ea3] text-white text-xs sm:text-sm font-semibold rounded-lg cursor-pointer shrink-0"
                        >
                          {isMr ? 'GA4 जतन करा' : 'Save GA4 ID'}
                        </button>
                      </div>
                    </div>
                  </form>
                </div>

                {/* Demo Reset */}
                <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-xs p-5 sm:p-6">
                  <h2 className="text-lg font-bold text-[#0F294A] mb-2 font-khand">
                    {isMr ? 'पोर्टल सेटिंग्ज व डेमो डेटा रीसेट' : 'Portal Settings & Demo Data Reset'}
                  </h2>
                  <p className="text-sm text-slate-600 mb-5">
                    {isMr
                      ? 'सर्व नोंदी, लोगो, स्लाइड्स, सेवा, पॅकेजेस आणि HTML डेमो तुमच्या ब्राउझरमध्ये सुरक्षित जतन राहतात. प्रारंभिक स्थिती परत आणण्यासाठी खालील बटण वापरा.'
                      : 'All portal CMS edits, work logs, and settlements save automatically. Reset anytime to restore defaults.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onResetDemoData();
                      showBanner(isMr ? 'डेमो डेटा पुन्हा प्रारंभिक स्थितीत सेट केला आहे!' : 'Demo data reset!');
                    }}
                    className="min-h-[44px] px-4 py-2.5 bg-[#0F294A] hover:bg-[#173a66] text-white text-xs sm:text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    <i className="fa-solid fa-rotate-left mr-2" />
                    {isMr ? 'प्रारंभिक डेमो डेटा रीसेट करा' : 'Reset Initial Demo Data'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-[#0F294A]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-[#0F294A] mb-1 font-khand">
              {isMr ? 'काम नाकारण्याचे कारण नोंदवा' : 'Reject Work Entry'}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              {rejectTarget.id} · {rejectTarget.clientName}
            </p>
            <form onSubmit={handleConfirmReject} className="space-y-4">
              <input
                type="text"
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="px-4 py-2 text-xs font-semibold bg-slate-100 text-slate-700 rounded-lg cursor-pointer"
                >
                  {isMr ? 'रद्द करा' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#EF4444] text-white rounded-lg cursor-pointer"
                >
                  {isMr ? 'नाकारा' : 'Confirm Reject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payroll Settlement Confirmation Modal */}
      {settleModalTarget && (
        <div className="fixed inset-0 z-50 bg-[#0F294A]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-xl max-w-md w-full overflow-hidden">
            <div className="bg-[#0F294A] text-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-base font-bold font-khand">
                {isMr ? 'मासिक पगार सेटलमेंट पुष्टी' : 'Confirm Monthly Payroll Settlement'}
              </h3>
              <button
                type="button"
                onClick={() => setSettleModalTarget(null)}
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <form onSubmit={handleConfirmSettle} className="p-6 space-y-4">
              <div className="bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg p-4">
                <p className="text-xs text-slate-500">
                  {settleModalTarget === 'ALL'
                    ? isMr
                      ? 'सर्व थकबाकी असलेल्या ऑफिसर्सचे सेटलमेंट:'
                      : 'Settling all officers with payable balance:'
                    : isMr
                    ? `सेल्स ऑफिसर: ${settleModalTarget.nameMr} (${settleModalTarget.districtMr})`
                    : `Officer: ${settleModalTarget.nameEn} (${settleModalTarget.districtEn})`}
                </p>
                <p className="text-2xl font-bold font-num text-[#0F294A] mt-1">
                  ₹{settlePreviewAmount.toLocaleString('en-IN')} → ₹0
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                  {isMr ? 'पेमेंट संदर्भ क्र. (UTR / Bank Ref)' : 'Payment Reference'}
                </label>
                <input
                  type="text"
                  required
                  value={settleRef}
                  onChange={(e) => setSettleRef(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-num bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                  {isMr ? 'टीप' : 'Settlement Note'}
                </label>
                <input
                  type="text"
                  value={settleNote}
                  onChange={(e) => setSettleNote(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSettleModalTarget(null)}
                  className="px-4 py-2 text-xs font-semibold bg-slate-100 text-slate-700 rounded-lg cursor-pointer"
                >
                  {isMr ? 'रद्द करा' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#16749F] hover:bg-[#115c7e] text-white rounded-lg cursor-pointer"
                >
                  {isMr ? 'पगार जमा करा आणि ₹० करा' : 'Confirm & Reset to ₹0'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Reset Officer Password Modal */}
      {resetOfficerTarget && (
        <div className="fixed inset-0 z-50 bg-[#0F294A]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-[#0F294A] mb-1 font-khand">
              {isMr ? 'सेल्स ऑफिसर पासवर्ड रीसेट करा' : 'Reset Sales Officer Password'}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              {resetOfficerTarget.nameMr} ·{' '}
              <span className="font-en font-bold text-[#1E74C5]">{resetOfficerTarget.loginId}</span>
            </p>
            <form onSubmit={handleConfirmOfficerPasswordReset} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                  {isMr ? 'नवीन पासवर्ड (किमान ६ अक्षरे)' : 'New Password (min 6 chars)'}
                </label>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={resetOfficerPass}
                  onChange={(e) => setResetOfficerPass(e.target.value)}
                  placeholder="maha@2026"
                  className="w-full px-3 py-2 text-sm font-en bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetOfficerTarget(null)}
                  className="px-4 py-2 text-xs font-semibold bg-slate-100 text-slate-700 rounded-lg cursor-pointer"
                >
                  {isMr ? 'रद्द करा' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#0F294A] text-white rounded-lg cursor-pointer"
                >
                  {isMr ? 'नवीन पासवर्ड सेट करा' : 'Save New Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Complete Customer Inquiry Modal */}
      {completeInquiryTarget && (
        <div className="fixed inset-0 z-50 bg-[#0F294A]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-[#0F294A] mb-1 font-khand">
              {isMr ? 'ग्राहक चौकशी पूर्ण करा' : 'Complete Customer Inquiry'}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              {completeInquiryTarget.name} · {completeInquiryTarget.phone} ·{' '}
              {completeInquiryTarget.service}
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onCompleteInquiry(completeInquiryTarget.id, completeInquiryNote.trim());
                setCompleteInquiryTarget(null);
                setCompleteInquiryNote('');
                showBanner(
                  isMr
                    ? 'चौकशी पूर्ण केली गेली आणि चौकशी हिस्टरीमध्ये जतन झाली!'
                    : 'Inquiry marked complete and moved to Inquiry History!'
                );
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                  {isMr ? 'कामाची / संपर्काची नोंद (ऐच्छिक)' : 'Completion Note (Optional)'}
                </label>
                <input
                  type="text"
                  value={completeInquiryNote}
                  onChange={(e) => setCompleteInquiryNote(e.target.value)}
                  placeholder={
                    isMr ? 'उदा. ग्राहकाशी फोनवर बोलणे झाले / कोटेशन पाठवले' : 'e.g. Contacted & shared quote'
                  }
                  className="w-full px-3 py-2 text-sm bg-[#F6F8FB] border border-[#E2E8F0] rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCompleteInquiryTarget(null)}
                  className="px-4 py-2 text-xs font-semibold bg-slate-100 text-slate-700 rounded-lg cursor-pointer"
                >
                  {isMr ? 'रद्द करा' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#22C55E] hover:bg-[#16a34a] text-white rounded-lg cursor-pointer"
                >
                  <i className="fa-solid fa-check mr-1" />
                  {isMr ? 'पूर्ण करून हिस्टरीत पाठवा' : 'Complete & Move to History'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
