// Achievement API names the game will report. Names must match Steamworks App Admin exactly.
// Placeholder list: the real set is a design decision, none is wired to game events yet.
export const ACHIEVEMENTS = Object.freeze({
  FIRST_WINTER: 'ACH_FIRST_WINTER',
  FIRST_SETTLEMENT: 'ACH_FIRST_SETTLEMENT',
  FIRST_LANGUAGE: 'ACH_FIRST_LANGUAGE',
});

// Rich presence: Steam shows the "steam_display" token, localized in App Admin. Keys here are placeholders.
export const PRESENCE = Object.freeze({ display: 'steam_display', status: 'status' });
