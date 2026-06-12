import { ImageResponse } from 'next/og';
import { getProductBySlug } from '@/lib/data';

// Route segment config
export const runtime = 'edge';

// Image metadata
export const alt = 'Product Image';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

// Dynamic OG image for product pages
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    // Fallback for not found
    return new ImageResponse(
      (
        <div
          style={{
            fontSize: 48,
            background: '#f3f4f6',
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#374151',
          }}
        >
          Product Not Found
        </div>
      ),
      { ...size }
    );
  }

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(price);
  };

  const hasDiscount = product.compareAtPrice && product.compareAtPrice > product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.compareAtPrice! - product.price) / product.compareAtPrice!) * 100)
    : 0;

  return new ImageResponse(
    (
      <div
        style={{
          fontSize: 32,
          background: 'white',
          width: '100%',
          height: '100%',
          display: 'flex',
          padding: 48,
        }}
      >
        {/* Product Image */}
        <div
          style={{
            display: 'flex',
            width: '45%',
            height: '100%',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#f3f4f6',
            borderRadius: 16,
            overflow: 'hidden',
            position: 'relative',
          }}
        >
          {product.images?.[0]?.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.images[0].url}
              alt={product.name}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
              }}
            />
          ) : (
            <svg
              width="120"
              height="120"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#9ca3af"
              strokeWidth="1"
            >
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="9" cy="9" r="2" />
              <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
            </svg>
          )}

          {/* Discount Badge */}
          {hasDiscount && (
            <div
              style={{
                position: 'absolute',
                top: 16,
                left: 16,
                background: '#ef4444',
                color: 'white',
                padding: '8px 16px',
                borderRadius: 8,
                fontSize: 24,
                fontWeight: 'bold',
              }}
            >
              -{discountPercent}%
            </div>
          )}
        </div>

        {/* Product Info */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: '55%',
            paddingLeft: 48,
            justifyContent: 'center',
          }}
        >
          {/* Category */}
          {product.categories?.[0] && (
            <div
              style={{
                fontSize: 20,
                color: '#6b7280',
                marginBottom: 8,
              }}
            >
              {product.categories[0].name}
            </div>
          )}

          {/* Product Name */}
          <div
            style={{
              fontSize: 48,
              fontWeight: 'bold',
              color: '#111827',
              marginBottom: 24,
              lineHeight: 1.2,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {product.name}
          </div>

          {/* Rating */}
          {product.averageRating !== undefined && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                marginBottom: 24,
              }}
            >
              <div style={{ display: 'flex', gap: 4 }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <svg
                    key={star}
                    width="28"
                    height="28"
                    viewBox="0 0 24 24"
                    fill={star <= Math.floor(product.averageRating!) ? '#fbbf24' : 'none'}
                    stroke="#fbbf24"
                    strokeWidth="2"
                  >
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                  </svg>
                ))}
              </div>
              <span style={{ fontSize: 24, color: '#374151' }}>
                {product.averageRating.toFixed(1)} ({product.reviewCount || 0} reviews)
              </span>
            </div>
          )}

          {/* Price */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span
              style={{
                fontSize: 56,
                fontWeight: 'bold',
                color: '#7c3aed',
              }}
            >
              {formatPrice(product.price)}
            </span>
            {hasDiscount && (
              <span
                style={{
                  fontSize: 32,
                  color: '#9ca3af',
                  textDecoration: 'line-through',
                }}
              >
                {formatPrice(product.compareAtPrice!)}
              </span>
            )}
          </div>

          {/* Stock Status */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              marginTop: 24,
              fontSize: 20,
              color: (product.stockQuantity ?? 0) > 0 ? '#059669' : '#dc2626',
            }}
          >
            <div
              style={{
                width: 12,
                height: 12,
                borderRadius: '50%',
                background: (product.stockQuantity ?? 0) > 0 ? '#059669' : '#dc2626',
              }}
            />
            {(product.stockQuantity ?? 0) > 0 ? 'Còn hàng' : 'Hết hàng'}
          </div>

          {/* Brand */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              marginTop: 'auto',
              paddingTop: 24,
              borderTop: '1px solid #e5e7eb',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 8,
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="white"
                  strokeWidth="2"
                >
                  <circle cx="9" cy="21" r="1" />
                  <circle cx="20" cy="21" r="1" />
                  <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                </svg>
              </div>
              <span style={{ fontSize: 24, fontWeight: 'bold', color: '#374151' }}>
                E-Commerce
              </span>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
