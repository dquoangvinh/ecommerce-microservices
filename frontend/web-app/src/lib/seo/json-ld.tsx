import { config } from '@/config';
import { SITE_URL } from './metadata';
import type { Product, Category, Review, Order } from '@/types';

/**
 * JSON-LD Structured Data Utilities
 *
 * Generates schema.org structured data for better SEO and rich snippets
 * following Google's Merchant Listing requirements (2025).
 *
 * @see https://developers.google.com/search/docs/appearance/structured-data/product
 * @see https://schema.org/Product
 */

/**
 * Organization schema - defines the business entity
 */
export function generateOrganizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: config.app.name,
    url: SITE_URL,
    logo: `${SITE_URL}/logo.png`,
    description: config.app.description,
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer service',
      availableLanguage: ['Vietnamese', 'English'],
    },
    sameAs: [
      // Add social media profiles here
      // 'https://www.facebook.com/yourpage',
      // 'https://twitter.com/yourhandle',
    ],
  };
}

/**
 * WebSite schema with SearchAction - enables sitelinks searchbox
 */
export function generateWebsiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: config.app.name,
    url: SITE_URL,
    description: config.app.description,
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${SITE_URL}/products?keyword={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

/**
 * Product schema - for product detail pages
 * Following Google Merchant Listing requirements
 */
export function generateProductSchema(
  product: Product,
  reviews?: Review[]
): Record<string, unknown> {
  const primaryImage = product.images?.find((img) => img.primary) || product.images?.[0];
  const availability = (product.stockQuantity ?? 0) > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock';

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description || product.shortDescription,
    sku: product.sku,
    url: `${SITE_URL}/products/${product.slug}`,
    image: primaryImage?.url || product.images?.map((img) => img.url),
    brand: {
      '@type': 'Brand',
      name: config.app.name,
    },
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}/products/${product.slug}`,
      priceCurrency: 'VND',
      price: product.price,
      availability: availability,
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@type': 'Organization',
        name: config.app.name,
      },
      // Shipping details (recommended by Google)
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingDestination: {
          '@type': 'DefinedRegion',
          addressCountry: 'VN',
        },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: {
            '@type': 'QuantitativeValue',
            minValue: 0,
            maxValue: 1,
            unitCode: 'd', // days
          },
          transitTime: {
            '@type': 'QuantitativeValue',
            minValue: 1,
            maxValue: 5,
            unitCode: 'd',
          },
        },
      },
      // Return policy
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'VN',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 30,
        returnMethod: 'https://schema.org/ReturnByMail',
        returnFees: 'https://schema.org/FreeReturn',
      },
    },
  };

  // Add compare at price if available
  if (product.compareAtPrice && product.compareAtPrice > product.price) {
    (schema.offers as Record<string, unknown>).priceValidUntil = new Date(
      Date.now() + 30 * 24 * 60 * 60 * 1000 // 30 days from now
    ).toISOString().split('T')[0];
  }

  // Add category
  if (product.categories?.length > 0) {
    schema.category = product.categories[0].name;
  }

  // Add aggregate rating if reviews exist
  if (product.averageRating !== undefined && (product.reviewCount ?? 0) > 0) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: product.averageRating.toFixed(1),
      bestRating: '5',
      worstRating: '1',
      reviewCount: product.reviewCount,
    };
  }

  // Add individual reviews
  if (reviews && reviews.length > 0) {
    schema.review = reviews.slice(0, 5).map((review) => ({
      '@type': 'Review',
      author: {
        '@type': 'Person',
        name: review.userName,
      },
      datePublished: review.createdAt,
      reviewRating: {
        '@type': 'Rating',
        ratingValue: review.rating,
        bestRating: '5',
        worstRating: '1',
      },
      name: review.title,
      reviewBody: review.comment,
    }));
  }

  return schema;
}

/**
 * BreadcrumbList schema - for navigation breadcrumbs
 */
export function generateBreadcrumbSchema(
  items: { name: string; url: string }[]
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url.startsWith('http') ? item.url : `${SITE_URL}${item.url}`,
    })),
  };
}

/**
 * ItemList schema - for product listing pages
 */
export function generateProductListSchema(
  products: Product[],
  listName: string = 'Danh sách sản phẩm'
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: listName,
    numberOfItems: products.length,
    itemListElement: products.map((product, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: `${SITE_URL}/products/${product.slug}`,
      name: product.name,
      image: product.images?.[0]?.url,
    })),
  };
}

/**
 * Category (CollectionPage) schema
 */
export function generateCategorySchema(
  category: Category,
  productCount?: number
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: category.name,
    description: category.description || `Danh mục ${category.name}`,
    url: `${SITE_URL}/products?category=${category.slug}`,
    image: category.imageUrl,
    mainEntity: {
      '@type': 'ItemList',
      name: category.name,
      numberOfItems: productCount,
    },
  };
}

/**
 * Order schema - for order detail pages (private)
 */
export function generateOrderSchema(order: Order): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Order',
    orderNumber: order.orderNumber,
    orderDate: order.createdAt,
    orderStatus: `https://schema.org/Order${order.status}`,
    acceptedOffer: order.items.map((item) => ({
      '@type': 'Offer',
      itemOffered: {
        '@type': 'Product',
        name: item.productName,
        sku: item.sku,
      },
      price: item.price,
      priceCurrency: 'VND',
      eligibleQuantity: {
        '@type': 'QuantitativeValue',
        value: item.quantity,
      },
    })),
    customer: {
      '@type': 'Person',
      name: order.shippingAddress.fullName,
    },
    billingAddress: order.billingAddress
      ? {
          '@type': 'PostalAddress',
          streetAddress: order.billingAddress.addressLine1,
          addressLocality: order.billingAddress.city,
          addressRegion: order.billingAddress.state,
          postalCode: order.billingAddress.postalCode,
          addressCountry: order.billingAddress.country,
        }
      : undefined,
    paymentMethod: order.paymentMethod,
    paymentMethodId: order.paymentMethod,
    isGift: false,
    orderDelivery: {
      '@type': 'ParcelDelivery',
      deliveryAddress: {
        '@type': 'PostalAddress',
        streetAddress: order.shippingAddress.addressLine1,
        addressLocality: order.shippingAddress.city,
        addressRegion: order.shippingAddress.state,
        postalCode: order.shippingAddress.postalCode,
        addressCountry: order.shippingAddress.country,
      },
    },
  };
}

/**
 * FAQ schema - for FAQ pages
 */
export function generateFAQSchema(
  faqs: { question: string; answer: string }[]
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

/**
 * Helper component to render JSON-LD script tag
 */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data),
      }}
    />
  );
}

/**
 * Combine multiple schemas into a single graph
 * Useful for pages that need multiple schema types
 */
export function combineSchemas(
  ...schemas: Record<string, unknown>[]
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': schemas.map(({ '@context': _, ...rest }) => rest),
  };
}
