export interface GuestMenuItem {
  id: string;
  name: string;
  nameAr?: string | null;
  nameEn?: string | null;
  description?: string | null;
  price: number;
  image?: string | null;
  available: boolean;
  badges?: string | null;
  tags?: string | null;
  ingredients?: string | null;
  sizes?: string | null;
  pack?: { qty: number; name: string; nameAr?: string | null; nameEn?: string | null }[] | null;
  promo?: { name: string; kind: string; value: number; amount: number } | null;
}

export interface GuestCategory {
  id: string;
  name: string;
  nameAr?: string | null;
  nameEn?: string | null;
  items: GuestMenuItem[];
}

export interface GuestFilter {
  id: string;
  label: string;
  icon?: string;
}
