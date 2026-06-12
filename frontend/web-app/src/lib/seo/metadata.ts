import type { Metadata } from 'next';
import { config } from '@/config';

/**
 * SEO Metadata Utilities for Next.js 15
 *
 * Provides consistent metadata generation across all pages
 * following Google's SEO best practices (2025).
 */

// Base URL for the site (used for canonical URLs and OG images)
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

// Default metadata values
const defaults = {
  siteName: 'E-Commerce' as const,
  locale: 'vi_VN',
  type: 'website' as const,
  twitterCard: 'summary_large_image' as const,
};

/**
 * Generate base metadata that can be extended by pages
 */
export function generateBaseMetadata(options: {
  title: string;
  description: string;
  path?: string;
  image?: string;
  noIndex?: boolean;
}): Metadata {
  const { title, description, path = '', image, noIndex = false } = options;
  const url = `${SITE_URL}${path}`;
  const ogImage = image || `${SITE_URL}/og-image.png`;

  return {
    title,
    description,
    metadataBase: new URL(SITE_URL),
    alternates: {
      canonical: url,
    },
    openGraph: {
      title,
      description,
      url,
      siteName: defaults.siteName,
      locale: defaults.locale,
      type: defaults.type,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: defaults.twitterCard,
      title,
      description,
      images: [ogImage],
    },
    robots: noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true },
  };
}

/**
 * Generate product page metadata
 */
export function generateProductMetadata(product: {
  name: string;
  description?: string;
  shortDescription?: string;
  slug: string;
  price: number;
  compareAtPrice?: number;
  images?: { url: string; altText?: string }[];
  categories?: { name: string }[];
  averageRating?: number;
  reviewCount?: number;
  stockQuantity?: number;
}): Metadata {
  const description =
    product.shortDescription ||
    product.description?.slice(0, 160) ||
    `Mua ${product.name} với giá tốt nhất tại ${defaults.siteName}`;

  const image = product.images?.[0]?.url;
  const category = product.categories?.[0]?.name;
  const availability = (product.stockQuantity ?? 0) > 0 ? 'in stock' : 'out of stock';

  // Format price for display
  const priceFormatted = new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(product.price);

  const titleWithPrice = `${product.name} - ${priceFormatted}`;

  return {
    title: product.name,
    description,
    metadataBase: new URL(SITE_URL),
    alternates: {
      canonical: `${SITE_URL}/products/${product.slug}`,
    },
    keywords: [
      product.name,
      category,
      'mua online',
      'giá rẻ',
      defaults.siteName,
    ].filter(Boolean) as string[],
    openGraph: {
      title: titleWithPrice,
      description,
      url: `${SITE_URL}/products/${product.slug}`,
      siteName: defaults.siteName,
      locale: defaults.locale,
      type: 'website', // Note: 'product' type is deprecated, use website + JSON-LD instead
      images: image
        ? [
            {
              url: image,
              width: 800,
              height: 800,
              alt: product.images?.[0]?.altText || product.name,
            },
          ]
        : undefined,
    },
    twitter: {
      card: defaults.twitterCard,
      title: titleWithPrice,
      description,
      images: image ? [image] : undefined,
    },
    other: {
      // Product-specific meta tags for better SEO
      'product:price:amount': String(product.price),
      'product:price:currency': 'VND',
      'product:availability': availability,
      ...(product.compareAtPrice && {
        'product:original_price:amount': String(product.compareAtPrice),
      }),
      ...(product.averageRating && {
        'product:rating:value': String(product.averageRating),
        'product:rating:count': String(product.reviewCount || 0),
      }),
    },
  };
}

/**
 * Generate category page metadata
 */
export function generateCategoryMetadata(category: {
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  productCount?: number;
}): Metadata {
  const description =
    category.description ||
    `Khám phá các sản phẩm ${category.name} chất lượng cao tại ${defaults.siteName}. ${
      category.productCount ? `Hơn ${category.productCount} sản phẩm` : 'Nhiều lựa chọn'
    } với giá tốt nhất.`;

  return generateBaseMetadata({
    title: `${category.name} - Danh mục sản phẩm`,
    description,
    path: `/products?category=${category.slug}`,
    image: category.imageUrl,
  });
}

/**
 * Generate order page metadata (private, no index)
 */
export function generateOrderMetadata(order: {
  orderNumber: string;
}): Metadata {
  return generateBaseMetadata({
    title: `Đơn hàng #${order.orderNumber}`,
    description: `Chi tiết đơn hàng #${order.orderNumber}`,
    path: `/orders/${order.orderNumber}`,
    noIndex: true, // Order pages should not be indexed
  });
}

/**
 * Generate search results page metadata
 */
export function generateSearchMetadata(keyword: string, resultCount?: number): Metadata {
  const description = resultCount !== undefined
    ? `Tìm thấy ${resultCount} kết quả cho "${keyword}" tại ${defaults.siteName}`
    : `Kết quả tìm kiếm cho "${keyword}" tại ${defaults.siteName}`;

  return generateBaseMetadata({
    title: `Tìm kiếm: ${keyword}`,
    description,
    path: `/products?keyword=${encodeURIComponent(keyword)}`,
    noIndex: true, // Search results typically shouldn't be indexed
  });
}

/**
 * Static page metadata presets
 */
export const staticMetadata = {
  home: generateBaseMetadata({
    title: `${defaults.siteName} - Mua sắm trực tuyến`,
    description: `Khám phá hàng ngàn sản phẩm chất lượng cao với giá tốt nhất tại ${defaults.siteName}. Giao hàng nhanh, đổi trả dễ dàng.`,
    path: '/',
  }),

  products: generateBaseMetadata({
    title: 'Tất cả sản phẩm',
    description: `Khám phá toàn bộ sản phẩm tại ${defaults.siteName}. Lọc theo danh mục, giá cả và đánh giá.`,
    path: '/products',
  }),

  cart: generateBaseMetadata({
    title: 'Giỏ hàng',
    description: 'Xem và quản lý giỏ hàng của bạn',
    path: '/cart',
    noIndex: true,
  }),

  checkout: generateBaseMetadata({
    title: 'Thanh toán',
    description: 'Hoàn tất đơn hàng của bạn',
    path: '/checkout',
    noIndex: true,
  }),

  orders: generateBaseMetadata({
    title: 'Đơn hàng của tôi',
    description: 'Xem lịch sử và trạng thái đơn hàng',
    path: '/orders',
    noIndex: true,
  }),

  profile: generateBaseMetadata({
    title: 'Tài khoản',
    description: 'Quản lý thông tin tài khoản của bạn',
    path: '/profile',
    noIndex: true,
  }),

  login: generateBaseMetadata({
    title: 'Đăng nhập',
    description: `Đăng nhập vào tài khoản ${defaults.siteName} của bạn`,
    path: '/login',
    noIndex: true,
  }),

  register: generateBaseMetadata({
    title: 'Đăng ký',
    description: `Tạo tài khoản ${defaults.siteName} mới`,
    path: '/register',
    noIndex: true,
  }),

  forgotPassword: generateBaseMetadata({
    title: 'Quên mật khẩu',
    description: 'Khôi phục mật khẩu tài khoản của bạn',
    path: '/forgot-password',
    noIndex: true,
  }),

  privacy: generateBaseMetadata({
    title: 'Chính sách bảo mật',
    description: `Chính sách bảo mật và quyền riêng tư tại ${defaults.siteName}`,
    path: '/privacy',
  }),

  terms: generateBaseMetadata({
    title: 'Điều khoản sử dụng',
    description: `Điều khoản và điều kiện sử dụng dịch vụ ${defaults.siteName}`,
    path: '/terms',
  }),
};
