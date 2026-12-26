import type { Preferences } from "src/types/internal/Preferences";
import type { StoredValue } from "src/types/internal/StoredValue";

const isSize = (value: StoredValue | undefined): value is number =>
  typeof value === "number" && Number.isInteger(value) && value > 0;

// Keeps only the fields a stored value spells correctly; anything else is forgotten, never thrown on.
export const parsePreferences = (raw: StoredValue): Preferences => {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return {};
  }

  const { isOpen, position, height, width } = raw;
  const preferences: Preferences = {};

  if (typeof isOpen === "boolean") {
    preferences.isOpen = isOpen;
  }

  if (position === "bottom" || position === "right") {
    preferences.position = position;
  }

  if (isSize(height)) {
    preferences.height = height;
  }

  if (isSize(width)) {
    preferences.width = width;
  }

  return preferences;
};
