import { StyleSheet } from 'react-native';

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

/** Styles communs aux onglets : cartes, boutons, textes, pastille de Durée. */
export const ui = StyleSheet.create({
  scroll: { flex: 1 },
  content: { padding: 16, gap: 16, paddingBottom: 32 },
  title: { color: colors.text, fontSize: 18, fontWeight: '600' },
  subtitle: { color: colors.text, fontSize: 16, fontWeight: '600' },
  card: {
    gap: 12,
    padding: 16,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  muted: { color: colors.textMuted, fontSize: 14 },
  button: { minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  primary: { backgroundColor: colors.accent },
  danger: { backgroundColor: colors.danger },
  secondary: { borderWidth: 1, borderColor: colors.accent },
  disabled: { opacity: 0.5 },
  buttonText: { color: colors.accentContrast, fontSize: 16, fontWeight: '600' },
  secondaryText: { color: colors.accent, fontSize: 16, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 8 },
  grow: { flex: 1 },
  error: { color: colors.danger, fontSize: 14 },
  groupInfo: { flex: 1, gap: 2 },
  /** Sous le nom d'un groupe : Durée, nombre d'Imputations, action éventuelle. */
  groupSummary: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  groupActivity: { color: colors.text, fontSize: 16, fontWeight: '600' },
  badge: {
    color: colors.accent,
    backgroundColor: colors.accentSoft,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontVariant: ['tabular-nums'],
  },
});
