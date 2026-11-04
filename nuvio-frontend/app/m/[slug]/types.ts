// app/m/[slug]/types.ts
export type Money = number | string;

export type MenuVariantOption = {
  id: number;
  name: string;
  priceAdjust: number;
};

export type MenuVariantGroup = {
  id: number;
  name: string;
  required: boolean;
  multiSelect: boolean;
  options: MenuVariantOption[];
};

export type MenuProduct = {
  id: number;
  name: string;
  price: Money | null;
  status: "ACTIVE" | "INACTIVE" | string;
  description?: string | null;
  imageUrl?: string | null;
  // Fotos extra (galería). imageUrl es la portada.
  images?: string[];
  // null = ilimitado; si no, lo que queda (string decimal desde el backend).
  stock?: number | string | null;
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
  // Multi-rubro
  saleUnit?: "UNIT" | "KG" | "G100" | "DOCENA";
  allowFlavorSelection?: boolean;
  maxFlavors?: number;
  flavorCategories?: string[];
  // Variantes generalizadas
  variantGroupIds?: number[];
};

export type MenuFlavor = {
  id: number;
  name: string;
  category: string | null;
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

export type MenuPromotion = {
  id: number;
  // Alcance: productos y/o categorías. Ambas vacías = toda la tienda.
  productIds: number[];
  categoryIds: number[];
  name: string;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: number;
};

export type MenuResponse = {
  business: MenuBusiness;
  superCategories?: MenuSuperCategory[];
  categories: MenuCategory[];
  ungroupedProducts: MenuProduct[];
  flavors?: MenuFlavor[];
  promotions?: MenuPromotion[];
  variantGroups?: MenuVariantGroup[];
};