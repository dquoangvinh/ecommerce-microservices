'use client';

import {
  Reorder,
  useDragControls,
  useReducedMotion,
  AnimatePresence,
  motion,
} from 'motion/react';
import { GripVertical, X } from 'lucide-react';
import { type ReactNode, forwardRef, type PointerEvent } from 'react';
import { cn } from '@/lib/utils';
import { SPRINGS, DURATIONS, EASINGS } from '@/lib/animations';

/**
 * ReorderableList - Drag-to-reorder list component
 *
 * @example
 * ```tsx
 * const [items, setItems] = useState(['A', 'B', 'C']);
 *
 * <ReorderableList
 *   items={items}
 *   onReorder={setItems}
 *   keyExtractor={(item) => item}
 *   renderItem={(item) => <div>{item}</div>}
 * />
 * ```
 */
interface ReorderableListProps<T> {
  items: T[];
  onReorder: (items: T[]) => void;
  keyExtractor: (item: T) => string | number;
  renderItem: (item: T, index: number) => ReactNode;
  className?: string;
  itemClassName?: string;
  /**
   * Direction of reordering
   * @default 'y'
   */
  axis?: 'x' | 'y';
  /**
   * Whether to show drag handle
   * @default true
   */
  showHandle?: boolean;
  /**
   * Whether to allow removing items
   * @default false
   */
  allowRemove?: boolean;
  /**
   * Callback when item is removed
   */
  onRemove?: (item: T) => void;
}

export function ReorderableList<T>({
  items,
  onReorder,
  keyExtractor,
  renderItem,
  className,
  itemClassName,
  axis = 'y',
  showHandle = true,
  allowRemove = false,
  onRemove,
}: ReorderableListProps<T>) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return (
      <div className={cn(axis === 'y' ? 'flex flex-col gap-2' : 'flex gap-2', className)}>
        {items.map((item, index) => (
          <div
            key={keyExtractor(item)}
            className={cn('relative flex items-center gap-2', itemClassName)}
          >
            {showHandle && (
              <div className="cursor-grab text-muted-foreground">
                <GripVertical className="h-4 w-4" />
              </div>
            )}
            <div className="flex-1">{renderItem(item, index)}</div>
            {allowRemove && onRemove && (
              <button
                onClick={() => onRemove(item)}
                className="p-1 text-muted-foreground hover:text-destructive"
                aria-label="Remove item"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <Reorder.Group
      axis={axis}
      values={items}
      onReorder={onReorder}
      className={cn(axis === 'y' ? 'flex flex-col gap-2' : 'flex gap-2', className)}
    >
      <AnimatePresence>
        {items.map((item, index) => (
          <ReorderableItem
            key={keyExtractor(item)}
            value={item}
            showHandle={showHandle}
            allowRemove={allowRemove}
            onRemove={onRemove ? () => onRemove(item) : undefined}
            className={itemClassName}
          >
            {renderItem(item, index)}
          </ReorderableItem>
        ))}
      </AnimatePresence>
    </Reorder.Group>
  );
}

/**
 * ReorderableItem - Individual item in a reorderable list
 */
interface ReorderableItemProps<T> {
  children: ReactNode;
  value: T;
  className?: string;
  showHandle?: boolean;
  allowRemove?: boolean;
  onRemove?: () => void;
}

function ReorderableItem<T>({
  children,
  value,
  className,
  showHandle = true,
  allowRemove = false,
  onRemove,
}: ReorderableItemProps<T>) {
  const controls = useDragControls();

  const handlePointerDown = (e: PointerEvent) => {
    e.preventDefault();
    controls.start(e);
  };

  return (
    <Reorder.Item
      value={value}
      dragListener={!showHandle}
      dragControls={controls}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -100 }}
      transition={SPRINGS.stiff}
      className={cn(
        'relative flex items-center gap-2 bg-background',
        className
      )}
      style={{ position: 'relative' }}
    >
      {showHandle && (
        <div
          onPointerDown={handlePointerDown}
          className="cursor-grab active:cursor-grabbing touch-none text-muted-foreground hover:text-foreground transition-colors"
        >
          <GripVertical className="h-4 w-4" />
        </div>
      )}
      <div className="flex-1">{children}</div>
      {allowRemove && onRemove && (
        <motion.button
          onClick={onRemove}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          className="p-1 text-muted-foreground hover:text-destructive transition-colors"
          aria-label="Remove item"
        >
          <X className="h-4 w-4" />
        </motion.button>
      )}
    </Reorder.Item>
  );
}

/**
 * ReorderableCart - Pre-configured reorderable cart list
 *
 * @example
 * ```tsx
 * <ReorderableCart
 *   items={cartItems}
 *   onReorder={setCartItems}
 *   onRemove={(item) => removeFromCart(item.id)}
 *   onUpdateQuantity={(item, qty) => updateQuantity(item.id, qty)}
 *   renderItem={(item) => (
 *     <CartItem item={item} />
 *   )}
 * />
 * ```
 */
interface CartItem {
  id: string;
  name: string;
  quantity: number;
  price: number;
  image?: string;
}

interface ReorderableCartProps<T extends CartItem> {
  items: T[];
  onReorder: (items: T[]) => void;
  onRemove: (item: T) => void;
  onUpdateQuantity?: (item: T, quantity: number) => void;
  renderItem?: (item: T) => ReactNode;
  className?: string;
}

export function ReorderableCart<T extends CartItem>({
  items,
  onReorder,
  onRemove,
  onUpdateQuantity,
  renderItem,
  className,
}: ReorderableCartProps<T>) {
  const prefersReducedMotion = useReducedMotion();

  const defaultRenderItem = (item: T) => (
    <div className="flex items-center gap-4 p-4 bg-card rounded-lg border">
      {item.image && (
        <div className="w-16 h-16 rounded-md overflow-hidden bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.image}
            alt={item.name}
            className="w-full h-full object-cover"
          />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <h4 className="font-medium truncate">{item.name}</h4>
        <p className="text-sm text-muted-foreground">
          ${item.price.toFixed(2)} × {item.quantity}
        </p>
      </div>
      {onUpdateQuantity && (
        <div className="flex items-center gap-2">
          <button
            onClick={() => onUpdateQuantity(item, Math.max(1, item.quantity - 1))}
            className="w-8 h-8 flex items-center justify-center rounded-md border hover:bg-muted"
            aria-label="Decrease quantity"
          >
            -
          </button>
          <span className="w-8 text-center">{item.quantity}</span>
          <button
            onClick={() => onUpdateQuantity(item, item.quantity + 1)}
            className="w-8 h-8 flex items-center justify-center rounded-md border hover:bg-muted"
            aria-label="Increase quantity"
          >
            +
          </button>
        </div>
      )}
    </div>
  );

  if (prefersReducedMotion) {
    return (
      <div className={cn('flex flex-col gap-2', className)}>
        {items.map((item) => (
          <div key={item.id} className="relative flex items-center gap-2">
            <div className="cursor-grab text-muted-foreground">
              <GripVertical className="h-5 w-5" />
            </div>
            <div className="flex-1">
              {renderItem ? renderItem(item) : defaultRenderItem(item)}
            </div>
            <button
              onClick={() => onRemove(item)}
              className="p-2 text-muted-foreground hover:text-destructive"
              aria-label="Remove item"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        ))}
      </div>
    );
  }

  return (
    <Reorder.Group
      axis="y"
      values={items}
      onReorder={onReorder}
      className={cn('flex flex-col gap-2', className)}
    >
      <AnimatePresence>
        {items.map((item) => (
          <CartReorderItem
            key={item.id}
            item={item}
            onRemove={() => onRemove(item)}
            renderContent={renderItem ? () => renderItem(item) : () => defaultRenderItem(item)}
          />
        ))}
      </AnimatePresence>
    </Reorder.Group>
  );
}

interface CartReorderItemProps<T extends CartItem> {
  item: T;
  onRemove: () => void;
  renderContent: () => ReactNode;
}

function CartReorderItem<T extends CartItem>({
  item,
  onRemove,
  renderContent,
}: CartReorderItemProps<T>) {
  const controls = useDragControls();

  const handlePointerDown = (e: PointerEvent) => {
    e.preventDefault();
    controls.start(e);
  };

  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={controls}
      initial={{ opacity: 0, y: 20 }}
      animate={{
        opacity: 1,
        y: 0,
        transition: SPRINGS.stiff,
      }}
      exit={{
        opacity: 0,
        x: -200,
        transition: { duration: DURATIONS.normal },
      }}
      whileDrag={{
        scale: 1.02,
        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.15)',
        zIndex: 50,
      }}
      className="relative flex items-center gap-2 bg-background"
      style={{ position: 'relative' }}
    >
      <motion.div
        onPointerDown={handlePointerDown}
        className="cursor-grab active:cursor-grabbing touch-none p-2 text-muted-foreground hover:text-foreground transition-colors"
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.95 }}
      >
        <GripVertical className="h-5 w-5" />
      </motion.div>
      <div className="flex-1">{renderContent()}</div>
      <motion.button
        onClick={onRemove}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        className="p-2 text-muted-foreground hover:text-destructive transition-colors"
        aria-label="Remove item"
      >
        <X className="h-5 w-5" />
      </motion.button>
    </Reorder.Item>
  );
}

/**
 * SortableGrid - Grid with drag-to-reorder functionality
 *
 * @example
 * ```tsx
 * <SortableGrid
 *   items={images}
 *   onReorder={setImages}
 *   keyExtractor={(img) => img.id}
 *   renderItem={(img) => <ImageThumbnail src={img.url} />}
 *   columns={4}
 * />
 * ```
 */
interface SortableGridProps<T> {
  items: T[];
  onReorder: (items: T[]) => void;
  keyExtractor: (item: T) => string | number;
  renderItem: (item: T, index: number) => ReactNode;
  className?: string;
  itemClassName?: string;
  /**
   * Number of columns
   * @default 3
   */
  columns?: number;
}

export function SortableGrid<T>({
  items,
  onReorder,
  keyExtractor,
  renderItem,
  className,
  itemClassName,
  columns = 3,
}: SortableGridProps<T>) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return (
      <div
        className={cn('grid gap-4', className)}
        style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}
      >
        {items.map((item, index) => (
          <div key={keyExtractor(item)} className={itemClassName}>
            {renderItem(item, index)}
          </div>
        ))}
      </div>
    );
  }

  return (
    <Reorder.Group
      axis="x"
      values={items}
      onReorder={onReorder}
      className={cn('grid gap-4', className)}
      style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}
    >
      <AnimatePresence>
        {items.map((item, index) => (
          <Reorder.Item
            key={keyExtractor(item)}
            value={item}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            whileDrag={{
              scale: 1.05,
              boxShadow: '0 10px 30px rgba(0, 0, 0, 0.2)',
              zIndex: 50,
            }}
            transition={SPRINGS.stiff}
            className={cn('cursor-grab active:cursor-grabbing', itemClassName)}
          >
            {renderItem(item, index)}
          </Reorder.Item>
        ))}
      </AnimatePresence>
    </Reorder.Group>
  );
}
