// app/m/[slug]/types.ts
export type Money = number | string;

export type MenuProduct = {
  id: number;
  name: string;
  price: Money | null;
  status: "ACTIVE" | "INACTIVE" | string;
  description?: string | null;
  imageUrl?: string | null;
  sortOrder?: number | null;
  categoryId?: number | null;
  sectionId?: number | null;
  // ✨ MÓDULO 5
  isFeatured?: boolean;
  isAvailable?: boolean;
  // ✨ MÓDULO 6
  deliveryModes?: string[];
  isOnSale?: boolean;
  labels?: string[];
};

// ✨ NUEVO: Tipo Section
export type MenuSection = {
  id: number;
  name: string;
  sortOrder: number;
  products: MenuProduct[];
};

export type MenuCategory = {
  id: number;
  name: string;
  imageUrl?: string | null;
  sortOrder?: number | null;
  superCategoryId?: number | null;
  sections?: MenuSection[];
  products: MenuProduct[];
};

export type MenuSuperCategory = {
  id: number;
  name: string;
  sortOrder?: number | null;
  categories: MenuCategory[];
};

export type MenuBusiness = {
  id: number;
  name: string;
  address: string | null;
  whatsapp?: string | null;
  slug?: string | null;
  description?: string | null;
  logo?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  website?: string | null;
  telegram?: string | null;
  twitterX?: string | null;
  contactEmail?: string | null;
  hours?: Record<string, string> | null;
  menuConfig?: Record<string, any> | null;
  cbu?: string | null;
  alias?: string | null;
  mapEmbed?: string | null;
};

export type MenuResponse = {
  business: MenuBusiness;
  superCategories?: MenuSuperCategory[];
  categories: MenuCategory[];
  ungroupedProducts: MenuProduct[];
};