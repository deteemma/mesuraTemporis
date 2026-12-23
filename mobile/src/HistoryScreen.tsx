// Onglet « Historique » (ADR-0031) : mêmes règles que le web
// (web/src/pages/TimeEntryPage.tsx et HistorySection.tsx), mise en page adaptée
// au téléphone. En tête, les Imputations terminées de la Journée en cours ;
// puis les Journées précédentes (Europe/Zurich, ADR-0012), paginées par le
// serveur, une Journée n'étant jamais coupée. Édition à la volée avec Scission
// décidée par le serveur (ADR-0013), Relancer, suppression sans confirmation
// comme sur le web, et « + Ajouter une plage » sous un groupe d'une Journée
// précédente, dates pré-remplies avec cette Journée.
import {
  type Day,
  type EnteredRange,
  type HistoryPageDto,
  type TimeEntryDto,
  type TimeEntryGroup,
  type TimeInput,
  type TimerStatusDto,
  dayOf,
  formatDateInput,
  formatSeconds,
  groupByActivity,
  inlineEditInstant,
  parseEnteredRange,
} from '@app/shared';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import { api } from './api';
import { isSessionEnded } from './api-error';
import { DateTimeInput } from './DateTimeInput';
import { EntryLine, RelaunchButton } from './EntryLine';
import { useI18n } from './i18n';
import { useAnnouncePreviousTimer, useNotify, useNotifyError, useRefusalMessage } from './notifications';
import { colors, ui } from './theme';
import { useOnce } from './use-once';

/** Couple Projet/Activité d'un groupe ou d'une Imputation. */
interface ProjectActivity {
  projectId: string;
  activityId: string;
}

/** Formulaire « + Ajouter une plage », ouvert sous un seul groupe d'une seule Journée. */
interface RangeForm extends ProjectActivity, EnteredRange {
  day: Day;
  /** Date ou heure illisible, signalée sous le formulaire. */
  error: string | null;
}

interface HistoryScreenProps {
  /** Un Chronomètre vient d'être relancé : l'application montre l'onglet Saisie. */
  onRelaunched: () => void;
}

export function HistoryScreen({ onRelaunched }: HistoryScreenProps) {
  const { t } = useI18n();
  const notify = useNotify();
  const notifyError = useNotifyError();
  const refusalMessage = useRefusalMessage();
  const announcePrevious = useAnnouncePreviousTimer();
  const { busy, once } = useOnce();

  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  // Une Imputation a pu changer sur le web : tout est relu au retour dans l'application.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && reload());
    return () => subscription.remove();
  }, [reload]);

  // Chronomètre (pour griser Relancer) et Journée en cours.
  const [timer, setTimer] = useState<TimerStatusDto['timer']>(null);
  const [today, setToday] = useState<TimeEntryDto[]>([]);
  useEffect(() => {
    let active = true;
    Promise.all([api.timer(), api.today()]).then(([status, entries]) => {
      if (!active) return;
      setTimer(status.timer);
      setToday(entries);
    }, notifyError);
    return () => {
      active = false;
    };
  }, [version, notifyError]);
  const todayGroups = useMemo(() => groupByActivity(today), [today]);

  // Curseurs des pages visitées : la première n'en a pas ; la dernière est la page affichée.
  const [cursors, setCursors] = useState<(Day | undefined)[]>([undefined]);
  const cursor = cursors[cursors.length - 1];
  const [loaded, setLoaded] = useState<{ cursor: Day | undefined; page: HistoryPageDto } | null>(null);
  useEffect(() => {
    let active = true;
    api.history(cursor).then((page) => active && setLoaded({ cursor, page }), notifyError);
    return () => {
      active = false;
    };
  }, [version, cursor, notifyError]);
  const page = loaded?.page ?? null;
  // « Suivant » attend que la page demandée soit chargée, pour ne jamais sauter de page.
  const nextCursor = loaded && loaded.cursor === cursor ? loaded.page.nextCursor : null;

  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const toggle = (key: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  // Rien à relancer sur le Projet et l'Activité du Chronomètre en cours.
  const isRunning = (pair: ProjectActivity) =>
    !!timer && timer.projectId === pair.projectId && timer.activityId === pair.activityId;

  // Relancer : un Chronomètre démarre aujourd'hui sur le même Projet et la même
  // Activité ; l'Imputation d'origine reste inchangée, le Chronomètre en cours
  // est arrêté et signalé. L'onglet Saisie montre ensuite le Chronomètre.
  async function relaunch(pair: ProjectActivity) {
    await once(async () => {
      try {
        announcePrevious(await api.startTimer({ projectId: pair.projectId, activityId: pair.activityId }));
        onRelaunched();
      } catch (error) {
        notifyError(error);
        reload();
      }
    });
  }

  // Édition à la volée : l'heure saisie est placée sur la Journée de la valeur
  // éditée (heure suisse, règle de @app/shared) ; une Scission est signalée.
  async function editTime(entry: TimeEntryDto, field: 'startedAt' | 'endedAt', time: TimeInput): Promise<string | null> {
    try {
      const edited = await api.editEntry(entry.id, { [field]: inlineEditInstant(entry, field, time) });
      if (edited.split) notify(t('NOTIF_SCISSION', { jour: dayOf(edited.split.startedAt) }));
      reload();
      return null;
    } catch (error) {
      if (isSessionEnded(error)) return null;
      return refusalMessage(error, 'ERREUR_MODIFICATION_NON_ENREGISTREE');
    }
  }

  async function remove(id: string) {
    await once(async () => {
      try {
        await api.removeEntry(id);
      } catch (error) {
        notifyError(error);
      }
      reload();
    });
  }

  // --- « + Ajouter une plage » ---
  const [form, setForm] = useState<RangeForm | null>(null);
  const setFormField = (name: keyof EnteredRange) => (value: string) =>
    setForm((current) => (current ? { ...current, [name]: value } : current));

  // Comme sur le web : un formulaire incomplet n'est pas envoyé ; une date ou une
  // heure illisible s'affiche sous le formulaire, un refus du serveur en notification.
  async function addRange() {
    if (!form) return;
    const { projectId, activityId, startDate, startTime, endDate, endTime } = form;
    if (!startDate || !startTime || !endDate || !endTime) return;
    const range = parseEnteredRange(form);
    if ('error' in range) {
      const error = t(range.error === 'date' ? 'CHAMP_DATE_ERREUR_INVALIDE' : 'CHAMP_HEURE_ERREUR_INVALIDE');
      setForm((current) => (current ? { ...current, error } : current));
      return;
    }
    await once(async () => {
      try {
        await api.addEntry({ projectId, activityId, startedAt: range.startedAt.toISOString(), endedAt: range.endedAt.toISOString() });
        setForm(null);
        reload();
      } catch (error) {
        notifyError(error);
      }
    });
  }

  const scrollRef = useRef<ScrollViewInstance>(null);
  const backToToday = () => scrollRef.current?.scrollTo({ y: 0, animated: true });

  return (
    <ScrollView ref={scrollRef} style={ui.scroll} contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
      <Text style={ui.title} accessibilityRole="header">
        {t('SAISIE_TITRE_HISTORIQUE')}
      </Text>

      <View style={ui.card}>
        <Text style={ui.subtitle} accessibilityRole="header">
          {t('SAISIE_TITRE_ENTREES_JOUR')}
        </Text>
        {todayGroups.length === 0 && <Text style={ui.muted}>{t('SAISIE_AUCUNE_IMPUTATION_JOUR')}</Text>}
        {todayGroups.map((group) => {
          const key = `today::${group.key}`;
          return (
            <Group key={key} group={group} open={expanded.has(key)} onToggle={() => toggle(key)}>
              {group.entries.map((entry) => (
                <EntryLine
                  key={entry.id}
                  entry={entry}
                  disabled={busy}
                  running={isRunning(entry)}
                  onEditTime={(field, time) => editTime(entry, field, time)}
                  onRelaunch={() => void relaunch(entry)}
                  onRemove={() => void remove(entry.id)}
                />
              ))}
            </Group>
          );
        })}
      </View>

      <View style={ui.card}>
        <View style={styles.heading}>
          <Text style={[ui.subtitle, ui.grow]} accessibilityRole="header">
            {t('SAISIE_TITRE_HISTORIQUE')}
          </Text>
          <Pressable onPress={backToToday} accessibilityRole="button" style={styles.link}>
            <Text style={ui.secondaryText}>{t('BOUTON_RETOUR_AUJOURDHUI')}</Text>
          </Pressable>
        </View>

        {page && page.days.length === 0 && <Text style={ui.muted}>{t('SAISIE_AUCUN_HISTORIQUE')}</Text>}

        {(page?.days ?? []).map(({ day, groups }) => (
          <View key={day} style={styles.day}>
            <Text style={styles.date} accessibilityRole="header">
              {formatDateInput(day)}
            </Text>
            {groups.map((group) => {
              const key = `${day}::${group.key}`;
              const formHere = form?.day === day && form.projectId === group.projectId && form.activityId === group.activityId;
              return (
                <Group
                  key={key}
                  group={group}
                  open={expanded.has(key)}
                  onToggle={() => toggle(key)}
                  action={<RelaunchButton disabled={busy || isRunning(group)} onPress={() => void relaunch(group)} />}
                >
                  {group.entries.map((entry) => (
                    <EntryLine
                      key={entry.id}
                      entry={entry}
                      disabled={busy}
                      onEditTime={(field, time) => editTime(entry, field, time)}
                      onRemove={() => void remove(entry.id)}
                    />
                  ))}
                  {formHere ? (
                    <View style={styles.form}>
                      <View style={ui.row}>
                        <DateTimeInput label={t('CHAMP_DATE_DEBUT')} placeholder={t('CHAMP_DATE_FORMAT')} value={form.startDate} onChange={setFormField('startDate')} />
                        <DateTimeInput label={t('CHAMP_HEURE_DEBUT')} placeholder={t('CHAMP_HEURE_FORMAT')} value={form.startTime} onChange={setFormField('startTime')} />
                      </View>
                      <View style={ui.row}>
                        <DateTimeInput label={t('CHAMP_DATE_FIN')} placeholder={t('CHAMP_DATE_FORMAT')} value={form.endDate} onChange={setFormField('endDate')} />
                        <DateTimeInput label={t('CHAMP_HEURE_FIN')} placeholder={t('CHAMP_HEURE_FORMAT')} value={form.endTime} onChange={setFormField('endTime')} />
                      </View>
                      <View style={ui.row}>
                        <Pressable
                          onPress={() => void addRange()}
                          disabled={busy}
                          accessibilityRole="button"
                          accessibilityState={{ disabled: busy }}
                          style={[ui.button, ui.secondary, ui.grow, busy && ui.disabled]}
                        >
                          <Text style={ui.secondaryText}>{t('BOUTON_AJOUTER')}</Text>
                        </Pressable>
                        <Pressable onPress={() => setForm(null)} accessibilityRole="button" style={[ui.button, ui.secondary, ui.grow]}>
                          <Text style={ui.secondaryText}>{t('BOUTON_ANNULER')}</Text>
                        </Pressable>
                      </View>
                      {form.error && (
                        <Text style={ui.error} accessibilityLiveRegion="assertive">
                          {form.error}
                        </Text>
                      )}
                    </View>
                  ) : (
                    <Pressable
                      onPress={() =>
                        setForm({
                          day,
                          projectId: group.projectId,
                          activityId: group.activityId,
                          startDate: formatDateInput(day),
                          startTime: '',
                          endDate: formatDateInput(day),
                          endTime: '',
                          error: null,
                        })
                      }
                      accessibilityRole="button"
                      style={styles.link}
                    >
                      <Text style={ui.secondaryText}>{t('BOUTON_AJOUTER_PLAGE')}</Text>
                    </Pressable>
                  )}
                </Group>
              );
            })}
          </View>
        ))}

        <View style={styles.pagination}>
          <PageButton label={t('BOUTON_PRECEDENT')} disabled={cursors.length === 1} onPress={() => setCursors((current) => current.slice(0, -1))} />
          <Text style={ui.muted}>{t('SAISIE_PAGE_NUMERO', { numero: String(cursors.length) })}</Text>
          <PageButton
            label={t('BOUTON_SUIVANT')}
            disabled={!nextCursor}
            onPress={() => nextCursor && setCursors((current) => [...current, nextCursor])}
          />
        </View>
      </View>
    </ScrollView>
  );
}

/** Groupe Projet/Activité d'une Journée : en-tête dépliable avec le nombre d'Imputations et leur Durée totale. */
function Group({
  group,
  open,
  onToggle,
  action,
  children,
}: {
  group: TimeEntryGroup<TimeEntryDto>;
  open: boolean;
  onToggle: () => void;
  action?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const first = group.entries[0]!;
  return (
    <View style={styles.group}>
      <View style={ui.group}>
        <Pressable
          onPress={onToggle}
          accessibilityRole="button"
          accessibilityLabel={t('ARIA_DEPLIER_GROUPE')}
          accessibilityState={{ expanded: open }}
          style={styles.groupToggle}
        >
          <Text style={styles.chevron}>{open ? '▾' : '▸'}</Text>
          <View style={ui.groupInfo}>
            <Text style={ui.groupActivity}>{first.activityName}</Text>
            <Text style={ui.muted}>{first.projectName}</Text>
          </View>
          <Text style={ui.muted}>({group.entries.length})</Text>
          <Text style={ui.badge}>{formatSeconds(group.totalSeconds)}</Text>
        </Pressable>
        {action}
      </View>
      {open && <View style={styles.entries}>{children}</View>}
    </View>
  );
}

function PageButton({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={[ui.button, ui.secondary, disabled && ui.disabled]}
    >
      <Text style={ui.secondaryText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  link: { minHeight: 44, justifyContent: 'center' },
  day: { gap: 4, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  date: { color: colors.text, fontSize: 15, fontWeight: '600' },
  group: { gap: 4 },
  groupToggle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  chevron: { color: colors.textMuted, fontSize: 16, width: 16 },
  entries: { paddingLeft: 24, gap: 4 },
  form: { gap: 8 },
  pagination: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
});
