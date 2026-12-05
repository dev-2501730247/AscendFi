export const THEMES = [
  {
    id: 'botanical-dark',
    name: 'Botanical Dark',
    description: 'Our signature theme — calm, focused and modern.',
    swatches: ['#202923', '#303C32', '#829B82', '#C5B89F'],
    themeColor: '#202923',
  },
  {
    id: 'warm-linen',
    name: 'Warm Linen',
    description: 'A cozy, clean light theme for everyday use.',
    swatches: ['#F2EDE3', '#E4D8C5', '#71836C', '#B5A58C'],
    themeColor: '#F2EDE3',
  },
  {
    id: 'midnight',
    name: 'Midnight',
    description: 'A minimal, high-contrast dark theme.',
    swatches: ['#141416', '#222225', '#A1A1AA', '#3F3F46'],
    themeColor: '#141416',
  },
  {
    id: 'ocean-mist',
    name: 'Ocean Mist',
    description: 'A calm, refreshing theme with muted blue tones.',
    swatches: ['#1E2B32', '#30434B', '#A0BCC3', '#64848E'],
    themeColor: '#1E2B32',
  },
];

export const DEFAULT_THEME = 'botanical-dark';
export const THEME_STORAGE_KEY = 'ascendfi-theme';

export const isThemeId = (value) => THEMES.some((theme) => theme.id === value);
