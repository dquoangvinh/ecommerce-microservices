/**
 * Tiki Scraper - Type Definitions
 */

// Product variant (size, color, storage, etc.)
export interface ProductVariant {
  name: string;
  value: string;
  price?: number;
  available?: boolean;
}

// Product specification (for electronics)
export interface ProductSpec {
  name: string;
  value: string;
}

// Main product interface
export interface Product {
  id: string;
  name: string;
  slug: string;
  url: string;

  // Pricing
  price: number;
  originalPrice?: number;
  discount?: number;

  // Images
  images: string[];
  localImages?: string[];
  thumbnail?: string;

  // Description
  shortDescription?: string;
  description?: string;

  // Category
  category: string;
  categoryPath?: string[];

  // Specifications (electronics)
  specs?: ProductSpec[];

  // Variants (fashion, electronics)
  variants?: ProductVariant[];

  // Ratings & Sales
  rating?: number;
  reviewCount?: number;
  soldCount?: number;

  // Seller
  seller?: {
    name: string;
    url?: string;
    isOfficial?: boolean;
  };

  // Metadata
  brand?: string;
  sku?: string;

  // Scrape metadata
  scrapedAt: string;
}

// Category configuration
export interface CategoryConfig {
  name: string;
  slug: string;
  url: string;
  maxProducts: number;
}

// Scraper configuration
export interface ScraperConfig {
  categories: CategoryConfig[];
  delayBetweenRequests: number; // milliseconds
  maxImagesPerProduct: number;
  downloadImages: boolean;
  headless: boolean;
  outputDir: string;
}

// Scrape result
export interface ScrapeResult {
  category: string;
  totalProducts: number;
  successCount: number;
  failedCount: number;
  products: Product[];
  errors: string[];
  duration: number; // milliseconds
}

// CLI arguments
export interface CliArgs {
  category: 'phones' | 'fashion' | 'books' | 'all';
  limit?: number;
  headless?: boolean;
}
