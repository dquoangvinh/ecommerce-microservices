'use client';

import { useState, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import {
  Star,
  Loader2,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  PenLine,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { reviewsApi } from '@/lib/api/reviews';
import { toast } from 'sonner';
import type { Review } from '@/types';
import { cn } from '@/lib/utils';

// ── Types ──

interface ProductReviewsProps {
  productId: string;
  reviews: Review[];
  averageRating?: number;
  reviewCount?: number;
  onReviewSubmitted?: () => void;
}

interface RatingDistribution {
  5: number;
  4: number;
  3: number;
  2: number;
  1: number;
}

type FilterType = 'verified' | '5' | '4' | '3' | '2' | '1';
type SortType = 'newest' | 'oldest' | 'rating_desc' | 'rating_asc';

const REVIEWS_PER_PAGE = 5;

const SORT_OPTIONS: { value: SortType; label: string }[] = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'oldest', label: 'Cũ nhất' },
  { value: 'rating_desc', label: 'Đánh giá cao' },
  { value: 'rating_asc', label: 'Đánh giá thấp' },
];

const RATING_LABELS: Record<number, string> = {
  5: 'Cực kì hài lòng',
  4: 'Hài lòng',
  3: 'Bình thường',
  2: 'Không hài lòng',
  1: 'Rất không hài lòng',
};

// ── Helper: Star Rating Display ──

function StarRating({
  rating,
  onRatingChange,
  interactive = false,
  size = 'default',
}: {
  rating: number;
  onRatingChange?: (rating: number) => void;
  interactive?: boolean;
  size?: 'sm' | 'default' | 'lg';
}) {
  const [hoverRating, setHoverRating] = useState(0);

  const sizeClasses = {
    sm: 'h-3.5 w-3.5',
    default: 'h-5 w-5',
    lg: 'h-6 w-6',
  };

  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => {
        const starValue = i + 1;
        const isFilled = interactive
          ? starValue <= (hoverRating || rating)
          : starValue <= rating;

        return (
          <button
            key={i}
            type="button"
            disabled={!interactive}
            className={cn(
              'transition-colors',
              interactive && 'cursor-pointer hover:scale-110'
            )}
            onClick={() => interactive && onRatingChange?.(starValue)}
            onMouseEnter={() => interactive && setHoverRating(starValue)}
            onMouseLeave={() => interactive && setHoverRating(0)}
          >
            <Star
              className={cn(
                sizeClasses[size],
                isFilled
                  ? 'fill-yellow-400 text-yellow-400'
                  : 'text-gray-300'
              )}
            />
          </button>
        );
      })}
    </div>
  );
}

// ── Helper: Relative Time ──

function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const diffMonths = Math.floor(diffDays / 30);
  const diffYears = Math.floor(diffDays / 365);

  if (diffYears > 0) return `${diffYears} năm trước`;
  if (diffMonths > 0) return `${diffMonths} tháng trước`;
  if (diffDays > 0) return `${diffDays} ngày trước`;
  if (diffHours > 0) return `${diffHours} giờ trước`;
  if (diffMinutes > 0) return `${diffMinutes} phút trước`;
  return 'Vừa xong';
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

// ── Review Form (Dialog) ──

export function ReviewForm({
  productId,
  onSuccess,
  onCancel,
}: {
  productId: string;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const { data: session } = useSession();
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (rating === 0) {
      toast.error('Vui lòng chọn số sao đánh giá');
      return;
    }

    if (!session?.accessToken) {
      toast.error('Vui lòng đăng nhập để gửi đánh giá');
      return;
    }

    setIsSubmitting(true);
    try {
      await reviewsApi.create(
        productId,
        { rating, title: title || undefined, comment: comment || undefined },
        session.accessToken
      );

      toast.success('Đánh giá đã được gửi thành công');
      onSuccess();
    } catch (err: unknown) {
      console.error('Failed to submit review:', err);
      const errorData = err as { data?: { message?: string; error?: { code?: string } } };
      if (errorData?.data?.error?.code === 'PURCHASE_REQUIRED') {
        toast.error('Bạn cần mua sản phẩm này trước khi đánh giá');
      } else {
        toast.error(errorData?.data?.message || 'Không thể gửi đánh giá. Vui lòng thử lại.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="text-sm font-medium">Đánh giá của bạn *</label>
        <div className="mt-2">
          <StarRating rating={rating} onRatingChange={setRating} interactive size="lg" />
        </div>
        {rating > 0 && (
          <p className="text-sm text-muted-foreground mt-1">
            {RATING_LABELS[rating]}
          </p>
        )}
      </div>

      <div>
        <label className="text-sm font-medium" htmlFor="review-title">
          Tiêu đề đánh giá (tùy chọn)
        </label>
        <Input
          id="review-title"
          placeholder="Tóm tắt trải nghiệm của bạn"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={100}
        />
      </div>

      <div>
        <label className="text-sm font-medium" htmlFor="review-comment">
          Nội dung đánh giá (tùy chọn)
        </label>
        <Textarea
          id="review-comment"
          placeholder="Chia sẻ trải nghiệm của bạn với sản phẩm này..."
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={4}
          maxLength={1000}
        />
        <p className="text-xs text-muted-foreground mt-1">
          {comment.length}/1000 ký tự
        </p>
      </div>

      <div className="flex gap-3 justify-end">
        <Button type="button" variant="outline" onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" disabled={isSubmitting || rating === 0}>
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Gửi đánh giá
        </Button>
      </div>
    </form>
  );
}

// ── Single Review Card (Tiki style) ──

function ReviewCard({ review }: { review: Review }) {
  const [isExpanded, setIsExpanded] = useState(false);

  const isLongComment = (review.comment?.length || 0) > 200;
  const displayComment = isLongComment && !isExpanded
    ? review.comment!.slice(0, 200) + '...'
    : review.comment;

  return (
    <div className="flex flex-col md:grid md:grid-cols-[200px,1fr] gap-4 py-5">
      {/* Left: User Info Sidebar */}
      <div className="flex md:flex-col items-center md:items-start gap-3 md:gap-0">
        <div className="flex items-center gap-3 md:flex-col md:items-start">
          <Avatar className="h-10 w-10 md:h-12 md:w-12">
            <AvatarFallback className="bg-muted text-sm font-medium">
              {getInitials(review.userName)}
            </AvatarFallback>
          </Avatar>
          <div>
            <div className="font-medium text-sm">{review.userName}</div>
          </div>
        </div>

        <div className="hidden md:block w-full mt-3 space-y-2">
          <Separator />
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <PenLine className="h-3.5 w-3.5 shrink-0" />
            <span>Đã đánh giá</span>
          </div>
        </div>
      </div>

      {/* Right: Review Content */}
      <div className="flex-1 space-y-2">
        {/* Rating + Title */}
        <div className="flex items-center gap-3">
          <StarRating rating={review.rating} size="sm" />
          {review.title && (
            <span className="font-semibold text-sm">{review.title}</span>
          )}
          {!review.title && (
            <span className="font-semibold text-sm">{RATING_LABELS[review.rating] || ''}</span>
          )}
        </div>

        {/* Verified Purchase Badge */}
        {review.verifiedPurchase && (
          <div className="flex items-center gap-1.5 text-xs text-green-600">
            <CheckCircle className="h-3.5 w-3.5" />
            <span className="font-medium">Đã mua hàng</span>
          </div>
        )}

        {/* Comment */}
        {review.comment && (
          <div className="text-sm text-foreground leading-relaxed">
            <span>{displayComment}</span>
            {isLongComment && (
              <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="text-primary text-sm font-medium ml-1 hover:underline"
              >
                {isExpanded ? 'Thu gọn' : 'Xem thêm'}
              </button>
            )}
          </div>
        )}

        {/* Date */}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>Đánh giá vào {formatRelativeTime(review.createdAt)}</span>
        </div>
      </div>
    </div>
  );
}

// ── Skeleton ──

function ReviewsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-[1fr,2fr]">
        <div className="space-y-3">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-16 w-24" />
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-2 flex-1" />
              <Skeleton className="h-4 w-8" />
            </div>
          ))}
        </div>
      </div>
      <Skeleton className="h-10 w-full" />
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="flex gap-4 py-4">
          <Skeleton className="h-12 w-12 rounded-full shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Pagination ──

function Pagination({
  currentPage,
  totalPages,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  const pages: (number | 'ellipsis')[] = [];
  const maxVisible = 5;

  if (totalPages <= maxVisible) {
    for (let i = 0; i < totalPages; i++) pages.push(i);
  } else {
    pages.push(0);
    if (currentPage > 2) pages.push('ellipsis');

    const start = Math.max(1, currentPage - 1);
    const end = Math.min(totalPages - 2, currentPage + 1);
    for (let i = start; i <= end; i++) pages.push(i);

    if (currentPage < totalPages - 3) pages.push('ellipsis');
    pages.push(totalPages - 1);
  }

  return (
    <div className="flex items-center justify-center gap-1 mt-6">
      <button
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 0}
        className={cn(
          'h-8 w-8 flex items-center justify-center rounded transition-colors',
          currentPage === 0
            ? 'text-muted-foreground/40 cursor-not-allowed'
            : 'text-muted-foreground hover:bg-muted'
        )}
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      {pages.map((page, idx) =>
        page === 'ellipsis' ? (
          <span key={`ellipsis-${idx}`} className="h-8 w-8 flex items-center justify-center text-muted-foreground">
            ...
          </span>
        ) : (
          <button
            key={page}
            onClick={() => onPageChange(page)}
            className={cn(
              'h-8 min-w-8 px-2 flex items-center justify-center rounded text-sm font-medium transition-colors',
              page === currentPage
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground hover:bg-muted'
            )}
          >
            {page + 1}
          </button>
        )
      )}

      <button
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage >= totalPages - 1}
        className={cn(
          'h-8 w-8 flex items-center justify-center rounded transition-colors',
          currentPage >= totalPages - 1
            ? 'text-muted-foreground/40 cursor-not-allowed'
            : 'text-muted-foreground hover:bg-muted'
        )}
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

// ── Main Component ──

export function ProductReviews({
  productId,
  reviews,
  averageRating = 0,
  reviewCount = 0,
  onReviewSubmitted,
}: ProductReviewsProps) {
  const { status } = useSession();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [activeFilters, setActiveFilters] = useState<FilterType[]>([]);
  const [sortBy, setSortBy] = useState<SortType>('newest');
  const [currentPage, setCurrentPage] = useState(0);

  // Calculate rating distribution
  const distribution: RatingDistribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  reviews.forEach((review) => {
    const r = Math.min(5, Math.max(1, Math.round(review.rating))) as 1 | 2 | 3 | 4 | 5;
    distribution[r]++;
  });

  // Apply filters, then sort. Sort is a separate user control from filters
  // (Baymard pattern) so e.g. "Đánh giá cao" surfaces 5★ reviews even when
  // they are not among the most recent.
  const filteredReviews = useMemo(() => {
    let filtered = [...reviews];

    // Filter by verified purchase
    if (activeFilters.includes('verified')) {
      filtered = filtered.filter((r) => r.verifiedPurchase);
    }

    // Filter by star rating (OR within star group)
    const starFilters = activeFilters.filter((f) => ['5', '4', '3', '2', '1'].includes(f));
    if (starFilters.length > 0) {
      const ratings = starFilters.map(Number);
      filtered = filtered.filter((r) => ratings.includes(Math.round(r.rating)));
    }

    // Sort (default: newest first, matching BE default)
    const byCreatedAtDesc = (a: Review, b: Review) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    const byCreatedAtAsc = (a: Review, b: Review) =>
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();

    switch (sortBy) {
      case 'newest':
        filtered.sort(byCreatedAtDesc);
        break;
      case 'oldest':
        filtered.sort(byCreatedAtAsc);
        break;
      case 'rating_desc':
        // Tie-break by newest so equal-rating reviews are deterministic.
        filtered.sort((a, b) => b.rating - a.rating || byCreatedAtDesc(a, b));
        break;
      case 'rating_asc':
        filtered.sort((a, b) => a.rating - b.rating || byCreatedAtDesc(a, b));
        break;
    }

    return filtered;
  }, [reviews, activeFilters, sortBy]);

  // Paginate
  const totalPages = Math.ceil(filteredReviews.length / REVIEWS_PER_PAGE);
  const paginatedReviews = filteredReviews.slice(
    currentPage * REVIEWS_PER_PAGE,
    (currentPage + 1) * REVIEWS_PER_PAGE
  );

  const toggleFilter = (filter: FilterType) => {
    setActiveFilters((prev) =>
      prev.includes(filter)
        ? prev.filter((f) => f !== filter)
        : [...prev, filter]
    );
    setCurrentPage(0);
  };

  const handleReviewSuccess = () => {
    setIsDialogOpen(false);
    onReviewSubmitted?.();
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    // Scroll to the reviews section
    document.getElementById('customer-reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const filterChips: { key: FilterType; label: string }[] = [
    { key: 'verified', label: 'Đã mua hàng' },
    { key: '5', label: '5 Sao' },
    { key: '4', label: '4 Sao' },
    { key: '3', label: '3 Sao' },
    { key: '2', label: '2 Sao' },
    { key: '1', label: '1 Sao' },
  ];

  return (
    <div id="customer-reviews" className="space-y-6">
      {/* ── Overview Section (Tiki: 2-column grid) ── */}
      <div className="grid gap-6 md:grid-cols-[1fr,2fr]">
        {/* Left: Rating Summary */}
        <div>
          <div className="text-sm font-medium text-muted-foreground mb-3">Tổng quan</div>
          <div className="flex items-center gap-3 mb-2">
            <span className="text-4xl font-bold">
              {averageRating > 0 ? averageRating.toFixed(1) : '-'}
            </span>
            <div>
              <StarRating rating={Math.round(averageRating)} />
              <p className="text-sm text-muted-foreground mt-0.5">
                ({reviewCount} đánh giá)
              </p>
            </div>
          </div>
        </div>

        {/* Right: Rating Distribution Bars */}
        <div className="space-y-1.5">
          {([5, 4, 3, 2, 1] as const).map((star) => {
            const count = distribution[star];
            const percentage = reviewCount > 0 ? (count / reviewCount) * 100 : 0;

            return (
              <button
                key={star}
                onClick={() => toggleFilter(String(star) as FilterType)}
                className={cn(
                  'flex items-center gap-3 w-full group hover:bg-muted/50 rounded px-1 py-0.5 transition-colors',
                  activeFilters.includes(String(star) as FilterType) && 'bg-muted/50'
                )}
              >
                <div className="flex items-center gap-0.5 w-16 shrink-0">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={cn(
                        'h-3 w-3',
                        i < star
                          ? 'fill-yellow-400 text-yellow-400'
                          : 'text-gray-200'
                      )}
                    />
                  ))}
                </div>
                <Progress value={percentage} className="flex-1 h-1.5" />
                <span className="w-6 text-xs text-muted-foreground text-right">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <Separator />

      {/* ── Sort Selector ── */}
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-muted-foreground shrink-0">Sắp xếp</span>
        <Separator orientation="vertical" className="h-5" />
        <Select
          value={sortBy}
          onValueChange={(v: SortType) => {
            setSortBy(v);
            setCurrentPage(0);
          }}
        >
          <SelectTrigger className="w-[180px] h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* ── Filter Chips Row ── */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex items-center gap-2 flex-1 overflow-x-auto scrollbar-none">
          <span className="text-sm font-medium text-muted-foreground shrink-0">Lọc theo</span>
          <Separator orientation="vertical" className="h-5" />
          {filterChips.map((chip) => (
            <button
              key={chip.key}
              onClick={() => toggleFilter(chip.key)}
              className={cn(
                'shrink-0 px-3 py-1.5 rounded-full text-sm border transition-colors',
                activeFilters.includes(chip.key)
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-background text-foreground border-border hover:border-primary hover:text-primary'
              )}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Review button removed — reviews are written from order history page */}
      </div>

      {/* Active Filters Info */}
      {activeFilters.length > 0 && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>
            Hiển thị {filteredReviews.length}/{reviews.length} đánh giá
          </span>
          <button
            onClick={() => { setActiveFilters([]); setCurrentPage(0); }}
            className="text-primary hover:underline text-sm"
          >
            Xóa bộ lọc
          </button>
        </div>
      )}

      {/* ── Reviews List ── */}
      <div className="divide-y">
        {paginatedReviews.length === 0 ? (
          <div className="text-center py-12">
            <MessageSquare className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h4 className="text-base font-medium mb-2">
              {activeFilters.length > 0 ? 'Không có đánh giá phù hợp' : 'Chưa có đánh giá nào'}
            </h4>
            <p className="text-sm text-muted-foreground">
              {activeFilters.length > 0
                ? 'Hãy thử thay đổi bộ lọc để xem thêm đánh giá'
                : 'Hãy là người đầu tiên đánh giá sản phẩm này'}
            </p>
          </div>
        ) : (
          paginatedReviews.map((review) => (
            <ReviewCard key={review.id} review={review} />
          ))
        )}
      </div>

      {/* ── Pagination ── */}
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={handlePageChange}
      />
    </div>
  );
}
