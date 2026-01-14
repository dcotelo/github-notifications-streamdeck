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
    streamDeck.logger.info(`Action appeared for context: ${ev.action.id}`);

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
    streamDeck.logger.info(`Key pressed for context: ${ev.action.id}`);

    // Open GitHub notifications page
    await streamDeck.system.openUrl("https://github.com/notifications");
  }

  /**
   * Fetch notifications from GitHub API
   */
  private async fetchNotifications(token: string): Promise<number> {
    try {
      const response = await fetch("https://api.github.com/notifications", {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github.v3+json",
          "User-Agent": "StreamDeck-GitHub-Notifications"
        }
      });

      if (!response.ok) {
        if (response.status === 401) {
          streamDeck.logger.error("Invalid GitHub token");
          return -1;
        }
        streamDeck.logger.error(`GitHub API error: ${response.status} ${response.statusText}`);
        return -1;
      }

      const notifications = await response.json();
      return Array.isArray(notifications) ? notifications.length : 0;
    } catch (error) {
      streamDeck.logger.error(`Failed to fetch notifications: ${error}`);
      return -1;
    }
  }

  /**
   * Fetch notifications and update the Stream Deck display
   */
  private async fetchAndUpdateNotifications(
    action: KeyAction<Settings>,
    settings: Settings
  ): Promise<void> {
    const { token } = settings;

    if (!token) {
      await action.setTitle("?");
      await action.showAlert();
      streamDeck.logger.warn("No GitHub token configured");
      return;
    }

    const count = await this.fetchNotifications(token);
    this.notificationCounts.set(action.id, count);

    if (count === -1) {
      await action.setTitle("ERR");
      await action.showAlert();
    } else {
      const displayText = count > 99 ? "99+" : count.toString();
      await action.setTitle(displayText);

      // Show alert if count increased
      const previousCount = this.notificationCounts.get(action.id) || 0;
      if (count > previousCount && previousCount !== -1) {
        await action.showOk();
      }
    }
  }

  /**
   * Start polling for notifications
   */
  private startPolling(action: KeyAction<Settings>, settings: Settings): void {
    const refreshInterval = (settings.refreshInterval || 60) * 1000;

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
