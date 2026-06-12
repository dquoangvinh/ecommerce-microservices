import {
  Smartphone,
  Laptop,
  Headphones,
  Watch,
  Gamepad2,
  Home,
  Tv,
  Camera,
  Cpu,
  Cable,
  Package,
  type LucideIcon,
} from 'lucide-react';
import type { CategoryTreeItem } from '@/lib/api/categories';

export interface SubCategory {
  name: string;
  slug: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  icon: LucideIcon;
  subcategories?: SubCategory[];
}

// Slug → Lucide icon mapping
export const categoryIconMap: Record<string, LucideIcon> = {
  'dien-thoai-phu-kien': Smartphone,
  'laptop-pc': Laptop,
  'am-thanh': Headphones,
  'thiet-bi-deo': Watch,
  'gaming': Gamepad2,
  'smarthome': Home,
  'tv-man-hinh': Tv,
  'may-anh-quay-phim': Camera,
  'phu-kien-cong-nghe': Cable,
  'linh-kien-phan-cung': Cpu,
};

export const defaultIcon: LucideIcon = Package;

// Slug → color mapping (for mobile grid cards)
export const categoryColorMap: Record<string, { bg: string; text: string }> = {
  'dien-thoai-phu-kien': { bg: 'bg-blue-100', text: 'text-blue-600' },
  'laptop-pc': { bg: 'bg-purple-100', text: 'text-purple-600' },
  'am-thanh': { bg: 'bg-pink-100', text: 'text-pink-600' },
  'thiet-bi-deo': { bg: 'bg-orange-100', text: 'text-orange-600' },
  'gaming': { bg: 'bg-red-100', text: 'text-red-600' },
  'smarthome': { bg: 'bg-green-100', text: 'text-green-600' },
  'tv-man-hinh': { bg: 'bg-indigo-100', text: 'text-indigo-600' },
  'may-anh-quay-phim': { bg: 'bg-amber-100', text: 'text-amber-600' },
  'phu-kien-cong-nghe': { bg: 'bg-teal-100', text: 'text-teal-600' },
  'linh-kien-phan-cung': { bg: 'bg-cyan-100', text: 'text-cyan-600' },
};

const defaultColor = { bg: 'bg-primary/10', text: 'text-primary' };

/**
 * Transform API CategoryTreeItem[] → frontend CategoryItem[]
 * Filters active only, sorts by sortOrder
 */
export function mapApiToSidebarCategories(
  apiCategories: CategoryTreeItem[]
): CategoryItem[] {
  return apiCategories
    .filter((c) => c.active)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      icon: categoryIconMap[c.slug] || defaultIcon,
      subcategories: c.children
        ?.filter((sub) => sub.active)
        ?.sort((a, b) => a.sortOrder - b.sortOrder)
        ?.map((sub) => ({ name: sub.name, slug: sub.slug })),
    }));
}

/**
 * Get color for a category slug (used by mobile grid)
 */
export function getCategoryColor(slug: string) {
  return categoryColorMap[slug] || defaultColor;
}

// Hardcoded fallback — used when API is not available
export const defaultCategories: CategoryItem[] = [
  {
    id: '1',
    name: 'Điện thoại & Phụ kiện',
    slug: 'dien-thoai-phu-kien',
    icon: Smartphone,
    subcategories: [
      { name: 'Điện thoại Smartphone', slug: 'smartphone' },
      { name: 'Điện thoại phổ thông', slug: 'dien-thoai-pho-thong' },
      { name: 'Máy tính bảng', slug: 'may-tinh-bang' },
      { name: 'Ốp lưng, bao da', slug: 'op-lung-bao-da' },
      { name: 'Pin dự phòng', slug: 'pin-du-phong' },
    ],
  },
  {
    id: '2',
    name: 'Laptop & PC',
    slug: 'laptop-pc',
    icon: Laptop,
    subcategories: [
      { name: 'Laptop', slug: 'laptop' },
      { name: 'PC - Máy tính bàn', slug: 'pc-may-tinh-ban' },
      { name: 'Màn hình máy tính', slug: 'man-hinh-may-tinh' },
      { name: 'Linh kiện máy tính', slug: 'linh-kien-may-tinh' },
    ],
  },
  {
    id: '3',
    name: 'Âm thanh',
    slug: 'am-thanh',
    icon: Headphones,
    subcategories: [
      { name: 'Tai nghe', slug: 'tai-nghe' },
      { name: 'Loa', slug: 'loa' },
      { name: 'Micro', slug: 'micro' },
    ],
  },
  {
    id: '4',
    name: 'Thiết bị đeo',
    slug: 'thiet-bi-deo',
    icon: Watch,
    subcategories: [
      { name: 'Đồng hồ thông minh', slug: 'dong-ho-thong-minh' },
      { name: 'Vòng tay thông minh', slug: 'vong-tay-thong-minh' },
    ],
  },
  {
    id: '5',
    name: 'Gaming',
    slug: 'gaming',
    icon: Gamepad2,
    subcategories: [
      { name: 'Laptop Gaming', slug: 'laptop-gaming' },
      { name: 'Bàn phím Gaming', slug: 'ban-phim-gaming' },
      { name: 'Chuột Gaming', slug: 'chuot-gaming' },
      { name: 'Ghế Gaming', slug: 'ghe-gaming' },
      { name: 'Tay cầm', slug: 'tay-cam' },
    ],
  },
  {
    id: '6',
    name: 'Smarthome',
    slug: 'smarthome',
    icon: Home,
    subcategories: [
      { name: 'Camera an ninh', slug: 'camera-an-ninh' },
      { name: 'Khoá cửa thông minh', slug: 'khoa-cua-thong-minh' },
      { name: 'Đèn thông minh', slug: 'den-thong-minh' },
    ],
  },
];
