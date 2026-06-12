import { chromium } from '@playwright/test';
import path from 'path';

const DOCS_DIR = 'F:/ecommerce-microservice/docs';
const BASE = 'http://localhost:3000';

const CUSTOMER = { email: 'duongquang01649364382@gmail.com', password: 'Vinh@20082004' };
const ADMIN = { email: 'admin@ecommerce.local', password: 'Admin@123' };

async function login(page, creds) {
  await page.goto(`${BASE}/login`);
  await page.waitForSelector('input[name="username"], input[id="username"]', { timeout: 10000 });
  await page.fill('input[name="username"], input[id="username"]', creds.email);
  await page.fill('input[name="password"], input[id="password"]', creds.password);
  await page.click('input[type="submit"], button[type="submit"]');
  await page.waitForURL(url => !url.toString().includes('openid-connect'), { timeout: 15000 });
  await page.waitForTimeout(2000);
}

async function shot(page, filename, opts) {
  const filepath = path.join(DOCS_DIR, filename);
  await page.screenshot({ path: filepath, fullPage: opts?.fullPage ?? false });
  console.log(`OK: ${filename}`);
}

async function main() {
  const browser = await chromium.launch({ headless: true });

  // ===== LOGIN PAGE (before login) =====
  const pubCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pub = await pubCtx.newPage();
  await pub.goto(`${BASE}/login`);
  await pub.waitForTimeout(3000);
  await shot(pub, 'hinh-3-9-dang-nhap-dang-ky.png');
  await pubCtx.close();

  // ===== CUSTOMER PAGES =====
  const custCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const cust = await custCtx.newPage();
  await login(cust, CUSTOMER);

  // 3.2 - Homepage
  await cust.goto(BASE);
  await cust.waitForTimeout(3000);
  await shot(cust, 'hinh-3-2-trang-chu.png', { fullPage: true });

  // 3.3 - Product list
  await cust.goto(`${BASE}/products`);
  await cust.waitForTimeout(3000);
  await shot(cust, 'hinh-3-3-danh-sach-san-pham.png');

  // 3.4 - Product detail
  const productLink = await cust.$('a[href*="/products/"]');
  if (productLink) {
    await productLink.click();
    await cust.waitForTimeout(3000);
    await shot(cust, 'hinh-3-4-chi-tiet-san-pham.png', { fullPage: true });

    // 3.8 - Scroll to recommendations
    await cust.evaluate(() => {
      const sections = document.querySelectorAll('section, div, h2, h3');
      for (const s of sections) {
        if (s.textContent?.includes('tương tự') || s.textContent?.includes('Thường mua') || s.textContent?.includes('Gợi ý')) {
          s.scrollIntoView({ behavior: 'instant', block: 'center' });
          return;
        }
      }
      window.scrollTo(0, document.body.scrollHeight * 0.7);
    });
    await cust.waitForTimeout(2000);
    await shot(cust, 'hinh-3-8-goi-y-san-pham.png');
  }

  // 3.5 - Cart
  await cust.goto(`${BASE}/cart`);
  await cust.waitForTimeout(2000);
  await shot(cust, 'hinh-3-5-gio-hang.png');

  // 3.6 - Checkout
  await cust.goto(`${BASE}/checkout`);
  await cust.waitForTimeout(2000);
  await shot(cust, 'hinh-3-6-checkout.png');

  // 3.7 - Order detail
  await cust.goto(`${BASE}/orders`);
  await cust.waitForTimeout(2000);
  const orderLink = await cust.$('a[href*="/orders/"]');
  if (orderLink) {
    await orderLink.click();
    await cust.waitForTimeout(2000);
    await shot(cust, 'hinh-3-7-chi-tiet-don-hang.png', { fullPage: true });
  } else {
    console.log('SKIP: hinh-3-7 - no orders found');
  }

  // 3.10 - Profile
  await cust.goto(`${BASE}/profile`);
  await cust.waitForTimeout(2000);
  await shot(cust, 'hinh-3-10-ho-so-ca-nhan.png');

  await custCtx.close();

  // ===== ADMIN PAGES =====
  const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const admin = await adminCtx.newPage();
  await login(admin, ADMIN);

  // 3.11 - Dashboard
  await admin.goto(`${BASE}/admin/dashboard`);
  await admin.waitForTimeout(3000);
  await shot(admin, 'hinh-3-11-dashboard.png', { fullPage: true });

  // 3.12 - Products
  await admin.goto(`${BASE}/admin/products`);
  await admin.waitForTimeout(2000);
  await shot(admin, 'hinh-3-12-quan-ly-san-pham.png');

  // 3.13 - AI Recommendations
  await admin.goto(`${BASE}/admin/recommendations`);
  await admin.waitForTimeout(2000);
  await shot(admin, 'hinh-3-13-ai-goi-y.png', { fullPage: true });

  // 3.14 - Orders
  await admin.goto(`${BASE}/admin/orders`);
  await admin.waitForTimeout(2000);
  await shot(admin, 'hinh-3-14-quan-ly-don-hang.png');

  // 3.15 - Users
  await admin.goto(`${BASE}/admin/customers`);
  await admin.waitForTimeout(2000);
  await shot(admin, 'hinh-3-15-quan-ly-nguoi-dung.png');

  // 3.16 - Inventory
  await admin.goto(`${BASE}/admin/inventory`);
  await admin.waitForTimeout(2000);
  await shot(admin, 'hinh-3-16-quan-ly-ton-kho.png');

  await adminCtx.close();
  await browser.close();
  console.log('\nDone! Screenshots saved to docs/');
}

main().catch(e => { console.error(e); process.exit(1); });
