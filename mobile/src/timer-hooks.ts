// Comportements communs aux onglets Saisie et Historique.
import { type StartedTimerDto, formatTimeOfDay } from '@app/shared';
import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';
import { useI18n } from './i18n';
import { useNotify } from './notifications';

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

/** Le Chronomètre ou les Imputations ont pu changer sur le web : relecture au retour dans l'application. */
export function useReloadOnForeground(reload: () => void): void {
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && reload());
    return () => subscription.remove();
  }, [reload]);
}
