// Champ heure 24 h de l'Édition à la volée, comme sur le web (web/src/TimeField.tsx) :
// toucher l'heure l'ouvre ; frappe abrégée (« 9 », « 930 », « 9:30 », « 0930 ») ;
// « Terminé » au clavier ou la sortie du champ valide ; un champ vidé annule.
// Une heure illisible garde le champ ouvert avec son message ; un refus du
// serveur le rouvre sur l'heure soumise. L'heure validée est une heure murale
// suisse (ADR-0012) : c'est l'écran qui la place sur la Journée.
import { formatTimeInput, parseTimeInput, type TimeInput } from '@app/shared';
import { type Ref, useImperativeHandle, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useI18n } from './i18n';
import { colors, fieldStyle } from './theme';

export interface TimeFieldHandle {
  open: () => void;
}

interface TimeFieldProps {
  /** Dernière heure confirmée, hh:mm. */
  value: string;
  label: string;
  /** Enregistre l'heure ; renvoie le message d'un refus du serveur, ou `null`. */
  onValidate: (time: TimeInput, viaSubmit: boolean) => Promise<string | null>;
  ref?: Ref<TimeFieldHandle>;
}

export function TimeField({ value, label, onValidate, ref }: TimeFieldProps) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  // La sortie du champ qui suit « Terminé » ne doit pas valider une seconde fois.
  const editingRef = useRef(false);

  function open() {
    editingRef.current = true;
    setEditing(true);
    setText(value);
    setError(null);
  }
  useImperativeHandle(ref, () => ({ open }));

  function close() {
    editingRef.current = false;
    setEditing(false);
  }

  async function confirm(viaSubmit: boolean) {
    if (!editingRef.current) return;
    if (!text.trim()) {
      close();
      setError(null);
      return;
    }
    const time = parseTimeInput(text);
    if (!time) {
      setError(t('CHAMP_HEURE_ERREUR_INVALIDE'));
      setText(value);
      return;
    }
    const submitted = formatTimeInput(time);
    close();
    setError(null);
    const serverError = await onValidate(time, viaSubmit);
    if (serverError) {
      editingRef.current = true;
      setEditing(true);
      setText(submitted);
      setError(serverError);
    }
  }

  return (
    <View style={styles.wrapper}>
      {editing ? (
        <TextInput
          style={[fieldStyle, styles.input]}
          accessibilityLabel={label}
          autoFocus
          selectTextOnFocus
          keyboardType="numbers-and-punctuation"
          returnKeyType="done"
          value={text}
          onChangeText={setText}
          onSubmitEditing={() => void confirm(true)}
          onBlur={() => void confirm(false)}
        />
      ) : (
        <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={label} style={styles.reading}>
          {/* Clé sur l'heure : Android perd le soulignement d'un texte mis à jour sur place. */}
          <Text key={value} style={styles.readingText}>
            {value}
          </Text>
        </Pressable>
      )}
      {error && (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 4 },
  input: { minWidth: 80, textAlign: 'center' },
  reading: { minHeight: 44, minWidth: 56, justifyContent: 'center', alignItems: 'center' },
  readingText: { color: colors.accent, fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'], textDecorationLine: 'underline' },
  error: { color: colors.danger, fontSize: 13 },
});
