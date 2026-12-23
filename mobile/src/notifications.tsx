// Notification transitoire, comme sur le web : les messages s'empilent en bas
// de l'écran et disparaissent seuls après un délai.
import { type StartedTimerDto, type UiKey, formatTimeOfDay } from '@app/shared';
import { createContext, type ReactNode, useCallback, useContext, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ApiError } from './api-error';
import { useI18n } from './i18n';
import { SessionExpiredError } from './session';
import { colors } from './theme';

/** Même délai que le web (web/src/notifications.tsx). */
const NOTIFICATION_DELAY_MS = 4000;

interface Notification {
  id: number;
  message: string;
}

const NotificationsContext = createContext<((message: string) => void) | null>(null);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const nextId = useRef(1);

  const close = useCallback((id: number) => {
    setNotifications((list) => list.filter((notification) => notification.id !== id));
  }, []);
  const notify = useCallback(
    (message: string) => {
      const id = nextId.current++;
      setNotifications((list) => [...list, { id, message }]);
      setTimeout(() => close(id), NOTIFICATION_DELAY_MS);
    },
    [close],
  );

  return (
    <NotificationsContext.Provider value={notify}>
      {children}
      <View style={styles.host} pointerEvents="box-none">
        {notifications.map((notification) => (
          <View key={notification.id} style={styles.toast} accessibilityLiveRegion="polite">
            <Text style={styles.message}>{notification.message}</Text>
            <Pressable
              onPress={() => close(notification.id)}
              accessibilityRole="button"
              accessibilityLabel={t('ARIA_FERMER_NOTIFICATION')}
              style={styles.close}
            >
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>
        ))}
      </View>
    </NotificationsContext.Provider>
  );
}

export function useNotify(): (message: string) => void {
  const notify = useContext(NotificationsContext);
  if (!notify) throw new Error('NotificationsProvider manquant');
  return notify;
}

/**
 * Affiche un refus du serveur : son Code d'erreur traduit dans la langue
 * courante, sinon le message français du serveur (repli, ADR-0021).
 */
export function useNotifyError(): (error: unknown) => void {
  const notify = useNotify();
  const { t } = useI18n();
  return useCallback(
    (error: unknown) => {
      // Session coupée : l'écran de connexion revient de lui-même.
      if (error instanceof SessionExpiredError || (error instanceof ApiError && error.status === 401)) return;
      if (error instanceof ApiError) notify(error.code ? t(error.code) : error.message);
      else notify(t('ERREUR_INTERNE'));
    },
    [notify, t],
  );
}

/** Message d'un refus à afficher sur place : son Code d'erreur traduit, sinon le texte `fallback`. */
export function useRefusalMessage(): (error: unknown, fallback: UiKey) => string {
  const { t } = useI18n();
  return useCallback((error, fallback) => (error instanceof ApiError && error.code ? t(error.code) : t(fallback)), [t]);
}

/** Signale le Chronomètre précédent arrêté par un démarrage, avec son heure d'arrêt. */
export function useAnnouncePreviousTimer(): (started: StartedTimerDto) => void {
  const notify = useNotify();
  const { t } = useI18n();
  return useCallback(
    (started) => {
      const previous = started.previousTimerStopped;
      if (previous?.endedAt) notify(t('NOTIF_CHRONO_PRECEDENT_ARRETE', { heure: formatTimeOfDay(previous.endedAt) }));
    },
    [notify, t],
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 16, right: 16, bottom: 72, gap: 8 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    paddingLeft: 16,
    backgroundColor: colors.text,
  },
  message: { flex: 1, color: colors.accentContrast, fontSize: 15, paddingVertical: 12 },
  closeText: { color: colors.accentContrast, fontSize: 15 },
  close: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
