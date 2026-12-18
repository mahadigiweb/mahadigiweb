export type AppView =
  | 'home'
  | 'services'
  | 'demos'
  | 'contact'
  | 'pricing'
  | 'sales-login'
  | 'officer'
  | 'admin'
  | 'terms'
  | 'not-found';

export type Lang = 'mr' | 'en';
export type TaskStatus = 'Pending' | 'Approved' | 'Rejected';
export type OfficerApprovalStatus = 'Pending' | 'Approved' | 'Rejected';

export type TaskType =
  | 'नवीन ग्राहक नोंदणी'
  | 'ऑर्डर बुकिंग'
  | 'डीलर भेट'
  | 'फील्ड व्हिजिट';

export interface BrandSettings {
  titleMr: string;
  titleEn: string;
  subtitleMr: string;
  subtitleEn: string;
  logoUrl: string;
  logoIcon: string;
  whatsappNumber: string;
  gaMeasurementId?: string;
}

export interface HeroSlide {
  id: string;
  titleMr: string;
  titleEn: string;
  captionMr: string;
  captionEn: string;
  imageUrl: string;
  order: number;
}

export interface PortalService {
  id: string;
  icon: string;
  accent: string;
  titleMr: string;
  titleEn: string;
  descMr: string;
  descEn: string;
  tagMr: string;
  tagEn: string;
  softwareDownloadUrl?: string;
}

export interface PricingPackage {
  id: string;
  nameMr: string;
  nameEn: string;
  priceMr: string;
  priceEn: string;
  descMr: string;
  descEn: string;
  featuresMr: string[];
  featuresEn: string[];
  highlight: boolean;
  softwareDownloadUrl?: string;
}

export interface DigitalDemo {
  id: string;
  titleMr: string;
  titleEn: string;
  categoryMr: string;
  categoryEn: string;
  descMr: string;
  descEn: string;
  htmlCode: string;
  isActive: boolean;
}

export interface Executive {
  id: string;
  nameMr: string;
  nameEn: string;
  districtMr: string;
  districtEn: string;
  talukaMr: string;
  code: string;
  loginId: string;
  passwordHash: string;
  approvalStatus: OfficerApprovalStatus;
  registeredAt?: string;
  phone: string;
  email: string;
  payableBalance: number;
  totalSettled: number;
  isActive: boolean;
}

export interface WorkLogEntry {
  id: string;
  executiveId: string;
  workDate: string;
  taskType: TaskType;
  district: string;
  clientName: string;
  amount: number;
  commissionAmount?: number;
  proofNote: string;
  status: TaskStatus;
  rejectionReason?: string;
  createdAt: string;
}

export function calculateOfficerCommission(saleAmount: number): number {
  const safe = Number(saleAmount) || 0;
  return Math.max(0, Math.round(safe * 0.1));
}

export function getWorkCommission(
  work: Pick<WorkLogEntry, 'amount' | 'commissionAmount'>
): number {
  if (typeof work.commissionAmount === 'number' && Number.isFinite(work.commissionAmount)) {
    return Math.max(0, Math.round(work.commissionAmount));
  }
  return calculateOfficerCommission(work.amount);
}

export function formatWhatsAppHref(rawNumber: string): string {
  const digits = (rawNumber || '').replace(/\D/g, '');
  if (!digits) return '';
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}`;
}

function isBlockedPrivateOrLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local')
  ) {
    return true;
  }
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!ipv4) return false;
  const a = Number(ipv4[1]);
  const b = Number(ipv4[2]);
  return (
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

export function sanitizeSoftwareUrl(rawUrl?: string): string {
  let trimmed = (rawUrl || '').trim().replace(/^["'<(\s]+|["'>)\s]+$/g, '');
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return '';

  // If user pasted Google Drive share text containing a URL, extract the URL token
  if (/\s/.test(trimmed)) {
    const embedded = trimmed.match(/https?:\/\/[^\s"'<>]+/i);
    if (!embedded) return '';
    trimmed = embedded[0];
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return '';
    }
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    if (isBlockedPrivateOrLocalHost(parsed.hostname)) return '';
    const finalUrl = parsed.toString();
    // Never truncate mid-ID; reject oversized URLs cleanly to match Firestore rules (max 500)
    if (finalUrl.length > 500) return '';
    // Reject accidental placeholder links copied from example text
    if (/drive\.google\.com\/file\/d\/\.\.\./i.test(finalUrl)) return '';
    return finalUrl;
  } catch {
    return '';
  }
}

export interface GoogleDriveFileInfo {
  fileId: string;
  resourceKey?: string;
}

export function extractGoogleDriveFileInfo(rawUrl?: string): GoogleDriveFileInfo | null {
  const clean = sanitizeSoftwareUrl(rawUrl);
  if (!clean) return null;

  try {
    const parsed = new URL(clean);
    const host = parsed.hostname.toLowerCase();
    const isDriveHost =
      host === 'drive.google.com' ||
      host === 'drive.usercontent.google.com' ||
      host.endsWith('.drive.google.com');
    if (!isDriveHost) return null;

    // Leave folder URLs untouched (not single-file direct downloads)
    if (/\/drive\/(?:u\/\d+\/)?(?:mobile\/)?folders\//i.test(parsed.pathname)) {
      return null;
    }

    const resourceKeyRaw = parsed.searchParams.get('resourcekey')?.trim();
    const resourceKey =
      resourceKeyRaw && /^[a-zA-Z0-9_-]{4,80}$/.test(resourceKeyRaw)
        ? resourceKeyRaw
        : undefined;

    const pathMatch = parsed.pathname.match(
      /\/file\/(?:u\/\d+\/|a\/[^/]+\/)?d\/([a-zA-Z0-9_-]{10,})/i
    );
    if (pathMatch && pathMatch[1]) {
      return { fileId: pathMatch[1], resourceKey };
    }

    const idParam = parsed.searchParams.get('id')?.trim();
    if (
      idParam &&
      /^[a-zA-Z0-9_-]{10,}$/.test(idParam) &&
      (/\/(open|uc|download)/i.test(parsed.pathname) || host === 'drive.usercontent.google.com')
    ) {
      return { fileId: idParam, resourceKey };
    }

    return null;
  } catch {
    return null;
  }
}

export function getSoftwareDownloadHref(rawUrl?: string): string {
  const clean = sanitizeSoftwareUrl(rawUrl);
  if (!clean) return '';

  const driveInfo = extractGoogleDriveFileInfo(clean);
  if (driveInfo) {
    const base = `https://drive.google.com/file/d/${encodeURIComponent(driveInfo.fileId)}/view`;
    if (driveInfo.resourceKey) {
      return `${base}?usp=sharing&resourcekey=${encodeURIComponent(driveInfo.resourceKey)}`;
    }
    return `${base}?usp=sharing`;
  }

  return clean;
}

export function getSoftwareDriveViewHref(rawUrl?: string): string {
  return getSoftwareDownloadHref(rawUrl);
}

export function buildPackageWhatsAppShareUrl(
  pkg: PricingPackage,
  brandTitle: string,
  websiteUrl: string,
  lang: Lang
): string {
  const isMr = lang === 'mr';
  const title = isMr ? pkg.nameMr : pkg.nameEn;
  const price = isMr ? pkg.priceMr : pkg.priceEn;
  const desc = isMr ? pkg.descMr : pkg.descEn;
  const feats = (isMr ? pkg.featuresMr : pkg.featuresEn).slice(0, 5);
  const featLines = feats.map((f) => `✅ ${f}`).join('\n');
  const dl = getSoftwareDownloadHref(pkg.softwareDownloadUrl);

  const lines = isMr
    ? [
        `*${brandTitle}* — व्यवसाय पॅकेज`,
        `📦 *${title}* (${price})`,
        desc ? `${desc}` : '',
        featLines ? `\n${featLines}` : '',
        dl ? `\n📥 सॉफ्टवेअर डाउनलोड: ${dl}` : '',
        `\n🌐 वेबसाईट लिंक: ${websiteUrl}`,
      ]
    : [
        `*${brandTitle}* — Business Package`,
        `📦 *${title}* (${price})`,
        desc ? `${desc}` : '',
        featLines ? `\n${featLines}` : '',
        dl ? `\n📥 Software Download: ${dl}` : '',
        `\n🌐 Website Link: ${websiteUrl}`,
      ];

  const text = lines.filter(Boolean).join('\n');
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildServiceWhatsAppShareUrl(
  svc: PortalService,
  brandTitle: string,
  websiteUrl: string,
  lang: Lang
): string {
  const isMr = lang === 'mr';
  const title = isMr ? svc.titleMr : svc.titleEn;
  const desc = isMr ? svc.descMr : svc.descEn;
  const dl = getSoftwareDownloadHref(svc.softwareDownloadUrl);

  const lines = isMr
    ? [
        `*${brandTitle}* — डिजिटल सेवा`,
        `🔹 *${title}*`,
        desc ? `${desc}` : '',
        dl ? `\n📥 सॉफ्टवेअर डाउनलोड: ${dl}` : '',
        `\n🌐 वेबसाईट लिंक: ${websiteUrl}`,
      ]
    : [
        `*${brandTitle}* — Digital Service`,
        `🔹 *${title}*`,
        desc ? `${desc}` : '',
        dl ? `\n📥 Software Download: ${dl}` : '',
        `\n🌐 Website Link: ${websiteUrl}`,
      ];

  const text = lines.filter(Boolean).join('\n');
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildPortalWhatsAppShareUrl(
  brandTitle: string,
  websiteUrl: string,
  lang: Lang
): string {
  const isMr = lang === 'mr';
  const lines = isMr
    ? [
        `🚀 *${brandTitle}* — महाराष्ट्रातील व्यवसाय, शाळा आणि टीम्ससाठी स्मार्ट डिजिटल सोल्युशन्स!`,
        `✅ कस्टम वेबसाईट व डिजिटल पोर्टल्स`,
        `✅ सेल्स टीम व पगार मॅनेजमेंट सिस्टीम`,
        `✅ उपयुक्त सॉफ्टवेअर डाउनलोड व लाईव्ह डेमो उपलब्ध`,
        `\n🌐 आताच वेबसाईटला भेट द्या व मोफत डेमो पहा:`,
        websiteUrl,
      ]
    : [
        `🚀 *${brandTitle}* — Smart Digital Solutions for Businesses, Schools & Sales Teams!`,
        `✅ Custom Websites & Digital Portals`,
        `✅ Sales Team & Payroll Management`,
        `✅ Software Downloads & Live Demos Available`,
        `\n🌐 Visit our portal & explore live demos:`,
        websiteUrl,
      ];
  return `https://wa.me/?text=${encodeURIComponent(lines.filter(Boolean).join('\n'))}`;
}

export const NEXTGEN_3D_HTML_PATH = '/assets/aistudio/MahaDigiWeb_NextGen_3D-v3_3e7e8d36.html';

export function buildNextGen3DWhatsAppShareUrl(
  brandTitle: string,
  pageUrl: string,
  lang: Lang
): string {
  const isMr = lang === 'mr';
  const lines = isMr
    ? [
        `✨ *${brandTitle}* — संपर्क व सॉफ्टवेअर सोल्युशन्स!`,
        `🏥 आरोग्य · 🎓 शिक्षण · 🌱 शेती · 🛒 व्यापार क्षेत्रासाठी कस्टम सॉफ्टवेअर व १००% ऑफलाईन डेस्कटॉप सोल्यूशन्स.`,
        `\n🌐 स्वतंत्र संपर्क पेज पहा व शेअर करा:`,
        pageUrl,
      ]
    : [
        `✨ *${brandTitle}* — Contact & Custom Software Solutions!`,
        `🏥 Healthcare · 🎓 Education · 🌱 Agriculture · 🛒 Business & Offline (.EXE) Solutions.`,
        `\n🌐 View & Share Contact Page:`,
        pageUrl,
      ];
  return `https://wa.me/?text=${encodeURIComponent(lines.filter(Boolean).join('\n'))}`;
}

export interface PayoutRecord {
  id: string;
  executiveId: string;
  executiveName: string;
  district: string;
  amount: number;
  settledDate: string;
  reference: string;
  note: string;
}

export type InquiryStatus = 'Pending' | 'Completed';

export interface ServiceInquiry {
  id: string;
  name: string;
  phone: string;
  district: string;
  service: string;
  status?: InquiryStatus;
  completedAt?: string;
  adminNote?: string;
  createdAt: string;
}

export interface RecentVisitItem {
  id: string;
  visitDate: string;
  page: string;
  isUniqueVisitor: boolean;
  deviceType: 'mobile' | 'desktop';
  createdAt: string;
}

export interface VisitorStats {
  totalVisits: number;
  uniqueVisitors: number;
  todayVisits: number;
  mobileVisits: number;
  desktopVisits: number;
  recentVisits: RecentVisitItem[];
  lastRefreshedAt?: string;
}

export const EMPTY_VISITOR_STATS: VisitorStats = {
  totalVisits: 0,
  uniqueVisitors: 0,
  todayVisits: 0,
  mobileVisits: 0,
  desktopVisits: 0,
  recentVisits: [],
};

export interface RecentDownloadItem {
  id: string;
  itemId: string;
  itemType: 'service' | 'package';
  itemName: string;
  downloadDate: string;
  deviceType: 'mobile' | 'desktop';
  createdAt: string;
}

export interface DownloadCountByItem {
  itemName: string;
  itemType: 'service' | 'package';
  count: number;
}

export interface DownloadStats {
  totalDownloads: number;
  todayDownloads: number;
  topItems: DownloadCountByItem[];
  recentDownloads: RecentDownloadItem[];
  lastRefreshedAt?: string;
}

export const EMPTY_DOWNLOAD_STATS: DownloadStats = {
  totalDownloads: 0,
  todayDownloads: 0,
  topItems: [],
  recentDownloads: [],
};

export interface PortalState {
  brand: BrandSettings;
  heroSlides: HeroSlide[];
  services: PortalService[];
  packages: PricingPackage[];
  demos: DigitalDemo[];
  executives: Executive[];
  workLogs: WorkLogEntry[];
  payouts: PayoutRecord[];
  inquiries: ServiceInquiry[];
  baseExecutiveCount: number;
  authorizedAdminEmails: string[];
  adminPasswordHash: string;
}

export const TASK_TYPE_EN: Record<TaskType, string> = {
  'नवीन ग्राहक नोंदणी': 'New Client Onboarding',
  'ऑर्डर बुकिंग': 'Order Booking',
  'डीलर भेट': 'Dealer Visit',
  'फील्ड व्हिजिट': 'Field Visit',
};

export const INITIAL_BRAND: BrandSettings = {
  titleMr: 'महा Digiweb Portal',
  titleEn: 'Maha Digiweb Portal',
  subtitleMr: 'डिजिटल सेवा आणि सेल्स मॅनेजमेंट',
  subtitleEn: 'Digital Services & Sales Management',
  logoUrl: '',
  logoIcon: 'fa-solid fa-network-wired',
  whatsappNumber: '919876543210',
  gaMeasurementId: '',
};

export const INITIAL_HERO_SLIDES: HeroSlide[] = [
  {
    id: 'slide-1',
    titleMr: 'महाराष्ट्र डिजिटल सेवा केंद्र नेटवर्क',
    titleEn: 'Maharashtra Digital Service Hub Network',
    captionMr: '३६ जिल्हे व सर्व तालुक्यांमध्ये आधुनिक वेब व कृषी सल्ला सेवा.',
    captionEn: 'Modern web & agri advisory services across all 36 Maharashtra districts.',
    imageUrl: '/src/assets/images/hero_maharashtra_digital_1796736447289.jpg',
    order: 1,
  },
  {
    id: 'slide-2',
    titleMr: 'डिजिटल ऑफिस व ई-सेवा ऑटोमेशन',
    titleEn: 'Digital Office & E-Service Automation',
    captionMr: 'कस्टमाइज्ड बिलिंग, दस्तऐवज आणि ग्राहक पोर्टल सोल्युशन्स.',
    captionEn: 'Customized billing, documentation, and client portal solutions.',
    imageUrl: '/src/assets/images/category_digital_services_1796736447771.jpg',
    order: 2,
  },
  {
    id: 'slide-3',
    titleMr: 'स्मार्ट कृषी व माती परीक्षण तंत्रज्ञान',
    titleEn: 'Smart Agriculture & Soil Testing Tech',
    captionMr: 'शेतकरी व अ‍ॅग्रो व्यवसायांसाठी डिजिटल डॅशबोर्ड आणि अ‍ॅप्स.',
    captionEn: 'Digital dashboards and field kits for farmers and agri-businesses.',
    imageUrl: '/src/assets/images/category_agri_services_1796736448791.jpg',
    order: 3,
  },
  {
    id: 'slide-4',
    titleMr: 'तालुका सेल्स ऑफिसर नेटवर्क',
    titleEn: 'Taluka Sales Officer Network',
    captionMr: 'प्रत्येक तालुक्यातील प्रतिनिधींद्वारे जलद ग्राहक सेवा व विक्री व्यवस्थापन.',
    captionEn: 'Fast customer delivery through dedicated Taluka Sales Officers.',
    imageUrl: '/src/assets/images/officer_network_banner_1796736447984.jpg',
    order: 4,
  },
];

export const INITIAL_SERVICES: PortalService[] = [
  {
    id: 'svc-web',
    icon: 'fa-solid fa-globe',
    accent: '#1E74C5',
    titleMr: 'कस्टम वेब पोर्टल्स आणि ई-कॉमर्स',
    titleEn: 'Custom Web Portals & E-Commerce',
    descMr:
      'तुमच्या व्यवसायासाठी जलद, SEO-सक्षम आणि ऑर्डर ट्रॅकिंग सुविधेसह संपूर्ण ऑनलाईन वेब पोर्टल.',
    descEn:
      'Fast, SEO-ready web portals and e-commerce platforms with live order tracking.',
    tagMr: 'वेब डेव्हलपमेंट',
    tagEn: 'Web Portals',
  },
  {
    id: 'svc-erp',
    icon: 'fa-solid fa-users-gear',
    accent: '#F26A1B',
    titleMr: 'सेल्स टीम व पगार व्यवस्थापन (Sales Force ERP)',
    titleEn: 'Sales Team & Payroll ERP',
    descMr:
      'महाराष्ट्रातील प्रत्येक तालुक्यातील सेल्स ऑफिसरचे काम, मंजुरी, वॉलेट व मासिक पगार सेटलमेंट प्रणाली.',
    descEn:
      'Taluka-level sales officer task tracking, admin approvals, wallet balance & monthly payroll reset.',
    tagMr: 'सेल्स मॅनेजमेंट',
    tagEn: 'Sales Force ERP',
  },
  {
    id: 'svc-school',
    icon: 'fa-solid fa-school',
    accent: '#22C55E',
    titleMr: 'शाळा व ऑफिस ऑटोमेशन टूल्स',
    titleEn: 'School & Office Automation Tools',
    descMr:
      'विद्यार्थी प्रवेश, फी पावती, हजेरी, निकाल पत्रके आणि दैनंदिन ऑफिस कामकाजाचे संपूर्ण ऑटोमेशन.',
    descEn:
      'Automated admissions, fee receipts, attendance, report cards, and daily office workflows.',
    tagMr: 'ऑटोमेशन',
    tagEn: 'Automation',
  },
  {
    id: 'svc-custom',
    icon: 'fa-solid fa-layer-group',
    accent: '#0F294A',
    titleMr: 'कस्टम सॉफ्टवेअर व टेम्पलेट्स',
    titleEn: 'Custom Software & Templates',
    descMr:
      'डेटा मॅनेजमेंट, इनव्हॉइसिंग, जिल्हावार अहवाल आणि तुमच्या व्यवसायाच्या गरजेनुसार कस्टम डॅशबोर्ड.',
    descEn:
      'Tailored data management, billing, district reports, and custom operational dashboards.',
    tagMr: 'कस्टम टूल्स',
    tagEn: 'Custom Software',
  },
];

export const INITIAL_PACKAGES: PricingPackage[] = [
  {
    id: 'pkg-starter',
    nameMr: 'स्टार्टर बिझनेस पोर्टल',
    nameEn: 'Starter Business Portal',
    priceMr: '₹७,९९९',
    priceEn: '₹7,999',
    descMr: 'स्थानिक व्यवसाय, संस्था व शाळांसाठी आधुनिक वेबसाईट.',
    descEn: 'Modern responsive website for local businesses & schools.',
    featuresMr: [
      '५ ते ७ पेजेस रिस्पॉन्सिव्ह डिझाईन',
      'मराठी व इंग्रजी भाषा सपोर्ट',
      'WhatsApp व बुकिंग फॉर्म',
      '३ दिवसांत डिलिव्हरी',
    ],
    featuresEn: [
      '5–7 responsive pages',
      'Marathi & English support',
      'WhatsApp & Inquiry form',
      '3-day delivery',
    ],
    highlight: false,
  },
  {
    id: 'pkg-erp',
    nameMr: 'सेल्स फोर्स + ई-कॉमर्स ERP',
    nameEn: 'Sales Force + E-Commerce ERP',
    priceMr: '₹१८,९९९',
    priceEn: '₹18,999',
    descMr: 'महाराष्ट्रभरातील सेल्स टीम, काम मंजुरी व पगार व्यवस्थापनासह.',
    descEn: 'Complete portal with Taluka Sales Officers, approvals & payroll reset.',
    featuresMr: [
      'सेल्स ऑफिसर व Admin डॅशबोर्ड',
      'काम मंजुरी आणि ₹० वॉलेट रीसेट',
      '३६ जिल्हे प्रतिनिधी डायरेक्टरी',
      'CSV व जिल्हावार अहवाल',
    ],
    featuresEn: [
      'Officer & Admin Dashboards',
      'Work approvals & ₹0 payroll reset',
      '36 Districts directory',
      'CSV & District reports',
    ],
    highlight: true,
  },
  {
    id: 'pkg-enterprise',
    nameMr: 'एंटरप्राइझ कस्टम सूट',
    nameEn: 'Enterprise Custom Suite',
    priceMr: '₹३४,९९९',
    priceEn: '₹34,999',
    descMr: 'मोठ्या संस्था, फ्रँचायझी नेटवर्क व मल्टि-शाखा ऑटोमेशनसाठी.',
    descEn: 'Built for multi-branch enterprises & statewide networks.',
    featuresMr: [
      'कस्टम API व डेटाबेस सिंक',
      'ऑटोमॅटिक बिलिंग व PDF पावत्या',
      'डेडिकेटेड २४/७ मराठी सपोर्ट',
      'पूर्ण सोर्स कंट्रोल व ट्रेनिंग',
    ],
    featuresEn: [
      'Custom database & API sync',
      'Automated billing & PDFs',
      'Dedicated 24/7 support',
      'Full training & onboarding',
    ],
    highlight: false,
  },
];

export const INITIAL_DEMOS: DigitalDemo[] = [
  {
    id: 'demo-receipt',
    titleMr: 'शाळा व क्लास डिजिटल पावती जनरेटर',
    titleEn: 'School & Institute Digital Receipt Tool',
    categoryMr: 'शाळा ऑटोमेशन',
    categoryEn: 'School Automation',
    descMr:
      'विद्यार्थ्याचे नाव, इयत्ता व फी भरून तात्काळ डिजिटल पावती तयार करणारे लाईव्ह HTML टूल तपासा.',
    descEn: 'Try our interactive HTML fee receipt generator for schools and classes.',
    isActive: true,
    htmlCode: `<!DOCTYPE html>
<html lang="mr">
<head>
<meta charset="UTF-8" />
<style>
  body { font-family: system-ui, sans-serif; background: #F6F8FB; color: #0F294A; margin: 0; padding: 20px; }
  .wrap { max-width: 720px; margin: 0 auto; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  @media (max-width: 640px) { .wrap { grid-template-columns: 1fr; } }
  .card { background: #fff; border: 1px solid #E2E8F0; border-radius: 12px; padding: 18px; }
  h3 { margin: 0 0 12px; font-size: 16px; color: #0F294A; }
  label { display: block; font-size: 12px; font-weight: 600; margin-bottom: 4px; color: #475569; }
  input, select { width: 100%; box-sizing: border-box; padding: 8px 10px; border: 1px solid #CBD5E1; border-radius: 8px; margin-bottom: 10px; font-size: 13px; }
  .receipt { border: 2px dashed #1E74C5; background: #F8FAFC; border-radius: 12px; padding: 18px; }
  .badge { display: inline-block; background: #22C55E; color: #fff; font-size: 11px; padding: 2px 8px; border-radius: 99px; font-weight: 700; }
  .amt { font-size: 24px; font-weight: 800; color: #F26A1B; margin: 8px 0; }
  .row { display: flex; justify-content: space-between; font-size: 12px; padding: 5px 0; border-bottom: 1px solid #E2E8F0; }
</style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <h3>माहिती भरा (Live Input)</h3>
      <label>शाळा / संस्थेचे नाव</label>
      <input id="school" value="न्यू इंग्लिश स्कूल, पुणे" oninput="upd()" />
      <label>विद्यार्थ्याचे नाव</label>
      <input id="student" value="आदित्य संतोष मोरे" oninput="upd()" />
      <label>इयत्ता / बॅच</label>
      <input id="std" value="इयत्ता १० वी (तुकडी अ)" oninput="upd()" />
      <label>फी रक्कम (₹)</label>
      <input id="fee" type="number" value="4500" oninput="upd()" />
    </div>
    <div class="receipt">
      <span class="badge">PAID · डिजिटल पावती</span>
      <h3 id="rSchool" style="margin-top:10px;">न्यू इंग्लिश स्कूल, पुणे</h3>
      <div class="amt" id="rFee">₹4,500</div>
      <div class="row"><span>विद्यार्थी:</span><strong id="rStudent">आदित्य संतोष मोरे</strong></div>
      <div class="row"><span>इयत्ता:</span><strong id="rStd">इयत्ता १० वी (तुकडी अ)</strong></div>
      <div class="row"><span>पावती क्र.:</span><strong>#MDW-2026-841</strong></div>
    </div>
  </div>
  <script>
    function upd() {
      document.getElementById('rSchool').textContent = document.getElementById('school').value || '-';
      document.getElementById('rStudent').textContent = document.getElementById('student').value || '-';
      document.getElementById('rStd').textContent = document.getElementById('std').value || '-';
      const v = Number(document.getElementById('fee').value) || 0;
      document.getElementById('rFee').textContent = '₹' + v.toLocaleString('en-IN');
    }
  </script>
</body>
</html>`,
  },
  {
    id: 'demo-gst-quote',
    titleMr: 'व्यवसाय GST बिल व कोटेशन कॅल्क्युलेटर',
    titleEn: 'Business GST Quotation Calculator',
    categoryMr: 'ऑफिस व बिलिंग',
    categoryEn: 'Billing & GST',
    descMr:
      'ग्राहकासाठी दर, संख्या आणि १८% GST नुसार त्वरित कोटेशन रक्कम मोजणारे लाईव्ह टूल.',
    descEn: 'Live interactive GST & quotation calculator built with clean HTML/JS.',
    isActive: true,
    htmlCode: `<!DOCTYPE html>
<html lang="mr">
<head>
<meta charset="UTF-8" />
<style>
  body { font-family: system-ui, sans-serif; background: #F6F8FB; color: #0F294A; margin: 0; padding: 20px; }
  .box { max-width: 560px; margin: 0 auto; background: #fff; border: 1px solid #E2E8F0; border-radius: 12px; padding: 20px; }
  h3 { margin: 0 0 14px; font-size: 17px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; }
  label { display: block; font-size: 12px; font-weight: 600; margin-bottom: 4px; }
  input, select { width: 100%; box-sizing: border-box; padding: 8px; border: 1px solid #CBD5E1; border-radius: 8px; }
  .summary { margin-top: 16px; background: #0F294A; color: #fff; border-radius: 10px; padding: 14px 16px; }
  .line { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 6px; }
  .total { font-size: 20px; font-weight: 800; color: #F26A1B; border-top: 1px solid rgba(255,255,255,0.2); padding-top: 8px; margin-top: 6px; }
</style>
</head>
<body>
  <div class="box">
    <h3>त्वरित GST कोटेशन कॅल्क्युलेटर</h3>
    <div class="grid">
      <div><label>मूळ किंमत (₹)</label><input id="price" type="number" value="5000" oninput="calc()" /></div>
      <div><label>संख्या (Qty)</label><input id="qty" type="number" value="2" oninput="calc()" /></div>
      <div><label>GST (%)</label><select id="gst" onchange="calc()"><option value="0">0%</option><option value="5">5%</option><option value="12">12%</option><option value="18" selected>18%</option></select></div>
    </div>
    <div class="summary">
      <div class="line"><span>Subtotal:</span><strong id="sub">₹10,000</strong></div>
      <div class="line"><span>GST रक्कम:</span><strong id="tax">₹1,800</strong></div>
      <div class="line total"><span>एकूण बिल:</span><span id="tot">₹11,800</span></div>
    </div>
  </div>
  <script>
    function calc() {
      const p = Number(document.getElementById('price').value) || 0;
      const q = Number(document.getElementById('qty').value) || 0;
      const g = Number(document.getElementById('gst').value) || 0;
      const s = p * q;
      const t = Math.round((s * g) / 100);
      document.getElementById('sub').textContent = '₹' + s.toLocaleString('en-IN');
      document.getElementById('tax').textContent = '₹' + t.toLocaleString('en-IN');
      document.getElementById('tot').textContent = '₹' + (s + t).toLocaleString('en-IN');
    }
  </script>
</body>
</html>`,
  },
  {
    id: 'demo-eshop',
    titleMr: 'डिजिटल दुकान व कार्ट मिनी-स्टोअर डेमो',
    titleEn: 'Mini E-Commerce Cart Store Demo',
    categoryMr: 'ई-कॉमर्स पोर्टल',
    categoryEn: 'E-Commerce',
    descMr:
      'ग्राहकांना उत्पादने निवडून WhatsApp/ऑर्डर बिलाची बेरीज पाहता येणारे मिनी वेब-स्टोअर.',
    descEn: 'Interactive mini online shop with live cart total calculation.',
    isActive: true,
    htmlCode: `<!DOCTYPE html>
<html lang="mr">
<head>
<meta charset="UTF-8" />
<style>
  body { font-family: system-ui, sans-serif; background: #F6F8FB; color: #0F294A; margin: 0; padding: 18px; }
  .shop { max-width: 660px; margin: 0 auto; }
  .items { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .item { background: #fff; border: 1px solid #E2E8F0; border-radius: 10px; padding: 14px; display: flex; justify-content: space-between; align-items: center; }
  button { background: #F26A1B; color: #fff; border: none; border-radius: 7px; padding: 7px 12px; font-weight: 700; cursor: pointer; font-size: 12px; }
  .cart { margin-top: 14px; background: #0F294A; color: #fff; padding: 14px 18px; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; }
</style>
</head>
<body>
  <div class="shop">
    <div class="items">
      <div class="item"><div><strong>माती परीक्षण किट</strong><div style="font-size:12px;color:#64748B;">₹1,200</div></div><button onclick="add(1200)">+ जोडा</button></div>
      <div class="item"><div><strong>ई-सेवा पॅकेज</strong><div style="font-size:12px;color:#64748B;">₹499</div></div><button onclick="add(499)">+ जोडा</button></div>
      <div class="item"><div><strong>उद्यम नोंदणी</strong><div style="font-size:12px;color:#64748B;">₹999</div></div><button onclick="add(999)">+ जोडा</button></div>
      <div class="item"><div><strong>डिजिटल व्हिजिटिंग कार्ड</strong><div style="font-size:12px;color:#64748B;">₹350</div></div><button onclick="add(350)">+ जोडा</button></div>
    </div>
    <div class="cart">
      <div>कार्टमधील वस्तू: <strong id="cnt">0</strong></div>
      <div>एकूण रक्कम: <strong id="sum" style="color:#F26A1B;font-size:18px;">₹0</strong></div>
      <button style="background:#22C55E;" onclick="cnt=0;total=0;render();">Clear</button>
    </div>
  </div>
  <script>
    let cnt = 0, total = 0;
    function add(p) { cnt++; total += p; render(); }
    function render() {
      document.getElementById('cnt').textContent = cnt;
      document.getElementById('sum').textContent = '₹' + total.toLocaleString('en-IN');
    }
  </script>
</body>
</html>`,
  },
];

export const DEFAULT_DEMO_HASHES: Record<string, string> = {
  'MDW-PUN-101': '7a060b262b7409ec8df15e8f69d0b957bd1fa82b3e91a843564ab7676d308dd5',
  'MDW-NSK-102': '894bd09dcefe7e17d242edb3d2f773aca0f138a7f42b834f586473550ff4e6af',
  'MDW-NGP-103': '2fef84baece5c3eff5ee037eabfdfd7c335acf6c9201fb2b645fb96db002b439',
};

export const DISTRICT_CODES: Record<string, string> = {
  पुणे: 'PUN',
  नाशिक: 'NSK',
  नागपूर: 'NGP',
  'छत्रपती संभाजीनगर': 'CSN',
  कोल्हापूर: 'KOP',
  सातारा: 'STR',
  सांगली: 'SGL',
  सोलापूर: 'SOL',
  अहमदनगर: 'AHM',
  ठाणे: 'THN',
  'मुंबई शहर': 'MUM',
  'मुंबई उपनगर': 'MUB',
  रायगड: 'RGD',
  रत्नागिरी: 'RTN',
  सिंधुदुर्ग: 'SND',
  जळगाव: 'JLG',
  धुळे: 'DHL',
  नंदुरबार: 'NDB',
  अमरावती: 'AMT',
  अकोला: 'AKL',
  बुलढाणा: 'BLD',
  यवतमाळ: 'YTL',
  वाशीम: 'WSM',
  लातूर: 'LTR',
  नांदेड: 'NND',
  बीड: 'BED',
  परभणी: 'PBN',
  जालना: 'JLN',
  धाराशिव: 'DRS',
  हिंगोली: 'HGL',
  चंद्रपूर: 'CDP',
  गडचिरोली: 'GDC',
  गोंदिया: 'GND',
  भंडारा: 'BND',
  वर्धा: 'WRD',
  पालघर: 'PLG',
};

export function generateOfficerLoginId(districtMr: string, existing: Executive[]): string {
  const distCode = DISTRICT_CODES[districtMr] || 'MAH';
  let seq = 101 + existing.length;
  let candidate = `MDW-${distCode}-${seq}`;
  const used = new Set(existing.map((e) => e.loginId.toUpperCase()));
  while (used.has(candidate.toUpperCase())) {
    seq += 1;
    candidate = `MDW-${distCode}-${seq}`;
  }
  return candidate;
}

export async function hashOfficerPassword(password: string, loginId: string): Promise<string> {
  const normalizedId = loginId.trim().toUpperCase();
  const payload = `${normalizedId}:${password}`;
  const bytes = new TextEncoder().encode(payload);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const DEFAULT_ADMIN_PASSWORD_HASH =
  'c67c69812b5d57ebcd21194ac8b29b9f12b161338ba7b79094b07055824d2045';

export async function hashAdminPassword(password: string): Promise<string> {
  const payload = `ADMIN:${password}`;
  const bytes = new TextEncoder().encode(payload);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const INITIAL_EXECUTIVES: Executive[] = [
  {
    id: 'exec_rahul',
    nameMr: 'राहुल देशमुख',
    nameEn: 'Rahul Deshmukh',
    districtMr: 'पुणे',
    districtEn: 'Pune',
    talukaMr: 'बारामती',
    code: 'MDW-PUN-101',
    loginId: 'MDW-PUN-101',
    passwordHash: DEFAULT_DEMO_HASHES['MDW-PUN-101'],
    approvalStatus: 'Approved',
    registeredAt: '2026-11-01',
    phone: '+91 98230 11223',
    email: 'rahul.deshmukh@mahadigiweb.in',
    payableBalance: 4500,
    totalSettled: 18500,
    isActive: true,
  },
  {
    id: 'exec_ganesh',
    nameMr: 'गणेश पाटील',
    nameEn: 'Ganesh Patil',
    districtMr: 'नाशिक',
    districtEn: 'Nashik',
    talukaMr: 'निफाड',
    code: 'MDW-NSK-102',
    loginId: 'MDW-NSK-102',
    passwordHash: DEFAULT_DEMO_HASHES['MDW-NSK-102'],
    approvalStatus: 'Approved',
    registeredAt: '2026-11-03',
    phone: '+91 98230 44556',
    email: 'ganesh.patil@mahadigiweb.in',
    payableBalance: 3200,
    totalSettled: 14200,
    isActive: true,
  },
  {
    id: 'exec_sachin',
    nameMr: 'सचिन कांबळे',
    nameEn: 'Sachin Kamble',
    districtMr: 'नागपूर',
    districtEn: 'Nagpur',
    talukaMr: 'रामटेक',
    code: 'MDW-NGP-103',
    loginId: 'MDW-NGP-103',
    passwordHash: DEFAULT_DEMO_HASHES['MDW-NGP-103'],
    approvalStatus: 'Approved',
    registeredAt: '2026-11-05',
    phone: '+91 98230 77889',
    email: 'sachin.kamble@mahadigiweb.in',
    payableBalance: 2800,
    totalSettled: 12000,
    isActive: true,
  },
];

export const INITIAL_WORK_LOGS: WorkLogEntry[] = [
  {
    id: 'WRK-1041',
    executiveId: 'exec_rahul',
    workDate: '2026-12-08',
    taskType: 'नवीन ग्राहक नोंदणी',
    district: 'पुणे',
    clientName: 'सह्याद्री अ‍ॅग्रो एजन्सी, बारामती',
    amount: 2500,
    proofNote: 'GST व फोटो पावती #BAR-882',
    status: 'Pending',
    createdAt: '2026-12-08 10:15',
  },
  {
    id: 'WRK-1042',
    executiveId: 'exec_ganesh',
    workDate: '2026-12-08',
    taskType: 'ऑर्डर बुकिंग',
    district: 'नाशिक',
    clientName: 'गोदावरी कृषी सेवा केंद्र, निफाड',
    amount: 1800,
    proofNote: 'बुकिंग पावती #NSK-409',
    status: 'Pending',
    createdAt: '2026-12-08 11:05',
  },
  {
    id: 'WRK-1043',
    executiveId: 'exec_sachin',
    workDate: '2026-12-07',
    taskType: 'डीलर भेट',
    district: 'नागपूर',
    clientName: 'विदर्भ डिजिटल झोन, रामटेक',
    amount: 1500,
    proofNote: 'व्हिजिट सेल्फी व स्वाक्षरी फॉर्म #NGP-215',
    status: 'Pending',
    createdAt: '2026-12-07 16:40',
  },
  {
    id: 'WRK-1038',
    executiveId: 'exec_rahul',
    workDate: '2026-12-05',
    taskType: 'ऑर्डर बुकिंग',
    district: 'पुणे',
    clientName: 'न्यू इंग्लिश स्कूल, इंदापूर',
    amount: 2500,
    proofNote: 'स्कूल ऑटोमेशन अ‍ॅडव्हान्स पावती #IND-118',
    status: 'Approved',
    createdAt: '2026-12-05 14:20',
  },
  {
    id: 'WRK-1035',
    executiveId: 'exec_rahul',
    workDate: '2026-12-03',
    taskType: 'नवीन ग्राहक नोंदणी',
    district: 'पुणे',
    clientName: 'माऊली ई-सेवा केंद्र, दौंड',
    amount: 2000,
    proofNote: 'पोर्टल सबस्क्रिप्शन पावती #DND-904',
    status: 'Approved',
    createdAt: '2026-12-03 12:10',
  },
  {
    id: 'WRK-1033',
    executiveId: 'exec_ganesh',
    workDate: '2026-12-04',
    taskType: 'ऑर्डर बुकिंग',
    district: 'नाशिक',
    clientName: 'किसान स्मार्ट मार्ट, सिन्नर',
    amount: 3200,
    proofNote: 'ई-कॉमर्स पॅकेज पावती #SIN-311',
    status: 'Approved',
    createdAt: '2026-12-04 15:30',
  },
  {
    id: 'WRK-1031',
    executiveId: 'exec_sachin',
    workDate: '2026-12-02',
    taskType: 'फील्ड व्हिजिट',
    district: 'नागपूर',
    clientName: 'सेंट्रल इंडिया हार्डवेअर, कामठी',
    amount: 2800,
    proofNote: 'अधिकृत करार प्रत #KMT-502',
    status: 'Approved',
    createdAt: '2026-12-02 17:00',
  },
  {
    id: 'WRK-1029',
    executiveId: 'exec_rahul',
    workDate: '2026-12-01',
    taskType: 'फील्ड व्हिजिट',
    district: 'पुणे',
    clientName: 'अपूर्ण संपर्क नोंद',
    amount: 900,
    proofNote: 'पावती क्रमांक जोडलेला नाही',
    status: 'Rejected',
    rejectionReason: 'ग्राहक स्वाक्षरी व पावती अपूर्ण आहे.',
    createdAt: '2026-12-01 09:45',
  },
];

export const INITIAL_PAYOUTS: PayoutRecord[] = [
  {
    id: 'PAY-901',
    executiveId: 'exec_rahul',
    executiveName: 'राहुल देशमुख',
    district: 'पुणे',
    amount: 18500,
    settledDate: '2026-11-30',
    reference: 'UTR-MH261130981',
    note: 'नोव्हेंबर २०२६ मासिक पगार सेटलमेंट',
  },
  {
    id: 'PAY-902',
    executiveId: 'exec_ganesh',
    executiveName: 'गणेश पाटील',
    district: 'नाशिक',
    amount: 14200,
    settledDate: '2026-11-30',
    reference: 'UTR-MH261130982',
    note: 'नोव्हेंबर २०२६ मासिक पगार सेटलमेंट',
  },
  {
    id: 'PAY-903',
    executiveId: 'exec_sachin',
    executiveName: 'सचिन कांबळे',
    district: 'नागपूर',
    amount: 12000,
    settledDate: '2026-11-30',
    reference: 'UTR-MH261130983',
    note: 'नोव्हेंबर २०२६ मासिक पगार सेटलमेंट',
  },
];

export const INITIAL_PORTAL_STATE: PortalState = {
  brand: INITIAL_BRAND,
  heroSlides: INITIAL_HERO_SLIDES,
  services: INITIAL_SERVICES,
  packages: INITIAL_PACKAGES,
  demos: INITIAL_DEMOS,
  executives: INITIAL_EXECUTIVES,
  workLogs: INITIAL_WORK_LOGS,
  payouts: INITIAL_PAYOUTS,
  inquiries: [],
  baseExecutiveCount: 345,
  authorizedAdminEmails: ['mydigiweb111@gmail.com'],
  adminPasswordHash: DEFAULT_ADMIN_PASSWORD_HASH,
};

const STORAGE_KEY = 'maha_digiweb_portal_state_v2';

function migrateExecutive(raw: Partial<Executive>, idx: number): Executive {
  const fallback = INITIAL_EXECUTIVES.find((e) => e.id === raw.id);
  const loginId = raw.loginId || fallback?.loginId || raw.code || `MDW-MAH-${101 + idx}`;
  const passwordHash =
    raw.passwordHash ||
    fallback?.passwordHash ||
    DEFAULT_DEMO_HASHES[loginId] ||
    DEFAULT_DEMO_HASHES['MDW-PUN-101'];
  return {
    id: raw.id || `exec_${idx + 1}`,
    nameMr: raw.nameMr || 'सेल्स ऑफिसर',
    nameEn: raw.nameEn || raw.nameMr || 'Sales Officer',
    districtMr: raw.districtMr || 'पुणे',
    districtEn: raw.districtEn || raw.districtMr || 'Pune',
    talukaMr: raw.talukaMr || raw.districtMr || 'पुणे',
    code: raw.code || loginId,
    loginId,
    passwordHash,
    approvalStatus: raw.approvalStatus || 'Approved',
    registeredAt: raw.registeredAt || '2026-11-01',
    phone: raw.phone || '',
    email: raw.email || '',
    payableBalance: typeof raw.payableBalance === 'number' ? raw.payableBalance : 0,
    totalSettled: typeof raw.totalSettled === 'number' ? raw.totalSettled : 0,
    isActive: typeof raw.isActive === 'boolean' ? raw.isActive : true,
  };
}

export function loadPortalState(): PortalState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_PORTAL_STATE;
    const parsed = JSON.parse(raw) as Partial<PortalState>;
    return {
      brand: parsed.brand ? { ...INITIAL_BRAND, ...parsed.brand } : INITIAL_BRAND,
      heroSlides:
        Array.isArray(parsed.heroSlides) && parsed.heroSlides.length > 0
          ? parsed.heroSlides
          : INITIAL_HERO_SLIDES,
      services: Array.isArray(parsed.services) ? parsed.services : INITIAL_SERVICES,
      packages: Array.isArray(parsed.packages) ? parsed.packages : INITIAL_PACKAGES,
      demos: Array.isArray(parsed.demos) ? parsed.demos : INITIAL_DEMOS,
      executives:
        Array.isArray(parsed.executives) && parsed.executives.length > 0
          ? parsed.executives.map((ex, i) => migrateExecutive(ex, i))
          : INITIAL_EXECUTIVES,
      workLogs: Array.isArray(parsed.workLogs) ? parsed.workLogs : INITIAL_WORK_LOGS,
      payouts: Array.isArray(parsed.payouts) ? parsed.payouts : INITIAL_PAYOUTS,
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
      baseExecutiveCount:
        typeof parsed.baseExecutiveCount === 'number' ? parsed.baseExecutiveCount : 345,
      authorizedAdminEmails:
        Array.isArray(parsed.authorizedAdminEmails) && parsed.authorizedAdminEmails.length > 0
          ? parsed.authorizedAdminEmails
          : ['mydigiweb111@gmail.com'],
      adminPasswordHash: parsed.adminPasswordHash || DEFAULT_ADMIN_PASSWORD_HASH,
    };
  } catch {
    return INITIAL_PORTAL_STATE;
  }
}

export function savePortalState(state: PortalState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export const MAHARASHTRA_DISTRICTS_LIST = [
  'पुणे',
  'नाशिक',
  'नागपूर',
  'छत्रपती संभाजीनगर',
  'कोल्हापूर',
  'सातारा',
  'सांगली',
  'सोलापूर',
  'अहमदनगर',
  'ठाणे',
  'मुंबई शहर',
  'मुंबई उपनगर',
  'रायगड',
  'रत्नागिरी',
  'सिंधुदुर्ग',
  'जळगाव',
  'धुळे',
  'नंदुरबार',
  'अमरावती',
  'अकोला',
  'बुलढाणा',
  'यवतमाळ',
  'वाशीम',
  'लातूर',
  'नांदेड',
  'बीड',
  'परभणी',
  'जालना',
  'धाराशिव',
  'हिंगोली',
  'चंद्रपूर',
  'गडचिरोली',
  'गोंदिया',
  'भंडारा',
  'वर्धा',
  'पालघर',
];
