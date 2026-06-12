'use client';

/**
 * Cross-tab synchronization using BroadcastChannel API
 * Enables real-time state sync across browser tabs/windows
 *
 * @see https://developer.mozilla.org/en-US/docs/Web/API/Broadcast_Channel_API
 */

type MessageType = 'STATE_UPDATE' | 'SESSION_EXPIRED' | 'LOGOUT' | 'LOGIN' | 'CART_UPDATE';

interface SyncMessage<T = unknown> {
  type: MessageType;
  payload: T;
  timestamp: number;
  tabId: string;
}

interface SyncOptions {
  /** Channel name for communication */
  channelName: string;
  /** Callback when receiving updates from other tabs */
  onMessage?: (message: SyncMessage) => void;
  /** Callback when session expires in any tab */
  onSessionExpired?: () => void;
  /** Callback when logout occurs in any tab */
  onLogout?: () => void;
  /** Callback when login occurs in any tab */
  onLogin?: (payload: unknown) => void;
}

/**
 * Generate unique tab ID
 */
function generateTabId(): string {
  return `tab_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Tab synchronization manager
 */
export class TabSyncManager {
  private channel: BroadcastChannel | null = null;
  private tabId: string;
  private options: SyncOptions;
  private isLeader = false;
  private lastActivityTime = Date.now();
  private heartbeatInterval: NodeJS.Timeout | null = null;

  constructor(options: SyncOptions) {
    this.options = options;
    this.tabId = generateTabId();

    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      this.initialize();
    }
  }

  /**
   * Initialize the broadcast channel
   */
  private initialize(): void {
    try {
      this.channel = new BroadcastChannel(this.options.channelName);
      this.channel.onmessage = this.handleMessage.bind(this);
      this.channel.onmessageerror = this.handleError.bind(this);

      // Start heartbeat for leader election
      this.startHeartbeat();

      // Announce presence
      this.broadcast('STATE_UPDATE', { action: 'TAB_OPENED' });

      // Cleanup on page unload
      if (typeof window !== 'undefined') {
        window.addEventListener('beforeunload', this.cleanup.bind(this));
        window.addEventListener('focus', this.handleFocus.bind(this));
        window.addEventListener('blur', this.handleBlur.bind(this));
      }
    } catch (error) {
      console.warn('[TabSync] BroadcastChannel not supported:', error);
    }
  }

  /**
   * Handle incoming messages from other tabs
   */
  private handleMessage(event: MessageEvent<SyncMessage>): void {
    const message = event.data;

    // Ignore own messages
    if (message.tabId === this.tabId) return;

    // Update activity time
    this.lastActivityTime = Date.now();

    switch (message.type) {
      case 'SESSION_EXPIRED':
        this.options.onSessionExpired?.();
        break;

      case 'LOGOUT':
        this.options.onLogout?.();
        break;

      case 'LOGIN':
        this.options.onLogin?.(message.payload);
        break;

      case 'STATE_UPDATE':
      case 'CART_UPDATE':
        this.options.onMessage?.(message);
        break;
    }
  }

  /**
   * Handle message errors
   */
  private handleError(event: MessageEvent): void {
    console.error('[TabSync] Message error:', event);
  }

  /**
   * Broadcast message to all tabs
   */
  broadcast<T>(type: MessageType, payload: T): void {
    if (!this.channel) return;

    const message: SyncMessage<T> = {
      type,
      payload,
      timestamp: Date.now(),
      tabId: this.tabId,
    };

    try {
      this.channel.postMessage(message);
    } catch (error) {
      console.error('[TabSync] Failed to broadcast:', error);
    }
  }

  /**
   * Notify all tabs about session expiration
   */
  notifySessionExpired(): void {
    this.broadcast('SESSION_EXPIRED', null);
  }

  /**
   * Notify all tabs about logout
   */
  notifyLogout(): void {
    this.broadcast('LOGOUT', null);
  }

  /**
   * Notify all tabs about login
   */
  notifyLogin(userData: unknown): void {
    this.broadcast('LOGIN', userData);
  }

  /**
   * Notify all tabs about cart update
   */
  notifyCartUpdate(cart: unknown): void {
    this.broadcast('CART_UPDATE', cart);
  }

  /**
   * Handle window focus
   */
  private handleFocus(): void {
    this.lastActivityTime = Date.now();
    // Could trigger session refresh here
  }

  /**
   * Handle window blur
   */
  private handleBlur(): void {
    // Could pause expensive operations here
  }

  /**
   * Start heartbeat for leader election and stale tab detection
   */
  private startHeartbeat(): void {
    // Heartbeat every 30 seconds
    this.heartbeatInterval = setInterval(() => {
      this.broadcast('STATE_UPDATE', {
        action: 'HEARTBEAT',
        lastActivity: this.lastActivityTime,
      });
    }, 30000);
  }

  /**
   * Cleanup on unmount or page unload
   */
  cleanup(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }

    if (this.channel) {
      this.broadcast('STATE_UPDATE', { action: 'TAB_CLOSED' });
      this.channel.close();
      this.channel = null;
    }
  }

  /**
   * Check if this tab is the leader
   */
  getIsLeader(): boolean {
    return this.isLeader;
  }

  /**
   * Get tab ID
   */
  getTabId(): string {
    return this.tabId;
  }
}

/**
 * Singleton instance for app-wide tab sync
 */
let appSyncManager: TabSyncManager | null = null;

/**
 * Get or create the app sync manager
 */
export function getAppSyncManager(options?: Partial<SyncOptions>): TabSyncManager {
  if (!appSyncManager && typeof window !== 'undefined') {
    appSyncManager = new TabSyncManager({
      channelName: 'ecommerce-app-sync',
      ...options,
    });
  }
  return appSyncManager!;
}

/**
 * React hook for tab synchronization
 */
export function useTabSync(options: SyncOptions) {
  if (typeof window === 'undefined') {
    return null;
  }

  // Use singleton for app-wide sync
  return getAppSyncManager(options);
}

/**
 * Storage event listener for cross-tab sync (fallback for older browsers)
 */
export function setupStorageListener(
  key: string,
  callback: (newValue: unknown) => void
): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const handler = (event: StorageEvent) => {
    if (event.key !== key || !event.newValue) return;

    try {
      const parsed = JSON.parse(event.newValue);
      callback(parsed);
    } catch {
      // Ignore parse errors
    }
  };

  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}
