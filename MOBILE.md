# Orbit Meeting — Mobile App

> Architectural guide covering the mobile experience: Android (Capacitor), iOS (PWA), and responsive web (≤768px viewport).

---

## Table of Contents

1. [Mobile Platforms](#1-mobile-platforms)
2. [Responsive Breakpoints](#2-responsive-breakpoints)
3. [Mobile UI Architecture](#3-mobile-ui-architecture)
4. [User Flow: Mobile Landing → Meeting](#4-user-flow-mobile-landing--meeting)
5. [The Mobile Meeting Room](#5-the-mobile-meeting-room)
6. [Mobile-Specific Features](#6-mobile-specific-features)
7. [Platform Differences](#7-platform-differences)
8. [Safe Area & Notch Handling](#8-safe-area--notch-handling)
9. [Known Limitations](#9-known-limitations)
10. [Build & Distribution](#10-build--distribution)

---

## 1. Mobile Platforms

| Platform | Delivery Method | Build |
|---|---|---|
| **Android** | Capacitor native app (`android/`) | Gradle APK/AAB, signed-release workflow |
| **iOS** | Progressive Web App (PWA) | Safari `Add to Home Screen` |
| **Mobile Web** | Responsive browser (`≤768px`) | Same Next.js build |

### 1.1 Android (Capacitor)

- **App ID**: `ai.eburon.orbit.meeting`
- **Web directory**: `out` (static export)
- **Server mode**: Points to `https://orbit.eburon.ai` in production; `CAP_SERVER_URL=http://localhost:3000` for local dev
- **Cleartext**: Allowed only when pointing to localhost
- **Allowed navigation**: `*.livekit.cloud`, `*.googleapis.com`, `*.supabase.co`
- **JDK requirement**: JDK 21 for building
- **Splash Screen**: Auto-hides, background `#0a0a0f`

### 1.2 iOS (PWA)

- **PWA manifest**: `display: standalone`, `display_override: [window-controls-overlay, standalone, minimal-ui, browser]`
- **Status bar**: `black-translucent` — content renders behind the status bar
- **Apple meta tags**: `apple-mobile-web-app-capable: yes`, `apple-mobile-web-app-status-bar-style: black-translucent`
- **Viewport**: `width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover`
- **iOS scheme**: `orbit` (universal links: `applinks:orbit.eburon.ai`)
- **Scope**: `/`

### 1.3 Detection

```typescript
// src/lib/permissions.ts
isIOS()     → checks userAgent or MacIntel + touch (iPadOS 13+)
isAndroid() → checks userAgent for "Android"
isMobile()  → isIOS() || isAndroid()
isPWA()     → matchMedia("(display-mode: standalone)") || navigator.standalone
```

---

## 2. Responsive Breakpoints

The CSS uses progressive enhancement across 11 breakpoints. The mobile meeting room activates at **768px** and below.

| Breakpoint | Impact |
|---|---|
| **1100px** | Sidebar panels narrower (34vw), ctrl buttons compact |
| **900px** | Entry grid 1-column, translation status text hidden |
| **820px** | Settings topbar restructured |
| **768px** | **PRIMARY MOBILE BREAKPOINT** — room transforms completely (see below) |
| **640px** | Auth/settings pages full-bleed, toggles stack |
| **600px** | Share bar goes 2-column |
| **540px** | Time picker single column |
| **520px** | Cards compact, buttons full-width |
| **430px** | Small phone: truncated text, smaller labels |
| **360px** | Tiny phone: minimal UI, hidden brand text |
| **Landscape ≤520px** | Compact topbar/control bar, labels hidden |

### What happens at 768px

The `<div className="room-shell">` becomes `position: fixed; inset: 0` — a full-screen takeover with no browser chrome visible. CSS custom properties adjust:
```css
--header-height: 52px;
--control-height: 74px;
```

---

## 3. Mobile UI Architecture

### 3.1 Layout (≤768px)

```
┌──────────────────────────────────────┐
│  Orbit-topbar-mobile                 │  ← 52px, safe-area padded
│  [🔇]     [🛡 Orbit ▾]      [Leave] │
├──────────────────────────────────────┤
│                                      │
│  GalleryView (stage)                 │  ← flex: 1, fills remaining space
│  ┌──────┐ ┌──────┐                  │
│  │Local │ │Remote│                  │     On 768px: full-bleed
│  │Tile  │ │Tile  │                  │     tiles (no border-radius)
│  └──────┘ └──────┘                  │
│                                      │
├──────────────────────────────────────┤
│  ControlBar (mobile)                 │  ← 74px + safe-area-bottom
│  [Mic] [Cam] [Share] [People] [More] │  ← 5 visible buttons max
└──────────────────────────────────────┘

Overlays (when active):
┌──────────────────────────────────────┐
│  Bottom Sheet (sidebar)              │
│  ┌────────────────────────────────┐  │  ← max-height: 78dvh
│  │ Drag handle (───)              │  │  ← 36×4px pill indicator
│  │ Panel content (chat/people/...)│  │  ← backdrop-filter blur(20px)
│  └────────────────────────────────┘  │  ← border-radius: 16px 16px 0 0
└──────────────────────────────────────┘

┌──────────────────────────────────────┐
│  More Menu (bottom sheet)            │
│  ┌────────────────────────────────┐  │
│  │ Header: "More Options"    [✕] │  │
│  │ Chat │ Translate │ Captions   │  │  ← 2-column grid (≤430px: 1-col)
│  │ Record │ Breakout │ Speaker   │  │
│  │ Invite │ Settings │ History   │  │
│  └────────────────────────────────┘  │
└──────────────────────────────────────┘
```

### 3.2 The `data-mobile` Attribute System

Every `CtrlButton` in the ControlBar carries a `data-mobile` attribute that CSS uses to show/hide elements:

| Attribute | Buttons | Shown on |
|---|---|---|
| `data-mobile="primary"` | Mic, Camera | Desktop + Mobile |
| `data-mobile="primary-people"` | People (alias) | **Mobile only** |
| `data-mobile="primary-share"` | Share Screen | Desktop + Mobile (green highlight on mobile) |
| `data-mobile="more"` | More (⋯ button) | **Mobile only** |
| `data-mobile="overflow"` | Chat, Translate, Captions, Record, Breakout, React, Invite, Settings, History | Desktop only; hidden on mobile (goes into More menu) |

### 3.3 The More Menu

On mobile, overflow buttons are moved into a **bottom sheet** ("More Options") that slides up from the bottom:

1. User taps More (⋯) in the ControlBar
2. A full-screen semi-transparent overlay appears
3. A panel slides up with `slideUp` animation
4. Content is a grid of 10 option buttons (2 columns on phone, 1 column on very small screens)
5. Each button has an icon + label
6. Tapping any option closes the menu and triggers the action
7. Tapping the overlay or the X button dismisses the menu

---

## 4. User Flow: Mobile Landing → Meeting

### Landing Page

Same create/join/schedule flow as desktop. The three action buttons stack vertically on mobile (≤640px). The schedule panel slides inline (no modal).

### Pre-Flight Page

Camera preview works the same. Two mobile-specific additions:
1. **Camera flip button** — Appears when `mobileDevice && cameras.length > 1`. Toggles between front/back camera using device label matching ("front" / "back").
2. **Scrollable form** — The page is vertically scrollable to fit all controls on smaller screens.

### Joining the Meeting

Same sessionStorage flow. The `userScalable: false` viewport meta prevents accidental pinch-zoom during the meeting.

---

## 5. The Mobile Meeting Room

### 5.1 Top Bar (Mobile)

Three elements arranged horizontally with space-between:

- **Left**: Speaker toggle button (mute/unmute speaker output)
- **Center**: Orbit brand badge — `🛡 Orbit` with a chevron. Tapping opens the Translation sidebar panel.
- **Right**: Red "Leave" pill button. Disconnects and navigates back.

The mobile topbar replaces the desktop two-line header entirely. Safe area padding: `padding-top: max(env(safe-area-inset-top), 8px)`.

### 5.2 Video Stage

- **Gallery View**: 1 column for 1-2 participants, 2 columns for 3+ participants. Tiles have reduced padding/gap (6px). No border-radius on tiles (full-bleed aesthetic).
- **Self-view (PiP)**: When not in gallery mode (if using ActiveSpeaker layout), `SelfView.tsx` renders as a PiP overlay: 100px wide, bottom-right corner (10px offset), 8px border-radius.
- **Screen share**: Full-stage, other participants shown as small PiP overlay tiles.

### 5.3 Control Bar (Mobile)

```
[Mic] [Cam] [Share] [People] [More]
```

- `display: flex; justify-content: space-around`
- Background: `rgba(8, 8, 8, 0.94)` — near-black for OLED screens
- Padding-bottom: `max(env(safe-area-inset-bottom), 8px)` — clears the home indicator
- Min-height: `56px` per button, `74px` total including safe area
- Icon-only: Labels hidden on mobile (`.ctrl-label` gets `display: none` at 768px)
- Icons: 22px, `stroke-width: 1.3`
- All three column wrappers become `display: contents` so buttons render at the same flex level
- Share screen button highlighted green

### 5.4 Bottom Sheet Sidebars

Every sidebar panel (Chat, People, Captions, Translation, Breakout) becomes a **bottom sheet** on mobile:

```css
.sidebar-panel {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  top: auto;
  width: 100vw;
  max-height: min(78dvh, 620px);
  border-radius: 16px 16px 0 0;
  backdrop-filter: blur(20px) saturate(180%);
  animation: mobile-sheet-in 0.35s cubic-bezier(0.2, 0.7, 0.2, 1);
}

/* Drag handle indicator */
.sidebar-panel::before {
  content: '';
  display: block;
  width: 36px;
  height: 4px;
  border-radius: 2px;
  background: rgba(255,255,255,0.2);
  margin: 8px auto 0;
}

@keyframes mobile-sheet-in {
  from { opacity: 0; transform: translateY(20px); }
  to   { opacity: 1; transform: translateY(0); }
}
```

Each panel has:
- A drag handle pill at the top
- A close button or header
- Content specific to the panel type
- Scrollable content area (max-height capped)

### 5.5 Invite Dialog

Same dialog as desktop but styled for mobile:
- Overlay padding uses safe area insets
- Dialog gets rounded corners and border
- Share buttons go to 2-column grid at ≥600px, 1 column below
- Min-height 44px for touch targets (accessibility)

---

## 6. Mobile-Specific Features

### 6.1 Touch Accessibility

- All interactive elements get `min-height: 44px` on coarse pointer devices (@media (pointer: coarse))
- No hover-dependent interactions — all controls respond to tap

### 6.2 Reduced Motion

If the user has `prefers-reduced-motion: reduce` enabled, all animations and transitions are disabled. The `tile-enter`, `speak-pulse`, `mobile-sheet-in`, and `modal-in` keyframes are zeroed out.

### 6.3 PWA Standalone Mode

When installed as a PWA (`display-mode: standalone`):
- Shell uses `100dvh` instead of `100vh` (accounts for browser chrome in non-standalone mode)
- Topbars add `padding-top: env(safe-area-inset-top)` for notch clearance
- No browser address bar or navigation chrome
- iOS: black-translucent status bar with app title

### 6.4 Camera Selection

Mobile users get a "Flip camera" button in the preflight page. It toggles between front and rear cameras by matching device labels containing "front" or "back". Falls back to cycling through all available cameras.

### 6.5 Screen Share on Mobile

iOS: **Unsupported**. The permissions module returns `"unsupported"` for screen-capture on iOS. The share dialog shows: *"Screen sharing requires a desktop browser (Chrome, Edge, or Firefox)."*

Android: Supported via the Capacitor native screen-share bridge. The screen share modal shows a startup state and waits for the first captured frame before publishing. An Android-specific bridge (`getNativeScreenShareBridge()`) handles the native API.

### 6.6 File Save

Mobile falls back from `showSaveFilePicker()` (desktop only) to the `<a>` download method. Files download directly to the device's Downloads folder.

---

## 7. Platform Differences

| Feature | Desktop Web | Android (Capacitor) | iOS (PWA) |
|---|---|---|---|
| **Screen share** | ✅ `getDisplayMedia()` | ✅ Native bridge | ❌ Unsupported |
| **File save** | ✅ `showSaveFilePicker()` | ⚠️ `<a>` download | ⚠️ `<a>` download |
| **Recording save** | ✅ Native dialog (Electron: IPC) | ⚠️ `<a>` download | ⚠️ `<a>` download |
| **Background effects** | ✅ MediaPipe (GPU/WASM) | ✅ MediaPipe (GPU) | ✅ MediaPipe (GPU) |
| **Push notifications** | ❌ | ✅ (Capacitor plugins) | ⚠️ PWA limited |
| **Offline support** | ❌ | ❌ | ❌ |
| **Hardware back button** | N/A | ✅ (Android) | ❌ |
| **Notch/safe area** | N/A | ✅ `env(safe-area-*)` | ✅ `env(safe-area-*)` |
| **Install prompt** | N/A | Play Store | Safari "Add to Home Screen" |

### 7.1 Electron Desktop (not mobile, but for comparison)

When packaged as an Electron desktop app:
- Screen share uses `desktopCapturer.getSources()` instead of `getDisplayMedia()`
- File dialogs go through the `dialog:saveFile` IPC bridge
- First-launch checks if Ollama is installed (offers auto-install via brew/curl)

---

## 8. Safe Area & Notch Handling

All mobile views use `env(safe-area-inset-*)` CSS environment variables:

| Element | Safe Area Usage |
|---|---|
| Mobile topbar | `padding-top: max(env(safe-area-inset-top), 8px)` |
| Control bar | `padding-bottom: max(env(safe-area-inset-bottom), 8px)` |
| More menu | `padding-bottom: env(safe-area-inset-bottom)` |
| Share dialog overlay | `padding: max(12px, env(safe-area-inset-top)) ...` |
| Gallery grid | Accounted for via parent padding |
| PWA mode | Shell uses `100dvh` instead of `100vh` |

The viewport meta uses `viewport-fit=cover` which allows content to render behind the status bar on iOS — the safe area insets then push interactive elements into the visible area.

---

## 9. Known Limitations

1. **No push notifications** — The PWA and Capacitor apps do not implement push notifications for incoming calls or meeting reminders.
2. **No offline support** — All features require a network connection (LiveKit, Supabase, Gemini API).
3. **iOS screen share** — Not supported due to WebRTC restrictions. iOS users must use a desktop browser to share their screen.
4. **Background audio** — iOS PWA may pause audio when the app is backgrounded. The `livekit-client` attempts to keep the connection alive, but audio playback may be interrupted.
5. **No native contact picker** — Invite flow requires manual email entry or link sharing via the OS share sheet.
6. **Battery impact** — MediaPipe background segmentation runs continuously at ~15fps, which can impact battery life on mobile devices.
7. **No landscape optimization** — The meeting room is optimized for portrait. A landscape media query exists (max-height: 520px) but only affects topbar and control bar height.

---

## 10. Build & Distribution

### 10.1 Android Build

```bash
# Prerequisites: JDK 21
export JAVA_HOME=/path/to/jdk-21

# Build steps (CI: .github/workflows/signed-release.yml)
pnpm build             # Standalone Next.js build
npx cap sync android   # Sync Capacitor with web build
cd android && ./gradlew assembleRelease   # Generate APK
```

Requires a keystore file for signed releases. The `.github/workflows/signed-release.yml` workflow handles signing for all platforms (macOS, Windows, Linux, Android).

### 10.2 iOS PWA

No build step required — the PWA is served from the same Next.js deployment. Users install it via Safari's "Share" → "Add to Home Screen". The manifest includes maskable icons and display mode overrides.

### 10.3 Responsive Web

The same Next.js deployment automatically serves the mobile-responsive version at viewports ≤768px. No separate build or deployment needed.

---

## Mobile-Specific Design Decisions

1. **Bottom sheets over sidebars** — Side panels would be unusable on narrow screens, so they slide up from the bottom as full-width sheets.
2. **More menu over hamburger** — A bottom sheet with grid buttons is more thumb-friendly than a top-left hamburger on large phones.
3. **Five-button control bar** — Only the essential (mic, cam, share) + people + more fit; everything else is one tap away in the More menu.
4. **No hover, no precision** — All interactions are tap-based with ≥44px touch targets. No hover-dependent tooltips or menus.
5. **Safe area obsession** — Every surface that touches the edge of the screen uses `env(safe-area-*)` to handle notches, home indicators, and rounded corners.
6. **Full-screen takeover** — At 768px, `position: fixed; inset: 0` turns the browser tab into a native-app-like experience with no browser chrome visible.
7. **One sidebar at a time** — Unlike desktop (side-by-side stage + panel), mobile shows either the stage or the panel, never both.
