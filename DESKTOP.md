# Orbit Meeting — Desktop Web App

> Full architectural guide covering the desktop browser experience (≥1100px viewport).

---

## Table of Contents

1. [Tech Stack](#1-tech-stack)
2. [Frontend Architecture](#2-frontend-architecture)
3. [Backend & Agent Architecture](#3-backend--agent-architecture)
4. [Routing & Page Structure](#4-routing--page-structure)
5. [State Management & Data Flow](#5-state-management--data-flow)
6. [User Flow: Landing → Meeting](#6-user-flow-landing--meeting)
7. [The Meeting Room](#7-the-meeting-room)
8. [Translation System](#8-translation-system)
9. [Recording](#9-recording)
10. [Settings & Persistence](#10-settings--persistence)
11. [Deployment](#11-deployment)

---

## 1. Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js 16 (Turbopack, React 19) |
| **Language** | TypeScript (strict) |
| **Real-time Media** | LiveKit (`livekit-client`, `@livekit/components-react`) |
| **Auth** | Supabase Auth (`@supabase/ssr`, `@supabase/supabase-js`) |
| **Database** | Supabase PostgreSQL |
| **Styling** | Global CSS (`globals.css`, 9674 lines, no CSS Modules or Tailwind) |
| **Desktop Wrapper** | Electron (contextIsolation, preload bridge) |
| **Translation Agent** | Python 3.10+ (LiveKit Agents, Gemini Live API raw WebSocket) |
| **AI Models** | Google Gemini 3.5 Flash (text), Gemini 2.5 Flash Lite (voice) |
| **ML Inference** | MediaPipe Selfie Segmenter (GPU, WASM) |
| **Package Manager** | pnpm (9.x) |

---

## 2. Frontend Architecture

### 2.1 Provider Hierarchy

```
RootLayout
└─ AuthContext (Supabase session)
   └─ UserContext (profile, settings)
      └─ CallContext (LiveKit room state)
         └─ Page Content
```

**AuthContext** — Wraps the entire app. Manages Supabase session via `@supabase/ssr` client. Provides `user`, `signOut`, and loading state. Handles auth callback for email confirmation and password reset.

**UserContext** — Loads/syncs the user's `profiles` table row. Provides `profile` (UserProfile type with all settings) and `updateProfile()`. Anonymous users get a random UUID stored in `localStorage("orbitUserId")`. Falls back silently if the `profiles` table doesn't exist.

**CallContext** — Manages the active LiveKit call. Provides `activeCall`, `setActiveCall`, `leaveCall`. When a call is active, wraps children in `<LiveKitRoom>` with the token, server URL, and connection options.

### 2.2 Key Libraries

| Library | Purpose |
|---|---|
| `livekit-client` | WebRTC media tracks, room management, data channels |
| `@livekit/components-react` | React hooks (`useLocalParticipant`, `useRemoteParticipants`, `useTracks`, `useIsSpeaking`, `useDataChannel`) |
| `@mediapipe/tasks-vision` | Selfie segmentation (person/background ML model) |
| `@supabase/ssr` + `@supabase/supabase-js` | Auth + database queries |
| `nodemailer` | SMTP email sending via invite API |
| `livekit-server-sdk` | Token generation (AccessToken, RoomConfiguration, RoomAgentDispatch) |

### 2.3 Styling Approach

- Single global CSS file (`globals.css`, ~9674 lines)
- No CSS Modules, no Tailwind, no CSS-in-JS
- BEM-like class naming (`preflight-bg-opt--active`, `tile-speaking`)
- CSS custom properties for theming (`--bg`, `--fg`, `--accent`, `--border`)
- Light/dark theme via `html[data-theme="light"]` and `html[data-theme="dark"]`
- System preference detection via `prefers-color-scheme`
- Transition/animation disabled via `prefers-reduced-motion`
- Font system: Inter (body), Geist Mono (code), custom display font
- Desktop viewport is defined as ≥1100px; tablets 820–1100px get compact layouts

---

## 3. Backend & Agent Architecture

### 3.1 API Routes (7 total)

All are stateless Vercel-compatible serverless functions:

| Route | Method | Purpose |
|---|---|---|
| `/api/token` | GET | Mints LiveKit JWT with room agent dispatch, participant grants, and room config |
| `/api/translate-text` | POST | Stateless text translation via Gemini REST (max 2000 chars) |
| `/api/translate-voice` | POST | Stateless voice translation via Gemini + Google TTS |
| `/api/breakout` | POST | Creates/kills breakout rooms, mints sub-room tokens |
| `/api/moderate` | POST | Mute/kick participants via LiveKit Server API |
| `/api/record` | POST | Start/stop LiveKit Egress composite recording (MP4) |
| `/api/invite` | POST | Sends email via nodemailer SMTP with .ics calendar attachment |

### 3.2 Translation Agent (Python)

Located in `translator/`, this is a LiveKit Agents worker running on `uv`:

```
agent.py          → Entry point, RTC session handler ("gemini-translator")
router.py         → Demand-reconciliation engine (per-speaker per-lang sessions)
session.py        → Gemini Live API WebSocket session (audio-in, audio-out)
config.py         → Constants mirroring frontend
audio.py          → Audio frame utils (RMS, resampling)
lexicon.py        → Dialect-specific vocabulary injection (Itawit, Medumba)
```

**Demand model** (router.py):
- For every speaker S with enabled mic: if any listener L has `S.lang != L.lang`, create a session translating S's audio to L's language
- Screen share audio is **always** translated regardless of sharer's language
- 10-second debounce on mute to prevent thrash (config.py: `MIN_MUTED_SECONDS = 10`)

### 3.3 Speech-to-Text Transcription

The session.py connects to Gemini v1beta Live API via **raw WebSocket** (not the `google-genai` SDK). The setup/build-process:
1. First 5s of audio is buffered, transcribed via Gemini, then trimmed to first speech segment
2. Continuous translation prompt includes speaker identification, language pair, glossary terms, and content mode (normal/movie/cinematic_faithful)
3. Each bi-directional audio session handles one speaker → one target language

---

## 4. Routing & Page Structure

| Route | Page Component | Purpose |
|---|---|---|
| `/` | `page.tsx` | Landing: Create/Join/Schedule meeting actions, next meeting reminder |
| `/auth/login` | `auth/login/page.tsx` | Email/password sign-in |
| `/auth/signup` | `auth/signup/page.tsx` | Registration with confirm password |
| `/auth/callback` | `auth/callback/route.ts` | Supabase auth redirect handler |
| `/auth/reset-password` | `auth/reset-password/page.tsx` | Request password reset |
| `/auth/update-password` | `auth/update-password/page.tsx` | Set new password after reset |
| `/session/[id]` | `session/[id]/page.tsx` | Pre-flight: camera preview, device selection, background effects, name/lang |
| `/session/[id]/room` | `session/[id]/room/page.tsx` | Meeting room (thin wrapper → RoomClient → InCall) |
| `/settings` | `settings/page.tsx` | Full settings: General, Audio, Video, Translation, Glossary, Recording |
| `/history` | `history/page.tsx` | Translation history with search, session grouping |
| `404` | `not-found.tsx` | Custom not-found |

---

## 5. State Management & Data Flow

### 5.1 Persistence Layers

| Storage | Use |
|---|---|
| **Supabase `profiles` table** | All user settings: name, theme, language, audio/video prefs, glossary, recording path |
| **Supabase `chat_messages` table** | Chat history per room |
| **Supabase `translation_history` table** | Saved translation entries |
| **localStorage** | `orbitUserId` (anonymous ID), `orbit.customBgs` (uploaded background images) |
| **sessionStorage** | `lt.displayName`, `lt.lang`, `orbitHostRoom`, breakout tokens/identities |
| **URL params** | `?returnTo=` for breakout room navigation |

### 5.2 Data Flow: Joining a Meeting

```
User clicks "Create" on landing page
  → crypto.randomUUID() generates session ID
  → sessionStorage.setItem("orbitHostRoom", id)
  → router.push(`/session/${id}`)
  
PreFlight Page Loads
  → navigator.mediaDevices.getUserMedia() starts camera preview
  → Enumerate devices (cameras, mics, speakers)
  → User selects name, language, camera, background effect
  → On "Enter room":
    → Stop preview stream
    → Store name + lang in sessionStorage
    → router.push(`/session/${id}/room`)

RoomClient Loads
  → Read identity, displayName, initialLang from sessionStorage
  → GET /api/token?room=...&identity=...&name=...&host=true
    → Server mints LiveKit JWT with:
      - RoomAgentDispatch for "gemini-translator"
      - RoomConfiguration (maxParticipants, emptyTimeout, departureTimeout)
      - Participant grants (canPublish, canSubscribe, canUpdateOwnMetadata, roomAdmin)
  → Sets activeCall in CallContext
  → Renders InCall inside LiveKitRoom

InCall Renders
  → LiveKit connects automatically (LiveKitRoom handles token/serverUrl)
  → localParticipant.setAttributes({ lang, orbit_host, orbit_glossary, ... })
  → GalleryView renders LocalTile + ParticipantTile × n
  → ControlBar renders at bottom
  → Sidebar panels toggle as needed
```

### 5.3 Data Flow: Translation

```
Speaker speaks into mic
  → LiveKit audio track published to room
  → Python agent (gemini-translator) receives audio frames
  → TranslationRouter.reconcile_demand() checks:
    - Is speaker mic unmuted?
    - Are there listeners with targetLang != speakerLang?
    - For each (speaker, targetLang) → create/find GeminiSession
  → GeminiSession._run():
    → Open raw WebSocket to Gemini Live API
    → Send audio frames to Gemini
    → Receive translated audio frames back
    → Publish tx:{identity}:{track_source}:{target_lang} audio track
  → Frontend useTranslationRouting.ts:
    - Subscribes to tx tracks where targetLang matches listener's lang
    - Attaches/detaches audio elements for playback
  → Translated audio plays through listener's speaker
  → Captions appear via lk.transcription stream on translation tracks
```

---

## 6. User Flow: Landing → Meeting

### Landing Page (`/`)

Three action buttons centered on a dark card with animated starfield background:

**Create** — Generates a new session ID and navigates to preflight (as host)
**Join** — Opens inline form: paste meeting link/ID → navigate to preflight (as guest)
**Schedule** — Opens scheduling panel: pick topic, date (month/day/year dropdowns), time (HH:MM AM/PM). Shows generated link, share buttons (Email, Gmail, WhatsApp, Outlook calendar deep link), and "Copy invite" button. Sets a browser reminder.

### Pre-Flight Page (`/session/[id]`)

Full camera setup before entering:

- **Video preview**: Live camera feed (16:9) with background effects bar (None/Blur/5 Studio presets/Upload). Mirror toggle + Studio effect toggle. Model loads lazily on first effect selection.
- **Camera selector**: Dropdown of all detected video devices
- **Microphone selector**: All audio input devices
- **Speaker selector**: All audio output devices
- **Profile section**: Name input + language selector
- **Host badge**: Shown if `sessionStorage("orbitHostRoom")` matches current room ID
- **Copy invite link**: Copies full meeting URL to clipboard
- **Enter room / Join call**: Saves name + lang to sessionStorage, navigates to `/session/[id]/room`

### Meeting Room (`/session/[id]/room`)

Loading → token fetch → LiveKit connect → full meeting UI

---

## 7. The Meeting Room

### 7.1 Layout Structure (Desktop ≥1100px)

```
┌──────────────────────────────────────────────────────────────┐
│  Orbit-topbar-desktop                                         │
│  [Orbit Meeting] [Translation: English] [Movie/Normal/Faithful]│
│  [🔊 Translator]         [room-id] [Copy link]                │
├──────────────────────────────────────────────────┬───────────┤
│                                                    │           │
│  GalleryView (stage)                               │ Sidebar   │
│  ┌──────┐ ┌──────┐                                │ Panel     │
│  │Local │ │Remote│                                │           │
│  │Tile  │ │Tile  │                                │ Chat /    │
│  ├──────┤ ├──────┤                                │ Captions /│
│  │Remote│ │Remote│                                │ People /  │
│  │Tile  │ │Tile  │                                │ Translate │
│  └──────┘ └──────┘                                │ Breakout  │
│                                                    │           │
├──────────────────────────────────────────────────┴───────────┤
│  ControlBar                                                  │
│  [Mic] [Cam] [Share] [People] [Chat] [Translate] [Record]    │
│  [Breakout] [React] [Invite] [Settings] [History] [Leave]    │
└──────────────────────────────────────────────────────────────┘
```

### 7.2 Stage Area

**Gallery View** (default) — Responsive CSS grid:
- 1 participant: single large tile centered
- 2 participants: 2 equal tiles
- 3-4 participants: 2×2 grid
- 5-6 participants: 3×2 grid
- 7-9 participants: 3×3 grid
- 10+ participants: scrolling N-column grid

**Screen Share View** — Replaces Gallery when any participant shares their screen. Full-stage display with the screen share feed as the primary visual and small participant tiles overlaid.

**Active Speaker** — (Legacy) Large center tile for the current active speaker with a filmstrip of other participants at the bottom. Not used in the default InCall layout.

### 7.3 Tiles

**LocalTile**: Shows the local user's camera feed. When `video_background` is non-"none", uses MediaPipe segmentation + canvas compositing for virtual background effects (blur, image presets, custom upload). Mirror via canvas transform. Studio effect (brightness/contrast boost). Speaking indicator ring.

**ParticipantTile**: Remote participant video + mic status + language badge (shows speaker's language + translation direction indicator). Host moderation buttons (Request camera, Mute mic, Remove). Speaking indicator.

### 7.4 Header (Desktop Top Bar)

Left side:
- "Orbit Meeting" brand
- Current translation language badge (e.g. "Translation: French")
- Content mode toggle: Normal ↔ Movie dubbing ↔ Cinematic Faithful
- Translator mute/unmute button

Right side:
- Room ID display (monospaced, copyable)
- Copy meeting link button

### 7.5 Sidebar Panels

One at a time, toggled from ControlBar. They slide in from the right side of the stage:

**Participants Panel** — Searchable list with tabs (All / Speaking / Raised). Host: mute, request camera, remove participants, assign to breakout rooms.

**Chat Sidebar** — Real-time messaging via LiveKit data channels + Supabase persistence. Text messages + file/image attachments (uploaded to Supabase storage). Auto-scrolls to latest.

**Translation Panel** — Language and voice selector. Split view: original source text + translated text. Retranslation button with tone adjustment (professional, casual, formal, poetic). Save to history.

**Captions Sidebar** — Live captions stream showing source-language transcript + translated captions from the agent's `lk.transcription` text stream.

**Breakout Rooms Sidebar** — Create/manage sub-rooms. Assign participants. Join/return flow via router navigation with returnTo parameter.

### 7.6 Control Bar

Desktop: horizontal bar at the bottom with labeled icon buttons:

| Group | Buttons |
|---|---|
| Primary | Mic (with caret), Camera (with caret), Share Screen |
| Center | People, Chat, Translate, Record, Breakout, React |
| Right | Invite, Settings, History, Leave |

- Active buttons glow with accent color
- Muted buttons show red indicator
- Mic has a volume-reactive ring animation
- Camera has a device selector dropdown
- React opens a reaction picker (8 emoji: ✋👍👏😂❤️🎉🙌💯) that sends via data channel

### 7.7 Invite Dialog

Overlay with:
- Meeting link bar (read-only + Copy button)
- Share row: Email (`mailto:`), Gmail (web compose), WhatsApp (API send), Outlook (calendar/mail deep link)

### 7.8 Screen Share

Desktop: Standard browser `getDisplayMedia()` API.
Electron: `desktopCapturer.getSources()` with a custom `setDisplayMediaRequestHandler`.
Custom screen share option: select a window/application-specific capture.

---

## 8. Translation System

### 8.1 Three Translation Modes

| Mode | How it Works |
|---|---|
| **Real-time voice** | Python agent streams audio → Gemini → translated audio + captions published as LiveKit tracks |
| **Text translation** | POST /api/translate-text → Gemini REST → plain text response |
| **Voice translation** | POST /api/translate-voice → Gemini + Google TTS → audio URL |

### 8.2 Content Modes

The `orbit_content_type` attribute controls the translation style:

| Mode | What it does |
|---|---|
| **Normal** | Standard faithful translation |
| **Movie** | Dubbing-style: natural idiomatic flow, dramatic pacing, cultural adaptation |
| **Cinematic Faithful** | Preserves original meaning with movie-quality delivery |

### 8.3 Voice Echo

The `orbit_voice_echo` attribute (controlled per-participant) controls whether the translator mimics the original speaker's voice:

- **Clone** (default): Preserves and mimics the original speaker's voice characteristics
- **Assigned**: Uses a specific pre-assigned voice for each speaker
- **Off**: No voice cloning, uses the default synthetic voice

### 8.4 Glossary Support

User-defined glossary entries (source term → preferred translation) are serialized as JSON in the `orbit_glossary` participant attribute. The Gemini agent receives these as part of the system instruction for each session.

---

## 9. Recording

- Triggered from ControlBar Record button
- POST /api/record starts LiveKit Egress composite recording (MP4 with all audio/video tracks)
- Recording status (active/inactive) shown in header
- Save dialog via `showSaveFilePicker()` (desktop secure context) or `<a>` download fallback (HTTP/mobile)
- Electron: IPC bridge `dialog:saveFile` for native save dialog

---

## 10. Settings & Persistence

### Settings Page (`/settings`)

Six tabbed sections on a single page:

| Tab | Settings |
|---|---|
| **General** | Name, email, phone, theme (System/Dark/Light) |
| **Audio** | Default mic, speaker, auto-join audio, noise suppression |
| **Video** | Default camera, video background (None/Blur/Color/Custom), mirror, studio effect, camera off on join |
| **Translation** | Default language, voice, show captions, mute original audio, translated audio playback, content mode |
| **Glossary** | Add/edit/remove term pairs (source → preferred translation) |
| **Recording** | Default save path, auto-start recording |

All settings persist to Supabase `profiles` table via `updateProfile()`. The `video_background` and `mirror_video`/`studio_effect` settings are read by:
- **PreFlight page** — initial camera preview
- **Meeting room (InCall → GalleryView → LocalTile)** — canvas compositing for virtual background

---

## 11. Deployment

### 11.1 Build Modes

```bash
pnpm build    # Standalone (docker) or Vercel-optimized based on VERCEL/CI env
pnpm dev      # Frontend + agent concurrently
```

- On Vercel/CI: `output: undefined` (uses Vercel's default)
- Everywhere else: `output: "standalone"` (Docker copies `.next/standalone`)

### 11.2 Environments

| File | Stores |
|---|---|
| `.env.local` | `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` |
| `translator/.env.local` | Same 3 LiveKit vars + `GEMINI_API_KEY` |
| `.env` (not committed) | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` |

### 11.3 Electron Desktop

Packaged with `electron-builder` (macOS dmg, Windows exe/nsis, Linux AppImage). The main process:
1. Forks `server.js` from the Next.js standalone build on port 3456
2. Creates a BrowserWindow pointing at `http://localhost:3456`
3. Provides native desktopCapturer for screen sharing
4. Exposes IPC handlers for file dialogs
5. First-launch dialog to check/install Ollama

### 11.4 CI/CD

Two GitHub Actions workflows:
- **deploy.yml**: Auto-deploy to Vercel on push/PR to main
- **signed-release.yml**: Signed builds for macOS, Windows, Linux, Android

---

## Key Desktop-Specific Design Decisions

1. **Persistent sidebar**: Side panels slide out from the right without hiding the stage
2. **Full ControlBar**: All 12+ buttons visible at all times (no "more" menu on desktop)
3. **Hover states**: Buttons and tiles have hover transitions (scale, shadow, color shift)
4. **Tile animations**: Tiles have a `tile-enter` animation on mount (translateY + scale)
5. **Modals as overlays**: Share dialog, invite dialog, and screen share dialog are centered overlays (not bottom sheets)
6. **Right-side panel**: Sidebars have fixed width (370px), not full-screen sheets
7. **File save**: Uses `showSaveFilePicker()` (secure context) with native OS file picker
8. **Screen share**: Uses `getDisplayMedia()` for full window/tab selection
