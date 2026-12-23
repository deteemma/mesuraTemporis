// Langue de l'interface : mêmes langues et mêmes textes que le web, lus dans
// @app/shared (ADR-0020, ADR-0031). Comme sur le web : la langue mémorisée,
// sinon celle du téléphone si elle est proposée, sinon le français.
import { type Language, LANGUAGES, pickLanguage, type Translate, translate } from '@app/shared';
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { readStoredLanguage, storeLanguage } from './language-store';
import { colors } from './theme';

interface I18n {
  language: Language;
  setLanguage: (language: Language) => void;
  t: Translate;
}

const I18nContext = createContext<I18n | null>(null);

// Hermes expose Intl : pas besoin de module natif pour lire la langue du téléphone.
const initialLanguage = () =>
  readStoredLanguage() ?? pickLanguage(Intl.DateTimeFormat().resolvedOptions().locale);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(initialLanguage);
  const setLanguage = useCallback((next: Language) => {
    storeLanguage(next);
    setLanguageState(next);
  }, []);
  const t = useCallback<Translate>((key, params) => translate(language, key, params), [language]);
  const value = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const i18n = useContext(I18nContext);
  if (!i18n) throw new Error('useI18n() hors de I18nProvider');
  return i18n;
}

/** Bouton portant le code de la langue en cours ; il ouvre la liste des langues. */
export function LanguageSelector() {
  const { language, setLanguage, t } = useI18n();
  const [open, setOpen] = useState(false);
  const label = t('LANGUE_SELECTEUR_LABEL');

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={styles.button}
      >
        <Text style={styles.code}>{language.toUpperCase()}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        {/* Toucher hors de la liste la ferme sans rien changer. */}
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <View style={styles.list} accessibilityLabel={label}>
            {LANGUAGES.map((l) => (
              <Pressable
                key={l.code}
                onPress={() => {
                  setLanguage(l.code);
                  setOpen(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: l.code === language }}
                style={[styles.option, l.code === language && styles.optionActive]}
              >
                <Text style={[styles.optionText, l.code === language && styles.optionTextActive]}>{l.nativeName}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  code: { color: colors.text, fontWeight: '600', fontSize: 14 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', alignItems: 'center', justifyContent: 'center' },
  list: { backgroundColor: colors.surface, borderRadius: 10, paddingVertical: 8, minWidth: 200 },
  option: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 20 },
  optionActive: { backgroundColor: colors.accentSoft },
  optionText: { color: colors.text, fontSize: 16 },
  optionTextActive: { color: colors.accent, fontWeight: '600' },
});
