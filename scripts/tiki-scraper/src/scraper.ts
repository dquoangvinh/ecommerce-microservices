/**
 * Tiki Scraper - Main scraping logic using Playwright
 */

import { chromium, Browser, Page, BrowserContext } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import type { Product, CategoryConfig, ScraperConfig, ScrapeResult } from './types.js';
import { getRandomUserAgent, DEFAULT_CONFIG } from './config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class TikiScraper {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private config: ScraperConfig;

  constructor(config: Partial<ScraperConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  async init(): Promise<void> {
    console.log('Starting browser...');
    this.browser = await chromium.launch({
      headless: this.config.headless,
    });

    this.context = await this.browser.newContext({
      userAgent: getRandomUserAgent(),
      viewport: { width: 1920, height: 1080 },
      locale: 'vi-VN',
    });

    console.log('Browser started successfully');
  }

  async close(): Promise<void> {
    if (this.context) await this.context.close();
    if (this.browser) await this.browser.close();
    console.log('Browser closed');
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async scrapeProductUrls(categoryUrl: string, maxProducts: number): Promise<string[]> {
    if (!this.context) throw new Error('Browser not initialized');

    const page = await this.context.newPage();
    const productUrls: string[] = [];

    try {
      console.log(`Navigating to: ${categoryUrl}`);
      await page.goto(categoryUrl, { waitUntil: 'domcontentloaded', timeout: 90000 });
      await page.waitForSelector('a[href*="-p"]', { timeout: 30000 }).catch(() => {});
      await this.delay(3000);

      // Scroll to load more products
      for (let i = 0; i < 10; i++) {
        await page.evaluate('window.scrollBy(0, 500)');
        await this.delay(300);
      }

      // Get all product links using Playwright locator
      const links = await page.locator('a[href*="-p"][href$=".html"]').all();

      for (const link of links) {
        const href = await link.getAttribute('href');
        if (href && /-p\d+\.html/.test(href)) {
          const cleanUrl = href.split('?')[0];
          const fullUrl = cleanUrl.startsWith('http') ? cleanUrl : `https://tiki.vn${cleanUrl}`;
          if (!productUrls.includes(fullUrl)) {
            productUrls.push(fullUrl);
          }
        }
        if (productUrls.length >= maxProducts) break;
      }

      console.log(`Found ${productUrls.length} product URLs`);
    } catch (error) {
      console.error(`Error scraping category: ${error}`);
    } finally {
      await page.close();
    }

    return productUrls;
  }

  async scrapeProduct(url: string, category: string): Promise<Product | null> {
    if (!this.context) throw new Error('Browser not initialized');

    const page = await this.context.newPage();

    try {
      console.log(`Scraping product: ${url}`);
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
      await page.waitForSelector('h1', { timeout: 15000 }).catch(() => {});
      await this.delay(2000);

      // Extract product ID from URL
      const idMatch = url.match(/-p(\d+)\.html/);
      const id = idMatch ? idMatch[1] : Date.now().toString();

      // Get product name
      const name = await page.locator('h1').first().textContent() || 'Unknown Product';

      // Create slug from name
      const slug = name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

      // Get price - try multiple selectors
      let price = 0;
      const priceSelectors = [
        '[class*="product-price__current-price"]',
        '[class*="price"] span',
        '[data-view-id="pdp_main_price"]',
      ];
      for (const selector of priceSelectors) {
        const priceText = await page.locator(selector).first().textContent().catch(() => null);
        if (priceText) {
          const match = priceText.replace(/[^\d]/g, '');
          price = parseInt(match, 10) || 0;
          if (price > 0) break;
        }
      }

      // Get original price
      let originalPrice: number | undefined;
      const originalPriceText = await page.locator('[class*="product-price__list-price"], [class*="original-price"]').first().textContent().catch(() => null);
      if (originalPriceText) {
        const match = originalPriceText.replace(/[^\d]/g, '');
        originalPrice = parseInt(match, 10) || undefined;
      }

      // Calculate discount
      const discount = originalPrice && price ? Math.round(((originalPrice - price) / originalPrice) * 100) : undefined;

      // Get images - prioritize actual product images (ts/product or cache/), exclude icons (ts/upload)
      const images: string[] = [];
      const imageElements = await page.locator('img[src*="tikicdn.com"]').all();
      for (const img of imageElements) {
        const src = await img.getAttribute('src') || await img.getAttribute('data-src');
        if (src && !src.includes('data:image') && !images.includes(src)) {
          // Filter: only accept product images, skip UI icons
          const isProductImage = src.includes('/ts/product/') || src.includes('/cache/');
          const isIcon = src.includes('/ts/upload/') || src.includes('icon') || src.includes('logo');

          if (isProductImage && !isIcon) {
            // Get higher quality image (change cache size to larger)
            let highQualitySrc = src;
            if (src.includes('/cache/')) {
              highQualitySrc = src.replace(/cache\/\d+x\d+/, 'cache/750x750');
            }
            images.push(highQualitySrc);
          }
        }
        if (images.length >= 5) break;
      }

      // Get rating
      let rating: number | undefined;
      const ratingText = await page.locator('[class*="rating"], [class*="average"]').first().textContent().catch(() => null);
      if (ratingText) {
        const match = ratingText.match(/[\d.]+/);
        rating = match ? parseFloat(match[0]) : undefined;
      }

      // Get sold count
      let soldCount: number | undefined;
      const soldText = await page.locator('[class*="quantity-sold"], [class*="sold"]').first().textContent().catch(() => null);
      if (soldText) {
        const match = soldText.match(/\d+/);
        soldCount = match ? parseInt(match[0], 10) : undefined;
      }

      // Get description (shortened)
      const description = await page.locator('[class*="ToggleContent"], [class*="description"]').first().textContent().catch(() => '') || '';

      // Get seller name - target the actual seller/store link, not the author
      let sellerName: string | null = null;

      // Try to get seller from store link (contains /cua-hang/)
      const sellerLink = await page.locator('a[href*="/cua-hang/"]').first().textContent().catch(() => null);
      if (sellerLink) {
        sellerName = sellerLink.trim();
      }

      // Fallback: try seller-name class
      if (!sellerName) {
        sellerName = await page.locator('[class*="seller-name"]').first().textContent().catch(() => null);
      }

      // Fallback: try store info section (not brand-and-author which contains author)
      if (!sellerName) {
        sellerName = await page.locator('[class*="seller"] a, [class*="store"] a').first().textContent().catch(() => null);
      }

      const product: Product = {
        id,
        name: name.trim(),
        slug,
        url,
        price,
        originalPrice,
        discount,
        images,
        description: description.slice(0, 2000),
        category,
        rating,
        soldCount,
        seller: sellerName ? { name: sellerName.trim() } : undefined,
        scrapedAt: new Date().toISOString(),
      };

      return product;
    } catch (error) {
      console.error(`Error scraping product ${url}: ${error}`);
      return null;
    } finally {
      await page.close();
    }
  }

  async downloadImage(imageUrl: string, productId: string, index: number): Promise<string | null> {
    try {
      const outputDir = path.resolve(__dirname, '..', this.config.outputDir, 'images', productId);

      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      const ext = imageUrl.includes('.png') ? 'png' : 'jpg';
      const filename = `${index + 1}.${ext}`;
      const filepath = path.join(outputDir, filename);

      const response = await fetch(imageUrl);
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

      const buffer = Buffer.from(await response.arrayBuffer());
      fs.writeFileSync(filepath, buffer);

      console.log(`  Downloaded: ${filename}`);
      return filepath;
    } catch (error) {
      console.error(`  Error downloading image: ${error}`);
      return null;
    }
  }

  async scrapeCategory(categoryConfig: CategoryConfig): Promise<ScrapeResult> {
    const startTime = Date.now();
    const result: ScrapeResult = {
      category: categoryConfig.name,
      totalProducts: 0,
      successCount: 0,
      failedCount: 0,
      products: [],
      errors: [],
      duration: 0,
    };

    console.log(`\n${'='.repeat(50)}`);
    console.log(`Scraping category: ${categoryConfig.name}`);
    console.log(`URL: ${categoryConfig.url}`);
    console.log(`Max products: ${categoryConfig.maxProducts}`);
    console.log(`${'='.repeat(50)}\n`);

    const productUrls = await this.scrapeProductUrls(categoryConfig.url, categoryConfig.maxProducts);
    result.totalProducts = productUrls.length;

    for (let i = 0; i < productUrls.length; i++) {
      const url = productUrls[i];
      console.log(`\n[${i + 1}/${productUrls.length}] Scraping...`);

      try {
        const product = await this.scrapeProduct(url, categoryConfig.slug);

        if (product) {
          // Download images if enabled
          if (this.config.downloadImages && product.images.length > 0) {
            const localImages: string[] = [];
            const maxImages = Math.min(product.images.length, this.config.maxImagesPerProduct);

            for (let j = 0; j < maxImages; j++) {
              const localPath = await this.downloadImage(product.images[j], product.id, j);
              if (localPath) {
                localImages.push(localPath);
              }
            }
            product.localImages = localImages;
          }

          result.products.push(product);
          result.successCount++;
          console.log(`  Success: ${product.name.slice(0, 50)}...`);
          console.log(`  Price: ${product.price.toLocaleString()}đ`);
        } else {
          result.failedCount++;
          result.errors.push(`Failed to scrape: ${url}`);
        }
      } catch (error) {
        result.failedCount++;
        result.errors.push(`Error: ${url} - ${error}`);
      }

      await this.delay(this.config.delayBetweenRequests);
    }

    result.duration = Date.now() - startTime;
    return result;
  }

  saveResults(result: ScrapeResult): string {
    const outputDir = path.resolve(__dirname, '..', this.config.outputDir, 'products');

    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const slug = result.category
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-');

    const filename = `${slug}.json`;
    const filepath = path.join(outputDir, filename);

    fs.writeFileSync(filepath, JSON.stringify(result, null, 2), 'utf-8');
    console.log(`\nResults saved to: ${filepath}`);

    return filepath;
  }
}
