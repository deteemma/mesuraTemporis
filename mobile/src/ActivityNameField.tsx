// Renommage d'une Activité sur place (ADR-0015), comme sur le web : toucher le
// nom l'ouvre ; « Terminé » au clavier ou la sortie du champ enregistre ; un nom
// vide annule. Le champ s'agrandit pour montrer le nom entier. Un refus (ex. nom déjà pris) laisse le champ ouvert avec son message.
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, type TextStyle } from 'react-native';
import { useI18n } from './i18n';
import { colors, fieldStyle } from './theme';

interface ActivityNameFieldProps {
  name: string;
  textStyle: TextStyle;
  /** Enregistre le nouveau nom ; renvoie le message d'un refus à afficher, ou `null`. */
  onRename: (name: string) => Promise<string | null>;
}

export function ActivityNameField({ name, textStyle, onRename }: ActivityNameFieldProps) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  // Garde contre la sortie du champ qui suit « Terminé », et contre un double envoi.
  const state = useRef<'closed' | 'editing' | 'saving'>('closed');

  function open() {
    state.current = 'editing';
    setEditing(true);
    setValue(name);
    setError(null);
  }

  function close() {
    state.current = 'closed';
    setEditing(false);
    setValue('');
    setError(null);
  }

  async function confirm() {
    if (state.current !== 'editing') return;
    const trimmed = value.trim();
    if (!trimmed) {
      close();
      return;
    }
    state.current = 'saving';
    const refusal = await onRename(trimmed);
    if (refusal) {
      state.current = 'editing';
      setError(refusal);
    } else {
      close();
    }
  }

  if (!editing) {
    return (
      <Pressable onPress={open} accessibilityRole="button" accessibilityHint={t('ARIA_RENOMMER_ACTIVITE')}>
        <Text style={textStyle}>{name}</Text>
      </Pressable>
    );
  }
  return (
    <>
      <TextInput
        style={[fieldStyle, styles.input]}
        accessibilityLabel={t('ARIA_RENOMMER_ACTIVITE')}
        autoFocus
        value={value}
        // Un nom tient sur une ligne : un retour collé devient une espace.
        onChangeText={(text) => setValue(text.replace(/[\r\n]+/g, ' '))}
        // Plusieurs lignes à l'écran, mais « Terminé » enregistre au lieu d'aller à la ligne.
        multiline
        submitBehavior="blurAndSubmit"
        returnKeyType="done"
        onSubmitEditing={() => void confirm()}
        onBlur={() => void confirm()}
      />
      {error && (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  input: { paddingVertical: 12 },
  error: { color: colors.danger, fontSize: 14 },
});
