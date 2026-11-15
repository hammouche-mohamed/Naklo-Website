export type TableStatus = "available" | "occupied" | "cleaning" | "reserved";

export interface StaffOrderItem {
  id: string;
  name: string;
  price: number;
  qty: number;
  notes?: string | null;
  stationId?: string | null;
  readyAt?: string | null;
}

export interface StaffOrder {
  id: string;
  status: string;
  orderType?: string;
  total: number;
  paidAt?: string | null;
  createdAt: string;
  specialInstructions?: string | null;
  table?: { number: string } | null;
  items: StaffOrderItem[];
}

export interface StaffTable {
  id: string;
  activation?: "on" | "off" | "hidden"; // off = waiting in grey for the owner to switch it on (after an upgrade)
  qrCode?: string | null; // the code in this table's QR link, set by the platform (null = the original id-based link)
  number: string;
  capacity: number;
  status: TableStatus;
  restaurantId: string;
  orders: StaffOrder[];
  waiterId?: string | null;
  waiter?: { id: string; name: string } | null;
  reservations?: { id: string; name: string; at: string; partySize: number }[];
}

export interface StaffMenuItem {
  id: string;
  name: string;
  nameAr?: string | null;
  nameEn?: string | null;
  price: number;
  available: boolean;
  description?: string | null;
  image?: string | null;
  sizes?: string | null;
  ingredients?: string | null;
}

export interface StaffCategory {
  id: string;
  name: string;
  nameAr?: string | null;
  nameEn?: string | null;
  items: StaffMenuItem[];
}
