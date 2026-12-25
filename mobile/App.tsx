// Coquille de l'application mobile (ADR-0031) : en-tête avec la langue et le
// numéro de version, connexion, puis trois onglets en bas. En ligne seulement :
// sans réseau, un message indique que la connexion est requise. Demande d'accès
// en attente ou refusée : la page de son état seule, comme sur le web (ADR-0028).
import {
  type AccessRequestStatus,
  type AdmissionDto,
  newMobileVersion,
  type PublicConfigDto,
  type UiKey,
  WAITING_PAGE_TEXTS,
} from '@app/shared';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { api } from './src/api';
import { useLogin } from './src/auth';
import { APK_URL, APP_VERSION, fetchPublicConfig } from './src/config';
import { I18nProvider, LanguageSelector, useI18n } from './src/i18n';
import { EntryScreen } from './src/EntryScreen';
import { HistoryScreen } from './src/HistoryScreen';
import { MyProjectsScreen } from './src/MyProjectsScreen';
import { useOnline } from './src/network';
import { NotificationsProvider } from './src/notifications';
import { SessionExpiredError } from './src/session';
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

  const newVersion = newMobileVersion({ installed: APP_VERSION, latest: config?.latestApkVersion, online });

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      {/* Android ne réduit plus l'écran pour le clavier : sans cette marge, il couvrirait le champ en cours de saisie. */}
      <KeyboardAvoidingView behavior="padding" style={styles.keyboard}>
        {newVersion && <NewVersionNotice version={newVersion} />}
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
      </KeyboardAvoidingView>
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

/**
 * Annonce d'un Dernier APK publié plus récent que l'application (ADR-0031) :
 * un lien vers l'APK, rien n'est bloqué.
 */
function NewVersionNotice({ version }: { version: string }) {
  const { t } = useI18n();
  return (
    <View style={styles.notice} accessibilityLiveRegion="polite">
      <Text style={styles.noticeText}>{t('MOBILE_NOUVELLE_VERSION', { numero: version })}</Text>
      <Pressable onPress={() => void Linking.openURL(APK_URL)} accessibilityRole="link" hitSlop={8}>
        <Text style={styles.noticeLink}>{t('MOBILE_TELECHARGER')}</Text>
      </Pressable>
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
  const { t, language } = useI18n();
  const auth = useLogin(config.oidcIssuerUrl, config.mobileClientId, language);

  if (auth.loading) {
    return (
      <>
        <Header />
        <ActivityIndicator style={styles.grow} />
      </>
    );
  }
  if (!auth.signedIn) {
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
          {auth.failed && <Text style={styles.error}>{t('MOBILE_CONNEXION_ECHEC')}</Text>}
        </View>
      </>
    );
  }
  return <SignedIn onLogout={() => void auth.logout()} />;
}

/**
 * Personne connectée : son admission est relue au serveur à chaque ouverture et
 * après chaque connexion. Session coupée par Keycloak (compte supprimé ou
 * désactivé, 30 jours sans utilisation) : la connexion gardée est effacée et
 * l'écran de connexion revient de lui-même.
 */
function SignedIn({ onLogout }: { onLogout: () => void }) {
  const [admission, setAdmission] = useState<AdmissionDto | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    api.admission().then(
      (fresh) => !cancelled && setAdmission(fresh),
      (e: unknown) => {
        if (!cancelled && !(e instanceof SessionExpiredError)) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (!admission) {
    return (
      <>
        <Header onLogout={onLogout} />
        {failed ? <ServerUnreachable onRetry={retry} /> : <ActivityIndicator style={styles.grow} />}
      </>
    );
  }
  if (admission.status !== 'admitted') {
    return <WaitingScreen status={admission.status} email={admission.email} onLogout={onLogout} />;
  }
  return <Tabs onLogout={onLogout} />;
}

/** Page d'attente ou de refus (ADR-0028), mêmes textes que le web : Email et « Se déconnecter ». */
function WaitingScreen({
  status,
  email,
  onLogout,
}: {
  status: AccessRequestStatus;
  email: string | null;
  onLogout: () => void;
}) {
  const { t } = useI18n();
  return (
    <>
      <Header />
      <View style={styles.center}>
        <Text style={styles.title} accessibilityRole="header">
          {t(WAITING_PAGE_TEXTS[status].title)}
        </Text>
        <Text style={styles.message}>{t(WAITING_PAGE_TEXTS[status].message)}</Text>
        {email && <Text style={styles.email}>{t('ATTENTE_EMAIL', { email })}</Text>}
        <Pressable onPress={onLogout} accessibilityRole="button" style={styles.primary}>
          <Text style={styles.primaryText}>{t('NAV_DECONNEXION')}</Text>
        </Pressable>
      </View>
    </>
  );
}

function Tabs({ onLogout }: { onLogout: () => void }) {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>('entry');

  return (
    <NotificationsProvider>
      <Header onLogout={onLogout} />
      {tab === 'entry' ? (
        <EntryScreen />
      ) : tab === 'history' ? (
        <HistoryScreen onRelaunched={() => setTab('entry')} />
      ) : (
        <MyProjectsScreen />
      )}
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
    </NotificationsProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  keyboard: { flex: 1 },
  grow: { flex: 1, padding: 16 },
  header: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.accentSoft,
  },
  noticeText: { flex: 1, color: colors.text, fontSize: 14 },
  noticeLink: { color: colors.accent, fontSize: 14, fontWeight: '600', textDecorationLine: 'underline' },
  version: { alignSelf: 'flex-end', color: colors.textMuted, fontSize: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  appName: { flex: 1, color: colors.text, fontSize: 20, fontWeight: '600' },
  headerButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  headerButtonText: { color: colors.accent, fontSize: 14, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  title: { color: colors.text, fontSize: 18, fontWeight: '600', textAlign: 'center' },
  message: { color: colors.text, fontSize: 15, textAlign: 'center' },
  email: { color: colors.textMuted, fontSize: 15, textAlign: 'center' },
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
