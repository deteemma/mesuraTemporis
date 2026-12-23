// Onglet « Saisie » (ADR-0031) : mêmes règles que l'écran web
// (web/src/pages/TimeEntryPage.tsx), mise en page adaptée au téléphone.
// Chronomètre démarré par la recherche combinée Activité→Projet (ADR-0014), avec
// création d'Activité ; renommage sur place (ADR-0015) ; Saisie manuelle ;
// Imputations de la Journée (ADR-0012) regroupées par Activité. Les Imputations
// se modifient dans l'onglet Historique.
import {
  type ActivityDto,
  type ActivityFieldAction,
  type ActivityFieldState,
  type ActivitySearchResultDto,
  type ProjectSummaryDto,
  type StartedTimerDto,
  type StartTimerInput,
  type SuggestionContext,
  type TimeEntryDto,
  durationSeconds,
  formatSeconds,
  formatTimeOfDay,
  groupByActivity,
  initialActivityFieldState,
  parseEnteredRange,
  recentPairs,
  reduceActivityField,
} from '@app/shared';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ActivityNameField } from './ActivityNameField';
import { api } from './api';
import { ApiError } from './api-error';
import { ChoiceField } from './ChoiceField';
import { useI18n } from './i18n';
import { useNotify, useNotifyError, useRefusalMessage } from './notifications';
import { SessionExpiredError } from './session';
import { colors, fieldStyle } from './theme';

const COUNTER_INTERVAL_MS = 1000;

export function EntryScreen() {
  const { t } = useI18n();
  const notify = useNotify();
  const notifyError = useNotifyError();
  const refusalMessage = useRefusalMessage();

  const [projects, setProjects] = useState<ProjectSummaryDto[]>([]);
  const [timer, setTimer] = useState<TimeEntryDto | null>(null);
  const [entries, setEntries] = useState<TimeEntryDto[]>([]);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  // Le Chronomètre a pu être démarré ou arrêté sur le web : tout est relu au
  // retour dans l'application, comme à l'ouverture de l'onglet.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && reload());
    return () => subscription.remove();
  }, [reload]);

  // Projets où créer une Activité en démarrant : ceux où l'on est Affecté (tous pour l'Administrateur).
  useEffect(() => {
    let active = true;
    api.projects().then((list) => active && setProjects(list), notifyError);
    return () => {
      active = false;
    };
  }, [version, notifyError]);

  // Chronomètre et Journée, relus après chaque changement.
  useEffect(() => {
    let active = true;
    Promise.all([api.timer(), api.today()]).then(([status, today]) => {
      if (!active) return;
      setTimer(status.timer);
      setEntries(today);
    }, notifyError);
    return () => {
      active = false;
    };
  }, [version, notifyError]);

  // Compteur à la seconde, recalculé depuis l'heure de début.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!timer) return;
    const tick = () => setNow(Date.now());
    // Premier calcul aussitôt, sans attendre le premier intervalle.
    const first = setTimeout(tick, 0);
    const interval = setInterval(tick, COUNTER_INTERVAL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(interval);
    };
  }, [timer]);
  const counter = timer ? formatSeconds(durationSeconds(timer.startedAt, new Date(now))) : '00:00:00';

  // Un double toucher sur « Démarrer », « Arrêter » ou « Ajouter » n'envoie
  // qu'une demande : les boutons restent inactifs jusqu'à la réponse.
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  async function once(send: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await send();
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  // --- Champ « Activité » (recherche combinée) ---
  const [field, setField] = useState<ActivityFieldState>(initialActivityFieldState);
  const [searchResults, setSearchResults] = useState<ActivitySearchResultDto[]>([]);
  const context = useMemo<SuggestionContext>(
    () => ({
      activities: searchResults,
      assignedProjects: projects.map((p) => ({ id: p.id, name: p.name })),
      recentPairs: recentPairs(entries),
    }),
    [searchResults, projects, entries],
  );
  const apply = (action: ActivityFieldAction) => setField((state) => reduceActivityField(state, action, context));

  function type(text: string) {
    apply({ type: 'SET_TEXT', text });
    if (!text.trim()) {
      setSearchResults([]);
      return;
    }
    api.searchActivities(text).then((results) => {
      setSearchResults(results);
      // Une réponse tardive est ignorée si le texte a changé entre-temps.
      setField((state) =>
        state.text === text ? reduceActivityField(state, { type: 'SET_TEXT', text }, { ...context, activities: results }) : state,
      );
    }, notifyError);
  }

  function announcePrevious(started: StartedTimerDto) {
    const previous = started.previousTimerStopped;
    if (previous?.endedAt) notify(t('NOTIF_CHRONO_PRECEDENT_ARRETE', { heure: formatTimeOfDay(previous.endedAt) }));
  }

  async function start() {
    const resolution = field.resolution;
    if (!resolution) return;
    const body: StartTimerInput = resolution.isNew
      ? { projectId: resolution.projectId, newActivityName: resolution.activity }
      : { projectId: resolution.projectId, activityId: resolution.activityId ?? undefined };
    await once(async () => {
      try {
        announcePrevious(await api.startTimer(body));
        setField(initialActivityFieldState());
        setSearchResults([]);
      } catch (error) {
        notifyError(error);
      }
      reload();
    });
  }

  async function stop() {
    await once(async () => {
      try {
        await api.stopTimer();
      } catch (error) {
        notifyError(error);
      }
      reload();
    });
  }

  // Renommage sur place : le nouveau nom s'applique à toutes les Imputations de
  // l'Activité. Un Projet quitté entre-temps est signalé en notification (E10).
  async function rename(projectId: string, activityId: string, name: string): Promise<string | null> {
    try {
      await api.renameActivity(projectId, activityId, name);
      reload();
      return null;
    } catch (error) {
      if (error instanceof ApiError && error.code === 'PROJET_INTROUVABLE') {
        notifyError(error);
        return null;
      }
      if (isSessionEnded(error)) return null;
      return refusalMessage(error, 'ERREUR_RENOMMAGE_NON_ENREGISTRE');
    }
  }

  // --- Saisie manuelle ---
  const [manualOpen, setManualOpen] = useState(false);
  const [manual, setManual] = useState({ projectId: '', activityId: '', startDate: '', startTime: '', endDate: '', endTime: '' });
  const [manualActivities, setManualActivities] = useState<ActivityDto[]>([]);
  const [manualError, setManualError] = useState<string | null>(null);

  // Activités du Projet choisi, relues à chaque changement de Projet.
  useEffect(() => {
    if (!manual.projectId) return;
    let active = true;
    api.activities(manual.projectId).then((list) => active && setManualActivities(list), notifyError);
    return () => {
      active = false;
    };
  }, [manual.projectId, notifyError]);

  // Comme sur le web : un formulaire incomplet n'est pas envoyé. Dates
  // jj.mm.aaaa et heures 24 h (ADR-0022), lues en heure de Zurich (ADR-0012) ;
  // une date ou une heure illisible, comme un refus du serveur, s'affiche sous
  // le formulaire (E3).
  async function addManual() {
    const { projectId, activityId, startDate, startTime, endDate, endTime } = manual;
    if (!projectId || !activityId || !startDate || !startTime || !endDate || !endTime) return;
    const range = parseEnteredRange({ startDate, startTime, endDate, endTime });
    if ('error' in range) {
      setManualError(t(range.error === 'date' ? 'CHAMP_DATE_ERREUR_INVALIDE' : 'CHAMP_HEURE_ERREUR_INVALIDE'));
      return;
    }
    await once(async () => {
      try {
        await api.addEntry({ projectId, activityId, startedAt: range.startedAt.toISOString(), endedAt: range.endedAt.toISOString() });
        setManual((current) => ({ ...current, startDate: '', startTime: '', endDate: '', endTime: '' }));
        setManualError(null);
        reload();
      } catch (error) {
        if (isSessionEnded(error)) return;
        setManualError(refusalMessage(error, 'ERREUR_MODIFICATION_NON_ENREGISTREE'));
      }
    });
  }
  const setManualField = (name: 'startDate' | 'startTime' | 'endDate' | 'endTime') => (value: string) =>
    setManual((current) => ({ ...current, [name]: value }));

  const groups = useMemo(() => groupByActivity(entries), [entries]);

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title} accessibilityRole="header">
        {t('NAV_SAISIE_TEMPS')}
      </Text>

      <View style={[styles.card, timer && styles.cardActive]}>
        {timer ? (
          <>
            <ActivityNameField
              // Un autre Chronomètre (démarré sur le web) referme un renommage resté ouvert.
              key={timer.id}
              name={timer.activityName}
              textStyle={styles.heroTitle}
              onRename={(name) => rename(timer.projectId, timer.activityId, name)}
            />
            <Text style={styles.muted}>
              {timer.projectName} · {t('SAISIE_EN_COURS_DEPUIS')} {formatTimeOfDay(timer.startedAt)}
            </Text>
            <Text style={styles.counter} accessibilityRole="timer">
              {counter}
            </Text>
            <Pressable
              onPress={() => void stop()}
              disabled={busy}
              accessibilityRole="button"
              accessibilityState={{ disabled: busy }}
              style={[styles.button, styles.danger, busy && styles.disabled]}
            >
              <Text style={styles.buttonText}>{t('SAISIE_BOUTON_ARRETER')}</Text>
            </Pressable>
          </>
        ) : (
          <>
            <TextInput
              style={fieldStyle}
              accessibilityLabel={t('ARIA_NOM_ACTIVITE')}
              placeholder={t('SAISIE_PLACEHOLDER_NOM_ACTIVITE')}
              placeholderTextColor={colors.textMuted}
              autoCorrect={false}
              value={field.text}
              onFocus={() => apply({ type: 'FOCUS' })}
              onChangeText={type}
            />
            {field.suggestions.length > 0 && (
              <View style={styles.suggestions}>
                {field.suggestions.map((suggestion, index) => (
                  <Pressable
                    key={suggestion.type === 'existing' ? suggestion.activityId : 'create'}
                    onPress={() => apply({ type: 'CLICK_SUGGESTION', index })}
                    accessibilityRole="button"
                    style={styles.suggestion}
                  >
                    <Text style={styles.suggestionText}>
                      {suggestion.type === 'existing'
                        ? `${suggestion.name} — ${suggestion.projectName}`
                        : `➕ ${t('SAISIE_SUGGESTION_CREER', { texte: suggestion.text })}`}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
            {field.creation && (
              <ChoiceField
                label={t('ARIA_CHOISIR_PROJET_ACTIVITE')}
                placeholder={t('SAISIE_OPTION_CHOISIR_PROJET')}
                choices={field.creation.availableProjects}
                selectedId={field.creation.chosenProjectId}
                onChoose={(projectId) => apply({ type: 'CHOOSE_CREATION_PROJECT', projectId })}
              />
            )}
            <Pressable
              onPress={() => void start()}
              disabled={!field.resolution || busy}
              accessibilityRole="button"
              accessibilityState={{ disabled: !field.resolution || busy }}
              style={[styles.button, styles.primary, (!field.resolution || busy) && styles.disabled]}
            >
              <Text style={styles.buttonText}>{t('SAISIE_BOUTON_DEMARRER')}</Text>
            </Pressable>
          </>
        )}
      </View>

      <View style={styles.card}>
        <Pressable
          onPress={() => setManualOpen((open) => !open)}
          accessibilityRole="button"
          accessibilityState={{ expanded: manualOpen }}
          style={styles.disclosure}
        >
          <Text style={styles.link}>{t('SAISIE_AJOUTER_MANUELLE')}</Text>
        </Pressable>
        {manualOpen && (
          <>
            <ChoiceField
              label={t('CHAMP_PROJET')}
              placeholder={t('CHAMP_PROJET')}
              choices={projects}
              selectedId={manual.projectId || null}
              onChoose={(projectId) => {
                setManualActivities([]);
                setManual((current) => ({ ...current, projectId, activityId: '' }));
              }}
            />
            <ChoiceField
              label={t('CHAMP_ACTIVITE')}
              placeholder={t('CHAMP_ACTIVITE')}
              choices={manualActivities}
              selectedId={manual.activityId || null}
              onChoose={(activityId) => setManual((current) => ({ ...current, activityId }))}
            />
            <View style={styles.row}>
              <DateTimeInput label={t('CHAMP_DATE_DEBUT')} placeholder={t('CHAMP_DATE_FORMAT')} value={manual.startDate} onChange={setManualField('startDate')} />
              <DateTimeInput label={t('CHAMP_HEURE_DEBUT')} placeholder={t('CHAMP_HEURE_FORMAT')} value={manual.startTime} onChange={setManualField('startTime')} />
            </View>
            <View style={styles.row}>
              <DateTimeInput label={t('CHAMP_DATE_FIN')} placeholder={t('CHAMP_DATE_FORMAT')} value={manual.endDate} onChange={setManualField('endDate')} />
              <DateTimeInput label={t('CHAMP_HEURE_FIN')} placeholder={t('CHAMP_HEURE_FORMAT')} value={manual.endTime} onChange={setManualField('endTime')} />
            </View>
            <Pressable
              onPress={() => void addManual()}
              disabled={busy}
              accessibilityRole="button"
              accessibilityState={{ disabled: busy }}
              style={[styles.button, styles.secondary, busy && styles.disabled]}
            >
              <Text style={styles.secondaryText}>{t('BOUTON_AJOUTER')}</Text>
            </Pressable>
            {manualError && (
              <Text style={styles.error} accessibilityLiveRegion="assertive">
                {manualError}
              </Text>
            )}
          </>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.subtitle} accessibilityRole="header">
          {t('SAISIE_TITRE_ENTREES_JOUR')}
        </Text>
        {groups.length === 0 && <Text style={styles.muted}>{t('SAISIE_AUCUNE_IMPUTATION_JOUR')}</Text>}
        {groups.map((group) => {
          const first = group.entries[0]!;
          return (
            <View key={group.key} style={styles.group}>
              <View style={styles.groupInfo}>
                <ActivityNameField
                  name={first.activityName}
                  textStyle={styles.groupActivity}
                  onRename={(name) => rename(first.projectId, first.activityId, name)}
                />
                <Text style={styles.muted}>{first.projectName}</Text>
              </View>
              <Text style={styles.muted}>({group.entries.length})</Text>
              <Text style={styles.badge}>{formatSeconds(group.totalSeconds)}</Text>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

/** Session coupée : l'écran de connexion revient de lui-même, rien à afficher. */
function isSessionEnded(error: unknown): boolean {
  return error instanceof SessionExpiredError || (error instanceof ApiError && error.status === 401);
}

/** Date jj.mm.aaaa ou heure hh:mm tapée au clavier, comme sur le web (ADR-0022). */
function DateTimeInput({ label, placeholder, value, onChange }: { label: string; placeholder: string; value: string; onChange: (value: string) => void }) {
  return (
    <TextInput
      style={[fieldStyle, styles.grow]}
      accessibilityLabel={label}
      placeholder={placeholder}
      placeholderTextColor={colors.textMuted}
      // Clavier avec le point et les deux-points, que le clavier numérique n'a pas toujours.
      keyboardType="numbers-and-punctuation"
      value={value}
      onChangeText={onChange}
    />
  );
}

const styles = StyleSheet.create({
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
  cardActive: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  heroTitle: { color: colors.text, fontSize: 18, fontWeight: '600' },
  counter: { color: colors.accent, fontSize: 32, fontWeight: '600', fontVariant: ['tabular-nums'] },
  muted: { color: colors.textMuted, fontSize: 14 },
  suggestions: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, borderRadius: 8 },
  suggestion: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 12 },
  suggestionText: { color: colors.text, fontSize: 15 },
  button: { minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  primary: { backgroundColor: colors.accent },
  danger: { backgroundColor: colors.danger },
  secondary: { borderWidth: 1, borderColor: colors.accent },
  disabled: { opacity: 0.5 },
  buttonText: { color: colors.accentContrast, fontSize: 16, fontWeight: '600' },
  secondaryText: { color: colors.accent, fontSize: 16, fontWeight: '600' },
  disclosure: { minHeight: 44, justifyContent: 'center' },
  link: { color: colors.accent, fontSize: 16, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 8 },
  grow: { flex: 1 },
  error: { color: colors.danger, fontSize: 14 },
  group: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  groupInfo: { flex: 1, gap: 2 },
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
