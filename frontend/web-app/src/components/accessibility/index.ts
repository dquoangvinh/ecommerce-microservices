/**
 * Accessibility Components
 *
 * A collection of components for building WCAG 2.2 AA compliant React applications.
 *
 * @see https://www.w3.org/WAI/WCAG22/quickref/
 */

// Skip Links - WCAG 2.4.1: Bypass Blocks
export { SkipLink, SkipLinks } from './skip-link';

// Route Announcer - WCAG 4.1.3: Status Messages
export { RouteAnnouncer, useFocusOnRouteChange } from './route-announcer';

// Live Regions - WCAG 4.1.3: Status Messages
export {
  LiveRegion,
  AlertRegion,
  LiveRegionProvider,
  useLiveRegion,
  useAnnounceOnMount,
} from './live-region';

// Visually Hidden - WCAG 1.3.1: Info and Relationships
export {
  VisuallyHidden,
  SrOnly,
  ExternalLinkIndicator,
  RequiredIndicator,
  LoadingAnnouncement,
  AccessibleIcon,
  CurrentPageIndicator,
} from './visually-hidden';

// Focus Management - WCAG 2.4.3: Focus Order, WCAG 2.4.7: Focus Visible
export {
  FocusTrap,
  FocusReturn,
  FocusLock,
  FocusScope,
  FocusSentinel,
  useFocusOnMount,
  useFocusWithin,
} from './focus-management';

// Keyboard Navigation - WCAG 2.1.1: Keyboard, WCAG 2.1.2: No Keyboard Trap
export {
  Keys,
  useKeyboardInteraction,
  useRovingTabIndex,
  useArrowKeyNavigation,
  KeyboardClickable,
  KeyboardShortcutsProvider,
  useKeyboardShortcuts,
  useRegisterShortcut,
  CommonShortcuts,
} from './keyboard-navigation';

// Form Accessibility - WCAG 1.3.1, 1.3.5, 3.3.1, 3.3.2, 3.3.3
export {
  FormField,
  FormLabel,
  FormDescription,
  FormError,
  FormFieldset,
  FormErrorSummary,
  FormSuccess,
  AccessibleInput,
  AccessibleTextarea,
  AccessibleSelect,
  useFormFieldContext,
  useFormInputProps,
  AutocompleteValues,
  CharacterCounter,
  PasswordStrength,
} from './form-accessibility';
