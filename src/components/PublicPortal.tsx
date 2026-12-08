import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Phone,
  Search,
  ShoppingBag,
  Sprout,
  UserCheck,
  X,
} from 'lucide-react';
import {
  MAHARASHTRA_DISTRICTS,
  getTalukasForDistrict,
} from '../data/maharashtraLocations';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  HERO_IMAGE_PATH,
  OFFICER_BANNER_PATH,
  resolveProductImage,
} from '../lib/seedData';
import {
  Category,
  CustomerOrder,
  OrderStatus,
  OrderTracking,
  Product,
  PublicRepresentative,
  ServiceUpdate,
  SiteSettings,
} from '../types/portal';

interface PublicPortalProps {
  settings: SiteSettings;
  categories: Category[];
  products: Product[];
  updates: ServiceUpdate[];
  representatives: PublicRepresentative[];
  userOrders: CustomerOrder[];
  currentUser: User | null;
  onRequireSignIn: () => void;
  onGoToLogin: () => void;
}

const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; step: number; textColor: string }
> = {
  pending: { label: 'प्रलंबित (Pending)', step: 1, textColor: 'text-amber-700' },
  in_progress: { label: 'प्रक्रिया सुरू (In Progress)', step: 2, textColor: 'text-sky-700' },
  approved: { label: 'मंजूर (Approved)', step: 3, textColor: 'text-teal-700' },
  completed: { label: 'पूर्ण झाले (Completed)', step: 4, textColor: 'text-emerald-700' },
  cancelled: { label: 'रद्द (Cancelled)', step: 0, textColor: 'text-rose-700' },
};

function formatDateTime(ts: unknown): string {
  if (!ts || typeof ts !== 'object') return 'नुकतेच';
  const maybeTs = ts as { toDate?: () => Date };
  if (typeof maybeTs.toDate !== 'function') return 'नुकतेच';
  return maybeTs.toDate().toLocaleDateString('mr-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function generateOrderCode(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `MH-${num}`;
}

export const PublicPortal: React.FC<PublicPortalProps> = ({
  settings,
  categories,
  products,
  updates,
  representatives,
  userOrders,
  currentUser,
  onRequireSignIn,
  onGoToLogin,
}) => {
  // Catalog filter
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [catalogSearch, setCatalogSearch] = useState('');

  // Representative Finder
  const [repDistrict, setRepDistrict] = useState<string>(MAHARASHTRA_DISTRICTS[25].district); // पुणे
  const [repTaluka, setRepTaluka] = useState<string>('बारामती');

  // Order Tracking Portal
  const [trackCodeInput, setTrackCodeInput] = useState('');
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingResult, setTrackingResult] = useState<OrderTracking | null>(null);
  const [trackingError, setTrackingError] = useState('');

  // Order Modal State
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [orderName, setOrderName] = useState('');
  const [orderPhone, setOrderPhone] = useState('');
  const [orderDistrict, setOrderDistrict] = useState<string>(MAHARASHTRA_DISTRICTS[25].district);
  const [orderTaluka, setOrderTaluka] = useState<string>('बारामती');
  const [orderAddress, setOrderAddress] = useState('');
  const [orderQty, setOrderQty] = useState(1);
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [placedOrderCode, setPlacedOrderCode] = useState<string | null>(null);

  // Image error fallbacks
  const [heroImgError, setHeroImgError] = useState(false);
  const [bannerImgError, setBannerImgError] = useState(false);
  const [failedProductImgs, setFailedProductImgs] = useState<Record<string, boolean>>({});

  const activeCategories = useMemo(
    () => categories.filter((c) => c.isActive).sort((a, b) => a.order - b.order),
    [categories]
  );

  const filteredProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.isActive) return false;
      if (selectedCategoryId !== 'all' && p.categoryId !== selectedCategoryId) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.shortDesc.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategoryId, catalogSearch]);

  const activeUpdates = useMemo(
    () => updates.filter((u) => u.isActive),
    [updates]
  );

  const repTalukaOptions = useMemo(
    () => getTalukasForDistrict(repDistrict),
    [repDistrict]
  );

  const orderTalukaOptions = useMemo(
    () => getTalukasForDistrict(orderDistrict),
    [orderDistrict]
  );

  const matchedRepresentative = useMemo(() => {
    return representatives.find(
      (r) => r.isActive && r.district === repDistrict && r.taluka === repTaluka
    );
  }, [representatives, repDistrict, repTaluka]);

  const orderMatchedRep = useMemo(() => {
    return representatives.find(
      (r) => r.isActive && r.district === orderDistrict && r.taluka === orderTaluka
    );
  }, [representatives, orderDistrict, orderTaluka]);

  const handleDistrictChange = (newDist: string) => {
    setRepDistrict(newDist);
    const talukas = getTalukasForDistrict(newDist);
    setRepTaluka(talukas[0] || '');
  };

  const handleOrderDistrictChange = (newDist: string) => {
    setOrderDistrict(newDist);
    const talukas = getTalukasForDistrict(newDist);
    setOrderTaluka(talukas[0] || '');
  };

  const handleTrackOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trackCodeInput.trim().toUpperCase();
    if (!cleaned || !/^[A-Z0-9_-]{4,40}$/.test(cleaned)) {
      setTrackingError('कृपया वैध Order ID प्रविष्ट करा (उदा. MH-482910).');
      setTrackingResult(null);
      return;
    }
    setTrackingLoading(true);
    setTrackingError('');
    setTrackingResult(null);
    try {
      const snap = await getDoc(doc(db, 'order_tracking', cleaned));
      if (!snap.exists()) {
        setTrackingError('या Order ID ची कोणतीही नोंद आढळली नाही. कृपया नंबर तपासा.');
      } else {
        setTrackingResult({ id: snap.id, ...(snap.data() as Omit<OrderTracking, 'id'>) });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `order_tracking/${cleaned}`);
    } finally {
      setTrackingLoading(false);
    }
  };

  const openOrderModal = (product: Product) => {
    setActiveProduct(product);
    setOrderError('');
    setPlacedOrderCode(null);
    setOrderQty(1);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProduct) return;
    if (!currentUser || !currentUser.emailVerified) {
      onRequireSignIn();
      return;
    }
    const cleanName = orderName.trim();
    const cleanPhone = orderPhone.trim();
    const cleanAddress = orderAddress.trim();
    if (cleanName.length < 2 || cleanName.length > 100) {
      setOrderError('कृपया ग्राहकाचे पूर्ण नाव प्रविष्ट करा.');
      return;
    }
    if (!/^[0-9+\-\s]{10,15}$/.test(cleanPhone)) {
      setOrderError('कृपया १० अंकी वैध मोबाईल नंबर प्रविष्ट करा.');
      return;
    }
    if (cleanAddress.length < 3 || cleanAddress.length > 300) {
      setOrderError('कृपया पूर्ण गाव / पत्ता प्रविष्ट करा.');
      return;
    }

    setOrderSubmitting(true);
    setOrderError('');
    const orderCode = generateOrderCode();
    const totalAmount = activeProduct.price * orderQty;
    const now = serverTimestamp();
    const assignedOfficerId = orderMatchedRep?.officerId || '';

    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderCode), {
      orderCode,
      productId: activeProduct.id,
      productTitle: activeProduct.title.slice(0, 120),
      categoryName: activeProduct.categoryName.slice(0, 60),
      amount: totalAmount,
      quantity: orderQty,
      customerName: cleanName,
      customerPhone: cleanPhone,
      customerUid: currentUser.uid,
      district: orderDistrict,
      taluka: orderTaluka,
      address: cleanAddress,
      officerId: assignedOfficerId,
      officerUid: '',
      status: 'pending',
      statusNote: 'ऑर्डर यशस्वीरित्या नोंदवली आहे. तालुका प्रतिनिधी लवकरच संपर्क साधतील.',
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'order_tracking', orderCode), {
      orderCode,
      productTitle: activeProduct.title.slice(0, 120),
      categoryName: activeProduct.categoryName.slice(0, 60),
      quantity: orderQty,
      amount: totalAmount,
      district: orderDistrict,
      taluka: orderTaluka,
      status: 'pending',
      statusNote: 'ऑर्डर यशस्वीरित्या नोंदवली आहे. तालुका प्रतिनिधी लवकरच संपर्क साधतील.',
      createdAt: now,
      updatedAt: now,
    });

    try {
      await batch.commit();
      setPlacedOrderCode(orderCode);
      setTrackCodeInput(orderCode);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `orders/${orderCode}`);
    } finally {
      setOrderSubmitting(false);
    }
  };

  return (
    <main>
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs font-semibold tracking-wide text-teal-800 mb-3">
                संपूर्ण महाराष्ट्र राज्यव्यापी नेटवर्क · ३६ जिल्हे · ३५८+ तालुके
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.22] mb-5">
                {settings.heroHeadline}
              </h1>
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl mb-8">
                {settings.heroSubheadline}
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <a
                  href="#catalog"
                  className="inline-flex items-center gap-2 px-5 py-3 bg-teal-700 text-white text-sm font-semibold rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>खरेदी करा व सेवा पहा</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="#representative"
                  className="inline-flex items-center gap-2 px-5 py-3 bg-white text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>तालुका प्रतिनिधी शोधा</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="w-full h-full min-h-[260px] lg:min-h-[360px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                {!heroImgError ? (
                  <img
                    src={HERO_IMAGE_PATH}
                    alt="महाराष्ट्र डिजिटल सेवा आणि कृषी सल्ला केंद्र"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full lg:h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-teal-50 to-slate-100 text-center">
                    <Sprout className="w-12 h-12 text-teal-700 mb-3" />
                    <p className="text-base font-semibold text-slate-800">
                      {settings.portalTitle}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4-Column Capability Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-10 pt-8 border-t border-slate-200">
            <div>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">३६ जिल्हे</p>
              <p className="text-xs text-slate-600 mt-1">संपूर्ण महाराष्ट्र कव्हरेज</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">
                {representatives.filter((r) => r.isActive).length > 0
                  ? `${representatives.filter((r) => r.isActive).length} सक्रिय प्रतिनिधी`
                  : 'तालुका नेटवर्क'}
              </p>
              <p className="text-xs text-slate-600 mt-1">प्रत्येक तालुक्यात सेल्स ऑफिसर</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">रिअल-टाइम</p>
              <p className="text-xs text-slate-600 mt-1">तात्काळ सेवा व ऑर्डर अपडेट्स</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">
                {products.filter((p) => p.isActive).length} सक्रिय सेवा
              </p>
              <p className="text-xs text-slate-600 mt-1">शेती आणि डिजिटल सोल्यूशन्स</p>
            </div>
          </div>
        </div>
      </section>

      {/* Real-Time Service Updates Section */}
      <section id="updates" className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold text-teal-800 mb-1">
              रिअल-टाइम माहिती प्रसारण
            </p>
            <h2 className="text-2xl font-bold text-slate-900">
              ताज्या सेवा आणि अपडेट्स
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            प्रत्येक नवीन घोषणा पोर्टलवर तात्काळ दिसते
          </p>
        </div>

        {activeUpdates.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
            <p className="text-sm text-slate-600">
              सध्या कोणतेही नवीन अपडेट्स उपलब्ध नाहीत. अ‍ॅडमिनद्वारे अपडेट्स जोडल्यास येथे रिअल-टाइममध्ये दिसतील.
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {activeUpdates.map((item) => (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                    <span className="font-medium text-teal-800">{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDateTime(item.createdAt)}</span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 mb-2 leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {item.summary}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Buy / Services Catalog Section ("खरेदी करा") */}
      <section id="catalog" className="bg-white border-y border-slate-200 py-14">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div>
              <p className="text-xs font-semibold text-teal-800 mb-1">
                अधिकृत उत्पादने आणि सेवा विभाग
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                खरेदी करा
              </h2>
            </div>

            <div className="relative w-full lg:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="सेवा किंवा उत्पादन शोधा..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
          </div>

          {/* Dynamic Category Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2 p-1.5 bg-slate-100 rounded-lg mb-8 w-fit max-w-full overflow-x-auto">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('all')}
              className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategoryId === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              सर्व सेवा
            </button>
            {activeCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategoryId === cat.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Products Grid */}
          {filteredProducts.length === 0 ? (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-10 text-center">
              <ShoppingBag className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-slate-800 mb-1">
                या विभागात उत्पादने उपलब्ध नाहीत
              </h3>
              <p className="text-sm text-slate-600">
                कृपया दुसरा विभाग निवडा किंवा अ‍ॅडमिनद्वारे उत्पादने जोडली जाईपर्यंत प्रतीक्षा करा.
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProducts.map((product) => {
                const imgFailed = failedProductImgs[product.id];
                return (
                  <div
                    key={product.id}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-slate-300 transition-colors"
                  >
                    <div>
                      <div className="aspect-[4/3] bg-slate-100 border-b border-slate-200 overflow-hidden">
                        {!imgFailed ? (
                          <img
                            src={resolveProductImage(product.imageKey)}
                            alt={product.title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedProductImgs((prev) => ({
                                ...prev,
                                [product.id]: true,
                              }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-slate-100 to-teal-50">
                            <Package className="w-10 h-10 text-teal-700 mb-2" />
                            <span className="text-xs font-medium text-slate-700">
                              {product.categoryName}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="p-6">
                        <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                          <span className="font-medium text-teal-800">
                            {product.categoryName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>वेळ: {product.deliveryTime}</span>
                        </div>
                        <h3 className="text-lg font-semibold text-slate-900 mb-2 leading-snug">
                          {product.title}
                        </h3>
                        <p className="text-sm text-slate-600 leading-relaxed mb-4">
                          {product.shortDesc}
                        </p>

                        {product.features && product.features.length > 0 && (
                          <ul className="space-y-1.5 mb-5">
                            {product.features.slice(0, 4).map((feat, idx) => (
                              <li
                                key={idx}
                                className="flex items-start gap-2 text-xs text-slate-700"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5" />
                                <span>{feat}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-xs text-slate-500">किंमत</p>
                        <p className="text-xl font-bold text-slate-900 font-mono-tabular">
                          ₹{product.price.toLocaleString('en-IN')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openOrderModal(product)}
                        className="px-4 py-2.5 bg-teal-700 text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        खरेदी करा
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Representative Finder Section ("तुमच्या भागातील प्रतिनिधी शोधा") */}
      <section
        id="representative"
        className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14"
      >
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 min-h-[240px] bg-slate-100 border-b lg:border-b-0 lg:border-r border-slate-200">
            {!bannerImgError ? (
              <img
                src={OFFICER_BANNER_PATH}
                alt="महाराष्ट्र तालुका सेल्स ऑफिसर नेटवर्क"
                referrerPolicy="no-referrer"
                onError={() => setBannerImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-slate-100 text-center">
                <UserCheck className="w-10 h-10 text-teal-700 mb-2" />
                <p className="text-sm font-semibold text-slate-800">
                  तालुका प्रतिनिधी नेटवर्क
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10">
            <p className="text-xs font-semibold text-teal-800 mb-1">
              जिल्हा व तालुका संपर्क शोध
            </p>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">
              तुमच्या भागातील प्रतिनिधी शोधा
            </h2>
            <p className="text-sm text-slate-600 mb-6 leading-relaxed">
              तुमचा जिल्हा आणि तालुका निवडा — त्या तालुक्यातील नोंदणीकृत सेल्स ऑफिसरचे नाव व मोबाईल नंबर तात्काळ दिसेल.
            </p>

            <div className="grid sm:grid-cols-2 gap-4 mb-6">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  जिल्हा निवडा
                </label>
                <select
                  value={repDistrict}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                >
                  {MAHARASHTRA_DISTRICTS.map((d) => (
                    <option key={d.district} value={d.district}>
                      {d.district}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  तालुका निवडा
                </label>
                <select
                  value={repTaluka}
                  onChange={(e) => setRepTaluka(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                >
                  {repTalukaOptions.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {matchedRepresentative ? (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-teal-800 font-semibold mb-1">
                    अधिकृत तालुका सेल्स ऑफिसर · {matchedRepresentative.officerCode}
                  </p>
                  <h3 className="text-lg font-bold text-slate-900">
                    {matchedRepresentative.name}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-500" />
                    <span>
                      तालुका {matchedRepresentative.taluka}, जिल्हा {matchedRepresentative.district}
                    </span>
                  </p>
                </div>

                <a
                  href={`tel:${matchedRepresentative.phone}`}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-teal-700 text-white text-sm font-semibold rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 font-mono-tabular"
                >
                  <Phone className="w-4 h-4" />
                  <span>{matchedRepresentative.phone}</span>
                </a>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-5">
                <p className="text-sm font-semibold text-slate-800 mb-1">
                  {repTaluka} तालुक्यासाठी प्रतिनिधी नियुक्ती प्रक्रिया सुरू आहे
                </p>
                <p className="text-xs text-slate-600">
                  तत्काळ सेवेसाठी मुख्य केंद्राशी संपर्क साधा:{' '}
                  <span className="font-mono-tabular font-semibold text-slate-800">
                    {settings.supportPhone}
                  </span>
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Independent Order Status Tracking Portal ("ऑर्डर स्थिती तपासा") */}
      <section
        id="track-order"
        className="bg-white border-t border-slate-200 py-14"
      >
        <div className="max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <p className="text-xs font-semibold text-teal-800 mb-1">
              स्वतंत्र ऑर्डर ट्रॅकिंग पोर्टल
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-2">
              तुमच्या ऑर्डरची स्थिती तपासा
            </h2>
            <p className="text-sm text-slate-600">
              तुमचा Order ID प्रविष्ट करून तुमच्या सेवेची किंवा उत्पादनाची रिअल-टाइम स्थिती पहा.
            </p>
          </div>

          <form
            onSubmit={handleTrackOrder}
            className="flex flex-col sm:flex-row gap-3 max-w-xl mx-auto mb-8"
          >
            <input
              type="text"
              value={trackCodeInput}
              onChange={(e) => setTrackCodeInput(e.target.value)}
              placeholder="Order ID टाका (उदा. MH-482910)"
              className="flex-1 px-4 py-3 text-sm bg-slate-50 border border-slate-300 rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
            <button
              type="submit"
              disabled={trackingLoading}
              className="px-6 py-3 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {trackingLoading ? 'शोधत आहे...' : 'स्थिती तपासा'}
            </button>
          </form>

          {trackingError && (
            <div className="max-w-xl mx-auto bg-rose-50 border border-rose-200 rounded-lg p-4 text-sm text-rose-800 text-center mb-6">
              {trackingError}
            </div>
          )}

          {trackingResult && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 sm:p-8 mb-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
                <div>
                  <p className="text-xs text-slate-500 font-mono-tabular">
                    ORDER ID: {trackingResult.orderCode}
                  </p>
                  <h3 className="text-lg font-bold text-slate-900 mt-1">
                    {trackingResult.productTitle}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">
                    {trackingResult.categoryName} · {trackingResult.taluka}, {trackingResult.district} · रक्कम ₹
                    {trackingResult.amount.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-xs text-slate-500">सद्यस्थिती</p>
                  <p
                    className={`text-sm font-bold ${
                      ORDER_STATUS_META[trackingResult.status].textColor
                    }`}
                  >
                    {ORDER_STATUS_META[trackingResult.status].label}
                  </p>
                </div>
              </div>

              {/* 4-Step Progress Bar */}
              {trackingResult.status !== 'cancelled' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-6">
                  {[
                    { step: 1, title: 'नोंदणीकृत' },
                    { step: 2, title: 'प्रक्रिया सुरू' },
                    { step: 3, title: 'मंजूर' },
                    { step: 4, title: 'पूर्ण झाले' },
                  ].map((s) => {
                    const currentStep = ORDER_STATUS_META[trackingResult.status].step;
                    const active = currentStep >= s.step;
                    return (
                      <div key={s.step} className="space-y-2">
                        <div
                          className={`h-2 rounded-full ${
                            active ? 'bg-teal-700' : 'bg-slate-200'
                          }`}
                        />
                        <p
                          className={`text-xs font-medium ${
                            active ? 'text-slate-900' : 'text-slate-400'
                          }`}
                        >
                          0{s.step}. {s.title}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-lg p-4 text-sm text-slate-700 flex items-start gap-3">
                <Clock className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-slate-900">अद्ययावत टिप्पणी:</p>
                  <p className="text-slate-600 mt-0.5">{trackingResult.statusNote}</p>
                </div>
              </div>
            </div>
          )}

          {/* Signed-in user's own orders quick list */}
          {currentUser && userOrders.length > 0 && (
            <div className="mt-8">
              <h3 className="text-base font-semibold text-slate-900 mb-3">
                तुमच्या अलीकडील ऑर्डर्स
              </h3>
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Order ID</th>
                        <th className="py-3 px-4 font-semibold">सेवा / उत्पादन</th>
                        <th className="py-3 px-4 font-semibold">तालुका</th>
                        <th className="py-3 px-4 font-semibold text-right">रक्कम</th>
                        <th className="py-3 px-4 font-semibold">स्थिती</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {userOrders.map((ord) => (
                        <tr key={ord.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-mono-tabular font-semibold text-slate-900">
                            <button
                              type="button"
                              onClick={() => {
                                setTrackCodeInput(ord.orderCode);
                                setTrackingResult({
                                  id: ord.orderCode,
                                  orderCode: ord.orderCode,
                                  productTitle: ord.productTitle,
                                  categoryName: ord.categoryName,
                                  quantity: ord.quantity,
                                  amount: ord.amount,
                                  district: ord.district,
                                  taluka: ord.taluka,
                                  status: ord.status,
                                  statusNote: ord.statusNote,
                                  createdAt: ord.createdAt,
                                  updatedAt: ord.updatedAt,
                                });
                              }}
                              className="text-teal-700 hover:underline cursor-pointer"
                            >
                              {ord.orderCode}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-slate-800">{ord.productTitle}</td>
                          <td className="py-3 px-4 text-slate-600">
                            {ord.taluka}, {ord.district}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-tabular text-slate-900">
                            ₹{ord.amount.toLocaleString('en-IN')}
                          </td>
                          <td
                            className={`py-3 px-4 font-medium ${
                              ORDER_STATUS_META[ord.status].textColor
                            }`}
                          >
                            {ORDER_STATUS_META[ord.status].label}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-slate-900 text-slate-300 py-10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between gap-6">
          <div className="max-w-lg">
            <p className="text-lg font-bold text-white mb-2">{settings.portalTitle}</p>
            <p className="text-xs text-slate-400 leading-relaxed">{settings.aboutText}</p>
          </div>
          <div className="text-xs space-y-1.5">
            <p className="text-slate-400">संपर्क मदत केंद्र</p>
            <p className="font-mono-tabular text-white">{settings.supportPhone}</p>
            <p className="text-slate-300">{settings.supportEmail}</p>
            <button
              type="button"
              onClick={onGoToLogin}
              className="mt-2 inline-block text-teal-400 hover:text-teal-300 underline underline-offset-4 cursor-pointer"
            >
              सेल्स ऑफिसर / अ‍ॅडमिन लॉगिन
            </button>
          </div>
        </div>
      </footer>

      {/* Order Placement Modal */}
      {activeProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 sm:p-7 relative my-8">
            <button
              type="button"
              onClick={() => setActiveProduct(null)}
              aria-label="बंद करा"
              className="absolute top-4 right-4 p-2 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {placedOrderCode ? (
              <div className="text-center py-4">
                <CheckCircle2 className="w-12 h-12 text-teal-700 mx-auto mb-3" />
                <h3 className="text-xl font-bold text-slate-900 mb-2">
                  तुमची ऑर्डर यशस्वीरित्या नोंदवली गेली!
                </h3>
                <p className="text-sm text-slate-600 mb-4">
                  खालील Order ID जतन करा. तुम्ही या नंबरवरून कधीही ऑर्डरची स्थिती तपासू शकता.
                </p>
                <div className="bg-slate-100 border border-slate-200 rounded-lg py-3 px-4 font-mono-tabular text-xl font-bold text-teal-800 mb-5">
                  {placedOrderCode}
                </div>
                {orderMatchedRep && (
                  <p className="text-xs text-slate-600 mb-5">
                    तालुका प्रतिनिधी: <strong>{orderMatchedRep.name}</strong> (
                    <span className="font-mono-tabular">{orderMatchedRep.phone}</span>)
                  </p>
                )}
                <div className="flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveProduct(null);
                      const el = document.getElementById('track-order');
                      el?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="px-5 py-2.5 bg-teal-700 text-white text-sm font-semibold rounded-lg hover:bg-teal-800 cursor-pointer"
                  >
                    ऑर्डर स्थिती पहा
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <p className="text-xs font-semibold text-teal-800 mb-1">
                  {activeProduct.categoryName}
                </p>
                <h3 className="text-lg font-bold text-slate-900 pr-8 mb-1">
                  {activeProduct.title}
                </h3>
                <p className="text-xs text-slate-600 mb-4 leading-relaxed">
                  {activeProduct.description}
                </p>

                {!currentUser || !currentUser.emailVerified ? (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mb-4">
                    <p className="text-sm font-semibold text-slate-900 mb-1">
                      ऑनलाईन ऑर्डरसाठी साइन इन आवश्यक आहे
                    </p>
                    <p className="text-xs text-slate-600 mb-3">
                      तुमच्या ऑर्डरची सुरक्षित नोंद ठेवण्यासाठी कृपया Google द्वारे साइन इन करा किंवा तुमच्या तालुका प्रतिनिधीशी संपर्क साधा.
                    </p>
                    <button
                      type="button"
                      onClick={onRequireSignIn}
                      className="px-4 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 cursor-pointer"
                    >
                      Google द्वारे साइन इन करा
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handlePlaceOrder} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          जिल्हा
                        </label>
                        <select
                          value={orderDistrict}
                          onChange={(e) => handleOrderDistrictChange(e.target.value)}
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
                          value={orderTaluka}
                          onChange={(e) => setOrderTaluka(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg"
                        >
                          {orderTalukaOptions.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {orderMatchedRep && (
                      <div className="bg-teal-50 border border-teal-200 rounded-lg px-3.5 py-2.5 text-xs text-teal-900">
                        नेमलेले प्रतिनिधी: <strong>{orderMatchedRep.name}</strong> ·{' '}
                        <span className="font-mono-tabular">{orderMatchedRep.phone}</span>
                      </div>
                    )}

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          पूर्ण नाव
                        </label>
                        <input
                          type="text"
                          required
                          value={orderName}
                          onChange={(e) => setOrderName(e.target.value)}
                          placeholder="उदा. राजेश पाटील"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          मोबाईल नंबर
                        </label>
                        <input
                          type="tel"
                          required
                          value={orderPhone}
                          onChange={(e) => setOrderPhone(e.target.value)}
                          placeholder="98XXXXXXXX"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          गाव / पत्ता
                        </label>
                        <input
                          type="text"
                          required
                          value={orderAddress}
                          onChange={(e) => setOrderAddress(e.target.value)}
                          placeholder="मु. पो. गावाचे नाव, तालुका"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          संख्या
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={orderQty}
                          onChange={(e) =>
                            setOrderQty(Math.max(1, Number(e.target.value) || 1))
                          }
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular"
                        />
                      </div>
                    </div>

                    {orderError && (
                      <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                        {orderError}
                      </p>
                    )}

                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-xs text-slate-500">एकूण देय रक्कम</p>
                        <p className="text-lg font-bold text-slate-900 font-mono-tabular">
                          ₹{(activeProduct.price * orderQty).toLocaleString('en-IN')}
                        </p>
                      </div>
                      <button
                        type="submit"
                        disabled={orderSubmitting}
                        className="px-5 py-2.5 bg-teal-700 text-white text-sm font-semibold rounded-lg hover:bg-teal-800 cursor-pointer disabled:opacity-60"
                      >
                        {orderSubmitting ? 'नोंद होत आहे...' : 'ऑर्डर कन्फर्म करा'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
};
