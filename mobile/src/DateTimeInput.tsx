// Date jj.mm.aaaa ou heure hh:mm tapée au clavier, comme sur le web (ADR-0022).
import { StyleSheet, TextInput } from 'react-native';
import { colors, fieldStyle } from './theme';

interface DateTimeInputProps {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}

export function DateTimeInput({ label, placeholder, value, onChange }: DateTimeInputProps) {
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
  grow: { flex: 1 },
});
