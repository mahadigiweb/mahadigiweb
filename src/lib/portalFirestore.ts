import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BrandSettings,
  DEFAULT_ADMIN_PASSWORD_HASH,
  DigitalDemo,
  DISTRICT_CODES,
  DownloadCountByItem,
  DownloadStats,
  Executive,
  HeroSlide,
  INITIAL_BRAND,
  INITIAL_DEMOS,
  INITIAL_EXECUTIVES,
  INITIAL_HERO_SLIDES,
  INITIAL_PACKAGES,
  INITIAL_PAYOUTS,
  INITIAL_PORTAL_STATE,
  INITIAL_SERVICES,
  INITIAL_WORK_LOGS,
  PayoutRecord,
  PortalService,
  PortalState,
  PricingPackage,
  RecentDownloadItem,
  RecentVisitItem,
  ServiceInquiry,
  TaskType,
  VisitorStats,
  WorkLogEntry,
  getWorkCommission,
  hashOfficerPassword,
  sanitizeSoftwareUrl,
} from '../data/digiwebStore';
import { sanitizeGaMeasurementId } from './analytics';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from './firebase';

export function toSafeEmailKey(email: string): string {
  const cleaned = email
    .trim()
    .toLowerCase()
    .replace(/@/g, '_at_')
    .replace(/\./g, '_dot_')
    .replace(/[^a-zA-Z0-9_-]/g, '_');
  return cleaned.slice(0, 120) || 'unknown_email';
}

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  const s = typeof val === 'string' ? val.trim() : fallback;
  return s.slice(0, maxLen);
}

function toSafeId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '_');
  return cleaned.slice(0, 120) || `id_${Date.now()}`;
}

function buildExecutivePayload(exec: Executive) {
  return {
    id: toSafeId(exec.id),
    nameMr: clampStr(exec.nameMr, 120, 'सेल्स ऑफिसर'),
    nameEn: clampStr(exec.nameEn || exec.nameMr, 120, 'Sales Officer'),
    districtMr: clampStr(exec.districtMr, 60, 'पुणे'),
    districtEn: clampStr(exec.districtEn || exec.districtMr, 60, 'Pune'),
    talukaMr: clampStr(exec.talukaMr || exec.districtMr, 60, 'पुणे'),
    code: clampStr(exec.code || exec.loginId, 40, exec.loginId).slice(0, 40),
    loginId: exec.loginId.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 40),
    passwordHash: exec.passwordHash,
    approvalStatus: exec.approvalStatus,
    registeredAt: clampStr(exec.registeredAt || new Date().toISOString().slice(0, 10), 32),
    phone: clampStr(exec.phone, 24, '0000000000').padEnd(8, '0'),
    email: clampStr(exec.email.toLowerCase(), 120, 'officer@mahadigiweb.in'),
    payableBalance: Math.max(0, Math.min(100000000, Number(exec.payableBalance) || 0)),
    totalSettled: Math.max(0, Math.min(100000000, Number(exec.totalSettled) || 0)),
    isActive: Boolean(exec.isActive),
    updatedAt: serverTimestamp(),
  };
}

function buildLookupPayload(exec: Executive) {
  return {
    executiveId: toSafeId(exec.id),
    loginId: exec.loginId.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 40),
    email: clampStr(exec.email.toLowerCase(), 120, 'officer@mahadigiweb.in'),
    passwordHash: exec.passwordHash,
    approvalStatus: exec.approvalStatus,
    isActive: Boolean(exec.isActive),
    updatedAt: serverTimestamp(),
  };
}

function buildWorkLogPayload(w: WorkLogEntry) {
  return {
    id: toSafeId(w.id),
    executiveId: toSafeId(w.executiveId),
    workDate: clampStr(w.workDate, 32, new Date().toISOString().slice(0, 10)),
    taskType: clampStr(w.taskType, 80, 'नवीन ग्राहक नोंदणी'),
    district: clampStr(w.district, 60, 'पुणे'),
    clientName: clampStr(w.clientName, 140, 'Client'),
    amount: Math.max(0, Math.min(10000000, Number(w.amount) || 0)),
    commissionAmount: getWorkCommission(w),
    proofNote: clampStr(w.proofNote || '', 300),
    status: w.status,
    rejectionReason: clampStr(w.rejectionReason || '', 300),
    createdAt: clampStr(w.createdAt, 40, new Date().toISOString().slice(0, 16)),
    updatedAt: serverTimestamp(),
  };
}

export async function ensureSeededInFirestore(currentState: PortalState): Promise<void> {
  const cfgRef = doc(db, 'portal_config', 'main');
  try {
    const cfgSnap = await getDoc(cfgRef);
    if (cfgSnap.exists()) return;

    const batch = writeBatch(db);

    batch.set(cfgRef, {
      titleMr: clampStr(currentState.brand.titleMr, 100, INITIAL_BRAND.titleMr),
      titleEn: clampStr(currentState.brand.titleEn, 100, INITIAL_BRAND.titleEn),
      subtitleMr: clampStr(currentState.brand.subtitleMr, 140, INITIAL_BRAND.subtitleMr),
      subtitleEn: clampStr(currentState.brand.subtitleEn, 140, INITIAL_BRAND.subtitleEn),
      logoUrl: clampStr(currentState.brand.logoUrl, 200000),
      logoIcon: clampStr(currentState.brand.logoIcon, 80, INITIAL_BRAND.logoIcon),
      whatsappNumber: clampStr(currentState.brand.whatsappNumber, 24, INITIAL_BRAND.whatsappNumber),
      gaMeasurementId: sanitizeGaMeasurementId(currentState.brand.gaMeasurementId),
      baseExecutiveCount: currentState.baseExecutiveCount ?? 345,
      updatedAt: serverTimestamp(),
    });

    const emails = Array.from(
      new Set([ADMIN_EMAIL.toLowerCase(), ...currentState.authorizedAdminEmails.map((e) => e.toLowerCase())])
    ).slice(0, 10);

    batch.set(doc(db, 'portal_admin_access', 'primary'), {
      email: ADMIN_EMAIL.toLowerCase(),
      authorizedEmails: emails,
      adminPasswordHash: currentState.adminPasswordHash || DEFAULT_ADMIN_PASSWORD_HASH,
      updatedAt: serverTimestamp(),
    });

    (currentState.heroSlides.length ? currentState.heroSlides : INITIAL_HERO_SLIDES).forEach(
      (slide, i) => {
        const sid = toSafeId(slide.id);
        batch.set(doc(db, 'portal_slides', sid), {
          id: sid,
          titleMr: clampStr(slide.titleMr, 140, 'स्लाइड'),
          titleEn: clampStr(slide.titleEn || slide.titleMr, 140, 'Slide'),
          captionMr: clampStr(slide.captionMr, 320),
          captionEn: clampStr(slide.captionEn || slide.captionMr, 320),
          imageUrl: clampStr(slide.imageUrl, 600000),
          order: typeof slide.order === 'number' ? slide.order : i + 1,
          updatedAt: serverTimestamp(),
        });
      }
    );

    (currentState.services.length ? currentState.services : INITIAL_SERVICES).forEach((svc, i) => {
      const sid = toSafeId(svc.id);
      batch.set(doc(db, 'portal_services', sid), {
        id: sid,
        icon: clampStr(svc.icon, 80, 'fa-solid fa-globe'),
        accent: clampStr(svc.accent, 20, '#1E74C5'),
        titleMr: clampStr(svc.titleMr, 140, 'सेवा'),
        titleEn: clampStr(svc.titleEn || svc.titleMr, 140, 'Service'),
        descMr: clampStr(svc.descMr, 600),
        descEn: clampStr(svc.descEn || svc.descMr, 600),
        tagMr: clampStr(svc.tagMr, 60, 'सेवा'),
        tagEn: clampStr(svc.tagEn || svc.tagMr, 60, 'Service'),
        softwareDownloadUrl: sanitizeSoftwareUrl(svc.softwareDownloadUrl),
        order: i + 1,
        updatedAt: serverTimestamp(),
      });
    });

    (currentState.packages.length ? currentState.packages : INITIAL_PACKAGES).forEach((pkg, i) => {
      const pid = toSafeId(pkg.id);
      batch.set(doc(db, 'portal_packages', pid), {
        id: pid,
        nameMr: clampStr(pkg.nameMr, 120, 'पॅकेज'),
        nameEn: clampStr(pkg.nameEn || pkg.nameMr, 120, 'Package'),
        priceMr: clampStr(pkg.priceMr, 40, '₹0'),
        priceEn: clampStr(pkg.priceEn || pkg.priceMr, 40, '₹0'),
        descMr: clampStr(pkg.descMr, 360),
        descEn: clampStr(pkg.descEn || pkg.descMr, 360),
        featuresMr: pkg.featuresMr.slice(0, 20).map((f) => clampStr(f, 160)),
        featuresEn: pkg.featuresEn.slice(0, 20).map((f) => clampStr(f, 160)),
        softwareDownloadUrl: sanitizeSoftwareUrl(pkg.softwareDownloadUrl),
        highlight: Boolean(pkg.highlight),
        order: i + 1,
        updatedAt: serverTimestamp(),
      });
    });

    (currentState.demos.length ? currentState.demos : INITIAL_DEMOS).forEach((demo) => {
      const did = toSafeId(demo.id);
      batch.set(doc(db, 'portal_demos', did), {
        id: did,
        titleMr: clampStr(demo.titleMr, 140, 'डेमो'),
        titleEn: clampStr(demo.titleEn || demo.titleMr, 140, 'Demo'),
        categoryMr: clampStr(demo.categoryMr, 60, 'वेब टूल'),
        categoryEn: clampStr(demo.categoryEn || demo.categoryMr, 60, 'Web Tool'),
        descMr: clampStr(demo.descMr, 400),
        descEn: clampStr(demo.descEn || demo.descMr, 400),
        htmlCode: clampStr(demo.htmlCode, 150000, '<p>Demo</p>'),
        isActive: Boolean(demo.isActive),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();

    // Seed executives, work logs, and payouts only for missing records so self-registrations are never overwritten
    const execBatch = writeBatch(db);
    for (const ex of currentState.executives.length ? currentState.executives : INITIAL_EXECUTIVES) {
      const eid = toSafeId(ex.id);
      const exSnap = await getDoc(doc(db, 'portal_executives', eid));
      if (!exSnap.exists()) {
        const payload = buildExecutivePayload(ex);
        execBatch.set(doc(db, 'portal_executives', eid), payload);
        execBatch.set(doc(db, 'portal_officer_lookup', payload.loginId), buildLookupPayload(ex));
        execBatch.set(doc(db, 'portal_officer_email', toSafeEmailKey(ex.email)), {
          executiveId: eid,
          loginId: payload.loginId,
          updatedAt: serverTimestamp(),
        });
      }
    }

    for (const w of currentState.workLogs.length ? currentState.workLogs : INITIAL_WORK_LOGS) {
      const wid = toSafeId(w.id);
      const wSnap = await getDoc(doc(db, 'portal_work_logs', wid));
      if (!wSnap.exists()) {
        execBatch.set(doc(db, 'portal_work_logs', wid), buildWorkLogPayload(w));
      }
    }

    for (const p of currentState.payouts.length ? currentState.payouts : INITIAL_PAYOUTS) {
      const pid = toSafeId(p.id);
      const pSnap = await getDoc(doc(db, 'portal_payouts', pid));
      if (!pSnap.exists() && p.amount > 0) {
        execBatch.set(doc(db, 'portal_payouts', pid), {
          id: pid,
          executiveId: toSafeId(p.executiveId),
          executiveName: clampStr(p.executiveName, 120, 'Officer'),
          district: clampStr(p.district, 60, 'पुणे'),
          amount: Math.max(1, Math.min(100000000, Number(p.amount) || 1)),
          settledDate: clampStr(p.settledDate, 32, '2026-11-30'),
          reference: clampStr(p.reference, 100, 'UTR'),
          note: clampStr(p.note, 300),
          createdAt: serverTimestamp(),
        });
      }
    }

    await execBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'portal_config/main');
  }
}

export function subscribePublicPortalData(
  callbacks: {
    onConfig: (brand: BrandSettings, baseExecutiveCount: number) => void;
    onAdminAccess: (authorizedAdminEmails: string[], adminPasswordHash: string) => void;
    onSlides: (slides: HeroSlide[]) => void;
    onServices: (services: PortalService[]) => void;
    onPackages: (packages: PricingPackage[]) => void;
    onDemos: (demos: DigitalDemo[]) => void;
  }
): () => void {
  const unsubs: (() => void)[] = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'portal_config', 'main'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        callbacks.onConfig(
          {
            titleMr: d.titleMr || INITIAL_BRAND.titleMr,
            titleEn: d.titleEn || INITIAL_BRAND.titleEn,
            subtitleMr: d.subtitleMr || INITIAL_BRAND.subtitleMr,
            subtitleEn: d.subtitleEn || INITIAL_BRAND.subtitleEn,
            logoUrl: typeof d.logoUrl === 'string' ? d.logoUrl : '',
            logoIcon: d.logoIcon || INITIAL_BRAND.logoIcon,
            whatsappNumber:
              typeof d.whatsappNumber === 'string' ? d.whatsappNumber : INITIAL_BRAND.whatsappNumber,
            gaMeasurementId:
              typeof d.gaMeasurementId === 'string' ? d.gaMeasurementId : '',
          },
          typeof d.baseExecutiveCount === 'number' ? d.baseExecutiveCount : 345
        );
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'portal_config/main')
    )
  );

  unsubs.push(
    onSnapshot(
      doc(db, 'portal_admin_access', 'primary'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        const emails = Array.isArray(d.authorizedEmails)
          ? d.authorizedEmails.map((e: unknown) => String(e).toLowerCase())
          : [ADMIN_EMAIL.toLowerCase()];
        const hash = typeof d.adminPasswordHash === 'string' ? d.adminPasswordHash : DEFAULT_ADMIN_PASSWORD_HASH;
        callbacks.onAdminAccess(emails, hash);
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'portal_admin_access/primary')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'portal_slides'), orderBy('order', 'asc'), limit(30)),
      (snap) => {
        if (snap.empty) return;
        const items: HeroSlide[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: v.id || d.id,
            titleMr: v.titleMr || '',
            titleEn: v.titleEn || '',
            captionMr: v.captionMr || '',
            captionEn: v.captionEn || '',
            imageUrl: v.imageUrl || '',
            order: typeof v.order === 'number' ? v.order : 1,
          };
        });
        callbacks.onSlides(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'portal_slides')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'portal_services'), orderBy('order', 'asc'), limit(50)),
      (snap) => {
        if (snap.empty) return;
        const items: PortalService[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: v.id || d.id,
            icon: v.icon || 'fa-solid fa-globe',
            accent: v.accent || '#1E74C5',
            titleMr: v.titleMr || '',
            titleEn: v.titleEn || '',
            descMr: v.descMr || '',
            descEn: v.descEn || '',
            tagMr: v.tagMr || '',
            tagEn: v.tagEn || '',
            softwareDownloadUrl:
              typeof v.softwareDownloadUrl === 'string' ? v.softwareDownloadUrl : '',
          };
        });
        callbacks.onServices(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'portal_services')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'portal_packages'), orderBy('order', 'asc'), limit(30)),
      (snap) => {
        if (snap.empty) return;
        const items: PricingPackage[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: v.id || d.id,
            nameMr: v.nameMr || '',
            nameEn: v.nameEn || '',
            priceMr: v.priceMr || '',
            priceEn: v.priceEn || '',
            descMr: v.descMr || '',
            descEn: v.descEn || '',
            featuresMr: Array.isArray(v.featuresMr) ? v.featuresMr : [],
            featuresEn: Array.isArray(v.featuresEn) ? v.featuresEn : [],
            softwareDownloadUrl:
              typeof v.softwareDownloadUrl === 'string' ? v.softwareDownloadUrl : '',
            highlight: Boolean(v.highlight),
          };
        });
        callbacks.onPackages(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'portal_packages')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'portal_demos'), limit(40)),
      (snap) => {
        if (snap.empty) return;
        const items: DigitalDemo[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: v.id || d.id,
            titleMr: v.titleMr || '',
            titleEn: v.titleEn || '',
            categoryMr: v.categoryMr || '',
            categoryEn: v.categoryEn || '',
            descMr: v.descMr || '',
            descEn: v.descEn || '',
            htmlCode: v.htmlCode || '',
            isActive: Boolean(v.isActive),
          };
        });
        callbacks.onDemos(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'portal_demos')
    )
  );

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

export function subscribeAdminPortalData(callbacks: {
  onExecutives: (executives: Executive[]) => void;
  onWorkLogs: (workLogs: WorkLogEntry[]) => void;
  onPayouts: (payouts: PayoutRecord[]) => void;
  onInquiries: (inquiries: ServiceInquiry[]) => void;
}): () => void {
  const unsubs: (() => void)[] = [];

  unsubs.push(
    onSnapshot(
      query(collection(db, 'portal_executives'), limit(200)),
      (snap) => {
        if (snap.empty) return;
        const list: Executive[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: v.id || d.id,
            nameMr: v.nameMr || '',
            nameEn: v.nameEn || '',
            districtMr: v.districtMr || '',
            districtEn: v.districtEn || '',
            talukaMr: v.talukaMr || '',
            code: v.code || v.loginId || '',
            loginId: v.loginId || v.code || '',
            passwordHash: v.passwordHash || '',
            approvalStatus: v.approvalStatus || 'Pending',
            registeredAt: v.registeredAt || '',
            phone: v.phone || '',
            email: v.email || '',
            payableBalance: typeof v.payableBalance === 'number' ? v.payableBalance : 0,
            totalSettled: typeof v.totalSettled === 'number' ? v.totalSettled : 0,
            isActive: Boolean(v.isActive),
          };
        });
        list.sort((a, b) => (b.registeredAt || '').localeCompare(a.registeredAt || ''));
        callbacks.onExecutives(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'portal_executives')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'portal_work_logs'), limit(200)),
      (snap) => {
        if (snap.empty) return;
        const list: WorkLogEntry[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: v.id || d.id,
            executiveId: v.executiveId || '',
            workDate: v.workDate || '',
            taskType: (v.taskType || 'नवीन ग्राहक नोंदणी') as TaskType,
            district: v.district || '',
            clientName: v.clientName || '',
            amount: typeof v.amount === 'number' ? v.amount : 0,
            commissionAmount: typeof v.commissionAmount === 'number' ? v.commissionAmount : undefined,
            proofNote: v.proofNote || '',
            status: v.status || 'Pending',
            rejectionReason: v.rejectionReason || undefined,
            createdAt: v.createdAt || '',
          };
        });
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        callbacks.onWorkLogs(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'portal_work_logs')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'portal_payouts'), limit(200)),
      (snap) => {
        if (snap.empty) return;
        const list: PayoutRecord[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: v.id || d.id,
            executiveId: v.executiveId || '',
            executiveName: v.executiveName || '',
            district: v.district || '',
            amount: typeof v.amount === 'number' ? v.amount : 0,
            settledDate: v.settledDate || '',
            reference: v.reference || '',
            note: v.note || '',
          };
        });
        list.sort((a, b) => b.settledDate.localeCompare(a.settledDate));
        callbacks.onPayouts(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'portal_payouts')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'portal_inquiries'), limit(200)),
      (snap) => {
        const list: ServiceInquiry[] = snap.docs.map((d) => {
          const v = d.data();
          let createdIso = new Date().toISOString();
          if (typeof v.createdAt === 'string') {
            createdIso = v.createdAt;
          } else if (
            v.createdAt &&
            typeof v.createdAt === 'object' &&
            typeof (v.createdAt as { toDate?: () => Date }).toDate === 'function'
          ) {
            createdIso = (v.createdAt as { toDate: () => Date }).toDate().toISOString();
          }
          return {
            id: v.id || d.id,
            name: v.name || '',
            phone: v.phone || '',
            district: v.district || '',
            service: v.service || '',
            status: v.status === 'Completed' ? 'Completed' : 'Pending',
            completedAt: typeof v.completedAt === 'string' ? v.completedAt : undefined,
            adminNote: typeof v.adminNote === 'string' ? v.adminNote : undefined,
            createdAt: createdIso,
          };
        });
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        callbacks.onInquiries(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'portal_inquiries')
    )
  );

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

export function subscribeOfficerSessionData(
  executiveId: string,
  callbacks: {
    onExecutive: (exec: Executive) => void;
    onWorkLogs: (logs: WorkLogEntry[]) => void;
    onPayouts: (payouts: PayoutRecord[]) => void;
  }
): () => void {
  const unsubs: (() => void)[] = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'portal_executives', executiveId),
      (snap) => {
        if (!snap.exists()) return;
        const v = snap.data();
        callbacks.onExecutive({
          id: v.id || snap.id,
          nameMr: v.nameMr || '',
          nameEn: v.nameEn || '',
          districtMr: v.districtMr || '',
          districtEn: v.districtEn || '',
          talukaMr: v.talukaMr || '',
          code: v.code || v.loginId || '',
          loginId: v.loginId || v.code || '',
          passwordHash: v.passwordHash || '',
          approvalStatus: v.approvalStatus || 'Pending',
          registeredAt: v.registeredAt || '',
          phone: v.phone || '',
          email: v.email || '',
          payableBalance: typeof v.payableBalance === 'number' ? v.payableBalance : 0,
          totalSettled: typeof v.totalSettled === 'number' ? v.totalSettled : 0,
          isActive: Boolean(v.isActive),
        });
      },
      (error) => handleFirestoreError(error, OperationType.GET, `portal_executives/${executiveId}`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'portal_work_logs'), where('executiveId', '==', executiveId), limit(100)),
      (snap) => {
        if (snap.empty) return;
        const list: WorkLogEntry[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: v.id || d.id,
            executiveId: v.executiveId || '',
            workDate: v.workDate || '',
            taskType: (v.taskType || 'नवीन ग्राहक नोंदणी') as TaskType,
            district: v.district || '',
            clientName: v.clientName || '',
            amount: typeof v.amount === 'number' ? v.amount : 0,
            commissionAmount: typeof v.commissionAmount === 'number' ? v.commissionAmount : undefined,
            proofNote: v.proofNote || '',
            status: v.status || 'Pending',
            rejectionReason: v.rejectionReason || undefined,
            createdAt: v.createdAt || '',
          };
        });
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        callbacks.onWorkLogs(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'portal_work_logs')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'portal_payouts'), where('executiveId', '==', executiveId), limit(100)),
      (snap) => {
        if (snap.empty) return;
        const list: PayoutRecord[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: v.id || d.id,
            executiveId: v.executiveId || '',
            executiveName: v.executiveName || '',
            district: v.district || '',
            amount: typeof v.amount === 'number' ? v.amount : 0,
            settledDate: v.settledDate || '',
            reference: v.reference || '',
            note: v.note || '',
          };
        });
        list.sort((a, b) => b.settledDate.localeCompare(a.settledDate));
        callbacks.onPayouts(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'portal_payouts')
    )
  );

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

// --- Officer Login, Registration & Password Reset (Cross-Device) ---

export async function fetchSyncedAdminAccess(): Promise<{
  authorizedEmails: string[];
  adminPasswordHash: string;
} | null> {
  try {
    const snap = await getDoc(doc(db, 'portal_admin_access', 'primary'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      authorizedEmails: Array.isArray(d.authorizedEmails)
        ? d.authorizedEmails.map((e: unknown) => String(e).toLowerCase())
        : [ADMIN_EMAIL.toLowerCase()],
      adminPasswordHash:
        typeof d.adminPasswordHash === 'string'
          ? d.adminPasswordHash
          : DEFAULT_ADMIN_PASSWORD_HASH,
    };
  } catch {
    return null;
  }
}

export async function lookupOfficerByIdentifierInFirestore(
  identifier: string
): Promise<Executive | null> {
  const raw = identifier.trim();
  if (!raw) return null;

  let loginId = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (raw.includes('@')) {
    const emailSnap = await getDoc(doc(db, 'portal_officer_email', toSafeEmailKey(raw)));
    if (!emailSnap.exists()) return null;
    loginId = String(emailSnap.data().loginId || '').toUpperCase();
  }

  if (!loginId) return null;
  const lookupSnap = await getDoc(doc(db, 'portal_officer_lookup', loginId));
  if (!lookupSnap.exists()) return null;

  const lookupData = lookupSnap.data();
  const execId = String(lookupData.executiveId || '');
  if (!execId) return null;

  const execSnap = await getDoc(doc(db, 'portal_executives', execId));
  if (!execSnap.exists()) return null;

  const v = execSnap.data();
  return {
    id: v.id || execSnap.id,
    nameMr: v.nameMr || '',
    nameEn: v.nameEn || '',
    districtMr: v.districtMr || '',
    districtEn: v.districtEn || '',
    talukaMr: v.talukaMr || '',
    code: v.code || v.loginId || loginId,
    loginId: v.loginId || loginId,
    passwordHash: lookupData.passwordHash || v.passwordHash || '',
    approvalStatus: lookupData.approvalStatus || v.approvalStatus || 'Pending',
    registeredAt: v.registeredAt || '',
    phone: v.phone || '',
    email: v.email || '',
    payableBalance: typeof v.payableBalance === 'number' ? v.payableBalance : 0,
    totalSettled: typeof v.totalSettled === 'number' ? v.totalSettled : 0,
    isActive:
      typeof lookupData.isActive === 'boolean' ? lookupData.isActive : Boolean(v.isActive),
  };
}

export async function generateUniqueLoginIdInFirestore(
  districtMr: string,
  localExecutives: Executive[]
): Promise<string> {
  const distCode = DISTRICT_CODES[districtMr] || 'MAH';
  const localUsed = new Set(localExecutives.map((e) => e.loginId.toUpperCase()));
  let seq = 101 + localExecutives.length;

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const candidate = `MDW-${distCode}-${seq + attempt}`;
    if (localUsed.has(candidate)) continue;
    try {
      const existingSnap = await getDoc(doc(db, 'portal_officer_lookup', candidate));
      if (!existingSnap.exists()) return candidate;
    } catch {
      return candidate;
    }
  }
  return `MDW-${distCode}-${Math.floor(200 + Math.random() * 799)}`;
}

export async function isOfficerEmailRegisteredInFirestore(email: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'portal_officer_email', toSafeEmailKey(email)));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function registerOfficerInFirestore(exec: Executive): Promise<void> {
  const eid = toSafeId(exec.id);
  const emailKey = toSafeEmailKey(exec.email);
  const execPayload = buildExecutivePayload(exec);
  const lookupPayload = buildLookupPayload(exec);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'portal_executives', eid), execPayload);
    batch.set(doc(db, 'portal_officer_lookup', execPayload.loginId), lookupPayload);
    batch.set(doc(db, 'portal_officer_email', emailKey), {
      executiveId: eid,
      loginId: execPayload.loginId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `portal_executives/${eid}`);
  }
}

export async function updateOfficerPasswordInFirestore(
  exec: Executive,
  newPasswordHash: string
): Promise<void> {
  const eid = toSafeId(exec.id);
  const loginId = exec.loginId.trim().toUpperCase();
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'portal_executives', eid), {
      passwordHash: newPasswordHash,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'portal_officer_lookup', loginId), {
      passwordHash: newPasswordHash,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `portal_executives/${eid}`);
  }
}

export async function createWorkLogInFirestore(entry: WorkLogEntry): Promise<void> {
  const wid = toSafeId(entry.id);
  try {
    await setDoc(doc(db, 'portal_work_logs', wid), buildWorkLogPayload(entry));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `portal_work_logs/${wid}`);
  }
}

export async function createInquiryInFirestore(inq: ServiceInquiry): Promise<void> {
  const iid = toSafeId(inq.id);
  try {
    await setDoc(doc(db, 'portal_inquiries', iid), {
      id: iid,
      name: clampStr(inq.name, 120, 'Customer'),
      phone: clampStr(inq.phone, 24, '00000000').padEnd(8, '0'),
      district: clampStr(inq.district, 60, 'पुणे'),
      service: clampStr(inq.service, 140, 'Web Portal'),
      status: 'Pending',
      completedAt: '',
      adminNote: '',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `portal_inquiries/${iid}`);
  }
}

export async function completeInquiryInFirestore(
  inquiryId: string,
  adminNote = ''
): Promise<void> {
  const iid = toSafeId(inquiryId);
  try {
    await updateDoc(doc(db, 'portal_inquiries', iid), {
      status: 'Completed',
      completedAt: new Date().toISOString(),
      adminNote: clampStr(adminNote, 300),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `portal_inquiries/${iid}`);
  }
}

// --- Privacy-Safe Website Visitor Tracking & Analytics ---

const VISIT_SESSION_KEY = 'mahadigiweb_visit_session_v1';
const VISIT_UNIQUE_KEY = 'mahadigiweb_unique_visitor_v1';

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function recordPortalVisitInFirestore(page: string): Promise<RecentVisitItem | null> {
  try {
    if (typeof window === 'undefined') return null;
    if (window.sessionStorage.getItem(VISIT_SESSION_KEY)) return null;
    window.sessionStorage.setItem(VISIT_SESSION_KEY, '1');

    const isUniqueVisitor = !window.localStorage.getItem(VISIT_UNIQUE_KEY);
    if (isUniqueVisitor) {
      window.localStorage.setItem(VISIT_UNIQUE_KEY, '1');
    }

    const deviceType: 'mobile' | 'desktop' = window.innerWidth < 768 ? 'mobile' : 'desktop';
    const visitDate = getLocalDateKey();
    const vid = toSafeId(`VIS-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`);
    const cleanPage = clampStr(page || 'home', 30, 'home');

    await setDoc(doc(db, 'portal_visits', vid), {
      id: vid,
      visitDate,
      page: cleanPage,
      isUniqueVisitor,
      deviceType,
      createdAt: serverTimestamp(),
    });

    return {
      id: vid,
      visitDate,
      page: cleanPage,
      isUniqueVisitor,
      deviceType,
      createdAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function fetchVisitorStatsFromFirestore(): Promise<VisitorStats> {
  const visitsCol = collection(db, 'portal_visits');
  const todayKey = getLocalDateKey();

  const [totalSnap, uniqueSnap, todaySnap, mobileSnap, recentSnap] = await Promise.all([
    getCountFromServer(visitsCol),
    getCountFromServer(query(visitsCol, where('isUniqueVisitor', '==', true))),
    getCountFromServer(query(visitsCol, where('visitDate', '==', todayKey))),
    getCountFromServer(query(visitsCol, where('deviceType', '==', 'mobile'))),
    getDocs(query(visitsCol, orderBy('createdAt', 'desc'), limit(15))),
  ]);

  const totalVisits = totalSnap.data().count;
  const uniqueVisitors = uniqueSnap.data().count;
  const todayVisits = todaySnap.data().count;
  const mobileVisits = mobileSnap.data().count;
  const desktopVisits = Math.max(0, totalVisits - mobileVisits);

  const recentVisits: RecentVisitItem[] = recentSnap.docs.map((d) => {
    const v = d.data();
    let createdIso = new Date().toISOString();
    if (typeof v.createdAt === 'string') {
      createdIso = v.createdAt;
    } else if (
      v.createdAt &&
      typeof v.createdAt === 'object' &&
      typeof (v.createdAt as { toDate?: () => Date }).toDate === 'function'
    ) {
      createdIso = (v.createdAt as { toDate: () => Date }).toDate().toISOString();
    }
    return {
      id: v.id || d.id,
      visitDate: typeof v.visitDate === 'string' ? v.visitDate : todayKey,
      page: typeof v.page === 'string' ? v.page : 'home',
      isUniqueVisitor: Boolean(v.isUniqueVisitor),
      deviceType: v.deviceType === 'mobile' ? 'mobile' : 'desktop',
      createdAt: createdIso,
    };
  });

  return {
    totalVisits,
    uniqueVisitors,
    todayVisits,
    mobileVisits,
    desktopVisits,
    recentVisits,
    lastRefreshedAt: new Date().toISOString(),
  };
}

export async function recordSoftwareDownloadInFirestore(input: {
  itemId: string;
  itemType: 'service' | 'package';
  itemName: string;
}): Promise<RecentDownloadItem | null> {
  try {
    const deviceType: 'mobile' | 'desktop' =
      typeof window !== 'undefined' && window.innerWidth < 768 ? 'mobile' : 'desktop';
    const downloadDate = getLocalDateKey();
    const did = toSafeId(`DWN-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`);
    const cleanItemId = toSafeId(input.itemId);
    const cleanItemName = clampStr(input.itemName, 140, 'Software');

    await setDoc(doc(db, 'portal_downloads', did), {
      id: did,
      itemId: cleanItemId,
      itemType: input.itemType,
      itemName: cleanItemName,
      downloadDate,
      deviceType,
      createdAt: serverTimestamp(),
    });

    return {
      id: did,
      itemId: cleanItemId,
      itemType: input.itemType,
      itemName: cleanItemName,
      downloadDate,
      deviceType,
      createdAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function fetchDownloadStatsFromFirestore(): Promise<DownloadStats> {
  const downloadsCol = collection(db, 'portal_downloads');
  const todayKey = getLocalDateKey();

  const [totalSnap, todaySnap, recentSnap] = await Promise.all([
    getCountFromServer(downloadsCol),
    getCountFromServer(query(downloadsCol, where('downloadDate', '==', todayKey))),
    getDocs(query(downloadsCol, orderBy('createdAt', 'desc'), limit(60))),
  ]);

  const totalDownloads = totalSnap.data().count;
  const todayDownloads = todaySnap.data().count;

  const countMap = new Map<string, DownloadCountByItem>();
  const recentDownloads: RecentDownloadItem[] = recentSnap.docs.map((d) => {
    const v = d.data();
    let createdIso = new Date().toISOString();
    if (typeof v.createdAt === 'string') {
      createdIso = v.createdAt;
    } else if (
      v.createdAt &&
      typeof v.createdAt === 'object' &&
      typeof (v.createdAt as { toDate?: () => Date }).toDate === 'function'
    ) {
      createdIso = (v.createdAt as { toDate: () => Date }).toDate().toISOString();
    }
    const itemName = typeof v.itemName === 'string' ? v.itemName : 'Software';
    const itemType: 'service' | 'package' = v.itemType === 'package' ? 'package' : 'service';

    const mapKey = `${itemType}::${itemName}`;
    const existingItem = countMap.get(mapKey);
    if (existingItem) {
      existingItem.count += 1;
    } else {
      countMap.set(mapKey, { itemName, itemType, count: 1 });
    }

    return {
      id: v.id || d.id,
      itemId: typeof v.itemId === 'string' ? v.itemId : '',
      itemType,
      itemName,
      downloadDate: typeof v.downloadDate === 'string' ? v.downloadDate : todayKey,
      deviceType: v.deviceType === 'mobile' ? 'mobile' : 'desktop',
      createdAt: createdIso,
    };
  });

  const topItems = Array.from(countMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  return {
    totalDownloads,
    todayDownloads,
    topItems,
    recentDownloads: recentDownloads.slice(0, 15),
    lastRefreshedAt: new Date().toISOString(),
  };
}

// --- Admin Cloud Sync Mutations (Requires Firebase Google Admin Session) ---

export async function saveBrandConfigToFirestore(
  brand: BrandSettings,
  baseExecutiveCount: number
): Promise<void> {
  try {
    await setDoc(doc(db, 'portal_config', 'main'), {
      titleMr: clampStr(brand.titleMr, 100, INITIAL_BRAND.titleMr),
      titleEn: clampStr(brand.titleEn, 100, INITIAL_BRAND.titleEn),
      subtitleMr: clampStr(brand.subtitleMr, 140, INITIAL_BRAND.subtitleMr),
      subtitleEn: clampStr(brand.subtitleEn, 140, INITIAL_BRAND.subtitleEn),
      logoUrl: clampStr(brand.logoUrl, 200000),
      logoIcon: clampStr(brand.logoIcon, 80, INITIAL_BRAND.logoIcon),
      whatsappNumber: clampStr(brand.whatsappNumber, 24, ''),
      gaMeasurementId: sanitizeGaMeasurementId(brand.gaMeasurementId),
      baseExecutiveCount,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'portal_config/main');
  }
}

export async function saveAdminAccessToFirestore(
  authorizedAdminEmails: string[],
  adminPasswordHash: string
): Promise<void> {
  const emails = Array.from(
    new Set([ADMIN_EMAIL.toLowerCase(), ...authorizedAdminEmails.map((e) => e.trim().toLowerCase())])
  )
    .filter(Boolean)
    .slice(0, 10);
  try {
    await setDoc(doc(db, 'portal_admin_access', 'primary'), {
      email: ADMIN_EMAIL.toLowerCase(),
      authorizedEmails: emails,
      adminPasswordHash,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'portal_admin_access/primary');
  }
}

export async function syncSlidesToFirestore(slides: HeroSlide[]): Promise<void> {
  try {
    const existing = await getDocs(query(collection(db, 'portal_slides'), limit(50)));
    const nextIds = new Set(slides.map((s) => toSafeId(s.id)));
    const batch = writeBatch(db);

    existing.docs.forEach((d) => {
      if (!nextIds.has(d.id)) {
        batch.delete(d.ref);
      }
    });

    slides.forEach((slide, idx) => {
      const sid = toSafeId(slide.id);
      batch.set(doc(db, 'portal_slides', sid), {
        id: sid,
        titleMr: clampStr(slide.titleMr, 140, 'स्लाइड'),
        titleEn: clampStr(slide.titleEn || slide.titleMr, 140, 'Slide'),
        captionMr: clampStr(slide.captionMr, 320),
        captionEn: clampStr(slide.captionEn || slide.captionMr, 320),
        imageUrl: clampStr(slide.imageUrl, 600000),
        order: typeof slide.order === 'number' ? slide.order : idx + 1,
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'portal_slides');
  }
}

export async function syncServicesToFirestore(services: PortalService[]): Promise<void> {
  try {
    const existing = await getDocs(query(collection(db, 'portal_services'), limit(60)));
    const nextIds = new Set(services.map((s) => toSafeId(s.id)));
    const batch = writeBatch(db);

    existing.docs.forEach((d) => {
      if (!nextIds.has(d.id)) {
        batch.delete(d.ref);
      }
    });

    services.forEach((svc, idx) => {
      const sid = toSafeId(svc.id);
      batch.set(doc(db, 'portal_services', sid), {
        id: sid,
        icon: clampStr(svc.icon, 80, 'fa-solid fa-globe'),
        accent: clampStr(svc.accent, 20, '#1E74C5'),
        titleMr: clampStr(svc.titleMr, 140, 'सेवा'),
        titleEn: clampStr(svc.titleEn || svc.titleMr, 140, 'Service'),
        descMr: clampStr(svc.descMr, 600),
        descEn: clampStr(svc.descEn || svc.descMr, 600),
        tagMr: clampStr(svc.tagMr, 60, 'सेवा'),
        tagEn: clampStr(svc.tagEn || svc.tagMr, 60, 'Service'),
        softwareDownloadUrl: sanitizeSoftwareUrl(svc.softwareDownloadUrl),
        order: idx + 1,
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'portal_services');
  }
}

export async function syncPackagesToFirestore(packages: PricingPackage[]): Promise<void> {
  try {
    const existing = await getDocs(query(collection(db, 'portal_packages'), limit(40)));
    const nextIds = new Set(packages.map((p) => toSafeId(p.id)));
    const batch = writeBatch(db);

    existing.docs.forEach((d) => {
      if (!nextIds.has(d.id)) {
        batch.delete(d.ref);
      }
    });

    packages.forEach((pkg, idx) => {
      const pid = toSafeId(pkg.id);
      batch.set(doc(db, 'portal_packages', pid), {
        id: pid,
        nameMr: clampStr(pkg.nameMr, 120, 'पॅकेज'),
        nameEn: clampStr(pkg.nameEn || pkg.nameMr, 120, 'Package'),
        priceMr: clampStr(pkg.priceMr, 40, '₹0'),
        priceEn: clampStr(pkg.priceEn || pkg.priceMr, 40, '₹0'),
        descMr: clampStr(pkg.descMr, 360),
        descEn: clampStr(pkg.descEn || pkg.descMr, 360),
        featuresMr: pkg.featuresMr.slice(0, 20).map((f) => clampStr(f, 160)),
        featuresEn: pkg.featuresEn.slice(0, 20).map((f) => clampStr(f, 160)),
        softwareDownloadUrl: sanitizeSoftwareUrl(pkg.softwareDownloadUrl),
        highlight: Boolean(pkg.highlight),
        order: idx + 1,
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'portal_packages');
  }
}

export async function syncDemosToFirestore(demos: DigitalDemo[]): Promise<void> {
  try {
    const existing = await getDocs(query(collection(db, 'portal_demos'), limit(50)));
    const nextIds = new Set(demos.map((d) => toSafeId(d.id)));
    const batch = writeBatch(db);

    existing.docs.forEach((d) => {
      if (!nextIds.has(d.id)) {
        batch.delete(d.ref);
      }
    });

    demos.forEach((demo) => {
      const did = toSafeId(demo.id);
      batch.set(doc(db, 'portal_demos', did), {
        id: did,
        titleMr: clampStr(demo.titleMr, 140, 'डेमो'),
        titleEn: clampStr(demo.titleEn || demo.titleMr, 140, 'Demo'),
        categoryMr: clampStr(demo.categoryMr, 60, 'वेब टूल'),
        categoryEn: clampStr(demo.categoryEn || demo.categoryMr, 60, 'Web Tool'),
        descMr: clampStr(demo.descMr, 400),
        descEn: clampStr(demo.descEn || demo.descMr, 400),
        htmlCode: clampStr(demo.htmlCode, 150000, '<p>Demo</p>'),
        isActive: Boolean(demo.isActive),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'portal_demos');
  }
}

export async function approveWorkInFirestore(work: WorkLogEntry, exec: Executive): Promise<void> {
  const wid = toSafeId(work.id);
  const eid = toSafeId(exec.id);
  const commission = getWorkCommission(work);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'portal_work_logs', wid), {
      status: 'Approved',
      commissionAmount: commission,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'portal_executives', eid), {
      payableBalance: exec.payableBalance + commission,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `portal_work_logs/${wid}`);
  }
}

export async function rejectWorkInFirestore(workId: string, reason: string): Promise<void> {
  const wid = toSafeId(workId);
  try {
    await updateDoc(doc(db, 'portal_work_logs', wid), {
      status: 'Rejected',
      rejectionReason: clampStr(reason, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `portal_work_logs/${wid}`);
  }
}

export async function settlePayrollInFirestore(
  settledItems: { executive: Executive; payout: PayoutRecord }[]
): Promise<void> {
  if (settledItems.length === 0) return;
  try {
    const batch = writeBatch(db);
    settledItems.forEach(({ executive, payout }) => {
      const eid = toSafeId(executive.id);
      const pid = toSafeId(payout.id);
      batch.update(doc(db, 'portal_executives', eid), {
        totalSettled: executive.totalSettled + executive.payableBalance,
        payableBalance: 0,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'portal_payouts', pid), {
        id: pid,
        executiveId: eid,
        executiveName: clampStr(payout.executiveName, 120, 'Officer'),
        district: clampStr(payout.district, 60, 'पुणे'),
        amount: Math.max(1, Math.min(100000000, Number(payout.amount) || 1)),
        settledDate: clampStr(payout.settledDate, 32, new Date().toISOString().slice(0, 10)),
        reference: clampStr(payout.reference, 100, 'UTR'),
        note: clampStr(payout.note, 300),
        createdAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'portal_payouts');
  }
}

export async function updateExecutiveAdminStatusInFirestore(exec: Executive): Promise<void> {
  const eid = toSafeId(exec.id);
  const loginId = exec.loginId.trim().toUpperCase();
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'portal_executives', eid), buildExecutivePayload(exec));
    batch.set(doc(db, 'portal_officer_lookup', loginId), buildLookupPayload(exec));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `portal_executives/${eid}`);
  }
}

export async function resetPortalToDefaultsInFirestore(): Promise<void> {
  try {
    await deleteDoc(doc(db, 'portal_config', 'main'));
    await ensureSeededInFirestore(INITIAL_PORTAL_STATE);
    await syncSlidesToFirestore(INITIAL_HERO_SLIDES);
    await syncServicesToFirestore(INITIAL_SERVICES);
    await syncPackagesToFirestore(INITIAL_PACKAGES);
    await syncDemosToFirestore(INITIAL_DEMOS);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'portal_config/main');
  }
}

export async function resetDemoOfficerHashIfMissing(exec: Executive): Promise<Executive> {
  if (exec.passwordHash) return exec;
  return {
    ...exec,
    passwordHash: await hashOfficerPassword('maha@2026', exec.loginId),
  };
}
