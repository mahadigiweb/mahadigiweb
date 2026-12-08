import React, { useMemo, useState } from 'react';
import {
  doc,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  BarChart3,
  Download,
  IndianRupee,
  PlusCircle,
  Wallet,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CustomerOrder,
  OfficerProfile,
  OrderStatus,
  Product,
  SalaryPayout,
  SaleRecord,
} from '../types/portal';

interface OfficerDashboardProps {
  officer: OfficerProfile;
  products: Product[];
  sales: SaleRecord[];
  payouts: SalaryPayout[];
  talukaOrders: CustomerOrder[];
}

type OfficerTab = 'sales' | 'reports' | 'orders' | 'payouts';
type ReportPeriod = 'weekly' | 'monthly';

function toDate(ts: unknown): Date {
  if (!ts || typeof ts !== 'object') return new Date();
  const maybe = ts as { toDate?: () => Date };
  return typeof maybe.toDate === 'function' ? maybe.toDate() : new Date();
}

function formatDate(ts: unknown): string {
  return toDate(ts).toLocaleDateString('mr-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const OfficerDashboard: React.FC<OfficerDashboardProps> = ({
  officer,
  products,
  sales,
  payouts,
  talukaOrders,
}) => {
  const [activeTab, setActiveTab] = useState<OfficerTab>('sales');
  const [saleFilter, setSaleFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>('weekly');

  // New Sale Form
  const activeProducts = useMemo(() => products.filter((p) => p.isActive), [products]);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [submittingSale, setSubmittingSale] = useState(false);
  const [saleError, setSaleError] = useState('');
  const [saleSuccess, setSaleSuccess] = useState('');

  // Order Update State
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [orderStatusNote, setOrderStatusNote] = useState<Record<string, string>>({});

  const effectiveProduct = useMemo(() => {
    if (selectedProductId) {
      return activeProducts.find((p) => p.id === selectedProductId) || activeProducts[0];
    }
    return activeProducts[0];
  }, [activeProducts, selectedProductId]);

  const pendingCommissionTotal = useMemo(
    () =>
      sales
        .filter((s) => s.status === 'pending')
        .reduce((acc, s) => acc + s.commissionAmount, 0),
    [sales]
  );

  const filteredSales = useMemo(() => {
    if (saleFilter === 'all') return sales;
    return sales.filter((s) => s.status === saleFilter);
  }, [sales, saleFilter]);

  // Weekly (last 4 weeks) & Monthly (last 6 months) report buckets
  const reportBuckets = useMemo(() => {
    const now = new Date();
    if (reportPeriod === 'weekly') {
      const buckets: {
        label: string;
        count: number;
        approvedCount: number;
        volume: number;
        commission: number;
      }[] = [];
      for (let w = 3; w >= 0; w--) {
        const end = new Date(now);
        end.setDate(now.getDate() - w * 7);
        end.setHours(23, 59, 59, 999);
        const start = new Date(end);
        start.setDate(end.getDate() - 6);
        start.setHours(0, 0, 0, 0);

        const label =
          w === 0
            ? 'चालू आठवडा'
            : w === 1
            ? 'मागील आठवडा'
            : `${w + 1} आठवड्यांपूर्वी`;

        let count = 0;
        let approvedCount = 0;
        let volume = 0;
        let commission = 0;
        for (const s of sales) {
          const d = toDate(s.createdAt);
          if (d >= start && d <= end) {
            count += 1;
            volume += s.saleAmount;
            if (s.status === 'approved') {
              approvedCount += 1;
              commission += s.commissionAmount;
            }
          }
        }
        buckets.push({ label, count, approvedCount, volume, commission });
      }
      return buckets;
    } else {
      const buckets: {
        label: string;
        count: number;
        approvedCount: number;
        volume: number;
        commission: number;
      }[] = [];
      for (let m = 5; m >= 0; m--) {
        const ref = new Date(now.getFullYear(), now.getMonth() - m, 1);
        const year = ref.getFullYear();
        const month = ref.getMonth();
        const label = ref.toLocaleDateString('mr-IN', {
          month: 'short',
          year: '2-digit',
        });

        let count = 0;
        let approvedCount = 0;
        let volume = 0;
        let commission = 0;
        for (const s of sales) {
          const d = toDate(s.createdAt);
          if (d.getFullYear() === year && d.getMonth() === month) {
            count += 1;
            volume += s.saleAmount;
            if (s.status === 'approved') {
              approvedCount += 1;
              commission += s.commissionAmount;
            }
          }
        }
        buckets.push({ label, count, approvedCount, volume, commission });
      }
      return buckets;
    }
  }, [sales, reportPeriod]);

  const maxBucketVolume = useMemo(
    () => Math.max(1, ...reportBuckets.map((b) => b.volume)),
    [reportBuckets]
  );

  const handleCreateSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveProduct) {
      setSaleError('कोणतेही सक्रिय उत्पादन निवडलेले नाही.');
      return;
    }
    if (!officer.uid) {
      setSaleError('तुमचे खाते अद्याप लिंक होत आहे. कृपया एक सेकंद थांबून पुन्हा प्रयत्न करा.');
      return;
    }
    const cleanName = customerName.trim();
    const cleanPhone = customerPhone.trim();
    if (cleanName.length < 2 || cleanName.length > 100) {
      setSaleError('कृपया ग्राहकाचे पूर्ण नाव टाका.');
      return;
    }
    if (!/^[0-9+\-\s]{10,15}$/.test(cleanPhone)) {
      setSaleError('कृपया वैध १० अंकी मोबाईल नंबर टाका.');
      return;
    }

    setSubmittingSale(true);
    setSaleError('');
    setSaleSuccess('');
    const saleId = `SALE_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;
    const now = serverTimestamp();

    try {
      await setDoc(doc(db, 'sales', saleId), {
        officerId: officer.id,
        officerUid: officer.uid,
        officerName: officer.name,
        district: officer.district,
        taluka: officer.taluka,
        productId: effectiveProduct.id,
        productTitle: effectiveProduct.title,
        customerName: cleanName,
        customerPhone: cleanPhone,
        quantity,
        saleAmount: effectiveProduct.price * quantity,
        commissionAmount: effectiveProduct.officerCommission * quantity,
        notes: notes.trim().slice(0, 300),
        status: 'pending',
        adminNote: '',
        createdAt: now,
        updatedAt: now,
      });

      setCustomerName('');
      setCustomerPhone('');
      setQuantity(1);
      setNotes('');
      setSaleSuccess(
        'विक्री यशस्वीरित्या नोंदवली! Admin मंजुरी मिळाल्यानंतर कमिशन तुमच्या वॉलेटमध्ये जमा होईल.'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `sales/${saleId}`);
    } finally {
      setSubmittingSale(false);
    }
  };

  const handleUpdateOrderStatus = async (order: CustomerOrder, newStatus: OrderStatus) => {
    setUpdatingOrderId(order.id);
    const noteText =
      (orderStatusNote[order.id] || '').trim() ||
      `तालुका ऑफिसर (${officer.name}) कडून स्थिती अद्ययावत केली.`;
    const now = serverTimestamp();

    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.orderCode), {
      status: newStatus,
      statusNote: noteText.slice(0, 300),
      updatedAt: now,
    });
    batch.update(doc(db, 'order_tracking', order.orderCode), {
      status: newStatus,
      statusNote: noteText.slice(0, 300),
      updatedAt: now,
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.orderCode}`);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleDownloadCsv = () => {
    const headers = ['दिनांक', 'ग्राहक', 'मोबाईल', 'उत्पादन', 'संख्या', 'विक्री रक्कम', 'कमिशन', 'स्थिती'];
    const rows = sales.map((s) => [
      formatDate(s.createdAt),
      s.customerName,
      s.customerPhone,
      s.productTitle,
      String(s.quantity),
      String(s.saleAmount),
      String(s.commissionAmount),
      s.status,
    ]);
    const csvContent = [headers, ...rows]
      .map((r) => r.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sales_report_${officer.officerCode}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Officer Header & Wallet Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <p className="text-xs font-semibold text-teal-800 mb-1">
              तालुका सेल्स ऑफिसर डॅशबोर्ड · {officer.officerCode}
            </p>
            <h1 className="text-2xl font-bold text-slate-900">{officer.name}</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              तालुका {officer.taluka}, जिल्हा {officer.district} · {officer.phone}
            </p>
          </div>
          <div className="text-left md:text-right">
            <p className="text-xs text-slate-500">स्थिती</p>
            <p className="text-sm font-semibold text-teal-800">
              {officer.isActive ? 'सक्रिय प्रतिनिधी' : 'निष्क्रिय'}
            </p>
          </div>
        </div>

        {/* 4-Column Financial & Wallet Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 pt-6">
          <div>
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-teal-700" />
              <span>वॉलेट शिल्लक (मंजूर काम)</span>
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-teal-800 font-mono-tabular mt-1">
              ₹{officer.walletBalance.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              पगार जमा झाल्यावर वॉलेट Reset होते
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">मंजुरी प्रतीक्षेत (Pending)</p>
            <p className="text-2xl sm:text-3xl font-bold text-amber-700 font-mono-tabular mt-1">
              ₹{pendingCommissionTotal.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Admin मंजुरीनंतर वॉलेटला जमा होईल
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">एकूण मंजूर कमाई</p>
            <p className="text-2xl sm:text-3xl font-bold text-slate-900 font-mono-tabular mt-1">
              ₹{officer.totalEarned.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              आतापर्यंत मंजूर झालेले एकूण काम
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">एकूण मिळालेला पगार</p>
            <p className="text-2xl sm:text-3xl font-bold text-slate-900 font-mono-tabular mt-1">
              ₹{officer.totalPaid.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              बँक / UPI द्वारे वितरित पगार
            </p>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-slate-200/70 rounded-lg mb-6 w-fit max-w-full overflow-x-auto">
        {[
          { id: 'sales' as OfficerTab, label: 'विक्री नोंदवा व यादी' },
          { id: 'reports' as OfficerTab, label: 'साप्ताहिक व मासिक अहवाल' },
          { id: 'orders' as OfficerTab, label: `तालुका ऑर्डर्स (${talukaOrders.length})` },
          { id: 'payouts' as OfficerTab, label: 'पगार व वॉलेट इतिहास' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Log Sale + Sales History */}
      {activeTab === 'sales' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Log New Sale Form */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-1">
              <PlusCircle className="w-5 h-5 text-teal-700" />
              <span>नवीन विक्री नोंदवा</span>
            </h2>
            <p className="text-xs text-slate-600 mb-5">
              तुम्ही केलेल्या प्रत्येक विक्रीची नोंद येथे करा. अ‍ॅडमिनच्या मंजुरीनंतर तुमचे कमिशन वॉलेटमध्ये जमा होईल.
            </p>

            {activeProducts.length === 0 ? (
              <p className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-4">
                सध्या कोणतेही सक्रिय उत्पादन उपलब्ध नाही.
              </p>
            ) : (
              <form onSubmit={handleCreateSale} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    उत्पादन / सेवा निवडा
                  </label>
                  <select
                    value={effectiveProduct?.id || ''}
                    onChange={(e) => setSelectedProductId(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    {activeProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} (₹{p.price} · कमिशन ₹{p.officerCommission})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      ग्राहकाचे नाव
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="पूर्ण नाव"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      ग्राहक मोबाईल
                    </label>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="98XXXXXXXX"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      संख्या
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={quantity}
                      onChange={(e) =>
                        setQuantity(Math.max(1, Number(e.target.value) || 1))
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div className="col-span-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between">
                    <div>
                      <p className="text-[11px] text-slate-500">एकूण विक्री</p>
                      <p className="text-sm font-bold text-slate-900 font-mono-tabular">
                        ₹{((effectiveProduct?.price || 0) * quantity).toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-slate-500">तुमचे कमिशन</p>
                      <p className="text-sm font-bold text-teal-800 font-mono-tabular">
                        ₹{((effectiveProduct?.officerCommission || 0) * quantity).toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    कामाचा तपशील / टीप (ऐच्छिक)
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="गाव, पावती क्रमांक किंवा इतर माहिती..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                {saleError && (
                  <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                    {saleError}
                  </p>
                )}
                {saleSuccess && (
                  <p className="text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-lg p-2.5">
                    {saleSuccess}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submittingSale}
                  className="w-full py-2.5 bg-teal-700 text-white text-sm font-semibold rounded-lg hover:bg-teal-800 cursor-pointer disabled:opacity-60"
                >
                  {submittingSale ? 'नोंद होत आहे...' : 'मंजुरीसाठी विक्री पाठवा'}
                </button>
              </form>
            )}
          </div>

          {/* Sales History Table */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">तुमची विक्री यादी</h2>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {[
                  { key: 'all' as const, label: 'सर्व' },
                  { key: 'pending' as const, label: 'प्रलंबित' },
                  { key: 'approved' as const, label: 'मंजूर' },
                  { key: 'rejected' as const, label: 'नाकारले' },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setSaleFilter(f.key)}
                    className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                      saleFilter === f.key
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredSales.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-600">
                या विभागात अद्याप कोणतीही विक्री नोंदवलेली नाही.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                    <tr>
                      <th className="py-3 px-4 font-semibold">दिनांक</th>
                      <th className="py-3 px-4 font-semibold">सेवा व ग्राहक</th>
                      <th className="py-3 px-4 font-semibold text-right">विक्री</th>
                      <th className="py-3 px-4 font-semibold text-right">कमिशन</th>
                      <th className="py-3 px-4 font-semibold">स्थिती</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredSales.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {formatDate(s.createdAt)}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">{s.productTitle}</p>
                          <p className="text-xs text-slate-500">
                            {s.customerName} · <span className="font-mono-tabular">{s.customerPhone}</span> (×{s.quantity})
                          </p>
                          {s.adminNote && (
                            <p className="text-xs text-slate-600 mt-1">
                              Admin टीप: {s.adminNote}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-slate-900">
                          ₹{s.saleAmount.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-teal-800">
                          ₹{s.commissionAmount.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                          {s.status === 'approved' && (
                            <span className="text-emerald-700">मंजूर (वॉलेट जमा)</span>
                          )}
                          {s.status === 'pending' && (
                            <span className="text-amber-700">मंजुरी प्रतीक्षेत</span>
                          )}
                          {s.status === 'rejected' && (
                            <span className="text-rose-700">नाकारले</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Weekly & Monthly Reports */}
      {activeTab === 'reports' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-teal-700" />
                <span>कामगिरीचा साप्ताहिक व मासिक अहवाल</span>
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                विक्री संख्या, एकूण उलाढाल आणि मंजूर कमिशनचे विश्लेषण
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setReportPeriod('weekly')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    reportPeriod === 'weekly'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  साप्ताहिक (४ आठवडे)
                </button>
                <button
                  type="button"
                  onClick={() => setReportPeriod('monthly')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    reportPeriod === 'monthly'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  मासिक (६ महिने)
                </button>
              </div>

              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV डाउनलोड करा</span>
              </button>
            </div>
          </div>

          {/* Clean Visual Bar Chart */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 mb-6">
            <p className="text-xs font-semibold text-slate-700 mb-4">
              कालावधीनुसार एकूण विक्री रक्कम (₹)
            </p>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-4 items-end h-48">
              {reportBuckets.map((b, idx) => {
                const heightPct = Math.max(6, Math.round((b.volume / maxBucketVolume) * 100));
                return (
                  <div key={idx} className="flex flex-col items-center h-full justify-end">
                    <span className="text-[11px] font-mono-tabular text-slate-700 mb-1.5">
                      ₹{b.volume.toLocaleString('en-IN')}
                    </span>
                    <div className="w-full max-w-[44px] bg-slate-200 rounded-t-md h-32 flex items-end overflow-hidden">
                      <div
                        className="w-full bg-teal-700 rounded-t-md transition-all"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-slate-600 mt-2 text-center">
                      {b.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tabular Report */}
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">कालावधी</th>
                  <th className="py-3 px-4 font-semibold text-right">एकूण विक्री नोंदी</th>
                  <th className="py-3 px-4 font-semibold text-right">मंजूर नोंदी</th>
                  <th className="py-3 px-4 font-semibold text-right">एकूण विक्री (₹)</th>
                  <th className="py-3 px-4 font-semibold text-right">मंजूर कमिशन (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {reportBuckets.map((b, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-medium text-slate-900">{b.label}</td>
                    <td className="py-3 px-4 text-right font-mono-tabular">{b.count}</td>
                    <td className="py-3 px-4 text-right font-mono-tabular">{b.approvedCount}</td>
                    <td className="py-3 px-4 text-right font-mono-tabular">
                      ₹{b.volume.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-teal-800">
                      ₹{b.commission.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Taluka Customer Orders */}
      {activeTab === 'orders' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-6 border-b border-slate-200">
            <h2 className="text-lg font-bold text-slate-900">
              तुमच्या तालुक्यातील ऑनलाईन ऑर्डर्स
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              तालुका {officer.taluka} मधील ग्राहकांनी केलेल्या ऑर्डर्सची स्थिती येथून अद्ययावत करा.
            </p>
          </div>

          {talukaOrders.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-600">
              सध्या तुमच्याकडे कोणतीही तालुका ऑर्डर नेमलेली नाही.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {talukaOrders.map((ord) => (
                <div key={ord.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono-tabular text-teal-800 font-semibold">
                      {ord.orderCode} · {ord.categoryName}
                    </p>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">
                      {ord.productTitle} (×{ord.quantity}) — ₹{ord.amount.toLocaleString('en-IN')}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      ग्राहक: {ord.customerName} · <span className="font-mono-tabular">{ord.customerPhone}</span> · पत्ता: {ord.address}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={orderStatusNote[ord.id] ?? ord.statusNote}
                      onChange={(e) =>
                        setOrderStatusNote((prev) => ({ ...prev, [ord.id]: e.target.value }))
                      }
                      placeholder="स्थिती टीप..."
                      className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg w-52"
                    />
                    <select
                      disabled={updatingOrderId === ord.id || ord.status === 'completed' || ord.status === 'cancelled'}
                      value={ord.status}
                      onChange={(e) =>
                        handleUpdateOrderStatus(ord, e.target.value as OrderStatus)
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

      {/* TAB 4: Salary Payout & Wallet Reset History */}
      {activeTab === 'payouts' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-6 border-b border-slate-200">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <IndianRupee className="w-5 h-5 text-teal-700" />
              <span>पगार व वॉलेट सेटलमेंट इतिहास</span>
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              अ‍ॅडमिनने तुमचा पगार दिल्यानंतर वॉलेट शिल्लक ₹0 होते आणि त्याची पावती येथे नोंदवली जाते.
            </p>
          </div>

          {payouts.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-600">
              अद्याप कोणताही पगार सेटलमेंट इतिहास नोंदवला गेलेला नाही.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold">दिनांक</th>
                    <th className="py-3 px-4 font-semibold">संदर्भ क्रमांक (Ref)</th>
                    <th className="py-3 px-4 font-semibold">टीप</th>
                    <th className="py-3 px-4 font-semibold text-right">दिलेली पगार रक्कम</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {payouts.map((pay) => (
                    <tr key={pay.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {formatDate(pay.createdAt)}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular font-semibold text-slate-900">
                        {pay.paymentReference}
                      </td>
                      <td className="py-3 px-4 text-slate-600 text-xs">
                        {pay.note || 'मासिक पगार सेटलमेंट व वॉलेट Reset'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular font-bold text-teal-800">
                        ₹{pay.amountPaid.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </main>
  );
};
