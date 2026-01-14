import streamDeck from "@elgato/streamdeck";

// Import actions
import "./actions/github-notifications";

// Connect to the Stream Deck
streamDeck.connect();

// Log connection
streamDeck.logger.info("GitHub Notifications plugin connected to Stream Deck");
