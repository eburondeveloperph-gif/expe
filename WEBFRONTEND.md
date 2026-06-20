# Orbit Meeting — Web Frontend Architecture

> Comprehensive page-by-page guide of the web application covering routes,
> components, icons, state management, functions, and navigation.

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Icon System Reference](#2-icon-system-reference)
3. [Context Providers](#3-context-providers)
4. [Auth Pages](#4-auth-pages)
5. [Landing Page](#5-landing-page)
6. [Settings Page](#6-settings-page)
7. [History Page](#7-history-page)
8. [Session Preflight Page](#8-session-preflight-page)
9. [Meeting Room](#9-meeting-room)
10. [Room Components](#10-room-components)
11. [API Routes](#11-api-routes)
12. [Utility Libraries](#12-utility-libraries)

---

## 1. Architecture Overview

```
┌──────────────────────────────────────────────────────────┐
│                     Root Layout (layout.tsx)              │
│  AuthProvider → UserProvider → CallProvider               │
│  StarfieldBackground + ServiceWorkerRegister              │
├──────────────────────────────────────────────────────────┤
│                                                          │
│  ┌─ /auth/login          Login form                      │
│  ├─ /auth/signup         Signup form                     │
│  ├─ /auth/reset-password Forgot password                 │
│  ├─ /auth/update-password Set new password                │
│  ├─ /auth/callback       OAuth/code exchange (API route)  │
│  ├─ /                    Landing dashboard               │
│  ├─ /settings            Full settings (7 tabs)           │
│  ├─ /history             Translation history              │
│  ├─ /session/[id]        Preflight (camera + audio)       │
│  └─ /session/[id]/room   Meeting room                    │
│       ├─ RoomClient     (connects to LiveKit)             │
│       └─ InCall         (orchestrates the room)           │
│            ├─ GalleryView + LocalTile + ParticipantTile   │
│            ├─ ScreenShareView                             │
│            ├─ Filmstrip                                   │
│            ├─ ControlBar                                  │
│            └─ Sidebars (4 types)                          │
│                                                          │
├──────────────────────────────────────────────────────────┤
│  API Routes (server-side)                                 │
│  /api/token           LiveKit token minting               │
│  /api/invite          Email invitation                    │
│  /api/breakout        Breakout room management            │
│  /api/moderate        Host moderation actions             │
│  /api/record          Recording management                │
│  /api/translate-voice Voice translation proxy             │
│  /api/translate-text  Text translation proxy              │
└──────────────────────────────────────────────────────────┘
```

**Tech stack:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, LiveKit Components React, Supabase (auth, database, storage), MediaPipe (background segmentation), raw WebSocket (Gemini Live agent).

---

## 2. Icon System Reference

All icons live in `src/app/session/[id]/room/icons.tsx` (404 lines) and share base props:

```tsx
const baseProps = {
  width: 18, height: 18, viewBox: "0 0 24 24",
  fill: "none", stroke: "currentColor",
  strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round",
};
```

### Call Audio / Video

| Icon | Name | Lines | Visual Description |
|---|---|---|---|
| 🎤 | `MicOnIcon` | Rect + arc + line | Microphone body with sound waves, vertical stem |
| 🔇 | `MicOffIcon` | 6 paths | Mic shape + diagonal strike-through |
| 📷 | `CamOnIcon` | Rect + triangle | Camera body with play triangle |
| 🚫 | `CamOffIcon` | 4 paths | Camera + strike-through X |
| 🔊 | `SpeakerIcon` | Speaker + 2 waves | Wedge with dual arc sound waves |
| 🔇 | `SpeakerOffIcon` | Speaker + line | Wedge + strike-through line |
| 🔊 | `TranslatorSpeakerIcon` | Speaker + "T" | Wedge + text letter T |
| 🔇 | `TranslatorSpeakerOffIcon` | Speaker + "T" + line | Wedge + T + strike-through |

### Navigation / Actions

| Icon | Name | Lines | Visual Description |
|---|---|---|---|
| 👥 | `ParticipantsIcon` | 2 circles + curves | Two person outlines |
| 💬 | `ChatIcon` | Rounded rect + cursor | Speech bubble with tail |
| 🖥️ | `ShareScreenIcon` | Rect + arrow | Monitor with upward arrow |
| 🌐 | `TranslateIcon` | Rect + staggered text | Text lines with arrow between |
| ⏺️ | `RecordIcon` | Circle + dot | Ring outline with filled center |
| 😊 | `ReactionsIcon` | Circle + smile | Face with smile line and eyes |
| 🔧 | `SettingsIcon` | Circle + spikes | Gear/cog with center dot and 4 spokes |
| ⏰ | `HistoryIcon` | Circle + hands | Clock face with hour/minute hands |
| ✋ | `HandRaiseIcon` | Palm + fingers | Raised hand outline |
| 🔗 | `LinkIcon` | 2 links + circle | Two chain links with loop |
| 🚪 | `LeaveIcon` | Door + arrow | Rect door with arrow exiting |
| 📌 | `PinIcon` | Pin + circle | Thumbtack with base circle |
| 🔍 | `SearchIcon` | Circle + line | Magnifying glass |
| 🔒 | `LockIcon` | Shackle + body | Closed padlock |
| 🔓 | `UnlockIcon` | Shackle + body | Open padlock |
| 👤 | `PersonIcon` | Head + body | Single person silhouette |
| 📱 | `MoreVerticalIcon` | 3 dots | Three filled dots vertical |
| ➕ | `InviteIcon` | Person + plus | Silhouette + plus sign |
| 📎 | `AttachmentIcon` | Circle + line + clip | Paperclip |
| 🛡️ | `ShieldCheckIcon` | Shield + check | Shield outline with checkmark (accepts extra SVG props) |
| 🎬 | `FilmIcon` | Rect + dividers | Filmstrip with vertical sections |
| 📋 | `GridIcon` | 4 squares | 2x2 grid (14x14) |
| ▲ | `CaretUpIcon` | Triangle | Upward V (10x10) |
| ▼ | `ChevronDownIcon` | Chevron | Downward V (12x12) |
| 📊 | `PollIcon` | 3 bars | Vertical bar chart |
| 🟡 | `BreakoutRoomsIcon` | 4 rects | 2x2 grid of small rectangles |
| 🖥️ | `ScreenShareOnIcon` | Monitor + indicator | Screen with share badge |

### Landing Page Icons (inline SVGs in page.tsx)

| Icon | Size | Style | Visual |
|---|---|---|---|
| `VideoPlusIcon` | 28×24 | Stroke | Camera + + sign for Create |
| `JoinIcon` | 28×24 | Stroke | Door + arrow for Join |
| `CalendarIcon` | 28×24 | Stroke | Calendar grid with month lines |
| `MailIcon` | 20×20 | Filled | Envelope for Email share |
| `GmailIcon` | 20×20 | Filled | Stylized "M" |
| `WhatsAppIcon` | 20×20 | Filled | Phone + speech bubble |
| `OutlookIcon` | 20×20 | Filled | Outlook envelope |
| `CalendarPlusIcon` | 18×18 | Stroke | Calendar + + for schedule |

### Auth Page Icons (inline SVGs)

| Icon | Size | Style | Visual |
|---|---|---|---|
| `EyeIcon` | 18×18 | Stroke | Open eye (circle + curve) |
| `EyeOffIcon` | 18×18 | Stroke | Eye + diagonal line |

---

## 3. Context Providers

### AuthProvider (`src/context/AuthContext.tsx`)
- **Wraps:** entire app (outermost provider)
- **Provides:** `user`, `session`, `loading`, `signIn(email, password)`, `signUp(email, password, options)`, `signOut()`, `resetPassword(email)`
- **Mechanism:** `supabase.auth.onAuthStateChange` subscription. On mount, calls `supabase.auth.getSession()`.
- **Dependency:** `@/lib/supabase` (browser client)

### UserProvider (`src/context/UserContext.tsx`)
- **Wraps:** entire app (second layer, inside AuthProvider)
- **Provides:** `profile` (UserProfile with all settings), `updateProfile(updates)`, `loading`
- **Mechanism:** Uses auth `user.id` when logged in, falls back to anonymous UUID (`localStorage("orbitUserId")`). Upserts to `supabase.from("profiles")`.
- **Profile fields:** `name`, `email`, `phone`, `theme`, `avatar_url`, `default_language`, `voice`, `auto_join_audio`, `noise_suppression`, `mirror_video`, `camera_off_on_join`, `video_background`, `show_captions`, `mute_original_audio`, `translate_audio_playback`, `content_type`, `glossary`, `recording_save_path`, `recording_auto_start`
- **Dependency:** `@/lib/supabase`

### CallProvider (`src/context/CallContext.tsx`)
- **Wraps:** entire app (third layer)
- **Provides:** `activeCall`, `setActiveCall(call)`, `leaveCall()`
- **Purpose:** Tracks the active LiveKit room connection so RoomClient can coordinate lifecycle
- **Dependency:** LiveKit `Room` type

---

## 4. Auth Pages

### 4.1 Login (`/auth/login`)

| Aspect | Detail |
|---|---|
| **File** | `src/app/auth/login/page.tsx` |
| **Title** | Sign in |
| **Purpose** | Email + password login form |
| **Components** | `Image` (logo), `Link` (nav), `useAuth()` |
| **Icons** | `EyeIcon`, `EyeOffIcon` — password toggle |
| **State** | `email`, `password`, `error`, `loading`, `showPassword` |
| **Functions** | `handleSubmit` → `signIn(email, password)` → `router.push("/")` |
| **Links** | "Forgot password?" → `/auth/reset-password`, "Create account" → `/auth/signup` |
| **CSS** | `auth-shell`, `auth-card`, `auth-brand-logo`, `auth-form`, `auth-field`, `auth-password-wrapper`, `auth-password-toggle`, `auth-error`, `btn btn-dark auth-submit`, `auth-links` |

### 4.2 Signup (`/auth/signup`)

| Aspect | Detail |
|---|---|
| **File** | `src/app/auth/signup/page.tsx` |
| **Title** | Create account |
| **Purpose** | Registration with name, email, password, confirm password |
| **Components** | `Image` (logo), `Link`, `useAuth()` |
| **Icons** | `EyeIcon`, `EyeOffIcon` — dual toggles for password + confirm |
| **State** | `name`, `email`, `password`, `confirmPassword`, `error`, `loading`, `confirmationSent`, `showPassword`, `showConfirmPassword` |
| **Functions** | `handleSubmit` → validates match + length ≥6 → `signUp(email, password, { data: { name } })` → on auto-confirm: `router.push("/")`, else `confirmationSent = true` |
| **Links** | "Back to sign in" → `/auth/login`, "Sign in" → `/auth/login` |
| **CSS** | Same shell pattern as login + `.auth-text` for confirmation message |

### 4.3 Reset Password (`/auth/reset-password`)

| Aspect | Detail |
|---|---|
| **File** | `src/app/auth/reset-password/page.tsx` |
| **Title** | Reset password |
| **Purpose** | Send recovery email via Supabase |
| **Components** | `Image` (logo), `Link`, `useAuth()` |
| **Icons** | None (simpler form) |
| **State** | `email`, `sent`, `error`, `loading` |
| **Functions** | `handleSubmit` → `resetPassword(email)` (with `redirectTo: "/auth/callback?type=recovery"`) → `sent = true` |
| **Links** | "Back to sign in" → `/auth/login` |
| **CSS** | Same shell pattern |

### 4.4 Update Password (`/auth/update-password`)

| Aspect | Detail |
|---|---|
| **File** | `src/app/auth/update-password/page.tsx` |
| **Title** | Set new password |
| **Purpose** | Reached via recovery email link → `/auth/callback` exchange → redirect here |
| **Components** | `Image` (logo), `supabase` client |
| **Icons** | `EyeIcon`, `EyeOffIcon` |
| **State** | `password`, `confirm`, `error`, `loading`, `done`, `showPassword`, `showConfirm` |
| **Functions** | `handleSubmit` → validate length ≥6 + match → `supabase.auth.updateUser({ password })` → `done = true` |
| **Links** | "Go to home" → `/` (shown on done state) |
| **CSS** | Same shell pattern |

### 4.5 Auth Callback (`/auth/callback` — API Route)

| Aspect | Detail |
|---|---|
| **File** | `src/app/auth/callback/route.ts` |
| **Type** | `GET` handler (Next.js App Router API route) |
| **Purpose** | Exchanges auth code for session after email confirmation or recovery link click |
| **Parameters** | `?code=...&type=recovery&next=...` |
| **Flow** | Reads `code` from URL → creates `createServerClient` → `exchangeCodeForSession(code)` → if `type=recovery`: redirects to `/auth/update-password`, else redirects to origin + `next` (or `/`) |
| **Error** | Falls back to `/auth/login?error=auth_callback_failed` |

---

## 5. Landing Page

### Dashboard (`/`)

| Aspect | Detail |
|---|---|
| **File** | `src/app/page.tsx` |
| **Title** | Orbit Meeting |
| **Purpose** | Main entry point — create, join, or schedule meetings. Shows upcoming meetings. Auth guard redirects to `/auth/login` if unauthenticated and Supabase is configured. |
| **Components** | `Image` (Eburon logo), `Link`, `useUser()` (sidebar), `useAuth()` (auth state), `supabase` (scheduled meetings) |
| **Icons (top)** | `VideoPlusIcon` (28×24, stroke — camera + +), `JoinIcon` (28×24, stroke — door + arrow), `CalendarIcon` (28×24, stroke — calendar grid) |
| **Icons (share)** | `MailIcon` (20×20, filled — envelope), `GmailIcon` (20×20, filled — M), `WhatsAppIcon` (20×20, filled — phone+bubble), `OutlookIcon` (20×20, filled — Outlook envelope) |
| **Icons (schedule)** | `CalendarPlusIcon` (18×18, stroke) |

#### State

| State | Type | Purpose |
|---|---|---|
| `activePanel` | `"join" \| "schedule" \| null` | Which expandable panel is open |
| `creating` | `boolean` | Loading during room creation |
| `joinValue` | `string` | Meeting ID/link input value |
| `joinError` | `string` | Validation error message |
| `schedule*` | various | Date/time picker values (Month, Day, Year, Hour, Minute, Period) |
| `scheduledLink` | `string` | Generated meeting link after scheduling |
| `scheduledMeetings` | `ScheduledMeeting[]` | Upcoming meetings from localStorage + Supabase |
| `nextMeeting` | `ScheduledMeeting \| null` | Nearest upcoming meeting for reminder toast |
| `reminderToast` | `boolean` | Show reminder toast for next meeting |
| `minutesUntil` | `number` | Minutes until next meeting |

#### Functions

| Function | Action |
|---|---|
| `createSession()` | Generates UUID, stores `orbitHostRoom` in sessionStorage, navigates to `/session/{id}` |
| `joinMeeting()` | Parses UUID from input (URL or raw), navigates to `/session/{id}` |
| `showSchedulePanel()` | Fills defaults (now + 30min), opens schedule panel |
| `copyScheduleLink()` | Copies to clipboard via `navigator.clipboard.writeText()` |
| `saveAndRemind()` | Saves to localStorage + Supabase `scheduled_meetings`, requests notification permission |
| `getEmailLink()` | `mailto:?body={link}&subject=Join` |
| `getGmailLink()` | `https://mail.google.com/mail/?view=cm&body={link}` |
| `getWhatsAppLink()` | `https://wa.me/?text={link}` |
| `getOutlookLink()` | `https://outlook.office.com/calendar/0/deeplink/compose?body={link}` |
| `sendInvitation()` | (emptied — replaced by Outlook share) |
| `refreshMeetings()` | Reloads from localStorage, then merges from Supabase |

#### Layout

```
┌─────────────────────────────────────────────────┐
│ Topbar                                           │
│ [Eburon Logo]  [Create] [Join] [Schedule]  [auth]│
├─────────────────────────────────────────────────┤
│ Content (1040px max-width, centered)             │
│                                                  │
│  Left sidebar (nav)       │  Panel (right)       │
│  ┌──────────────────┐     │  ┌────────────────┐  │
│  │ New Meeting       │     │  │ Join form or   │  │
│  │ Join Meeting      │     │  │ Schedule form  │  │
│  │ Schedule          │     │  │ (expands based │  │
│  │ ───────────       │     │  │ on action)     │  │
│  │ Settings          │     │  └────────────────┘  │
│  └──────────────────┘     │                       │
│                           │  Upcoming Meetings    │
│                           │  ┌────────────────┐  │
│                           │  │ Meeting cards   │  │
│                           │  │ with Join/ICS   │  │
│                           │  └────────────────┘  │
└─────────────────────────────────────────────────┘
```

#### States

- **Loading:** Shows `display: loading` while auth resolves
- **Empty (no upcoming):** "No upcoming meetings" in meetings section
- **Auth prompt:** When user is anonymous, sidebar shows "Sign in" / "Create account" links
- **Auth signed in:** Shows user email + "Sign out" button in sidebar
- **Scheduled:** After scheduling, shows share bar with 4 share icons + copy link
- **Error:** `joinError` message shown in red below join input
- **Toast:** `reminderToast` slides up with "Next meeting in X minutes" + "Join" button

#### CSS Structure

`entry-shell`, `entry-main`, `entry-topbar-inner`, `entry-content`, `entry-actions`, `meeting-action` (create/join/schedule variants), `entry-panel`, `entry-form`, `entry-field`, `entry-error`, `schedule-time-picker`, `invite-share-bar`, `share-icon-btn`, `entry-upcoming`, `reminder-toast`, `entry-auth-section`

---

## 6. Settings Page

### Settings (`/settings`)

| Aspect | Detail |
|---|---|
| **File** | `src/app/settings/page.tsx` |
| **Title** | Settings |
| **Purpose** | Full settings with 7 tabbed sections. Reads/writes `profile` via `useUser().updateProfile()`. |
| **Components** | `CameraPreview` (Video tab), `TranslationPlayground` (Translation tab), `SettingsIcon` from `./session/[id]/room/icons` |
| **Icons** | `SettingsIcon` (gear, 18×18, stroke) in header; inline close X (20×20, stroke) |

#### Tabs

| Tab | Key | Fields |
|---|---|---|
| **General** | `general` | Display Name, Phone Number |
| **Preferences** | `preferences` | System/Dark/Light theme toggle |
| **Audio** | `audio` | Auto-join audio toggle, Background noise suppression toggle |
| **Video** | `video` | Camera preview (live + backgrounds), Mirror my video toggle, Turn off camera when joining toggle |
| **Translation** | `translation` | Default language picker, Content type selector (Normal/Movie/Cinematic Faithful), Voice selector, Show captions toggle, Mute original audio toggle, Play translated audio to me toggle |
| **Glossary** | `glossary` | Custom glossary editor: rows of source→translation pairs with add/remove |
| **Recording** | `recording` | Recording save path (with Browse directory picker), Auto-start recording toggle |

#### State

| State | Description |
|---|---|
| `activeTab` | Currently selected tab key |
| `saving` | Whether save is in progress |
| `dirty` | Whether form has unsaved changes |
| `formFields` (per tab) | Local state mirrors of profile fields, initialized from `profile` |
| `showBgPicker` (Video) | Expand/collapse background picker |
| `customBgs` (Video) | Custom uploaded backgrounds from localStorage |

#### Functions

| Function | Action |
|---|---|
| `markDirty()` | Sets `dirty = true`, enables Save button |
| `handleSave(e)` | Calls `updateProfile()` with all current form field values |
| `setActiveTab(key)` | Switches tab, resets dirty state |
| Directory picker | Callback for native directory selection (Recording tab) |

#### Layout

```
┌──────────────────────────────────────────────────────┐
│ Topbar                                               │
│ [Eburon logo]  Settings     [X close → / or back]    │
├──────────────────────────────────────────────────────┤
│                                                      │
│  Tab Nav (horizontal scroll)                         │
│  [General] [Preferences] [Audio] [Video] [Translation]│
│  [Glossary] [Recording]                              │
├──────────────────────────────────────────────────────┤
│                                                      │
│  Tab Content (scrollable)                            │
│  ┌──────────────────────────────────────────────┐   │
│  │  Section-specific form fields + toggles      │   │
│  │  Camera preview (Video tab)                  │   │
│  │  Glossary editor (Glossary tab)              │   │
│  └──────────────────────────────────────────────┘   │
│                                                      │
│  [Save]  [Cancel]                                    │
└──────────────────────────────────────────────────────┘
```

#### CSS Structure

`settings-shell`, `settings-topbar`, `settings-brand-logo`, `settings-tabs-bar`, `settings-tab-btn--active`, `settings-content`, `settings-field`, `setting-row`, `toggle-switch`, `slider`, `settings-divider`, `settings-form-actions`, `btn btn-primary/outline`, `settings-glossary-section`

### Camera Preview (`settings/CameraPreview.tsx`)

| Aspect | Detail |
|---|---|
| **File** | `src/app/settings/CameraPreview.tsx` |
| **Purpose** | Live camera feed with background effects (None/Blur/8 color presets/custom upload), mirror toggle, upload/delete custom backgrounds |
| **Icons** | Inline: error camera (28×28, stroke), none (line slash), blur (circle half), upload (arrow up), delete (X) |
| **State** | `camOn`, `camError`, `showBgPicker`, `customBgs` |
| **Props** | `{ mirror, onMirrorChange, background, onBackgroundChange, onDirty }` |
| **CSS** | `settings-preview-section`, `settings-cam-preview`, `settings-bg-picker`, `settings-bg-opt--active` |

### Translation Playground (`settings/TranslationPlayground.tsx`)

| Aspect | Detail |
|---|---|
| **File** | `src/app/settings/TranslationPlayground.tsx` |
| **Purpose** | Test translation: select source/target languages, press play → fetches sample audio → sends to `/api/translate-voice` → displays transcription + translation → plays TTS |
| **Icons** | Play triangle (24×24, stroke), Speaker (16×16, stroke) |
| **State** | `sourceLang`, `targetLang`, `transcribing`, `transcription`, `translation`, `error` |
| **CSS** | `settings-playground-section`, `settings-playground-controls`, `settings-playground-result` |

---

## 7. History Page

### Translation History (`/history`)

| Aspect | Detail |
|---|---|
| **File** | `src/app/history/page.tsx` |
| **Title** | Translation History |
| **Purpose** | View past translations grouped by room name, with search and chronological order |
| **Components** | `useUser()`, `loadHistory()`, `downloadHistoryFromSupabase()` from `@/lib/translationHistory`, `getLanguageByCode()` |
| **Icons** | Search (magnifying glass, 16×16, stroke), Clock (48×48, stroke — empty state), Close X (20×20, stroke) |

#### State

| State | Type | Purpose |
|---|---|---|
| `entries` | `TranslationHistoryEntry[]` | All history entries (localStorage + Supabase merge) |
| `loading` | `boolean` | Loading state |
| `searchQuery` | `string` | Search filter text |

#### Functions

| Function | Action |
|---|---|
| `load()` | Loads from localStorage, merges from Supabase if signed in, sorts by most recent |
| `close()` | `router.back()` or `router.push("/")` |
| `setSearchQuery` | Filters by speaker name, source text, or translated text |

#### Layout

```
┌──────────────────────────────────────────────────────┐
│ Topbar (matches settings style)                      │
│ [Eburon logo]  Translation History     [X close]     │
├──────────────────────────────────────────────────────┤
│                                                      │
│  [🔍 Search history...]                              │
│                                                      │
│  Session: "Meeting Room Name"                        │
│  ┌──────────────────────────────────────────────┐   │
│  │ Speaker: Alice  🇬🇧→🇪🇸  2 min ago          │   │
│  │ Source:  Hello, how are you?                  │   │
│  │ Translated:  Orbit Translator: Hola, ¿cómo   │   │
│  │             estás?                            │   │
│  ├──────────────────────────────────────────────┤   │
│  │ Speaker: Bob  🇺🇸→🇫🇷  5 min ago            │   │
│  │ ...                                           │   │
│  └──────────────────────────────────────────────┘   │
│                                                      │
│  Empty state (when no history):                      │
│  [Clock icon]  "No translation history yet"          │
│  [Go to Meetings] button                             │
└──────────────────────────────────────────────────────┘
```

#### CSS Structure

`history-shell`, `history-search-wrapper`, `history-search-icon`, `history-search-input`, `history-content`, `history-empty`, `history-spinner`, `history-session`, `history-entry`, `history-entry-speaker`, `history-entry-langs`, `history-entry-time`, `history-entry-source`, `history-entry-translated`

---

## 8. Session Preflight Page

### Pre-join (`/session/[id]`)

| Aspect | Detail |
|---|---|
| **File** | `src/app/session/[id]/page.tsx` |
| **Title** | Camera & Audio |
| **Purpose** | Set up camera, mic, speaker, background effects before entering the meeting. Live preview with MediaPipe background segmentation. |
| **Components** | `useBackgroundEffect` (compositing hook), `initSegmenter`/`isSegmenterReady` (MediaPipe), `useUser()` (profile), `isMobile` (permissions) |
| **Icons** | Close X (20×20, stroke), Person (14×14, stroke), Globe (14×14, stroke), Camera (14×14 + 18×18), Flip arrows (20×20, stroke), Background option SVGs (none/blur/upload), Checkmark (16×16, stroke — Join), Link (16×16, stroke — copy) |

#### State

| State | Description |
|---|---|
| `displayName` | User's display name (prefilled from sessionStorage or profile) |
| `lang` | Selected language |
| `selectedCam`, `selectedMic`, `selectedSpeaker` | Device selections |
| `previewStream` | Active `MediaStream` from camera |
| `camError` | Camera error string (or null) |
| `usingFrontCam` | Front-facing camera (mobile) |
| `videoBackground` | "none" / "blur" / preset key |
| `mirrorVideo` | Mirror toggle |
| `studioEffect` | Studio effect toggle |
| `customBgs` | Custom uploaded backgrounds from localStorage |
| `segmenterStatus` | `"loading"` / `"ready"` / `"error"` |
| `modelStatus` | "Loading AI model…" text |

#### Functions

| Function | Action |
|---|---|
| `startPreview(cameraId?)` | `getUserMedia({ video, audio })`, enumerates devices |
| `flipCamera()` | Toggles front/back camera by matching device label |
| `handleCameraChange(id)` | Stops current stream, starts new camera |
| `handleBgChange(key)` | Sets background preset, lazy-initializes segmenter on first non-"none" |
| `handleBgUpload(e)` | FileReader → data URL → localStorage |
| `handleJoin()` | Saves name/lang to sessionStorage, stops stream, navigates to `/session/[id]/room` |
| `copyInviteLink()` | Clipboard copy of current page URL |

#### States

- **Preview loading:** Spinner while camera initializes
- **Camera error:** Large error icon + "Camera access denied" + "Try again" button + device selectors
- **Segmenter loading:** "Loading AI model…" overlay while MediaPipe model downloads (~2-5s first time)
- **Mirror on:** Canvas transformed with `scaleX(-1)` for mirrored preview
- **Studio on:** Brightness/contrast adjustment applied to composited output
- **Mobile:** Flip camera button shown when `isMobile && cameras.length > 1`

#### Layout

```
┌──────────────────────────────────────────────┐
│  [X close]  Orbit  [host badge]              │
├──────────────────────────────────────────────┤
│                                              │
│  [Camera Preview Box]                        │
│  ┌──────────────────────────────────────┐   │
│  │  Live camera feed w/ bg effects      │   │
│  │  (canvas compositing when bg != none)│   │
│  │  "Loading AI model…" overlay           │   │
│  └──────────────────────────────────────┘   │
│                                              │
│  Background: [None] [Blur] [Studio 1-5] [+] │
│  ══════════════════════════════════════════  │
│  Mirror: [toggle]   Studio effect: [toggle]  │
│                                              │
│  Name: [____________]   Lang: [select ▼]    │
│  Camera: [select ▼]   Mic: [select ▼]       │
│  Speaker: [select ▼]                        │
│                                              │
│  [Join Meeting]  [Copy invite link]          │
└──────────────────────────────────────────────┘
```

#### CSS Structure

`preflight-shell`, `preflight-card`, `preflight-close`, `preflight-brand`, `preflight-header`, `preflight-preview-wrap`, `preflight-preview-video-box`, `preflight-preview-canvas`, `preflight-preview-video`, `preflight-flip-btn`, `preflight-bg-bar`, `preflight-bg-opt--active`, `preflight-bg-thumb`, `preflight-model-loading`, `preflight-video-toggles`, `preflight-device-selects`, `preflight-actions`

---

## 9. Meeting Room

### Room Page (`/session/[id]/room`)

| Aspect | Detail |
|---|---|
| **File** | `src/app/session/[id]/room/page.tsx` |
| **Type** | Server component — unwraps `params` and renders `RoomClient` |
| **Components** | `<RoomClient sessionId={id} />` |
| **Props** | `params: Promise<{ id: string }>` |

### RoomClient (`RoomClient.tsx`)

| Aspect | Detail |
|---|---|
| **Type** | Client component — connection orchestrator |
| **Purpose** | Connects to LiveKit room, handles breakout token override, manages CallContext |
| **State** | `token`, `serverUrl`, `error`; `identity` (crypto.randomUUID or breakout override) |
| **Functions** | Fetches `/api/token` with identity + displayName + host flag + breakout token check |

#### States

- **Connecting:** CSS spinner + "Connecting..." message
- **Error:** Error message + "Back to home" button
- **Connected:** Renders `<InCall>` once token is resolved

### InCall (`InCall.tsx`)

| Aspect | Detail |
|---|---|
| **Type** | Client component — main meeting orchestrator |
| **Purpose** | Sets up LiveKit room context, manages sidebars, content type, hand raise, reactions, breakout rooms, speaker/translator mute. Listens for data channels. Pushes participant attributes. |
| **Components** | `ControlBar`, `GalleryView`, `ScreenShareView`, `ParticipantsPanel`, `ChatSidebar`, `CaptionsSidebar`, `OrbitTranslationPanel`, `BreakoutSidebar` |
| **Icons** | `SpeakerIcon`, `SpeakerOffIcon`, `ChevronDownIcon` (12×12), `LinkIcon`, `ShieldCheckIcon` (green `#22c55e`), `FilmIcon` |

#### State

| State | Type | Purpose |
|---|---|---|
| `lang` | `string` | Current listener language (from sessionStorage) |
| `translatorMuted` | `boolean` | Mute translated audio output |
| `activeSidebar` | `string \| null` | Which sidebar is open |
| `speakerMuted` | `boolean` | Mute all audio (default: `true`) |
| `headerCopied` | `boolean` | Copy link button feedback |
| `handRaised` | `boolean` | Hand raise state |
| `contentType` | `"normal" \| "movie" \| "cinematic_faithful"` | Translation content mode |
| `reactions` | `Map<string, {emoji, ts}>` | Active emoji reactions |
| `humanRemotes` | `RemoteParticipant[]` | Non-agent participants |
| `peerLangs` | `Map` | Language map of peers |
| `screenShareTracks` | Track[] | Active screen share tracks |
| `customBgs` | string[] | Custom backgrounds from localStorage |
| `initialLang` | `string` | From sessionStorage or "en" |

#### Functions

| Function | Action |
|---|---|
| `toggleSidebar(name)` | Toggles sidebar open/close |
| `copyShareLink()` | Copies `window.location.href` to clipboard |
| Content type cycle | Click cycles: Normal → Movie → Cinematic Faithful → Normal |
| Data channel handlers | `moderate` → handle host moderation, `react` → show emoji, `breakout` → navigate to breakout room |

#### Layout (Desktop)

```
┌──────────────────────────────────────────────────────┐
│ Orbit Header (desktop)                               │
│ [🛡 Orbit] [Translation status] [Movie/Normal]       │
│ [Mute]  [room name]  [Copy link]                     │
├──────────────────────────────────────────────────────┤
│                                                      │
│  Gallery Stage (center)      │ Sidebar (right, 380px)│
│  ┌───────────────────────┐   │ ┌────────────────────┐│
│  │ [LocalTile] [PartTile] │   │ │ Participants /    ││
│  │ [PartTile] [PartTile]  │   │ │ Chat / Captions / ││
│  │                        │   │ │ Translation /     ││
│  │ OR ScreenShareView     │   │ │ Breakout          ││
│  │ (full stage)           │   │ └────────────────────┘│
│  └───────────────────────┘   │                       │
│                                                      │
├──────────────────────────────────────────────────────┤
│ ControlBar                                           │
│ [Mic] [Cam] [Speaker]  [People][Chat][Share][Translate│
│ ][Record][Breakout][React][Invite][Settings][History] │
│                                     [Leave (red)]     │
└──────────────────────────────────────────────────────┘
```

#### Layout (Mobile, ≤768px)

```
┌──────────────────────────────────────┐
│ Mobile Topbar (52px + safe area)     │
│ [Speaker]  [🛡 Orbit ▾]     [Leave] │
├──────────────────────────────────────┤
│                                      │
│ Gallery (full-bleed, no radius)      │
│ ┌──────┐ ┌──────┐                   │
│ │Local │ │Remote│                   │
│ └──────┘ └──────┘                   │
│                                      │
├──────────────────────────────────────┤
│ ControlBar (74px + safe area)        │
│ [Mic][Cam][Share][People][More]      │
└──────────────────────────────────────┘

Bottom Sheets (when sidebar opens):
┌──────────────────────────────────────┐
│ ─── Drag handle                      │
│ Panel content (chat/people/...)      │
│ max-height: 78dvh                    │
└──────────────────────────────────────┘
```

---

## 10. Room Components

### 10.1 ControlBar (`ControlBar.tsx`)

| Aspect | Detail |
|---|---|
| **File** | `src/app/session/[id]/room/ControlBar.tsx` |
| **Purpose** | Bottom control bar — all meeting actions. Left: mic/cam/speaker. Center: people, chat, share, translate, record, breakout, react, invite, settings, history. Right: leave. Includes modals: share screen dialog (with audio checkbox, iOS detection), invite dialog (link + 4 share icons), reaction picker (8 emojis), mobile "More" menu (bottom sheet). |
| **Icons** | All from `./icons`: `MicOnIcon`, `MicOffIcon`, `CamOnIcon`, `CamOffIcon`, `ParticipantsIcon`, `ChatIcon`, `ShareScreenIcon`, `TranslateIcon`, `RecordIcon`, `MoreIcon`, `BreakoutRoomsIcon`, `SettingsIcon`, `HistoryIcon`, `InviteIcon`, `CaretUpIcon`, `HandRaiseIcon`, `SpeakerIcon`, `SpeakerOffIcon` |
| **Share icons** | Inline: MailIcon, GmailIcon, WhatsAppIcon, OutlookIcon (same SVGs as landing page) |
| **State** | `isLocalRecording`, `showShareDialog`, `shareWithAudio`, `shareStarting`, `shareError`, `showMoreMenu`, `showInviteDialog`, `inviteCopied`, `showReactions`, `mounted`, `customScreenShareOn`, mediaRecorder refs |

#### Buttons (left to right)

| Button | Area | Key | Action |
|---|---|---|---|
| **Mic** | Left | `micOn` | Toggle mic: `localParticipant.setMicrophoneEnabled(!micOn)` |
| **Camera** | Left | `camOn` | Toggle cam: `localParticipant.setCameraEnabled(!camOn)` |
| **Speaker** | Left | `speakerMuted` | Mute/unmute all audio in DOM via `el.muted` |
| **People** | Center | `"participants"` | Open Participants sidebar |
| **Chat** | Center | `"chat"` | Open Chat sidebar |
| **Share** | Center | Dialog | Open share dialog → confirm → screen share |
| **Translate** | Center | `"translation"` | Open Translation sidebar |
| **Record** | Center | Recording | Toggle recording via MediaRecorder |
| **Breakout** | Center | `"breakout"` | Open Breakout sidebar |
| **React** | Center | Emoji picker | Show 8 emoji reactions (👍❤️😂😮😢😡🎉🙌) |
| **Invite** | Center | `showInviteDialog` | Open invite dialog with share links |
| **Settings** | Center | Navigation | `router.push("/settings")` |
| **History** | Center | Navigation | `router.push("/history")` |
| **Leave** | Right | Leave | Disconnect + navigate to `/` |

#### Mobile More Menu

On mobile (≤768px), overflow buttons move into a bottom sheet "More" overlay. Tapping More (⋯) opens a grid menu with Chat, Translate, Captions, Record, Breakout, Invite, Settings, and History options.

#### Modals

- **Share Dialog:** "Share your screen" title + description + "Share computer sound" checkbox + Cancel/Share buttons. Uses `createPortal` to render at `document.body`. iOS detection shows "unsupported" message.
- **Invite Dialog:** Meeting link (readonly + copy button) + 4 share buttons (Email, Gmail, WhatsApp, Outlook).
- **Reaction Picker:** 8 emoji buttons, tapping sends via `publishData` on `react` topic, disappears after selection.

#### States

- **Mic:** Normal (icon), muted (red highlight), speaking animation (CSS wave via `useTrackVolume`)
- **Cam:** Normal (icon), off (red highlight)
- **Speaker:** Normal (icon), muted (highlighted)
- **Share:** Normal, active (green highlight, "Stop" label), starting (spinner in dialog)
- **Recording:** Off, on (red dot, pulsing)
- **Leave:** Red highlight, confirmation before disconnect
- **Mobile:** 5 primary buttons + overflow More menu

#### CSS

`control-bar`, `control-bar-left/center/right`, `ctrl`, `ctrl--active`, `ctrl--muted`, `ctrl-leave`, `ctrl-icon`, `ctrl-label`, `mobile-more-overlay`, `mobile-more-menu`, `share-dialog-overlay`, `share-dialog`, `invite-dialog-bar`, `invite-dialog-link`, `reaction-picker`

#### Props

```tsx
{
  onLeave: () => void;
  activeSidebar: string | null;
  onToggleSidebar: (name: string) => void;
  speakerMuted: boolean;
  onToggleSpeaker: () => void;
  handRaised: boolean;
  onToggleHand: () => void;
}
```

---

### 10.2 GalleryView (`GalleryView.tsx`)

| Aspect | Detail |
|---|---|
| **Purpose** | Responsive grid of video tiles. First tile is LocalTile, followed by ParticipantTiles for each remote participant. |
| **Components** | `LocalTile`, `ParticipantTile` |
| **Grid classes** | `gallery-grid-1` (1 participant), `gallery-grid-2` (2), `gallery-grid-4` (3-4), `gallery-grid-6` (5-6), `gallery-grid-9` (7-9), `gallery-grid-n` (10+) |
| **Props** | `{ remotes, myLang, isHost, roomName, bgConfig? }` |

#### States

- **1 participant:** Full single tile (fills entire stage)
- **2 participants:** 2 columns
- **3-4 participants:** 2×2 grid
- **5-6 participants:** 3×2 grid
- **7-9 participants:** 3×3 grid
- **10+:** Scrollable `gallery-grid-n`

---

### 10.3 LocalTile (`LocalTile.tsx`)

| Aspect | Detail |
|---|---|
| **Purpose** | Local participant's video tile. When background effect active, uses hidden `<video>` + visible `<canvas>` with `useBackgroundEffect` compositing. |
| **Components** | `useBackgroundEffect` (compositing hook), `useIsSpeaking`, `useLocalParticipant`, `MicOffIcon` |
| **Icons** | `MicOffIcon` overlay when muted |
| **State** | `cameraOn`, `micOn`; refs: `rawVideoRef`, `canvasRef`, `tileRef` |

#### States

- **Camera on:** Video (or canvas if background effect active) with mirror if enabled
- **Camera off:** Placeholder with large initial letter of display name
- **Speaking:** Green ring animation (`tile-speaking`)
- **Mic off:** Red mic icon overlay (bottom-left corner)
- **Background active:** Canvas replaces video, same MediaPipe pipeline as preflight
- **Label:** Shows display name + "(You)" badge

#### Props

```tsx
{ myLang: string; bgConfig?: BgConfig }
```

#### CSS

`tile`, `tile-speaking`, `tile-video`, `tile-placeholder`, `tile-mic-off`, `tile-name`, `local-tile-video-mirror`

---

### 10.4 ParticipantTile (`ParticipantTile.tsx`)

| Aspect | Detail |
|---|---|
| **Purpose** | Remote participant's video tile. Attaches camera track to `<video>`. Shows language badge, moderation buttons (host-only). |
| **Icons** | `MicOffIcon` (from `./icons`) |
| **State** | `cameraOn`, `micOn`; uses `isSpeaking`, `attributes` (language) |

#### States

- **Camera on:** Video stream from remote participant
- **Camera off:** Placeholder with initial letter
- **Speaking:** Green ring animation
- **Mic off:** Red mic icon overlay
- **Language badge:** Flag + language code (e.g., "🇪🇸 es"), blue if translation is active for this speaker
- **Moderation (host only):** Hover reveals 3 buttons: Request camera (📷), Mute (🔇), Remove (⏏️)
- **Translation needed:** Language badge shows blue tint when `myLang !== speakerLang && speakerLang !== "none"`

#### Props

```tsx
{ participant: RemoteParticipant; myLang: string; isHost?: boolean; roomName?: string }
```

#### CSS

`tile`, `tile-speaking`, `tile-video`, `tile-placeholder`, `tile-mic-off`, `tile-name`, `tile-badge`, `tile-mod-btns`, `tile-mod-btn-warning`, `tile-mod-btn-error`

---

### 10.5 ParticipantsPanel (`ParticipantsPanel.tsx`)

| Aspect | Detail |
|---|---|
| **Purpose** | Right sidebar showing participants list with search, tabs (All/Speaking/Raised). Self row + participant rows with mic/cam/screen share/hand status. Host gets moderation options. |
| **Icons** | `MicOnIcon`, `MicOffIcon`, `CamOnIcon`, `CamOffIcon`, `HandRaiseIcon`, `PinIcon`, `SearchIcon`, `MoreVerticalIcon`, `ScreenShareOnIcon`, `ChatIcon` (all from `./icons`); inline CloseIcon |

#### States

- **Search active:** Filters participants by name
- **Tab active:** All / Speaking only / Raised hands only
- **Participant more menu:** Pin to stage, Send message (non-host) or Mute, Stop video, Kick (host)
- **Self row:** Avatar (initial), name + "(You)" badge, mic/cam indicators
- **Empty:** "No participants found" when search yields no results
- **Reactions:** Badge overlay showing emoji on participant row
- **Host actions:** "Mute All" button in header

#### Props

```tsx
{ localParticipant, participants, myLang, isHost, roomName, onClose, onToggleChat, reactions }
```

#### CSS

`sidebar-panel`, `sidebar-header`, `pp-search-wrap`, `pp-search-input`, `pp-tabs`, `pp-tab--active`, `sidebar-body`, `pp-self`, `pp-row--speaking`, `pp-row-icons`, `pp-more-menu`

---

### 10.6 ChatSidebar (`ChatSidebar.tsx`)

| Aspect | Detail |
|---|---|
| **Purpose** | Real-time chat with file attachments. Loads history from Supabase, sends/receives via LiveKit data channel. Supports file uploads to Supabase Storage (images, video, audio, docs, 10MB limit). |
| **Icons** | `AttachmentIcon` (paperclip, from `./icons`); inline CloseIcon; download arrow (for file cards) |
| **State** | `messages` (ChatMessage[]), `text`, `loaded`, `saveError`, `pendingAttachment`, `uploadError` |

#### Messages

Each message has: `senderName`, `text`, `timestamp`, and optional `attachment` (name, type, size, URL).

#### Attachment Types

| Type | Rendering |
|---|---|
| Image (`image/*`) | `<img>` thumbnail (max 200px, click opens full in new tab) |
| Video (`video/*`) | `<video>` with controls (max 240px height) |
| Audio (`audio/*`) | `<audio>` with controls (full width) |
| Other files | Download card with extension badge, filename, size, download button |

#### States

- **Empty:** "No messages yet" centered text
- **Uploading:** Pending attachment chip with filename, size, progress bar. Send + attach buttons disabled.
- **Error:** Inline error message on upload failure
- **Loaded:** Messages listed with scroll-to-bottom on new messages

#### Props

```tsx
{ onClose: () => void; privateTo?: string }
```

#### CSS

`chat-sidebar-body`, `chat-sidebar-header`, `chat-sidebar-footer`, `chat-sidebar-form`, `chat-sidebar-input`, `chat-sidebar-attach-btn`, `chat-attachment-pending`, `chat-attachment-image-wrapper`, `chat-attachment-video`, `chat-attachment-audio`, `chat-attachment-file`

---

### 10.7 CaptionsSidebar (`CaptionsSidebar.tsx`)

| Aspect | Detail |
|---|---|
| **Purpose** | Live captions sidebar. Subscribes to `lk.translation` text streams, filters by `target_lang === myLang`, groups source + translated text by speaker identity. Parses `[Speaker]` bracketed tags for diarization. |
| **Icons** | Inline CloseIcon |
| **State** | `textStreams` from `useTextStream(TRANSLATION_TOPIC)`; derives `entries` and `names` via useMemo |

#### Display

Each entry shows:
- **Source:** Speaker name + dialogue (white/gray)
- **Translation:** "Orbit Translator:" + dialogue (accent-colored)

#### States

- **Active:** Scrolling list of caption pairs
- **Empty:** "No captions yet" centered text
- **Auto-scroll:** Scrolls to bottom on new entry

#### Props

```tsx
{ open: boolean; onClose: () => void; myLang: string; peerLangs: Map }
```

---

### 10.8 OrbitTranslationPanel (`OrbitTranslationPanel.tsx`)

| Aspect | Detail |
|---|---|
| **Purpose** | Main translation sidebar. Split display: Original Transcription (top) + Translated Output (bottom) with independent scroll. Language selector, voice selector, translator speaker toggle. Double-click on translated entry opens retranslation dialog (Formal/Casual/Slang/Simple/Custom). Captures finalized entries to translation history (localStorage + Supabase). |
| **Icons** | `SpeakerIcon`, `SpeakerOffIcon` (from `./icons`); inline CloseIcon |
| **State** | `voice`, `textStreams`, `adjustingEntry`, `retranslations` (Record), `sourceBodyRef`, `translatedBodyRef`, `savedKeysRef` |

#### Sections

- **Header:** Language dropdown + Voice selector + Speaker toggle + Close
- **Upper panel (Original Transcription):** Scrollable, shows source text with speaker label
- **Lower panel (Translated Output):** Scrollable, shows translated text with "Orbit Translator:" label
- **Divider:** 1px line between panels
- **Retranslation dialog:** Opens on double-click, shows tone options + custom input

#### States

- **Empty:** "Waiting for translation..." in both panels
- **Active:** Scrolling transcript pairs
- **Adjusting:** Retranslation dialog open with tone selection
- **History capture:** New finalized entries with both source+translation saved to localStorage + Supabase

#### Props

```tsx
{ onClose, myLang, onLangChange, translatorMuted, onToggleTranslator, peerLangs, roomName }
```

---

### 10.9 ScreenShareView (`ScreenShareView.tsx`)

| Aspect | Detail |
|---|---|
| **Purpose** | Large screen share preview shown in stage center when a participant is sharing. |
| **State** | `activeShare` ({participant, track} \| null); detects from local + remote participants |

#### Display

- **Video:** Screen share track attached to full-stage `<video>`
- **Overlay (top):** Sharer name + "is sharing screen" + language badge
- **Overlay (bottom):** Screen share status
- **Stop button:** Shown for local sharer only

#### States

- **Active:** Full video with overlay
- **Inactive:** Hidden (renders null when no screen share)

#### Props

```tsx
{ myLang: string }
```

---

### 10.10 Filmstrip (`Filmstrip.tsx`)

| Aspect | Detail |
|---|---|
| **Purpose** | Horizontal scrollable strip of participant tiles shown at top of stage. |
| **Components** | `ParticipantTile` |
| **State** | None (pure render) |
| **Props** | `{ participants: RemoteParticipant[]; myLang: string }` |
| **CSS** | `filmstrip` (flex row, overflow-x auto, hidden scrollbar) |

---

### 10.11 BreakoutSidebar (`BreakoutSidebar.tsx`)

| Aspect | Detail |
|---|---|
| **Purpose** | Breakout rooms management sidebar (host only). Select number of rooms (2-4), start/end breakout sessions. |
| **Icons** | Inline CloseIcon |
| **State** | `loading`, `activeBreakoutRooms` (string[]), `numRooms` (2-4), `statusMsg` |
| **Functions** | `handleStartBreakout()` → POST to `/api/breakout` with assignments; `handleEndBreakout()` → POST stop action |

#### States

- **Idle:** Room count selector (2/3/4) + "Start Breakout" button
- **Loading:** "Creating rooms..." status
- **Active:** List of room chips + "End All Breakouts" button
- **Error:** Status message with error text
- **Not host:** Description text explaining breakout rooms are only for hosts

#### Props

```tsx
{ onClose: () => void }
```

---

### 10.12 SelfView (`SelfView.tsx`)

| Aspect | Detail |
|---|---|
| **Purpose** | Compact self-view (PiP-style) rendered outside GalleryView when not in gallery mode. |
| **State** | `cameraOn`, `track`, `displayName` |
| **CSS** | `self-view`, `self-view-video`, `self-view-empty` |

---

## 11. API Routes

All API routes are stateless (Vercel-friendly) serverless functions.

| Route | File | Method | Purpose |
|---|---|---|---|
| `/api/token` | `src/app/api/token/route.ts` | POST | Mints LiveKit access token. Accepts `{ identity, name, room, host }`. Uses `AccessToken` + `RoomServiceClient`. Sets room config: `maxParticipants=40`, empty timeout/departure timeout. Includes `gemini-translator` agent dispatch in room metadata. |
| `/api/invite` | `src/app/api/invite/route.ts` | POST | Sends email invitation via nodemailer. Accepts `{ to, link }`. Reads SMTP config from env vars. |
| `/api/breakout` | `src/app/api/breakout/route.ts` | POST | Creates/ends breakout rooms. Accepts `{ action: "start"\|"stop", roomName, participants, numRooms }`. Uses `RoomServiceClient.createRoom()` to create isolated rooms with per-participant tokens. Sends `BREAKOUT_JOIN` data messages. |
| `/api/moderate` | `src/app/api/moderate/route.ts` | POST | Host moderation actions. Accepts `{ room, target, action: "kick"\|"mute" }`. Uses `RoomServiceClient` to remove participants or mute tracks. |
| `/api/record` | `src/app/api/record/route.ts` | POST | Recording management. Accepts `{ room, action: "start"\|"stop"\|"status" }`. Uses `RoomServiceClient` for recording webhooks. |
| `/api/translate-voice` | `src/app/api/translate-voice/route.ts` | POST | Voice translation proxy. Accepts `{ audio: base64, mimeType, sourceLang, targetLang }`. Sends to Gemini 3.5 Flash `generateContent` endpoint for transcription + translation. Max 5MB base64 payload. |
| `/api/translate-text` | `src/app/api/translate-text/route.ts` | POST | Text translation proxy. Accepts `{ text, sourceLang, targetLang }`. Sends to Gemini for text translation. |

---

## 12. Utility Libraries

| Library | Path | Purpose |
|---|---|---|
| **config** | `src/lib/config.ts` | Shared constants: `MAX_PARTICIPANTS`, `NATIVE_LANG`, `PARTICIPANT_LANG_ATTR`, `ORBIT_VOICE_ECHO_*` |
| **languages** | `src/lib/languages.ts` | 240+ language definitions with codes, flags, names; `PICKER_LANGUAGES` (top 40 for dropdown); `SUPPORTED_LANGUAGES` (all for playground); `getLanguageByCode()` lookup |
| **supabase** | `src/lib/supabase.ts` | Browser Supabase client (`createBrowserClient`) |
| **supabase-server** | `src/lib/supabase-server.ts` | Server-side Supabase client with cookie handling for RSC |
| **permissions** | `src/lib/permissions.ts` | Device detection: `isMobile()`, `isIOS()`, `isAndroid()`, `isPWA()`, `supportsScreenCapture()` |
| **segmenter** | `src/lib/segmenter.ts` | MediaPipe SelfieSegmenter singleton: `initSegmenter()`, `isSegmenterReady()`, `getOrRefreshMask()` |
| **useBackgroundEffect** | `src/lib/useBackgroundEffect.ts` | Canvas compositing hook: RAF loop with MediaPipe mask; supports none/blur/image presets/custom, mirror, studio effect |
| **translationHistory** | `src/lib/translationHistory.ts` | History persistence: `loadHistory()`, `saveHistory()`, `uploadHistoryToSupabase()`, `downloadHistoryFromSupabase()` |
| **reminder** | `src/lib/reminder.ts` | Meeting reminder utilities: `ScheduledMeeting` type, `requestNotificationPermission()`, `scheduleReminder()` |
| **useTranslationRouting** | `src/app/session/[id]/room/useTranslationRouting.ts` | Audio routing hook: subscribes/unsubscribes to human mic tracks + agent translation tracks based on language matching, mute preferences, and translation enabled state |

---

## Page State Summary (All States)

| Page | Loading | Empty | Error | Normal | Edge |
|---|---|---|---|---|---|
| `/auth/login` | Submit button spinner | — | Red error message | Form with toggles | Password visibility toggle |
| `/auth/signup` | Submit button spinner | — | Red error message | Form with confirmation screen | Password match validation |
| `/auth/reset-password` | Submit button spinner | — | Red error message | Form → "check your email" | — |
| `/auth/update-password` | Submit button spinner | — | Red error message | Form → "Password updated" | — |
| `/` | Auth guard loading | No upcoming meetings | joinError | Create/Join/Schedule panels | Auth prompt vs signed-in |
| `/settings` | Spinner while profile loads | — | Camera error (Video tab) | 7-tab settings form | Dirty save state |
| `/history` | Spinner while entries load | Clock icon + CTA | — | Grouped entries list | Search filtering |
| `/session/[id]` | Camera loading spinner | — | Camera access error | Video preview + controls | Model loading overlay |
| `/session/[id]/room` | Connecting spinner | — | Token/connection error | Full meeting room | Breakout room redirect |

---

## Last Updated

2026-06-19 — Reflects all pages, components, icons, state, and routing as of v1.0.2.
