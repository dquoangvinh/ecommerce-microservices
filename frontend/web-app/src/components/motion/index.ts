/**
 * Motion Animation Components
 *
 * Reusable animation components built with Motion library
 *
 * @example
 * ```tsx
 * import {
 *   PageTransition,
 *   ScrollReveal,
 *   StaggerContainer,
 *   StaggerItem,
 *   AnimatedButton,
 *   AnimatedCard
 * } from '@/components/motion';
 * ```
 */

// Page Transitions
export {
  PageTransition,
  PageContent,
  PageSection,
  AnimatedPresenceWrapper,
} from './page-transition';

// Scroll Reveal
export {
  ScrollReveal,
  ScrollRevealGroup,
  ScrollRevealItem,
  useScrollReveal,
} from './scroll-reveal';

// Stagger Animations
export {
  StaggerContainer,
  StaggerItem,
  ProductGrid,
  ProductGridItem,
} from './stagger-container';

// Button Animations
export {
  AnimatedButton,
  AnimatedIconButton,
  FloatingActionButton,
  PulseButton,
} from './animated-button';

// Card Animations
export {
  AnimatedCard,
  AnimatedProductCard,
  CardImage,
  AnimatedBadge,
  AnimatedPrice,
} from './animated-card';

// Micro-interactions
export {
  CartBadge,
  AnimatedToggle,
  AnimatedSpinner,
  LoadingDots,
  SuccessCheckmark,
  ShakeContainer,
  AnimatedHeart,
  AnimatedCopyButton,
  AnimatedProgress,
  AnimatedCounter,
} from './micro-interactions';

// Parallax Effects
export {
  Parallax,
  ParallaxLayer,
  ParallaxHero,
  useParallax,
} from './parallax';

// Sticky Header & Scroll Utilities
export {
  StickyHeader,
  useScrollDirection,
  ScrollProgressBar,
  ScrollIndicator,
  ScrollToTop,
} from './sticky-header';

// Animated Tabs
export {
  AnimatedTabs,
  AnimatedTabsList,
  AnimatedTabsTrigger,
  AnimatedTabsContent,
  UnderlineTabs,
  SegmentedControl,
} from './animated-tabs';

// Animated Accordion
export {
  AnimatedAccordion,
  AnimatedAccordionItem,
  AnimatedAccordionTrigger,
  AnimatedAccordionContent,
  FAQAccordion,
  CollapsibleSection,
} from './animated-accordion';

// Shared Layout Transitions
export {
  SharedLayoutProvider,
  useSharedLayout,
  SharedLayoutCard,
  SharedLayoutImage,
  ExpandableCard,
  SharedLayoutList,
  AnimatedSwitch,
  MorphingCard,
} from './shared-layout';

// Reorderable Lists (Drag & Drop)
export {
  ReorderableList,
  ReorderableCart,
  SortableGrid,
} from './reorderable-list';
