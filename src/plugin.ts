import streamDeck from "@elgato/streamdeck";

// Import and register actions
import { GitHubNotificationsAction } from "./actions/github-notifications";

// Register the action
streamDeck.actions.registerAction(new GitHubNotificationsAction());

// Connect to the Stream Deck
streamDeck.connect();

// Log connection
streamDeck.logger.info("GitHub Notifications plugin connected to Stream Deck");
