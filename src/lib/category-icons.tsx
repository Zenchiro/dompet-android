import React from "react";
import {
  Baby,
  BookOpen,
  Briefcase,
  Bus,
  Car,
  Coffee,
  Coins,
  CreditCard,
  Dumbbell,
  Film,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  Music,
  PawPrint,
  PiggyBank,
  Pill,
  Pizza,
  Plane,
  Scissors,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Tag,
  TrendingUp,
  Utensils,
  Wifi,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { CategoryType } from "./types";

export interface CategoryIconDef {
  key: string;
  label: string;
  icon: LucideIcon;
}

export const CATEGORY_ICONS: CategoryIconDef[] = [
  // Food & Drink
  { key: "utensils", label: "Food & Dining", icon: Utensils },
  { key: "coffee", label: "Coffee", icon: Coffee },
  { key: "pizza", label: "Snacks", icon: Pizza },
  { key: "shopping-cart", label: "Groceries", icon: ShoppingCart },
  // Transport & Travel
  { key: "car", label: "Transport", icon: Car },
  { key: "fuel", label: "Fuel", icon: Fuel },
  { key: "bus", label: "Transit", icon: Bus },
  { key: "plane", label: "Travel", icon: Plane },
  // Home & Utilities
  { key: "home", label: "Housing", icon: Home },
  { key: "zap", label: "Electricity", icon: Zap },
  { key: "wifi", label: "Internet", icon: Wifi },
  { key: "smartphone", label: "Phone", icon: Smartphone },
  // Shopping & Lifestyle
  { key: "shopping-bag", label: "Shopping", icon: ShoppingBag },
  { key: "shirt", label: "Clothing", icon: Shirt },
  { key: "gift", label: "Gifts", icon: Gift },
  { key: "scissors", label: "Personal Care", icon: Scissors },
  { key: "sparkles", label: "Beauty", icon: Sparkles },
  { key: "wrench", label: "Maintenance", icon: Wrench },
  // Health & Fitness
  { key: "heart-pulse", label: "Health", icon: HeartPulse },
  { key: "pill", label: "Medicine", icon: Pill },
  { key: "dumbbell", label: "Fitness", icon: Dumbbell },
  // Entertainment & Learning
  { key: "gamepad-2", label: "Entertainment", icon: Gamepad2 },
  { key: "film", label: "Movies", icon: Film },
  { key: "music", label: "Music", icon: Music },
  { key: "book-open", label: "Books", icon: BookOpen },
  { key: "graduation-cap", label: "Education", icon: GraduationCap },
  // Family & Pets
  { key: "baby", label: "Family", icon: Baby },
  { key: "paw-print", label: "Pets", icon: PawPrint },
  // Income & Finance
  { key: "briefcase", label: "Salary", icon: Briefcase },
  { key: "laptop", label: "Freelance", icon: Laptop },
  { key: "trending-up", label: "Investments", icon: TrendingUp },
  { key: "coins", label: "Bonus", icon: Coins },
  { key: "piggy-bank", label: "Savings", icon: PiggyBank },
  { key: "credit-card", label: "Bills", icon: CreditCard },
  { key: "landmark", label: "Bank / Tax", icon: Landmark },
  { key: "tag", label: "General", icon: Tag },
];

const ICON_MAP = new Map<string, LucideIcon>(
  CATEGORY_ICONS.map((entry) => [entry.key, entry.icon])
);

/**
 * Infer a fitting icon key from common English & Indonesian category names.
 * Used for CSV-imported or legacy categories that still have the generic `"tag"` icon.
 */
export function inferCategoryIcon(name?: string, type?: CategoryType): string {
  const lower = (name ?? "").trim().toLowerCase();
  if (!lower) return "tag";

  if (/(coffee|kopi|cafe|kafe|starbucks|boba|tea|teh|drink|minum)/.test(lower)) return "coffee";
  if (/(snack|jajan|pizza|burger|bakery|roti|dessert|ice)/.test(lower)) return "pizza";
  if (/(grocer|supermarket|mart|pasar|sembako)/.test(lower)) return "shopping-cart";
  if (/(food|dining|makan|meal|lunch|dinner|breakfast|restoran|kuliner|warung)/.test(lower)) return "utensils";

  if (/(fuel|gas|bensin|pertamina|bbm|shell|parkir|parking|tol|toll)/.test(lower)) return "fuel";
  if (/(flight|plane|pesawat|hotel|travel|liburan|vacation|trip|tiket)/.test(lower)) return "plane";
  if (/(bus|train|kereta|mrt|lrt|krl|ojek|gojek|grab|transit)/.test(lower)) return "bus";
  if (/(transport|car|mobil|motor|kendaraan|taxi)/.test(lower)) return "car";

  if (/(wifi|internet|indihome|biznet|broadband)/.test(lower)) return "wifi";
  if (/(electric|listrik|pln|water|air|pdam|utilit)/.test(lower)) return "zap";
  if (/(phone|pulsa|paket data|kuota|hp|telkom|mobile)/.test(lower)) return "smartphone";
  if (/(home|house|housing|rent|sewa|kos|kost|kontrakan|apart)/.test(lower)) return "home";

  if (/(cloth|shirt|baju|pakaian|sepatu|shoes|fashion|apparel)/.test(lower)) return "shirt";
  if (/(gift|hadiah|kado|donasi|charity|zakat|sedekah|sumbang)/.test(lower)) return "gift";
  if (/(salon|barber|hair|potong rambut|cukur)/.test(lower)) return "scissors";
  if (/(beauty|skincare|kosmetik|cosmetic|spa|makeup)/.test(lower)) return "sparkles";
  if (/(repair|service|servis|mainten|bengkel|laundry)/.test(lower)) return "wrench";
  if (/(shop|belanja|tokopedia|shopee|lazada|blibli|mall)/.test(lower)) return "shopping-bag";

  if (/(gym|fitness|sport|olahraga|badminton|futsal|run)/.test(lower)) return "dumbbell";
  if (/(med|pill|obat|apotek|pharmacy|vitamin|dental|dokter|doctor|hospital|rs)/.test(lower)) return "pill";
  if (/(health|kesehatan|bpjs|asuransi|insurance)/.test(lower)) return "heart-pulse";

  if (/(movie|film|cinema|bioskop|netflix|disney|youtube|stream)/.test(lower)) return "film";
  if (/(music|spotify|concert|konser)/.test(lower)) return "music";
  if (/(game|steam|playstation|nintendo|entertain|hiburan|hobi|hobby)/.test(lower)) return "gamepad-2";
  if (/(book|buku|kindle)/.test(lower)) return "book-open";
  if (/(edu|school|sekolah|kuliah|course|kursus|tuition|spp|belajar)/.test(lower)) return "graduation-cap";

  if (/(pet|kucing|cat|dog|anjing|hewan)/.test(lower)) return "paw-print";
  if (/(baby|kid|child|anak|keluarga|family|ortu|orang tua|parent)/.test(lower)) return "baby";

  if (/(salary|gaji|payroll|upah|wage|pendapatan)/.test(lower)) return "briefcase";
  if (/(freelance|project|proyek|side|client|klien|part.?time)/.test(lower)) return "laptop";
  if (/(invest|saham|stock|reksa|bibit|crypto|dividen|bunga|interest|gold|emas)/.test(lower)) return "trending-up";
  if (/(saving|tabung|deposit|dana darurat)/.test(lower)) return "piggy-bank";
  if (/(bonus|thr|cashback|refund|reward|komisi|commission|allowance|uang saku)/.test(lower)) return "coins";
  if (/(tax|pajak|bank|admin|fee|biaya)/.test(lower)) return "landmark";
  if (/(bill|tagihan|cicilan|kredit|credit|loan|hutang|utang|subscri)/.test(lower)) return "credit-card";

  if (type === "income") return "coins";
  return "tag";
}

/** Resolve the icon key to display for a category, inferring one for legacy `"tag"` categories. */
export function resolveCategoryIconKey(
  cat?: { icon?: string; name?: string; type?: CategoryType } | null
): string {
  if (!cat) return "tag";
  if (cat.icon && cat.icon !== "tag" && ICON_MAP.has(cat.icon)) {
    return cat.icon;
  }
  return inferCategoryIcon(cat.name, cat.type);
}

export function getCategoryIcon(key?: string): LucideIcon {
  if (!key) return Tag;
  return ICON_MAP.get(key) ?? Tag;
}

export function CategoryIcon({
  name,
  className = "h-4 w-4",
  style,
}: {
  name?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  return React.createElement(getCategoryIcon(name), { className, style });
}
