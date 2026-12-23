// Couleurs de l'interface web (web/src/styles.css), reprises pour le mobile.
export const colors = {
  bg: '#f6f8f7',
  surface: '#ffffff',
  border: '#8b8f8d',
  text: '#1c2321',
  textMuted: '#67716c',
  accent: '#17803d',
  accentSoft: '#e6f4ea',
  accentContrast: '#ffffff',
  danger: '#c0362c',
};

/** Champ de saisie ou de choix, commun aux écrans. */
export const fieldStyle = {
  minHeight: 48,
  borderWidth: 1,
  borderColor: colors.border,
  borderRadius: 8,
  paddingHorizontal: 12,
  backgroundColor: colors.surface,
  color: colors.text,
  fontSize: 16,
} as const;
