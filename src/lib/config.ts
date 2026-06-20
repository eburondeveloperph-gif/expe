/**
 * Shared frontend constants. Mirrors the agent's `translator/src/config.py`
 * where relevant; keep them in sync if you change either.
 */

// Hard cap on participants per room. The token route also embeds this into
// RoomConfiguration.maxParticipants so the server enforces it.
export const MAX_PARTICIPANTS = 40;

// Sentinel meaning "no translation, native passthrough."
export const NATIVE_LANG = "none";

// Participant attribute carrying each participant's chosen language.
export const PARTICIPANT_LANG_ATTR = "lang";

// --- Voice echo strategy (mirrors translator/src/config.py) ---

// Participant attribute carrying the voice-echo mode for this speaker.
export const ORBIT_VOICE_ECHO_ATTR = "orbit_voice_echo";

// "clone" (default) - preserve the original speaker's voice identity
// (pitch, timbre, vocal effort, breathiness, emotion).
export const ORBIT_VOICE_ECHO_CLONE = "clone";

// "assigned" - assign a distinct voice from the pool by speaker appearance.
export const ORBIT_VOICE_ECHO_ASSIGNED = "assigned";

// "off" - stable voice per speaker, no echo of the source.
export const ORBIT_VOICE_ECHO_OFF = "off";

// Default voice-echo mode applied when the participant attribute is missing.
export const ORBIT_VOICE_ECHO_DEFAULT = ORBIT_VOICE_ECHO_CLONE;
