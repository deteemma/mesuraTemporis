// Liste de choix (Projet, Activité) adaptée au téléphone : le champ ouvre la
// liste en fenêtre ; toucher hors de la liste la ferme sans rien changer.
import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from './theme';

export interface Choice {
  id: string;
  name: string;
}

interface ChoiceFieldProps {
  /** Nom accessible du champ et de la liste. */
  label: string;
  /** Texte affiché tant que rien n'est choisi. */
  placeholder: string;
  choices: readonly Choice[];
  selectedId: string | null;
  onChoose: (id: string) => void;
}

export function ChoiceField({ label, placeholder, choices, selectedId, onChoose }: ChoiceFieldProps) {
  const [open, setOpen] = useState(false);
  const selected = choices.find((choice) => choice.id === selectedId);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={selected ? { text: selected.name } : undefined}
        style={styles.field}
      >
        <Text style={[styles.value, !selected && styles.placeholder]} numberOfLines={1}>
          {selected?.name ?? placeholder}
        </Text>
        <Text style={styles.chevron}>▾</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <View style={styles.list} accessibilityLabel={label}>
            <FlatList
              data={choices}
              keyExtractor={(choice) => choice.id}
              renderItem={({ item }) => {
                const active = item.id === selectedId;
                return (
                  <Pressable
                    onPress={() => {
                      onChoose(item.id);
                      setOpen(false);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[styles.option, active && styles.optionActive]}
                  >
                    <Text style={[styles.optionText, active && styles.optionTextActive]}>{item.name}</Text>
                  </Pressable>
                );
              }}
            />
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

export const fieldStyle = {
  minHeight: 48,
  borderWidth: 1,
  borderColor: colors.border,
  borderRadius: 8,
  paddingHorizontal: 12,
  backgroundColor: colors.surface,
  color: colors.text,
  fontSize: 16,
} as const;

const styles = StyleSheet.create({
  field: { ...fieldStyle, flexDirection: 'row', alignItems: 'center', gap: 8 },
  value: { flex: 1, color: colors.text, fontSize: 16 },
  placeholder: { color: colors.textMuted },
  chevron: { color: colors.textMuted, fontSize: 16 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', padding: 24 },
  list: { backgroundColor: colors.surface, borderRadius: 10, paddingVertical: 8, maxHeight: '70%' },
  option: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 20 },
  optionActive: { backgroundColor: colors.accentSoft },
  optionText: { color: colors.text, fontSize: 16 },
  optionTextActive: { color: colors.accent, fontWeight: '600' },
});
