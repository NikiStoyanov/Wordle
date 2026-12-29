export interface KeyboardLayoutConfig {
  language: string;
  rows: [string[], string[], string[]];
  letterPattern: RegExp;
}

export const KEYBOARD_LAYOUTS: Record<string, KeyboardLayoutConfig> = {
  en: {
    language: 'en',
    rows: [
      ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
      ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
      ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
    ],
    letterPattern: /^[a-zA-Z]$/,
  },
};

export function getKeyboardLayout(language: string): KeyboardLayoutConfig {
  return KEYBOARD_LAYOUTS[language.toLowerCase()] ?? KEYBOARD_LAYOUTS['en'];
}
