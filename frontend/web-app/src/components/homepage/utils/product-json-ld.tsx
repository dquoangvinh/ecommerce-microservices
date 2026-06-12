import { type ProductData } from '../products/product-card';

interface ProductJsonLdProps {
  product: ProductData;
  baseUrl?: string;
}

/**
 * Get safe image URL with null checks (defensive programming)
 */
function getSafeImageUrl(image: string | undefined, baseUrl: string): string {
  if (!image) return `${baseUrl}/images/product-fallback.png`;
  return image.startsWith('http') ? image : `${baseUrl}${image}`;
}

/**
 * JSON-LD structured data for product (Schema.org Product)
 * Helps search engines understand product information
 */
export function ProductJsonLd({
  product,
  baseUrl = 'https://techhub.vn',
}: ProductJsonLdProps) {
  // Defensive: skip rendering if product data is malformed
  if (!product?.id || !product?.name) {
    return null;
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: getSafeImageUrl(product.image, baseUrl),
    url: `${baseUrl}/products/${product.slug || product.id}`,
    offers: {
      '@type': 'Offer',
      price: product.price ?? 0,
      priceCurrency: 'VND',
      availability: product.inStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      ...(product.originalPrice && {
        priceValidUntil: new Date(
          Date.now() + 30 * 24 * 60 * 60 * 1000
        ).toISOString(),
      }),
    },
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: product.rating ?? 0,
      reviewCount: product.reviewCount ?? 0,
      bestRating: 5,
      worstRating: 1,
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

interface ProductListJsonLdProps {
  products: ProductData[];
  listName?: string;
  baseUrl?: string;
}

/**
 * JSON-LD structured data for product list (Schema.org ItemList)
 * With defensive null checks to prevent runtime errors
 */
export function ProductListJsonLd({
  products,
  listName = 'Sản phẩm nổi bật',
  baseUrl = 'https://techhub.vn',
}: ProductListJsonLdProps) {
  // Defensive: skip rendering if products array is empty or invalid
  if (!products || products.length === 0) {
    return null;
  }

  // Filter out any malformed products
  const validProducts = products.filter(
    (product) => product?.id && product?.name
  );

  if (validProducts.length === 0) {
    return null;
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: listName,
    numberOfItems: validProducts.length,
    itemListElement: validProducts.map((product, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'Product',
        name: product.name,
        image: getSafeImageUrl(product.image, baseUrl),
        url: `${baseUrl}/products/${product.slug || product.id}`,
        offers: {
          '@type': 'Offer',
          price: product.price ?? 0,
          priceCurrency: 'VND',
          availability: product.inStock
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
        },
      },
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}
