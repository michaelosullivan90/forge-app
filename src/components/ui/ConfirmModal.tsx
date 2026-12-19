/**
 * Cross-platform confirmation dialog. Used instead of Alert.alert so that
 * confirmations also work on web and look consistent with the FORGE brand.
 */
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme/tokens';
import { Button } from './Button';
import { Text } from './Text';

interface Action {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
}

interface Props {
  visible: boolean;
  title: string;
  message: string;
  actions: Action[];
  onDismiss: () => void;
}

export function ConfirmModal({ visible, title, message, actions, onDismiss }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onDismiss} accessibilityLabel="Dismiss dialog">
        <Pressable style={styles.sheet} onPress={() => undefined} accessibilityViewIsModal>
          <Text variant="h3">{title}</Text>
          <Text variant="body" tone="secondary">
            {message}
          </Text>
          <View style={styles.actions}>
            {actions.map((a) => (
              <Button key={a.label} label={a.label} onPress={a.onPress} variant={a.variant ?? 'secondary'} />
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', padding: spacing.xl },
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xxl,
    gap: spacing.md,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
});
