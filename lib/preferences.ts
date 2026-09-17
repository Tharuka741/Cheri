const KEY = "cheri:preferences";

export interface Preferences {
  blurAvatars: boolean;
  typingIndicator: boolean;
}

const DEFAULTS: Preferences = {
  blurAvatars: false,
  typingIndicator: true,
};

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function getPreferences(): Preferences {
  if (!isBrowser()) return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

export function setPreferences(patch: Partial<Preferences>): Preferences {
  const next = { ...getPreferences(), ...patch };
  if (isBrowser()) {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  }
  return next;
}
