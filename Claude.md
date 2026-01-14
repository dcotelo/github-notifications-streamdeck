# Claude.md - GitHub Notifications Stream Deck Plugin

## Overview

This document describes the implementation of a Stream Deck plugin that displays GitHub notification counts in real-time. The plugin was built using the official Elgato Stream Deck SDK and TypeScript.

## Implementation Summary

### What Was Built

A fully functional Stream Deck plugin that:
- Displays the count of unread GitHub notifications on a Stream Deck button
- Polls the GitHub API at configurable intervals (10-3600 seconds)
- Provides a property inspector UI for user configuration
- Opens GitHub notifications in the browser when clicked
- Shows visual feedback for state changes

### Architecture

The plugin follows the standard Stream Deck plugin architecture:

```
Frontend (Property Inspector) ↔ WebSocket ↔ Backend (Node.js Plugin)
                                               ↓
                                         GitHub API
```

## Key Design Decisions

### 1. Using SingletonAction Pattern

**Decision**: Extend `SingletonAction<Settings>` instead of implementing individual action handlers.

**Rationale**:
- Simplifies state management across multiple instances
- Automatically handles action lifecycle events
- Provides consistent behavior across all button instances

**Implementation**: `src/actions/github-notifications.ts:22-23`

### 2. Action Context Management

**Decision**: Store `KeyAction` contexts in a Map to enable updates during polling intervals.

**Rationale**:
- Polling callbacks need access to action contexts to call `setTitle()` and other methods
- Settings might change during runtime, requiring fresh context access
- Proper cleanup when actions are removed from the Stream Deck

**Implementation**: `src/actions/github-notifications.ts:25-26`

```typescript
private actionContexts: Map<string, KeyAction<Settings>> = new Map();
```

### 3. Polling Strategy

**Decision**: Use `setInterval` with per-action polling rather than a global polling mechanism.

**Rationale**:
- Each action instance can have different refresh intervals
- Users might have multiple buttons with different GitHub accounts/tokens
- Easier to manage cleanup when actions disappear

**Implementation**: `src/actions/github-notifications.ts:136-149`

**Trade-offs**:
- More timer resources if many instances exist
- Could be optimized with a shared polling system for identical tokens
- Current approach prioritizes simplicity and correctness

### 4. Error Handling and Display States

**Decision**: Use distinct visual states for different error conditions:
- `"?"` - No token configured
- `"ERR"` - API error (auth failure, network issue, etc.)
- `"0"` to `"99+"` - Valid notification counts

**Rationale**:
- Immediate visual feedback helps users identify configuration issues
- Distinguished from zero notifications (legitimate state)
- Prevents silent failures

**Implementation**: `src/actions/github-notifications.ts:108-130`

### 5. GitHub API Integration

**Decision**: Use the native `fetch` API with Bearer token authentication.

**Rationale**:
- No external dependencies needed (Octokit would add significant bundle size)
- Simple endpoint - only need GET /notifications
- Stream Deck SDK provides Node.js environment with fetch support

**API Details**:
- Endpoint: `https://api.github.com/notifications`
- Authentication: `Bearer ${token}` (Personal Access Token)
- Required scope: `notifications`
- Rate limit: 5000 requests/hour for authenticated users

**Implementation**: `src/actions/github-notifications.ts:72-97`

### 6. Type Safety with TypeScript

**Decision**: Use strict TypeScript configuration with proper SDK types.

**Key learnings**:
- `WillAppearEvent.action` is typed as `DialAction | KeyAction` union
- Need to cast to `KeyAction` since manifest specifies `"Controllers": ["Keypad"]`
- Property name collision: can't use `actions` (conflicts with base class property)

**Implementation**: `tsconfig.json:2-13`

## Technical Challenges Solved

### Challenge 1: SDK Method Resolution

**Problem**: Initial implementation used `streamDeck.actions.setTitle(actionId, title)` which doesn't exist in the SDK.

**Solution**: SDK requires calling methods directly on action contexts: `action.setTitle(title)`.

**Learning**: The `@elgato/streamdeck` SDK follows an object-oriented pattern where actions are first-class objects with their own methods, not a global service with action IDs.

### Challenge 2: Property Name Collision

**Problem**: Named property `actions` which conflicted with base class `SingletonAction.actions`.

**Solution**: Renamed to `actionContexts` to avoid collision.

**Code**: `src/actions/github-notifications.ts:25-26`

### Challenge 3: Type Narrowing for KeyAction

**Problem**: TypeScript error when accessing `KeyAction`-specific methods like `setTitle()` on union type `DialAction | KeyAction`.

**Solution**: Cast to `KeyAction<Settings>` since manifest restricts to Keypad controller.

```typescript
const keyAction = ev.action as KeyAction<Settings>;
```

**Code**: `src/actions/github-notifications.ts:34-35`

## File Structure

### Plugin Package (`com.github.notifications.sdPlugin/`)

- **`manifest.json`**: Plugin metadata, action definitions, and required SDK version
  - Defines UUID: `com.github.notifications`
  - Action UUID: `com.github.notifications.count`
  - Node.js version: 20+
  - Stream Deck version: 6.6+

- **`ui/property-inspector.html`**: Settings UI for token and refresh interval
  - Custom styled input fields matching Stream Deck dark theme
  - WebSocket communication with plugin backend
  - Real-time settings synchronization

- **`imgs/`**: SVG icons for plugin, action, and category
  - GitHub logo-inspired design with notification indicator
  - Multiple sizes for different contexts

### Source Code (`src/`)

- **`plugin.ts`**: Entry point, connects to Stream Deck
  - Imports action definitions
  - Establishes WebSocket connection
  - Sets up logging

- **`actions/github-notifications.ts`**: Main action implementation
  - Lifecycle event handlers (willAppear, willDisappear, didReceiveSettings)
  - GitHub API integration
  - Polling mechanism
  - State management

### Build Configuration

- **`tsconfig.json`**: TypeScript compiler options
  - Target: ES2022
  - Module: ES2022
  - Strict mode enabled
  - Source maps for development

- **`rollup.config.mjs`**: Bundler configuration
  - Input: `src/plugin.ts`
  - Output: `com.github.notifications.sdPlugin/bin/plugin.js`
  - Plugins: TypeScript, node-resolve, commonjs, terser (production)
  - Watch mode support for development

## State Management

The plugin maintains three maps for state:

1. **`intervals: Map<string, NodeJS.Timeout>`**
   - Stores polling timers for each action instance
   - Cleaned up when actions disappear

2. **`notificationCounts: Map<string, number>`**
   - Tracks previous notification counts
   - Used to detect increases and show visual feedback
   - `-1` indicates error state

3. **`actionContexts: Map<string, KeyAction<Settings>>`**
   - Stores action contexts for async operations
   - Required because polling callbacks need action references
   - Updated when settings change

## User Experience Considerations

### Progressive Disclosure
- Simple initial setup: just drag and configure token
- Advanced option: refresh interval with sensible default (60s)

### Visual Feedback
- Shows `"?"` immediately if no token configured
- Displays `"ERR"` for API errors with `showAlert()` visual effect
- Shows `showOk()` success indicator when count increases
- Count updates smoothly without flickering

### Performance
- Configurable polling prevents unnecessary API calls
- Minimum 10-second interval protects against rate limiting
- Maximum 3600 seconds (1 hour) for users who check infrequently
- Timers properly cleaned up when actions removed

### Security
- Token stored in Stream Deck's secure settings
- Password input type hides token in UI
- Token never logged or exposed
- Settings persist across Stream Deck restarts

## Testing Recommendations

For future contributors, test these scenarios:

1. **Initial Setup**
   - Add action without token → should show `"?"`
   - Add token → should show notification count

2. **Error Handling**
   - Invalid token → should show `"ERR"`
   - Network failure → should show `"ERR"`
   - API rate limit → should show `"ERR"`

3. **Refresh Behavior**
   - Change refresh interval → polling should restart
   - Remove action → polling should stop
   - Multiple actions → each should poll independently

4. **Edge Cases**
   - 0 notifications → should show `"0"`
   - 99 notifications → should show `"99"`
   - 100+ notifications → should show `"99+"`
   - Rapid count changes → should not show success repeatedly

## Future Enhancements

Potential improvements for future versions:

1. **Notification Filtering**
   - Filter by repository, type, or reason
   - Show counts for specific organizations

2. **Multi-Account Support**
   - Multiple tokens for different GitHub accounts
   - Per-account notification counts

3. **Rich Notifications**
   - Show most recent notification details
   - Display notification type with icons

4. **Batch Actions**
   - Mark all as read from Stream Deck
   - Archive notifications

5. **Performance Optimizations**
   - Shared polling for identical tokens
   - Incremental ETag-based updates
   - WebSocket connection to GitHub for real-time updates

## Dependencies

### Runtime Dependencies
- `@elgato/streamdeck` (^1.2.2): Official SDK for Stream Deck plugin development

### Development Dependencies
- `typescript` (^5.7.3): Type-safe JavaScript
- `rollup` (^4.30.1): Module bundler
- `@rollup/plugin-typescript` (^12.1.2): TypeScript support for Rollup
- `@rollup/plugin-node-resolve` (^15.3.0): Node module resolution
- `@rollup/plugin-commonjs` (^28.0.2): CommonJS module support
- `@rollup/plugin-terser` (^0.4.4): Minification for production builds

## Build Process

1. **TypeScript Compilation**: `src/**/*.ts` → JavaScript
2. **Module Resolution**: Resolve `@elgato/streamdeck` imports
3. **Bundling**: Combine all modules into single file
4. **Minification**: Compress for production (when not watching)
5. **Output**: `com.github.notifications.sdPlugin/bin/plugin.js`

**Development**: `npm run watch` enables hot reload
**Production**: `npm run build` creates optimized bundle

## Conclusion

This plugin demonstrates a complete Stream Deck plugin implementation following modern best practices:
- Type-safe TypeScript with strict mode
- Proper SDK usage with lifecycle management
- Clean separation of concerns
- User-friendly error handling
- Secure credential management
- Efficient polling strategy

The codebase serves as a reference implementation for future Stream Deck plugins integrating with external APIs.
