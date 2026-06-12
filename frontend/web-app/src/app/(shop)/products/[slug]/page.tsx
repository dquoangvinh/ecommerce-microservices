import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getProductBySlug, getProductReviews } from '@/lib/data';
import { generateProductMetadata } from '@/lib/seo/metadata';
import {
  generateProductSchema,
  generateBreadcrumbSchema,
  JsonLd,
  combineSchemas,
} from '@/lib/seo/json-ld';
import { ProductDetail } from '@/components/product';

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

/**
 * Generate dynamic metadata for product page
 * This is called by Next.js during build/request time
 */
export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    return {
      title: 'Product Not Found',
      description: 'The requested product could not be found.',
      robots: { index: false, follow: false },
    };
  }

  return generateProductMetadata(product);
}

/**
 * Product detail page - Server Component
 * Fetches data and passes to client component for interactivity
 */
export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;

  // Fetch product data (memoized - same data used in generateMetadata)
  const product = await getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  // Fetch reviews for this product
  const reviews = await getProductReviews(product.id);

  // Generate JSON-LD structured data
  const productSchema = generateProductSchema(product, reviews);
  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: 'Trang chủ', url: '/' },
    { name: 'Sản phẩm', url: '/products' },
    ...(product.categories?.[0]
      ? [
          {
            name: product.categories[0].name,
            url: `/products?category=${product.categories[0].slug}`,
          },
        ]
      : []),
    { name: product.name, url: `/products/${product.slug}` },
  ]);

  const combinedSchema = combineSchemas(productSchema, breadcrumbSchema);

  return (
    <>
      {/* JSON-LD Structured Data for SEO */}
      <JsonLd data={combinedSchema} />

      {/* Product Detail Client Component */}
      <ProductDetail product={product} reviews={reviews} />
    </>
  );
}
