/**
 * Tiki Scraper - Configuration
 */

import type { CategoryConfig, ScraperConfig } from './types.js';

// Category configurations with actual Tiki URLs
export const CATEGORIES: Record<string, CategoryConfig> = {
  phones: {
    name: 'Dien thoai - May tinh bang',
    slug: 'dien-thoai',
    url: 'https://tiki.vn/dien-thoai-may-tinh-bang/c1789',
    maxProducts: 100,
  },
  fashion: {
    name: 'Thoi trang nam',
    slug: 'thoi-trang-nam',
    url: 'https://tiki.vn/thoi-trang-nam/c915',
    maxProducts: 100,
  },
  books: {
    name: 'Nha sach Tiki',
    slug: 'sach',
    url: 'https://tiki.vn/nha-sach-tiki/c8322',
    maxProducts: 100,
  },
};

// Default scraper configuration
export const DEFAULT_CONFIG: ScraperConfig = {
  categories: Object.values(CATEGORIES),
  delayBetweenRequests: 2000, // 2 seconds between requests
  maxImagesPerProduct: 2,
  downloadImages: true,
  headless: false, // Set to false to see browser (helps with anti-bot)
  outputDir: './data',
};

// Selectors for Tiki website (may need adjustment)
export const SELECTORS = {
  // Product listing page
  productList: {
    container: '[data-view-id="product_list_container"]',
    item: 'a[data-view-id="product_list_item"]',
    nextPage: '[data-view-id="pagination_next"]',
  },

  // Product detail page
  productDetail: {
    name: 'h1[class*="title"], h1[class*="Title"]',
    price: '[class*="product-price__current-price"], [class*="price-and-icon"] span',
    originalPrice: '[class*="product-price__list-price"], [class*="original-price"]',
    discount: '[class*="discount"], [class*="badge-percentage"]',
    images: '[class*="thumbnail"] img, [class*="gallery"] img, [class*="image"] img',
    description: '[class*="description"], [class*="content"]',
    specs: '[class*="specification"] table tr, [class*="attribute"] tr',
    rating: '[class*="rating"] svg, [class*="star"]',
    reviewCount: '[class*="review"] span, [class*="count"]',
    soldCount: '[class*="quantity-sold"], [class*="sold"]',
    seller: '[class*="seller-name"], [class*="brand"]',
  },
};

// User agents for rotation
export const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
];

// Get random user agent
export function getRandomUserAgent(): string {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}
