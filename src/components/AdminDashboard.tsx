import React, { useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut,
} from 'firebase/auth';
import {
  deleteDoc,
  doc,
  increment,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Bell,
  Check,
  FolderKanban,
  IndianRupee,
  LayoutDashboard,
  Package,
  Pencil,
  Plus,
  ShoppingCart,
  Sparkles,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  MAHARASHTRA_DISTRICTS,
  getTalukasForDistrict,
} from '../data/maharashtraLocations';
import {
  db,
  getSecondaryAuth,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { seedInitialCatalogByAdmin } from '../lib/seedData';
import {
  Category,
  CustomerOrder,
  OfficerProfile,
  OrderStatus,
  Product,
  SalaryPayout,
  SaleRecord,
  ServiceUpdate,
  SiteSettings,
} from '../types/portal';

interface AdminDashboardProps {
  settings: SiteSettings;
  categories: Category[];
  products: Product[];
  updates: ServiceUpdate[];
  officers: OfficerProfile[];
  sales: SaleRecord[];
  payouts: SalaryPayout[];
  orders: CustomerOrder[];
}

type AdminSection =
  | 'overview'
  | 'approvals'
  | 'payouts'
  | 'officers'
  | 'categories'
  | 'products'
  | 'updates'
  | 'orders';

function formatDate(ts: unknown): string {
  if (!ts || typeof ts !== 'object') return 'नुकतेच';
  const maybe = ts as { toDate?: () => Date };
  if (typeof maybe.toDate !== 'function') return 'नुकतेच';
  return maybe.toDate().toLocaleDateString('mr-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function makeSlug(text: string): string {
  const ascii = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return ascii || `tab-${Date.now().toString(36)}`;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  settings,
  categories,
  products,
  updates,
  officers,
  sales,
  payouts,
  orders,
}) => {
  const [section, setSection] = useState<AdminSection>('overview');
  const [seeding, setSeeding] = useState(false);
  const [bannerMessage, setBannerMessage] = useState('');
  const [bannerWarning, setBannerWarning] = useState('');

  // --- Sales Approval State ---
  const [saleFilter, setSaleFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [saleAdminNotes, setSaleAdminNotes] = useState<Record<string, string>>({});
  const [processingSaleId, setProcessingSaleId] = useState<string | null>(null);

  // --- Salary Payout Modal ---
  const [payoutOfficer, setPayoutOfficer] = useState<OfficerProfile | null>(null);
  const [payoutRef, setPayoutRef] = useState('');
  const [payoutNote, setPayoutNote] = useState('');
  const [payingOut, setPayingOut] = useState(false);

  // --- Officer Form ---
  const [editingOfficer, setEditingOfficer] = useState<OfficerProfile | null>(null);
  const [offName, setOffName] = useState('');
  const [offEmail, setOffEmail] = useState('');
  const [offPassword, setOffPassword] = useState('');
  const [offPhone, setOffPhone] = useState('');
  const [offDistrict, setOffDistrict] = useState(MAHARASHTRA_DISTRICTS[25].district);
  const [offTaluka, setOffTaluka] = useState('बारामती');
  const [offCode, setOffCode] = useState('');
  const [offSaving, setOffSaving] = useState(false);

  // --- Category Form ---
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catOrder, setCatOrder] = useState(1);
  const [catSaving, setCatSaving] = useState(false);

  // --- Product Form ---
  const [editingProd, setEditingProd] = useState<Product | null>(null);
  const [prodTitle, setProdTitle] = useState('');
  const [prodCatId, setProdCatId] = useState('');
  const [prodShort, setProdShort] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodPrice, setProdPrice] = useState(0);
  const [prodComm, setProdComm] = useState(0);
  const [prodDelivery, setProdDelivery] = useState('२ ते ३ दिवस');
  const [prodFeaturesText, setProdFeaturesText] = useState('');
  const [prodImgKey, setProdImgKey] = useState<'agri' | 'digital'>('digital');
  const [prodSaving, setProdSaving] = useState(false);

  // --- Updates & Site Settings ---
  const [updTitle, setUpdTitle] = useState('');
  const [updSummary, setUpdSummary] = useState('');
  const [updCat, setUpdCat] = useState('डिजिटल सेवा');
  const [updSaving, setUpdSaving] = useState(false);

  const [siteForm, setSiteForm] = useState<SiteSettings>(settings);
  const [siteSaving, setSiteSaving] = useState(false);

  useEffect(() => {
    setSiteForm(settings);
  }, [settings]);

  // --- Orders Management ---
  const [orderStatusNotes, setOrderStatusNotes] = useState<Record<string, string>>({});
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const pendingSales = useMemo(() => sales.filter((s) => s.status === 'pending'), [sales]);
  const approvedSalesTotal = useMemo(
    () => sales.filter((s) => s.status === 'approved').reduce((acc, s) => acc + s.saleAmount, 0),
    [sales]
  );
  const totalWalletLiability = useMemo(
    () => officers.reduce((acc, o) => acc + o.walletBalance, 0),
    [officers]
  );
  const totalSalariesPaid = useMemo(
    () => officers.reduce((acc, o) => acc + o.totalPaid, 0),
    [officers]
  );

  const filteredSales = useMemo(() => {
    if (saleFilter === 'all') return sales;
    return sales.filter((s) => s.status === saleFilter);
  }, [sales, saleFilter]);

  const offTalukaOptions = useMemo(() => getTalukasForDistrict(offDistrict), [offDistrict]);

  const handleSeedStarterData = async () => {
    setSeeding(true);
    setBannerMessage('');
    try {
      await seedInitialCatalogByAdmin();
      setBannerMessage('प्रारंभिक विभाग (शेती, डिजिटल सेवा), उत्पादने आणि अपडेट्स यशस्वीरित्या लोड झाले!');
    } finally {
      setSeeding(false);
    }
  };

  // --- Approve / Reject Sale ---
  const handleSaleDecision = async (sale: SaleRecord, decision: 'approved' | 'rejected') => {
    setProcessingSaleId(sale.id);
    setBannerMessage('');
    const note = (saleAdminNotes[sale.id] || '').trim();
    const saleRef = doc(db, 'sales', sale.id);
    const officerRef = doc(db, 'officers', sale.officerId);

    try {
      await runTransaction(db, async (tx) => {
        const saleSnap = await tx.get(saleRef);
        if (!saleSnap.exists()) throw new Error('Sale record not found');
        const currentSale = saleSnap.data() as SaleRecord;
        if (currentSale.status !== 'pending') return;

        const officerSnap = await tx.get(officerRef);
        if (!officerSnap.exists()) throw new Error('Officer record not found');

        const now = serverTimestamp();
        tx.update(saleRef, {
          status: decision,
          adminNote: note.slice(0, 300),
          updatedAt: now,
        });

        if (decision === 'approved') {
          tx.update(officerRef, {
            walletBalance: increment(currentSale.commissionAmount),
            totalEarned: increment(currentSale.commissionAmount),
            updatedAt: now,
          });
        }
      });

      setBannerMessage(
        decision === 'approved'
          ? `विक्री मंजूर केली! ₹${sale.commissionAmount.toLocaleString('en-IN')} ${sale.officerName} यांच्या वॉलेटला जमा झाले.`
          : 'विक्री नाकारली गेली.'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `sales/${sale.id}`);
    } finally {
      setProcessingSaleId(null);
    }
  };

  // --- Salary Payout & Wallet Reset ---
  const handleConfirmPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutOfficer || payoutOfficer.walletBalance <= 0) return;
    if (!payoutRef.trim()) return;

    setPayingOut(true);
    setBannerMessage('');
    const payoutId = `PAY_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;
    const officerRef = doc(db, 'officers', payoutOfficer.id);
    const payoutDocRef = doc(db, 'salary_payouts', payoutId);

    try {
      await runTransaction(db, async (tx) => {
        const offSnap = await tx.get(officerRef);
        if (!offSnap.exists()) throw new Error('Officer not found');
        const current = offSnap.data() as OfficerProfile;
        if (current.walletBalance <= 0) return;

        const now = serverTimestamp();
        const amountToPay = current.walletBalance;

        tx.update(officerRef, {
          walletBalance: 0,
          totalPaid: increment(amountToPay),
          updatedAt: now,
        });

        tx.set(payoutDocRef, {
          officerId: payoutOfficer.id,
          officerUid: current.uid || '',
          officerName: current.name,
          district: current.district,
          taluka: current.taluka,
          amountPaid: amountToPay,
          paymentReference: payoutRef.trim().slice(0, 100),
          note: payoutNote.trim().slice(0, 300),
          createdAt: now,
        });
      });

      setBannerMessage(
        `${payoutOfficer.name} यांचा पगार ₹${payoutOfficer.walletBalance.toLocaleString('en-IN')} नोंदवला गेला आणि त्यांचे वॉलेट ₹0 वर Reset केले गेले!`
      );
      setPayoutOfficer(null);
      setPayoutRef('');
      setPayoutNote('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `salary_payouts/${payoutId}`);
    } finally {
      setPayingOut(false);
    }
  };

  // --- Officers CRUD ---
  const resetOfficerForm = () => {
    setEditingOfficer(null);
    setOffName('');
    setOffEmail('');
    setOffPassword('');
    setOffPhone('');
    setOffDistrict(MAHARASHTRA_DISTRICTS[25].district);
    setOffTaluka('बारामती');
    setOffCode('');
  };

  const startEditOfficer = (o: OfficerProfile) => {
    setEditingOfficer(o);
    setOffName(o.name);
    setOffEmail(o.email);
    setOffPassword('');
    setOffPhone(o.phone);
    setOffDistrict(o.district);
    setOffTaluka(o.taluka);
    setOffCode(o.officerCode);
  };

  const handleSaveOfficer = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = offEmail.trim().toLowerCase();
    const cleanName = offName.trim();
    const cleanPhone = offPhone.trim();
    const cleanCode = (offCode.trim() || `MH-${Date.now().toString().slice(-4)}`).toUpperCase();

    if (!cleanName || !cleanEmail || !cleanPhone) return;

    setOffSaving(true);
    setBannerMessage('');
    setBannerWarning('');

    try {
      let provisionedUid = editingOfficer?.uid || '';

      if (!editingOfficer && offPassword.length >= 6) {
        try {
          const secAuth = getSecondaryAuth();
          const cred = await createUserWithEmailAndPassword(secAuth, cleanEmail, offPassword);
          provisionedUid = cred.user.uid;
          await sendEmailVerification(cred.user);
          await signOut(secAuth);
        } catch (authErr: unknown) {
          const code = (authErr as { code?: string })?.code || '';
          if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
            setBannerWarning(
              'ऑफिसर डेटा सेव्ह केला आहे, परंतु पासवर्ड लॉगिन सुरू करण्यासाठी Firebase Console > Authentication > Sign-in method मध्ये Email/Password Enable करा. तोपर्यंत ऑफिसर या ईमेलने Google लॉगिन करू शकतात.'
            );
          } else if (code === 'auth/email-already-in-use') {
            setBannerWarning(
              'हा ईमेल आधीपासून Auth मध्ये नोंदलेला आहे. ऑफिसर पहिल्या लॉगिनला आपोआप लिंक होतील.'
            );
          }
        }
      }

      const officerId = editingOfficer
        ? editingOfficer.id
        : `OFF_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;

      const batch = writeBatch(db);
      const now = serverTimestamp();

      if (editingOfficer) {
        batch.update(doc(db, 'officers', officerId), {
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          district: offDistrict,
          taluka: offTaluka,
          officerCode: cleanCode,
          updatedAt: now,
        });
      } else {
        batch.set(doc(db, 'officers', officerId), {
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          district: offDistrict,
          taluka: offTaluka,
          officerCode: cleanCode,
          uid: provisionedUid,
          walletBalance: 0,
          totalEarned: 0,
          totalPaid: 0,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        });
      }

      batch.set(doc(db, 'public_representatives', officerId), {
        officerId,
        name: cleanName,
        phone: cleanPhone,
        district: offDistrict,
        taluka: offTaluka,
        officerCode: cleanCode,
        isActive: editingOfficer ? editingOfficer.isActive : true,
        updatedAt: now,
      });

      await batch.commit();
      setBannerMessage(
        editingOfficer
          ? 'सेल्स ऑफिसर माहिती अद्ययावत केली!'
          : `तालुका ${offTaluka} साठी सेल्स ऑफिसर ${cleanName} नेमले गेले!`
      );
      resetOfficerForm();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'officers');
    } finally {
      setOffSaving(false);
    }
  };

  const handleToggleOfficerActive = async (o: OfficerProfile) => {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    const nextActive = !o.isActive;
    batch.update(doc(db, 'officers', o.id), { isActive: nextActive, updatedAt: now });
    batch.update(doc(db, 'public_representatives', o.id), { isActive: nextActive, updatedAt: now });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `officers/${o.id}`);
    }
  };

  const handleDeleteOfficer = async (o: OfficerProfile) => {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'officers', o.id));
    batch.delete(doc(db, 'public_representatives', o.id));
    try {
      await batch.commit();
      setBannerMessage(`सेल्स ऑफिसर ${o.name} हटवले गेले.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `officers/${o.id}`);
    }
  };

  // --- Categories CRUD ---
  const resetCatForm = () => {
    setEditingCat(null);
    setCatName('');
    setCatSlug('');
    setCatDesc('');
    setCatOrder(categories.length + 1);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setCatSaving(true);
    const catId = editingCat ? editingCat.id : `cat_${Date.now()}`;
    const safeSlug = makeSlug(catSlug || catName);
    const now = serverTimestamp();
    try {
      if (editingCat) {
        await updateDoc(doc(db, 'categories', catId), {
          name: catName.trim().slice(0, 60),
          slug: safeSlug,
          description: catDesc.trim().slice(0, 240),
          order: Number(catOrder) || 1,
          updatedAt: now,
        });
      } else {
        await setDoc(doc(db, 'categories', catId), {
          name: catName.trim().slice(0, 60),
          slug: safeSlug,
          description: catDesc.trim().slice(0, 240),
          order: Number(catOrder) || 1,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        });
      }
      resetCatForm();
      setBannerMessage('विभाग (Tab) जतन केला!');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `categories/${catId}`);
    } finally {
      setCatSaving(false);
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    try {
      await deleteDoc(doc(db, 'categories', catId));
      setBannerMessage('विभाग हटवला.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `categories/${catId}`);
    }
  };

  // --- Products CRUD ---
  const resetProdForm = () => {
    setEditingProd(null);
    setProdTitle('');
    setProdCatId(categories[0]?.id || '');
    setProdShort('');
    setProdDesc('');
    setProdPrice(0);
    setProdComm(0);
    setProdDelivery('२ ते ३ दिवस');
    setProdFeaturesText('');
    setProdImgKey('digital');
  };

  const startEditProduct = (p: Product) => {
    setEditingProd(p);
    setProdTitle(p.title);
    setProdCatId(p.categoryId);
    setProdShort(p.shortDesc);
    setProdDesc(p.description);
    setProdPrice(p.price);
    setProdComm(p.officerCommission);
    setProdDelivery(p.deliveryTime);
    setProdFeaturesText((p.features || []).join(', '));
    setProdImgKey(p.imageKey === 'agri' ? 'agri' : 'digital');
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenCatId = prodCatId || categories[0]?.id;
    const chosenCat = categories.find((c) => c.id === chosenCatId);
    if (!chosenCat || !prodTitle.trim()) return;

    setProdSaving(true);
    const prodId = editingProd ? editingProd.id : `prod_${Date.now()}`;
    const features = prodFeaturesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);
    const now = serverTimestamp();

    try {
      const payload = {
        title: prodTitle.trim().slice(0, 120),
        categoryId: chosenCat.id,
        categoryName: chosenCat.name.slice(0, 60),
        shortDesc: (prodShort.trim() || prodTitle.trim()).slice(0, 220),
        description: (prodDesc.trim() || prodShort.trim() || prodTitle.trim()).slice(0, 2000),
        price: Math.max(0, Number(prodPrice) || 0),
        officerCommission: Math.max(0, Number(prodComm) || 0),
        deliveryTime: (prodDelivery.trim() || '२ ते ३ दिवस').slice(0, 60),
        features,
        imageKey: prodImgKey,
        isActive: editingProd ? editingProd.isActive : true,
        updatedAt: now,
      };

      if (editingProd) {
        await updateDoc(doc(db, 'products', prodId), payload);
      } else {
        await setDoc(doc(db, 'products', prodId), { ...payload, createdAt: now });
      }
      resetProdForm();
      setBannerMessage('उत्पादन / सेवा जतन केली!');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `products/${prodId}`);
    } finally {
      setProdSaving(false);
    }
  };

  const handleDeleteProduct = async (prodId: string) => {
    try {
      await deleteDoc(doc(db, 'products', prodId));
      setBannerMessage('उत्पादन हटवले.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `products/${prodId}`);
    }
  };

  // --- Updates & Site Settings ---
  const handleAddUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!updTitle.trim() || !updSummary.trim()) return;
    setUpdSaving(true);
    const updId = `upd_${Date.now()}`;
    const now = serverTimestamp();
    try {
      await setDoc(doc(db, 'updates', updId), {
        title: updTitle.trim().slice(0, 140),
        summary: updSummary.trim().slice(0, 600),
        category: updCat.trim().slice(0, 60),
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
      setUpdTitle('');
      setUpdSummary('');
      setBannerMessage('नवीन अपडेट पोर्टलवर रिअल-टाइम प्रसिद्ध झाले!');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `updates/${updId}`);
    } finally {
      setUpdSaving(false);
    }
  };

  const handleDeleteUpdate = async (updId: string) => {
    try {
      await deleteDoc(doc(db, 'updates', updId));
      setBannerMessage('अपडेट हटवले.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `updates/${updId}`);
    }
  };

  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSiteSaving(true);
    try {
      await setDoc(doc(db, 'site_settings', 'main'), {
        portalTitle: siteForm.portalTitle.trim().slice(0, 80),
        heroHeadline: siteForm.heroHeadline.trim().slice(0, 160),
        heroSubheadline: siteForm.heroSubheadline.trim().slice(0, 360),
        supportPhone: siteForm.supportPhone.trim().slice(0, 20),
        supportEmail: siteForm.supportEmail.trim().slice(0, 120),
        aboutText: siteForm.aboutText.trim().slice(0, 1200),
        updatedAt: serverTimestamp(),
      });
      setBannerMessage('पोर्टलची मुख्य माहिती अद्ययावत झाली!');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'site_settings/main');
    } finally {
      setSiteSaving(false);
    }
  };

  // --- Orders Status Update ---
  const handleAdminOrderStatus = async (order: CustomerOrder, nextStatus: OrderStatus) => {
    setUpdatingOrderId(order.id);
    const note =
      (orderStatusNotes[order.id] || '').trim() || `Admin कडून स्थिती '${nextStatus}' केली.`;
    const now = serverTimestamp();
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.orderCode), {
      status: nextStatus,
      statusNote: note.slice(0, 300),
      updatedAt: now,
    });
    batch.update(doc(db, 'order_tracking', order.orderCode), {
      status: nextStatus,
      statusNote: note.slice(0, 300),
      updatedAt: now,
    });
    try {
      await batch.commit();
      setBannerMessage(`ऑर्डर ${order.orderCode} ची स्थिती अद्ययावत झाली.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.orderCode}`);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const navItems: { id: AdminSection; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: 'आढावा', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: 'approvals',
      label: 'विक्री मंजुरी',
      icon: <Wallet className="w-4 h-4" />,
      badge: pendingSales.length || undefined,
    },
    { id: 'payouts', label: 'पगार व वॉलेट Reset', icon: <IndianRupee className="w-4 h-4" /> },
    { id: 'officers', label: 'सेल्स ऑफिसर नेमणूक', icon: <Users className="w-4 h-4" /> },
    { id: 'categories', label: 'विभाग / Tabs', icon: <FolderKanban className="w-4 h-4" /> },
    { id: 'products', label: 'उत्पादने व सेवा', icon: <Package className="w-4 h-4" /> },
    { id: 'updates', label: 'अपडेट्स व पोर्टल माहिती', icon: <Bell className="w-4 h-4" /> },
    { id: 'orders', label: 'ग्राहक ऑर्डर्स', icon: <ShoppingCart className="w-4 h-4" /> },
  ];

  return (
    <main className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Sidebar Navigation */}
        <aside className="w-full lg:w-64 shrink-0 bg-white border border-slate-200 rounded-xl p-3">
          <div className="px-3 py-2.5 border-b border-slate-200 mb-2">
            <p className="text-xs font-semibold text-teal-800">मुख्य नियंत्रण कक्ष</p>
            <h1 className="text-base font-bold text-slate-900">अ‍ॅडमिन पॅनेल</h1>
          </div>
          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  section === item.id
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`font-mono-tabular text-xs font-bold ${
                      section === item.id ? 'text-teal-100' : 'text-amber-700'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 w-full space-y-6">
          {bannerMessage && (
            <div className="bg-teal-50 border border-teal-200 rounded-xl px-4 py-3 text-sm text-teal-900 flex items-center justify-between gap-3">
              <span>{bannerMessage}</span>
              <button
                type="button"
                onClick={() => setBannerMessage('')}
                className="text-teal-800 hover:text-teal-950 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {bannerWarning && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-900 flex items-center justify-between gap-3">
              <span>{bannerWarning}</span>
              <button
                type="button"
                onClick={() => setBannerWarning('')}
                className="text-amber-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6">
              {categories.length === 0 && products.length === 0 && (
                <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-teal-700" />
                      <span>पोर्टल प्रारंभिक डेटा सेटअप</span>
                    </h2>
                    <p className="text-xs text-slate-600 mt-1">
                      सध्या पोर्टलवर कोणतेही विभाग किंवा उत्पादने नाहीत. एका क्लिकवर शेती सेवा, डिजिटल सेवा आणि नमुना उत्पादने लोड करा.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeedStarterData}
                    className="px-4 py-2.5 bg-teal-700 text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {seeding ? 'लोड होत आहे...' : 'प्रारंभिक डेटा लोड करा'}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">मंजुरी प्रतीक्षेत विक्री</p>
                  <p className="text-2xl font-bold text-amber-700 font-mono-tabular mt-1">
                    {pendingSales.length}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSection('approvals')}
                    className="text-xs text-teal-700 font-medium mt-2 hover:underline cursor-pointer"
                  >
                    तपासा व मंजूर करा
                  </button>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">ऑफिसर वॉलेट देय रक्कम</p>
                  <p className="text-2xl font-bold text-slate-900 font-mono-tabular mt-1">
                    ₹{totalWalletLiability.toLocaleString('en-IN')}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSection('payouts')}
                    className="text-xs text-teal-700 font-medium mt-2 hover:underline cursor-pointer"
                  >
                    पगार सेटलमेंट करा
                  </button>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">एकूण मंजूर विक्री उलाढाल</p>
                  <p className="text-2xl font-bold text-slate-900 font-mono-tabular mt-1">
                    ₹{approvedSalesTotal.toLocaleString('en-IN')}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    एकूण दिलेला पगार: ₹{totalSalariesPaid.toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">नोंदणीकृत सेल्स ऑफिसर</p>
                  <p className="text-2xl font-bold text-slate-900 font-mono-tabular mt-1">
                    {officers.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    सक्रिय: {officers.filter((o) => o.isActive).length} · ऑर्डर्स: {orders.length}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* SALES APPROVALS */}
          {section === 'approvals' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    सेल्स ऑफिसर विक्री मंजुरी व वॉलेट क्रेडिट
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    तुम्ही कामास मंजुरी दिल्यावरच संबंधित ऑफिसरच्या वॉलेटला कमिशन रक्कम जमा होते.
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {[
                    { k: 'pending' as const, l: `प्रलंबित (${pendingSales.length})` },
                    { k: 'approved' as const, l: 'मंजूर' },
                    { k: 'rejected' as const, l: 'नाकारले' },
                    { k: 'all' as const, l: 'सर्व' },
                  ].map((tab) => (
                    <button
                      key={tab.k}
                      type="button"
                      onClick={() => setSaleFilter(tab.k)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                        saleFilter === tab.k
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.l}
                    </button>
                  ))}
                </div>
              </div>

              {filteredSales.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-600">
                  या विभागात कोणतीही विक्री नोंद नाही.
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {filteredSales.map((s) => (
                    <div
                      key={s.id}
                      className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-xs text-slate-500">
                          {formatDate(s.createdAt)} · {s.officerName} ({s.taluka}, {s.district})
                        </p>
                        <h3 className="text-base font-bold text-slate-900 mt-0.5">
                          {s.productTitle} (×{s.quantity}) — विक्री ₹{s.saleAmount.toLocaleString('en-IN')}
                        </h3>
                        <p className="text-xs text-slate-600 mt-1">
                          ग्राहक: {s.customerName} (<span className="font-mono-tabular">{s.customerPhone}</span>) · कमिशन:{' '}
                          <strong className="text-teal-800 font-mono-tabular">
                            ₹{s.commissionAmount.toLocaleString('en-IN')}
                          </strong>
                        </p>
                        {s.notes && (
                          <p className="text-xs text-slate-500 mt-1">टीप: {s.notes}</p>
                        )}
                      </div>

                      {s.status === 'pending' ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={saleAdminNotes[s.id] || ''}
                            onChange={(e) =>
                              setSaleAdminNotes((prev) => ({ ...prev, [s.id]: e.target.value }))
                            }
                            placeholder="मंजुरी / अभिप्राय टीप..."
                            className="px-3 py-2 text-xs border border-slate-300 rounded-lg w-48"
                          />
                          <button
                            type="button"
                            disabled={processingSaleId === s.id}
                            onClick={() => handleSaleDecision(s, 'approved')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 cursor-pointer disabled:opacity-60"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>मंजूर व वॉलेट जमा</span>
                          </button>
                          <button
                            type="button"
                            disabled={processingSaleId === s.id}
                            onClick={() => handleSaleDecision(s, 'rejected')}
                            className="px-3 py-2 bg-white border border-rose-300 text-rose-700 text-xs font-semibold rounded-lg hover:bg-rose-50 cursor-pointer disabled:opacity-60"
                          >
                            नाकारा
                          </button>
                        </div>
                      ) : (
                        <div className="text-xs font-semibold">
                          {s.status === 'approved' ? (
                            <span className="text-emerald-700">मंजूर व वॉलेटला जमा</span>
                          ) : (
                            <span className="text-rose-700">नाकारले</span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SALARY PAYOUTS & WALLET RESET */}
          {section === 'payouts' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-6 border-b border-slate-200">
                  <h2 className="text-lg font-bold text-slate-900">
                    ऑफिसर पगार सेटलमेंट व वॉलेट Reset
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    ऑफिसरचा पगार अदा केल्यावर त्यांचे वॉलेट आपोआप ₹0 वर Reset होईल आणि पगार पावती जतन होईल.
                  </p>
                </div>

                {officers.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-600">
                    अद्याप कोणतेही सेल्स ऑफिसर नेमलेले नाहीत.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                        <tr>
                          <th className="py-3 px-4 font-semibold">ऑफिसर</th>
                          <th className="py-3 px-4 font-semibold">तालुका / जिल्हा</th>
                          <th className="py-3 px-4 font-semibold text-right">चालू वॉलेट</th>
                          <th className="py-3 px-4 font-semibold text-right">एकूण दिलेला पगार</th>
                          <th className="py-3 px-4 font-semibold text-right">कृती</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {officers.map((o) => (
                          <tr key={o.id} className="hover:bg-slate-50">
                            <td className="py-3 px-4">
                              <p className="font-semibold text-slate-900">{o.name}</p>
                              <p className="text-xs text-slate-500 font-mono-tabular">{o.officerCode}</p>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600">
                              {o.taluka}, {o.district}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-tabular font-bold text-teal-800">
                              ₹{o.walletBalance.toLocaleString('en-IN')}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-tabular text-slate-700">
                              ₹{o.totalPaid.toLocaleString('en-IN')}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                disabled={o.walletBalance <= 0}
                                onClick={() => {
                                  setPayoutOfficer(o);
                                  setPayoutRef(`PAY-${Date.now().toString().slice(-6)}`);
                                  setPayoutNote('');
                                }}
                                className="px-3.5 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                              >
                                पगार द्या व Reset करा
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {payouts.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="p-5 border-b border-slate-200">
                    <h3 className="text-base font-bold text-slate-900">
                      नुकत्याच झालेल्या पगार नोंदी
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                        <tr>
                          <th className="py-3 px-4 font-semibold">दिनांक</th>
                          <th className="py-3 px-4 font-semibold">ऑफिसर</th>
                          <th className="py-3 px-4 font-semibold">संदर्भ क्र.</th>
                          <th className="py-3 px-4 font-semibold text-right">दिलेली रक्कम</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {payouts.map((p) => (
                          <tr key={p.id}>
                            <td className="py-3 px-4 text-xs text-slate-600">
                              {formatDate(p.createdAt)}
                            </td>
                            <td className="py-3 px-4 font-medium text-slate-900">
                              {p.officerName} ({p.taluka})
                            </td>
                            <td className="py-3 px-4 font-mono-tabular text-xs text-slate-700">
                              {p.paymentReference}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-tabular font-bold text-teal-800">
                              ₹{p.amountPaid.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* OFFICERS CRUD */}
          {section === 'officers' && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="text-lg font-bold text-slate-900 mb-1">
                  {editingOfficer ? 'सेल्स ऑफिसर माहिती बदला' : 'नवीन तालुका सेल्स ऑफिसर नेमा'}
                </h2>
                <p className="text-xs text-slate-600 mb-5">
                  जिल्हा व तालुका निवडून ऑफिसरचा लॉगिन ईमेल, पासवर्ड आणि मोबाईल नंबर नोंदवा.
                </p>

                <form onSubmit={handleSaveOfficer} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      पूर्ण नाव
                    </label>
                    <input
                      type="text"
                      required
                      value={offName}
                      onChange={(e) => setOffName(e.target.value)}
                      placeholder="उदा. संतोष देशमुख"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        जिल्हा
                      </label>
                      <select
                        value={offDistrict}
                        onChange={(e) => {
                          const d = e.target.value;
                          setOffDistrict(d);
                          setOffTaluka(getTalukasForDistrict(d)[0] || '');
                        }}
                        className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg"
                      >
                        {MAHARASHTRA_DISTRICTS.map((d) => (
                          <option key={d.district} value={d.district}>
                            {d.district}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        तालुका
                      </label>
                      <select
                        value={offTaluka}
                        onChange={(e) => setOffTaluka(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg"
                      >
                        {offTalukaOptions.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        मोबाईल नंबर
                      </label>
                      <input
                        type="tel"
                        required
                        value={offPhone}
                        onChange={(e) => setOffPhone(e.target.value)}
                        placeholder="98XXXXXXXX"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        ऑफिसर कोड
                      </label>
                      <input
                        type="text"
                        value={offCode}
                        onChange={(e) => setOffCode(e.target.value)}
                        placeholder="MH-PUN-01"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      लॉगिन ईमेल (Login ID)
                    </label>
                    <input
                      type="email"
                      required
                      value={offEmail}
                      onChange={(e) => setOffEmail(e.target.value)}
                      placeholder="officer@gmail.com"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  {!editingOfficer && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        प्रारंभिक पासवर्ड (किमान ६ अक्षरे)
                      </label>
                      <input
                        type="password"
                        minLength={6}
                        value={offPassword}
                        onChange={(e) => setOffPassword(e.target.value)}
                        placeholder="••••••"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  )}

                  <div className="flex gap-2 pt-2">
                    <button
                      type="submit"
                      disabled={offSaving}
                      className="flex-1 py-2.5 bg-teal-700 text-white text-sm font-semibold rounded-lg hover:bg-teal-800 cursor-pointer disabled:opacity-60"
                    >
                      {offSaving
                        ? 'जतन होत आहे...'
                        : editingOfficer
                        ? 'बदल जतन करा'
                        : 'ऑफिसर नियुक्त करा'}
                    </button>
                    {editingOfficer && (
                      <button
                        type="button"
                        onClick={resetOfficerForm}
                        className="px-4 py-2.5 bg-slate-100 text-slate-700 text-sm font-medium rounded-lg cursor-pointer"
                      >
                        रद्द
                      </button>
                    )}
                  </div>
                </form>
              </div>

              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-5 border-b border-slate-200">
                  <h2 className="text-lg font-bold text-slate-900">
                    नोंदणीकृत तालुका ऑफिसर ({officers.length})
                  </h2>
                </div>
                {officers.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-600">
                    अद्याप कोणताही ऑफिसर नेमलेला नाही.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {officers.map((o) => (
                      <div
                        key={o.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-xs font-mono-tabular text-teal-800 font-semibold">
                            {o.officerCode} · {o.isActive ? 'सक्रिय' : 'निष्क्रिय'}
                          </p>
                          <p className="text-sm font-bold text-slate-900">{o.name}</p>
                          <p className="text-xs text-slate-600">
                            {o.taluka}, {o.district} · <span className="font-mono-tabular">{o.phone}</span> · {o.email}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleOfficerActive(o)}
                            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                          >
                            {o.isActive ? 'बंद करा' : 'सुरू करा'}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditOfficer(o)}
                            aria-label="संपादित करा"
                            className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteOfficer(o)}
                            aria-label="हटवा"
                            className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* CATEGORIES / TABS CRUD */}
          {section === 'categories' && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="text-lg font-bold text-slate-900 mb-1">
                  {editingCat ? 'विभाग / Tab संपादित करा' : 'नवीन विभाग (Tab) जोडा'}
                </h2>
                <p className="text-xs text-slate-600 mb-5">
                  &quot;खरेदी करा&quot; विभागाखाली दिसणारे विविध विभाग येथून जोडा किंवा बदला.
                </p>
                <form onSubmit={handleSaveCategory} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      विभागाचे नाव (उदा. शेती सेवा)
                    </label>
                    <input
                      type="text"
                      required
                      value={catName}
                      onChange={(e) => setCatName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Slug (इंग्रजी)
                      </label>
                      <input
                        type="text"
                        value={catSlug}
                        onChange={(e) => setCatSlug(e.target.value)}
                        placeholder="sheti-seva"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        क्रम (Order)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={catOrder}
                        onChange={(e) => setCatOrder(Number(e.target.value) || 1)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      थोडक्यात माहिती
                    </label>
                    <input
                      type="text"
                      value={catDesc}
                      onChange={(e) => setCatDesc(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button
                      type="submit"
                      disabled={catSaving}
                      className="flex-1 py-2.5 bg-teal-700 text-white text-sm font-semibold rounded-lg hover:bg-teal-800 cursor-pointer"
                    >
                      {catSaving ? 'जतन होत आहे...' : 'विभाग जतन करा'}
                    </button>
                    {editingCat && (
                      <button
                        type="button"
                        onClick={resetCatForm}
                        className="px-4 py-2.5 bg-slate-100 text-slate-700 text-sm rounded-lg cursor-pointer"
                      >
                        रद्द
                      </button>
                    )}
                  </div>
                </form>
              </div>

              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-5 border-b border-slate-200">
                  <h2 className="text-lg font-bold text-slate-900">
                    सक्रिय खरेदी Tabs ({categories.length})
                  </h2>
                </div>
                <div className="divide-y divide-slate-200">
                  {categories.map((c) => (
                    <div key={c.id} className="p-4 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {c.order}. {c.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          /{c.slug} · {c.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCat(c);
                            setCatName(c.name);
                            setCatSlug(c.slug);
                            setCatDesc(c.description || '');
                            setCatOrder(c.order);
                          }}
                          className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(c.id)}
                          className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PRODUCTS CRUD */}
          {section === 'products' && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="text-lg font-bold text-slate-900 mb-1">
                  {editingProd ? 'उत्पादन / सेवा संपादित करा' : 'नवीन उत्पादन / सेवा जोडा'}
                </h2>
                <p className="text-xs text-slate-600 mb-4">
                  ग्राहक किंमत आणि सेल्स ऑफिसर कमिशन निश्चित करा.
                </p>

                {categories.length === 0 ? (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                    कृपया प्रथम &quot;विभाग / Tabs&quot; मध्ये किमान एक विभाग तयार करा.
                  </p>
                ) : (
                  <form onSubmit={handleSaveProduct} className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        उत्पादन / सेवेचे नाव
                      </label>
                      <input
                        type="text"
                        required
                        value={prodTitle}
                        onChange={(e) => setProdTitle(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          विभाग (Tab)
                        </label>
                        <select
                          value={prodCatId || categories[0]?.id || ''}
                          onChange={(e) => setProdCatId(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg"
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          फोटो थीम
                        </label>
                        <select
                          value={prodImgKey}
                          onChange={(e) =>
                            setProdImgKey(e.target.value === 'agri' ? 'agri' : 'digital')
                          }
                          className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg"
                        >
                          <option value="digital">डिजिटल सेवा</option>
                          <option value="agri">शेती / कृषी</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          किंमत (₹)
                        </label>
                        <input
                          type="number"
                          min={0}
                          required
                          value={prodPrice}
                          onChange={(e) => setProdPrice(Number(e.target.value) || 0)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          ऑफिसर कमिशन (₹)
                        </label>
                        <input
                          type="number"
                          min={0}
                          required
                          value={prodComm}
                          onChange={(e) => setProdComm(Number(e.target.value) || 0)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          कालावधी
                        </label>
                        <input
                          type="text"
                          value={prodDelivery}
                          onChange={(e) => setProdDelivery(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        थोडक्यात वर्णन
                      </label>
                      <input
                        type="text"
                        required
                        value={prodShort}
                        onChange={(e) => setProdShort(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        संपूर्ण माहिती
                      </label>
                      <textarea
                        rows={3}
                        value={prodDesc}
                        onChange={(e) => setProdDesc(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        वैशिष्ट्ये (कॉमा `,` ने वेगळी करा)
                      </label>
                      <input
                        type="text"
                        value={prodFeaturesText}
                        onChange={(e) => setProdFeaturesText(e.target.value)}
                        placeholder="अचूक अहवाल, २४ तास सेवा, तालुका मदत"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>

                    <div className="flex gap-2 pt-2">
                      <button
                        type="submit"
                        disabled={prodSaving}
                        className="flex-1 py-2.5 bg-teal-700 text-white text-sm font-semibold rounded-lg hover:bg-teal-800 cursor-pointer"
                      >
                        {prodSaving ? 'जतन होत आहे...' : 'उत्पादन जतन करा'}
                      </button>
                      {editingProd && (
                        <button
                          type="button"
                          onClick={resetProdForm}
                          className="px-4 py-2.5 bg-slate-100 text-slate-700 text-sm rounded-lg cursor-pointer"
                        >
                          रद्द
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </div>

              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-5 border-b border-slate-200">
                  <h2 className="text-lg font-bold text-slate-900">
                    पोर्टल उत्पादने व सेवा ({products.length})
                  </h2>
                </div>
                <div className="divide-y divide-slate-200">
                  {products.map((p) => (
                    <div key={p.id} className="p-4 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs text-teal-800 font-semibold">{p.categoryName}</p>
                        <p className="text-sm font-bold text-slate-900">{p.title}</p>
                        <p className="text-xs text-slate-600 font-mono-tabular">
                          किंमत ₹{p.price} · ऑफिसर कमिशन ₹{p.officerCommission}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEditProduct(p)}
                          className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p.id)}
                          className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* UPDATES & SITE INFO */}
          {section === 'updates' && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-6 space-y-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-4">
                    <Plus className="w-4 h-4 text-teal-700" />
                    <span>नवीन रिअल-टाइम अपडेट प्रसिद्ध करा</span>
                  </h2>
                  <form onSubmit={handleAddUpdate} className="space-y-3">
                    <input
                      type="text"
                      required
                      value={updTitle}
                      onChange={(e) => setUpdTitle(e.target.value)}
                      placeholder="अपडेटचे शीर्षक..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      required
                      value={updCat}
                      onChange={(e) => setUpdCat(e.target.value)}
                      placeholder="विभाग (उदा. शेती सेवा)"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <textarea
                      rows={3}
                      required
                      value={updSummary}
                      onChange={(e) => setUpdSummary(e.target.value)}
                      placeholder="सविस्तर अपडेट माहिती..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <button
                      type="submit"
                      disabled={updSaving}
                      className="px-4 py-2.5 bg-teal-700 text-white text-sm font-semibold rounded-lg hover:bg-teal-800 cursor-pointer"
                    >
                      {updSaving ? 'प्रसिद्ध होत आहे...' : 'अपडेट प्रसिद्ध करा'}
                    </button>
                  </form>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="p-4 border-b border-slate-200">
                    <h3 className="text-sm font-bold text-slate-900">सध्याचे अपडेट्स</h3>
                  </div>
                  <div className="divide-y divide-slate-200">
                    {updates.map((u) => (
                      <div key={u.id} className="p-4 flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs text-teal-800 font-semibold">{u.category}</p>
                          <p className="text-sm font-semibold text-slate-900">{u.title}</p>
                          <p className="text-xs text-slate-600 mt-0.5">{u.summary}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteUpdate(u.id)}
                          className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="text-lg font-bold text-slate-900 mb-4">
                  पोर्टल मुख्य माहिती संपादन
                </h2>
                <form onSubmit={handleSaveSiteSettings} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      पोर्टल शीर्षक
                    </label>
                    <input
                      type="text"
                      required
                      value={siteForm.portalTitle}
                      onChange={(e) =>
                        setSiteForm((s) => ({ ...s, portalTitle: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      मुख्य हेडलाईन
                    </label>
                    <input
                      type="text"
                      required
                      value={siteForm.heroHeadline}
                      onChange={(e) =>
                        setSiteForm((s) => ({ ...s, heroHeadline: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      उप-माहिती
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={siteForm.heroSubheadline}
                      onChange={(e) =>
                        setSiteForm((s) => ({ ...s, heroSubheadline: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        हेल्पलाइन मोबाईल
                      </label>
                      <input
                        type="text"
                        required
                        value={siteForm.supportPhone}
                        onChange={(e) =>
                          setSiteForm((s) => ({ ...s, supportPhone: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        ईमेल
                      </label>
                      <input
                        type="email"
                        required
                        value={siteForm.supportEmail}
                        onChange={(e) =>
                          setSiteForm((s) => ({ ...s, supportEmail: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      कंपनी विषयी (Footer)
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={siteForm.aboutText}
                      onChange={(e) =>
                        setSiteForm((s) => ({ ...s, aboutText: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={siteSaving}
                    className="px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
                  >
                    {siteSaving ? 'जतन होत आहे...' : 'पोर्टल माहिती अपडेट करा'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* ALL ORDERS */}
          {section === 'orders' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-6 border-b border-slate-200">
                <h2 className="text-lg font-bold text-slate-900">
                  संपूर्ण महाराष्ट्रातील ग्राहक ऑर्डर्स ({orders.length})
                </h2>
              </div>
              {orders.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-600">
                  अद्याप कोणतीही ग्राहक ऑर्डर नोंदवलेली नाही.
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {orders.map((ord) => (
                    <div
                      key={ord.id}
                      className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-xs font-mono-tabular font-semibold text-teal-800">
                          {ord.orderCode} · {ord.taluka}, {ord.district}
                        </p>
                        <p className="text-sm font-bold text-slate-900 mt-0.5">
                          {ord.productTitle} (×{ord.quantity}) — ₹{ord.amount.toLocaleString('en-IN')}
                        </p>
                        <p className="text-xs text-slate-600">
                          {ord.customerName} · <span className="font-mono-tabular">{ord.customerPhone}</span> · {ord.address}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={orderStatusNotes[ord.id] ?? ord.statusNote}
                          onChange={(e) =>
                            setOrderStatusNotes((prev) => ({
                              ...prev,
                              [ord.id]: e.target.value,
                            }))
                          }
                          className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg w-52"
                        />
                        <select
                          disabled={updatingOrderId === ord.id}
                          value={ord.status}
                          onChange={(e) =>
                            handleAdminOrderStatus(ord, e.target.value as OrderStatus)
                          }
                          className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg"
                        >
                          <option value="pending">प्रलंबित</option>
                          <option value="in_progress">प्रक्रिया सुरू</option>
                          <option value="approved">मंजूर</option>
                          <option value="completed">पूर्ण झाले</option>
                          <option value="cancelled">रद्द</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Salary Payout Modal */}
      {payoutOfficer && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 relative">
            <button
              type="button"
              onClick={() => setPayoutOfficer(null)}
              className="absolute top-4 right-4 p-2 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-lg font-bold text-slate-900 mb-1">
              पगार सेटलमेंट व वॉलेट Reset
            </h3>
            <p className="text-xs text-slate-600 mb-4">
              {payoutOfficer.name} ({payoutOfficer.taluka}) यांना{' '}
              <strong className="font-mono-tabular text-teal-800">
                ₹{payoutOfficer.walletBalance.toLocaleString('en-IN')}
              </strong>{' '}
              अदा केल्यानंतर त्यांचे वॉलेट ₹0 वर Reset होईल.
            </p>
            <form onSubmit={handleConfirmPayout} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  पेमेंट संदर्भ क्रमांक (UTR / UPI Ref)
                </label>
                <input
                  type="text"
                  required
                  value={payoutRef}
                  onChange={(e) => setPayoutRef(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  टीप (ऐच्छिक)
                </label>
                <input
                  type="text"
                  value={payoutNote}
                  onChange={(e) => setPayoutNote(e.target.value)}
                  placeholder="मासिक पगार व कमिशन सेटलमेंट"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayoutOfficer(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                >
                  रद्द करा
                </button>
                <button
                  type="submit"
                  disabled={payingOut}
                  className="px-4 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 cursor-pointer"
                >
                  {payingOut ? 'प्रक्रिया सुरू...' : 'पगार जमा व वॉलेट Reset करा'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
};
