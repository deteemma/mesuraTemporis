// Dates jj.mm.aaaa et heures hh:mm tapées au clavier, comme sur le web (ADR-0022).
import type { EnteredRange } from '@app/shared';
import { StyleSheet, TextInput, View } from 'react-native';
import { useI18n } from './i18n';
import { colors, fieldStyle } from './theme';

interface DateTimeInputProps {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}

function DateTimeInput({ label, placeholder, value, onChange }: DateTimeInputProps) {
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

/** Début et fin d'une plage : date et heure de chaque borne, comme sur le web. */
export function RangeInputs({ range, onChange }: { range: EnteredRange; onChange: (field: keyof EnteredRange, value: string) => void }) {
  const { t } = useI18n();
  return (
    <>
      <View style={styles.row}>
        <DateTimeInput label={t('CHAMP_DATE_DEBUT')} placeholder={t('CHAMP_DATE_FORMAT')} value={range.startDate} onChange={(v) => onChange('startDate', v)} />
        <DateTimeInput label={t('CHAMP_HEURE_DEBUT')} placeholder={t('CHAMP_HEURE_FORMAT')} value={range.startTime} onChange={(v) => onChange('startTime', v)} />
      </View>
      <View style={styles.row}>
        <DateTimeInput label={t('CHAMP_DATE_FIN')} placeholder={t('CHAMP_DATE_FORMAT')} value={range.endDate} onChange={(v) => onChange('endDate', v)} />
        <DateTimeInput label={t('CHAMP_HEURE_FIN')} placeholder={t('CHAMP_HEURE_FORMAT')} value={range.endTime} onChange={(v) => onChange('endTime', v)} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', gap: 8 },
});
