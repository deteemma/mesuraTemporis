// Ligne d'une Imputation terminée, comme sur le web (web/src/EntryLine.tsx) :
// début et fin éditables sur place, Durée, Relancer (Journée en cours) et
// suppression immédiate, sans confirmation, comme sur le web. Le Projet et
// l'Activité sont dans l'en-tête du groupe : la ligne ne les répète pas.
import { type TimeEntryDto, type TimeInput, durationSeconds, formatSeconds, formatTimeOfDay } from '@app/shared';
import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useI18n } from './i18n';
import { colors, ui } from './theme';
import { TimeField, type TimeFieldHandle } from './TimeField';

interface EntryLineProps {
  entry: TimeEntryDto;
  disabled: boolean;
  running?: boolean;
  onEditTime: (field: 'startedAt' | 'endedAt', time: TimeInput) => Promise<string | null>;
  /** Absent dans les Journées précédentes : on y Relance depuis l'en-tête du groupe, comme sur le web. */
  onRelaunch?: () => void;
  onRemove: () => void;
}

export function EntryLine({ entry, disabled, running, onEditTime, onRelaunch, onRemove }: EntryLineProps) {
  const { t } = useI18n();
  const endField = useRef<TimeFieldHandle>(null);
  const endedAt = entry.endedAt!;
  return (
    <View style={styles.line}>
      <TimeField
        value={formatTimeOfDay(entry.startedAt)}
        label={t('ARIA_MODIFIER_HEURE_DEBUT')}
        onValidate={(time, viaSubmit) => {
          // « Terminé » sur le début enchaîne sur la fin, comme Entrée sur le web.
          if (viaSubmit) endField.current?.open();
          return onEditTime('startedAt', time);
        }}
      />
      <Text style={ui.muted}>→</Text>
      <TimeField ref={endField} value={formatTimeOfDay(endedAt)} label={t('ARIA_MODIFIER_HEURE_FIN')} onValidate={(time) => onEditTime('endedAt', time)} />
      <View style={ui.grow} />
      <Text style={ui.badge}>{formatSeconds(durationSeconds(entry.startedAt, endedAt))}</Text>
      {onRelaunch && <RelaunchButton disabled={disabled || !!running} onPress={onRelaunch} />}
      <Pressable
        onPress={onRemove}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={t('ARIA_SUPPRIMER_IMPUTATION')}
        accessibilityState={{ disabled }}
        style={[styles.remove, disabled && ui.disabled]}
      >
        <Text style={styles.removeText}>✕</Text>
      </Pressable>
    </View>
  );
}

/** Bouton « Relancer », sur une ligne ou sur l'en-tête d'un groupe. */
export function RelaunchButton({ disabled, onPress }: { disabled: boolean; onPress: () => void }) {
  const { t } = useI18n();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={t('ARIA_RELANCER')}
      accessibilityState={{ disabled }}
      style={[styles.relaunch, disabled && ui.disabled]}
    >
      <Text style={styles.relaunchText}>{t('BOUTON_RELANCER')}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, minHeight: 48 },
  relaunch: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  relaunchText: { color: colors.accent, fontSize: 14, fontWeight: '600' },
  remove: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  removeText: { color: colors.danger, fontSize: 18, fontWeight: '600' },
});
