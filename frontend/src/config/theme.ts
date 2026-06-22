export const UI_COLORS = {
  bg: '#F7F3EA',
  surface: '#FFFFFF',
  secondary: '#F1ECE2',
  border: '#E5DED2',
  text: '#263238',
  muted: '#6B7280',
  primary: '#6F8F72',
  primaryDark: '#4F6F52',
  accent: '#7A8FA6',
  warning: '#D98C45',
  error: '#C85C5C',
  energy: '#8B5E3C',
};

export const withAlpha = (hex: string, alpha: number) => {
  const value = hex.replace('#', '');
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);
  return `rgba(${red},${green},${blue},${alpha})`;
};
