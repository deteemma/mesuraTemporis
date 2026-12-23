// Coquille de l'application mobile (ADR-0031) : en-tête avec la langue et le
// numéro de version, connexion, puis trois onglets en bas. En ligne seulement :
// sans réseau, un message indique que la connexion est requise.
import type { PublicConfigDto, UiKey } from '@app/shared';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useLogin } from './src/auth';
import { APP_VERSION, fetchPublicConfig } from './src/config';
import { I18nProvider, LanguageSelector, useI18n } from './src/i18n';
import { useOnline } from './src/network';
import { colors } from './src/theme';

/** Nom propre, jamais traduit (ADR-0026). */
const APP_NAME = 'Mesura Temporis';

export default function App() {
  // Android affiche l'application sous les barres d'état et de navigation
  // (bord à bord) : les marges du téléphone viennent de SafeAreaProvider.
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <Root />
      </I18nProvider>
    </SafeAreaProvider>
  );
}

function Root() {
  const online = useOnline();
  const [config, setConfig] = useState<PublicConfigDto | null>(null);
  const [configFailed, setConfigFailed] = useState(false);
  // Chaque appui sur « Réessayer » relance la lecture.
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setConfigFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  // Lue à l'ouverture dès que le réseau est là, et de nouveau à son retour si elle manque.
  const missing = !config;
  useEffect(() => {
    if (online !== true || !missing) return;
    let cancelled = false;
    fetchPublicConfig().then(
      (fresh) => {
        if (cancelled) return;
        setConfigFailed(false);
        setConfig(fresh);
      },
      () => {
        if (!cancelled) setConfigFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [online, missing, attempt]);

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      {online === false ? (
        <>
          <Header />
          <ConnectionRequired />
        </>
      ) : config ? (
        <Main config={config} />
      ) : (
        <>
          <Header />
          {configFailed ? <ServerUnreachable onRetry={retry} /> : <ActivityIndicator style={styles.grow} />}
        </>
      )}
    </SafeAreaView>
  );
}

/** Nom de l'application, langue et, en haut à droite, le numéro de version (ADR-0030). */
function Header({ onLogout }: { onLogout?: () => void }) {
  const { t } = useI18n();
  return (
    <View style={styles.header}>
      <Text style={styles.version}>{t('VERSION_INSTALLEE', { numero: APP_VERSION })}</Text>
      <View style={styles.headerRow}>
        <Text style={styles.appName} accessibilityRole="header">
          {APP_NAME}
        </Text>
        <LanguageSelector />
        {onLogout && (
          <Pressable onPress={onLogout} accessibilityRole="button" style={styles.headerButton}>
            <Text style={styles.headerButtonText}>{t('NAV_DECONNEXION')}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

function ConnectionRequired() {
  const { t } = useI18n();
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      <Text style={styles.title}>{t('MOBILE_CONNEXION_REQUISE_TITRE')}</Text>
      <Text style={styles.message}>{t('MOBILE_CONNEXION_REQUISE_MESSAGE')}</Text>
    </View>
  );
}

function ServerUnreachable({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <View style={styles.center}>
      <Text style={styles.message}>{t('MOBILE_SERVEUR_INJOIGNABLE')}</Text>
      <Pressable onPress={onRetry} accessibilityRole="button" style={styles.primary}>
        <Text style={styles.primaryText}>{t('BOUTON_REESSAYER')}</Text>
      </Pressable>
    </View>
  );
}

type Tab = 'entry' | 'history' | 'myProjects';

const TABS: { tab: Tab; label: UiKey }[] = [
  { tab: 'entry', label: 'MOBILE_ONGLET_SAISIE' },
  { tab: 'history', label: 'SAISIE_TITRE_HISTORIQUE' },
  { tab: 'myProjects', label: 'NAV_MES_PROJETS' },
];

function Main({ config }: { config: PublicConfigDto }) {
  const { t } = useI18n();
  const auth = useLogin(config.oidcIssuerUrl, config.mobileClientId);
  const [tab, setTab] = useState<Tab>('entry');

  if (!auth.session) {
    return (
      <>
        <Header />
        <View style={styles.center}>
          <Pressable
            onPress={() => void auth.login()}
            disabled={!auth.ready}
            accessibilityRole="button"
            style={[styles.primary, !auth.ready && styles.primaryDisabled]}
          >
            <Text style={styles.primaryText}>{t('MOBILE_BOUTON_SE_CONNECTER')}</Text>
          </Pressable>
          {auth.error && <Text style={styles.error}>{t('MOBILE_CONNEXION_ECHEC')}</Text>}
        </View>
      </>
    );
  }

  const current = TABS.find((item) => item.tab === tab) ?? TABS[0]!;
  return (
    <>
      <Header onLogout={auth.logout} />
      {/* Contenu des onglets : tickets suivants (Saisie, Historique, Mes projets). */}
      <View style={styles.grow}>
        <Text style={styles.title} accessibilityRole="header">
          {t(current.label)}
        </Text>
      </View>
      <View style={styles.tabBar} accessibilityRole="tablist">
        {TABS.map((item) => {
          const selected = item.tab === tab;
          return (
            <Pressable
              key={item.tab}
              onPress={() => setTab(item.tab)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={styles.tab}
            >
              <Text style={[styles.tabText, selected && styles.tabTextSelected]}>{t(item.label)}</Text>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  grow: { flex: 1, padding: 16 },
  header: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8 },
  version: { alignSelf: 'flex-end', color: colors.textMuted, fontSize: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  appName: { flex: 1, color: colors.text, fontSize: 20, fontWeight: '600' },
  headerButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  headerButtonText: { color: colors.accent, fontSize: 14, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  title: { color: colors.text, fontSize: 18, fontWeight: '600', textAlign: 'center' },
  message: { color: colors.text, fontSize: 15, textAlign: 'center' },
  error: { color: colors.danger, textAlign: 'center' },
  primary: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 24,
    borderRadius: 10,
    backgroundColor: colors.accent,
  },
  primaryDisabled: { opacity: 0.5 },
  primaryText: { color: colors.accentContrast, fontSize: 16, fontWeight: '600' },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  tab: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  tabText: { color: colors.textMuted, fontSize: 14 },
  tabTextSelected: { color: colors.accent, fontWeight: '600' },
});
