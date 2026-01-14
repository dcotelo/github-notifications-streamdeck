import streamDeck, {
  action,
  KeyAction,
  KeyDownEvent,
  SingletonAction,
  WillAppearEvent,
  WillDisappearEvent,
  DidReceiveSettingsEvent
} from "@elgato/streamdeck";

/**
 * Settings for the GitHub Notifications action
 */
type Settings = {
  token?: string;
  refreshInterval?: number;
};

/**
 * GitHub Notifications action that displays the count of unread notifications
 */
@action({ UUID: "com.github.notifications.count" })
export class GitHubNotificationsAction extends SingletonAction<Settings> {
  private intervals: Map<string, NodeJS.Timeout> = new Map();
  private notificationCounts: Map<string, number> = new Map();
  private actionContexts: Map<string, KeyAction<Settings>> = new Map();

  /**
   * Called when the action appears on the Stream Deck
   */
  override async onWillAppear(ev: WillAppearEvent<Settings>): Promise<void> {
    streamDeck.logger.info(`=== Action appeared for context: ${ev.action.id} ===`);
    streamDeck.logger.info(`Token present: ${!!ev.payload.settings.token}, refreshInterval: ${ev.payload.settings.refreshInterval}`);

    // Store action context (cast to KeyAction since we only support Keypad)
    const keyAction = ev.action as KeyAction<Settings>;
    this.actionContexts.set(keyAction.id, keyAction);

    // Initial fetch
    await this.fetchAndUpdateNotifications(keyAction, ev.payload.settings);

    // Start polling
    this.startPolling(keyAction, ev.payload.settings);
  }

  /**
   * Called when the action disappears from the Stream Deck
   */
  override async onWillDisappear(ev: WillDisappearEvent<Settings>): Promise<void> {
    streamDeck.logger.info(`Action disappeared for context: ${ev.action.id}`);
    this.stopPolling(ev.action.id);
    this.actionContexts.delete(ev.action.id);
  }

  /**
   * Called when settings are updated
   */
  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<Settings>): Promise<void> {
    streamDeck.logger.info(`Settings updated for context: ${ev.action.id}`);

    // Store updated action context (cast to KeyAction since we only support Keypad)
    const keyAction = ev.action as KeyAction<Settings>;
    this.actionContexts.set(keyAction.id, keyAction);

    // Restart polling with new settings
    this.stopPolling(keyAction.id);
    await this.fetchAndUpdateNotifications(keyAction, ev.payload.settings);
    this.startPolling(keyAction, ev.payload.settings);
  }

  /**
   * Called when the key is pressed
   */
  override async onKeyDown(ev: KeyDownEvent<Settings>): Promise<void> {
    streamDeck.logger.info(`=== Key pressed for context: ${ev.action.id} ===`);

    // Open GitHub notifications page with unread filter
    try {
      await streamDeck.system.openUrl("https://github.com/notifications?query=is%3Aunread");
      streamDeck.logger.info("Opened GitHub notifications URL");
    } catch (error) {
      streamDeck.logger.error(`Failed to open URL: ${error}`);
    }
  }

  /**
   * Fetch notifications from GitHub API
   */
  private async fetchNotifications(token: string): Promise<number> {
    try {
      const response = await fetch("https://api.github.com/notifications?per_page=100", {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github.v3+json",
          "User-Agent": "StreamDeck-GitHub-Notifications"
        }
      });

      streamDeck.logger.info(`GitHub API response: ${response.status} ${response.statusText}`);

      // Check for pagination (Link header indicates more pages)
      const linkHeader = response.headers.get('Link');
      if (linkHeader) {
        streamDeck.logger.info(`Pagination detected: ${linkHeader}`);
      }

      if (!response.ok) {
        if (response.status === 401) {
          streamDeck.logger.error("Invalid GitHub token");
          return -1;
        }
        if (response.status === 403) {
          streamDeck.logger.error("Token lacks notifications scope or rate limited");
          return -1;
        }
        streamDeck.logger.error(`GitHub API error: ${response.status} ${response.statusText}`);
        return -1;
      }

      const responseText = await response.text();
      streamDeck.logger.info(`Raw response: ${responseText.substring(0, 500)}`);

      // Check token scopes from response headers
      const scopes = response.headers.get('X-OAuth-Scopes');
      streamDeck.logger.info(`Token scopes: ${scopes}`);

      let notifications;
      try {
        notifications = JSON.parse(responseText);
      } catch {
        streamDeck.logger.error('Failed to parse response as JSON');
        return -1;
      }

      streamDeck.logger.info(`Notifications received: ${Array.isArray(notifications) ? notifications.length : 'not an array'}`);

      if (Array.isArray(notifications) && notifications.length > 0) {
        streamDeck.logger.info(`First notification: ${notifications[0]?.subject?.title || 'unknown'}`);
      }

      return Array.isArray(notifications) ? notifications.length : 0;
    } catch (error) {
      streamDeck.logger.error(`Failed to fetch notifications: ${error}`);
      return -1;
    }
  }

  /**
   * Generate SVG image with notification badge
   */
  private generateBadgeImage(count: number | string): string {
    const badgeText = typeof count === 'number' && count > 99 ? '99+' : String(count);
    const badgeColor = count === 0 ? '#6e7681' : '#f85149'; // Gray for 0, red for others
    const fontSize = badgeText.length > 2 ? 20 : 24;

    return `data:image/svg+xml;base64,${Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<svg width="144" height="144" viewBox="0 0 144 144" xmlns="http://www.w3.org/2000/svg">
  <rect width="144" height="144" fill="#24292e" rx="8"/>
  <g transform="translate(22, 32)">
    <!-- GitHub logo -->
    <path d="M40 8 C18 8 0 26 0 48 C0 66 11 81 27 87 C29 87 30 86 30 85 L30 78 C19 80 16 72 16 72 C14 67 12 66 12 66 C8 63 12 63 12 63 C16 64 18 67 18 67 C22 73 28 71 30 70 C30 67 32 65 33 64 C24 63 15 59 15 48 C15 43 17 39 19 36 C19 35 17 30 20 24 C20 24 23 23 30 28 C33 27 37 26 41 26 C45 26 49 27 52 28 C59 23 62 24 62 24 C65 30 63 35 63 36 C66 39 67 43 67 48 C67 59 58 63 49 64 C51 66 53 70 53 75 L53 85 C53 86 54 87 56 87 C72 81 83 66 83 48 C83 26 65 8 40 8 Z" fill="#ffffff"/>
  </g>
  <!-- Notification badge -->
  <circle cx="112" cy="32" r="24" fill="${badgeColor}"/>
  <text x="112" y="40" font-family="Arial, sans-serif" font-size="${fontSize}" font-weight="bold" fill="#ffffff" text-anchor="middle">${badgeText}</text>
</svg>`).toString('base64')}`;
  }

  /**
   * Fetch notifications and update the Stream Deck display
   */
  private async fetchAndUpdateNotifications(
    action: KeyAction<Settings>,
    settings: Settings
  ): Promise<void> {
    const { token } = settings;
    streamDeck.logger.info(`Fetching notifications, token present: ${!!token}`);

    if (!token) {
      await action.setImage(this.generateBadgeImage('?'));
      await action.setTitle('');
      await action.showAlert();
      streamDeck.logger.warn("No GitHub token configured");
      return;
    }

    const count = await this.fetchNotifications(token);
    streamDeck.logger.info(`Notification count: ${count}`);

    const previousCount = this.notificationCounts.get(action.id) ?? -1;
    this.notificationCounts.set(action.id, count);

    if (count === -1) {
      await action.setImage(this.generateBadgeImage('!'));
      await action.setTitle('');
      await action.showAlert();
    } else {
      await action.setImage(this.generateBadgeImage(count));
      await action.setTitle('');

      // Show OK indicator if count increased
      if (count > previousCount && previousCount >= 0) {
        await action.showOk();
      }
    }
  }

  /**
   * Start polling for notifications
   */
  private startPolling(action: KeyAction<Settings>, settings: Settings): void {
    // Parse refreshInterval as it may come as string from property inspector
    const intervalSeconds = parseInt(String(settings.refreshInterval)) || 60;
    const refreshInterval = Math.max(10, Math.min(3600, intervalSeconds)) * 1000;
    streamDeck.logger.info(`Polling interval: ${refreshInterval}ms`);

    const interval = setInterval(async () => {
      const currentAction = this.actionContexts.get(action.id);
      if (currentAction) {
        const currentSettings = await currentAction.getSettings();
        await this.fetchAndUpdateNotifications(currentAction, currentSettings);
      }
    }, refreshInterval);

    this.intervals.set(action.id, interval);
    streamDeck.logger.info(`Started polling for context ${action.id} with interval ${refreshInterval}ms`);
  }

  /**
   * Stop polling for notifications
   */
  private stopPolling(actionId: string): void {
    const interval = this.intervals.get(actionId);
    if (interval) {
      clearInterval(interval);
      this.intervals.delete(actionId);
      streamDeck.logger.info(`Stopped polling for context ${actionId}`);
    }
  }
}
