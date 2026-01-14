# GitHub Notifications Stream Deck Plugin

A Stream Deck plugin that displays the count of your unread GitHub notifications directly on your Stream Deck.

## Features

- 🔔 Real-time notification count display
- 🔄 Configurable refresh interval (10-3600 seconds)
- 🔐 Secure GitHub token storage
- 🎯 Click to open GitHub notifications page
- ✨ Visual feedback when notifications change

## Installation

### From Source

1. Clone this repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Build the plugin:
   ```bash
   npm run build
   ```
4. Install the plugin in Stream Deck:
   - Double-click the `com.github.notifications.sdPlugin` folder, or
   - Copy `com.github.notifications.sdPlugin` to:
     - **macOS**: `~/Library/Application Support/com.elgato.StreamDeck/Plugins/`
     - **Windows**: `%APPDATA%\Elgato\StreamDeck\Plugins\`

## Setup

1. Drag the "GitHub Notifications Count" action to a Stream Deck button
2. Create a GitHub Personal Access Token:
   - Go to https://github.com/settings/tokens
   - Click "Generate new token" → "Generate new token (classic)"
   - Give it a name (e.g., "Stream Deck Notifications")
   - Select the `notifications` scope
   - Click "Generate token"
   - Copy the token (starts with `ghp_`)
3. Configure the plugin:
   - Click on the button in Stream Deck
   - Paste your GitHub token in the settings panel
   - Set your preferred refresh interval (default: 60 seconds)

## Usage

- The button displays the current count of unread notifications
- Numbers greater than 99 are displayed as "99+"
- Click the button to open GitHub notifications in your browser
- The plugin automatically refreshes based on your configured interval

## Development

### Prerequisites

- Node.js 20 or higher
- Stream Deck 6.6 or higher
- npm or yarn

### Build Commands

```bash
# Install dependencies
npm install

# Build once
npm run build

# Watch mode (auto-rebuild on changes)
npm run watch
```

### Project Structure

```
github-notifications-streamdeck/
├── com.github.notifications.sdPlugin/  # Plugin package
│   ├── bin/                            # Compiled JavaScript
│   ├── imgs/                           # Icons and images
│   ├── ui/                            # Property inspector HTML
│   └── manifest.json                  # Plugin manifest
├── src/                               # TypeScript source
│   ├── actions/                       # Action implementations
│   │   └── github-notifications.ts   # Main action logic
│   └── plugin.ts                     # Plugin entry point
├── package.json                      # Dependencies
├── tsconfig.json                     # TypeScript config
└── rollup.config.mjs                # Build config
```

## API

The plugin uses the GitHub REST API to fetch notifications:
- Endpoint: `GET https://api.github.com/notifications`
- Required scope: `notifications`
- Rate limit: 5000 requests/hour for authenticated requests

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
