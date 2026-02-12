
export interface RouletteOption {
  id: string;
  label: string;
  color: string;
  weight: number; // For probability
}

export interface RouletteConfig {
  title: string;
  spinDuration: number; // in seconds
  spinSpeed: number; // multiplier
  enableSound: boolean;
  shortcutEnabled: boolean;
  shortcutKey: string;
  darkMode: boolean;
  streamerMode: boolean; // New property for OBS support
}

export interface SpinResult {
  id: string;
  optionLabel: string;
  timestamp: number;
}
