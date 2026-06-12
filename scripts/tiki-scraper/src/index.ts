/**
 * Tiki Scraper - Main Entry Point
 *
 * Usage:
 *   npm run dev                    # Scrape all categories
 *   npm run scrape:phones          # Scrape phones only
 *   npm run scrape:fashion         # Scrape fashion only
 *   npm run scrape:books           # Scrape books only
 *
 * Or with arguments:
 *   npx tsx src/index.ts --category=phones --limit=50
 */

import { TikiScraper } from './scraper.js';
import { CATEGORIES, DEFAULT_CONFIG } from './config.js';
import type { CategoryConfig, ScrapeResult } from './types.js';

// Parse command line arguments
function parseArgs(): { category: string; limit?: number; headless?: boolean } {
  const args = process.argv.slice(2);
  const result: { category: string; limit?: number; headless?: boolean } = {
    category: 'all',
  };

  for (const arg of args) {
    if (arg.startsWith('--category=')) {
      result.category = arg.split('=')[1];
    } else if (arg.startsWith('--limit=')) {
      result.limit = parseInt(arg.split('=')[1], 10);
    } else if (arg === '--headless') {
      result.headless = true;
    }
  }

  return result;
}

// Print summary
function printSummary(results: ScrapeResult[]): void {
  console.log('\n');
  console.log('='.repeat(60));
  console.log(' SCRAPING SUMMARY');
  console.log('='.repeat(60));

  let totalProducts = 0;
  let totalSuccess = 0;
  let totalFailed = 0;
  let totalDuration = 0;

  for (const result of results) {
    console.log(`\n Category: ${result.category}`);
    console.log(`   Total products: ${result.totalProducts}`);
    console.log(`   Success: ${result.successCount}`);
    console.log(`   Failed: ${result.failedCount}`);
    console.log(`   Duration: ${(result.duration / 1000).toFixed(1)}s`);

    totalProducts += result.totalProducts;
    totalSuccess += result.successCount;
    totalFailed += result.failedCount;
    totalDuration += result.duration;
  }

  console.log('\n' + '-'.repeat(60));
  console.log(` TOTAL`);
  console.log(`   Products scraped: ${totalSuccess}/${totalProducts}`);
  console.log(`   Failed: ${totalFailed}`);
  console.log(`   Total duration: ${(totalDuration / 1000 / 60).toFixed(1)} minutes`);
  console.log('='.repeat(60));
}

// Main function
async function main(): Promise<void> {
  const args = parseArgs();

  console.log('\n');
  console.log('='.repeat(60));
  console.log(' TIKI SCRAPER');
  console.log('='.repeat(60));
  console.log(`Category: ${args.category}`);
  console.log(`Limit: ${args.limit || 'default'}`);
  console.log(`Headless: ${args.headless || false}`);
  console.log('='.repeat(60));

  // Determine which categories to scrape
  let categoriesToScrape: CategoryConfig[] = [];

  if (args.category === 'all') {
    categoriesToScrape = Object.values(CATEGORIES);
  } else if (CATEGORIES[args.category]) {
    categoriesToScrape = [CATEGORIES[args.category]];
  } else {
    console.error(`Unknown category: ${args.category}`);
    console.log('Available categories: phones, fashion, books, all');
    process.exit(1);
  }

  // Apply limit if specified
  if (args.limit) {
    categoriesToScrape = categoriesToScrape.map((cat) => ({
      ...cat,
      maxProducts: args.limit!,
    }));
  }

  // Initialize scraper
  const scraper = new TikiScraper({
    headless: args.headless ?? false,
  });

  const results: ScrapeResult[] = [];

  try {
    await scraper.init();

    // Scrape each category
    for (const category of categoriesToScrape) {
      const result = await scraper.scrapeCategory(category);
      results.push(result);

      // Save results to JSON
      scraper.saveResults(result);
    }

    // Print summary
    printSummary(results);
  } catch (error) {
    console.error('Scraper error:', error);
    process.exit(1);
  } finally {
    await scraper.close();
  }
}

// Run main
main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
