import { Timestamp } from 'firebase/firestore';

export type OrderStatus = 'pending' | 'in_progress' | 'approved' | 'completed' | 'cancelled';
export type SaleStatus = 'pending' | 'approved' | 'rejected';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  order: number;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Product {
  id: string;
  title: string;
  categoryId: string;
  categoryName: string;
  shortDesc: string;
  description: string;
  price: number;
  officerCommission: number;
  deliveryTime: string;
  features: string[];
  imageKey?: string;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ServiceUpdate {
  id: string;
  title: string;
  summary: string;
  category: string;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SiteSettings {
  portalTitle: string;
  heroHeadline: string;
  heroSubheadline: string;
  supportPhone: string;
  supportEmail: string;
  aboutText: string;
  updatedAt?: Timestamp;
}

export interface OfficerProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  district: string;
  taluka: string;
  officerCode: string;
  uid: string;
  walletBalance: number;
  totalEarned: number;
  totalPaid: number;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PublicRepresentative {
  id: string;
  officerId: string;
  name: string;
  phone: string;
  district: string;
  taluka: string;
  officerCode: string;
  isActive: boolean;
  updatedAt?: Timestamp;
}

export interface SaleRecord {
  id: string;
  officerId: string;
  officerUid: string;
  officerName: string;
  district: string;
  taluka: string;
  productId: string;
  productTitle: string;
  customerName: string;
  customerPhone: string;
  quantity: number;
  saleAmount: number;
  commissionAmount: number;
  notes: string;
  status: SaleStatus;
  adminNote: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SalaryPayout {
  id: string;
  officerId: string;
  officerUid: string;
  officerName: string;
  district: string;
  taluka: string;
  amountPaid: number;
  paymentReference: string;
  note: string;
  createdAt?: Timestamp;
}

export interface CustomerOrder {
  id: string;
  orderCode: string;
  productId: string;
  productTitle: string;
  categoryName: string;
  amount: number;
  quantity: number;
  customerName: string;
  customerPhone: string;
  customerUid: string;
  district: string;
  taluka: string;
  address: string;
  officerId: string;
  officerUid: string;
  status: OrderStatus;
  statusNote: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OrderTracking {
  id: string;
  orderCode: string;
  productTitle: string;
  categoryName: string;
  quantity: number;
  amount: number;
  district: string;
  taluka: string;
  status: OrderStatus;
  statusNote: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}
