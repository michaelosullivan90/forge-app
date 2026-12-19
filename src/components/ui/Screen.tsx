import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { colors, layout, spacing } from '@/theme/tokens';
import { IconButton } from './Button';
import { Text } from './Text';

interface Props {
  children: ReactNode;
  /** Optional title bar with a back/close button (for stacked screens). */
  title?: string;
  onBack?: () => void;
  backIcon?: 'back' | 'close';
  headerRight?: ReactNode;
  /** Pinned content below the scroll area, e.g. a primary action. */
  footer?: ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  contentStyle?: StyleProp<ViewStyle>;
}

export function Screen({ children, title, onBack, backIcon = 'back', headerRight, footer, scroll = true, edges, contentStyle }: Props) {
  const hasHeader = title !== undefined || onBack !== undefined;
  const back = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));
  const body = <View style={[styles.content, contentStyle]}>{children}</View>;

  return (
    <SafeAreaView style={styles.root} edges={edges ?? (hasHeader ? ['top', 'bottom', 'left', 'right'] : ['top', 'left', 'right'])}>
      {hasHeader ? (
        <View style={styles.header}>
          <IconButton icon={backIcon === 'close' ? 'close' : 'chevron-back'} label={backIcon === 'close' ? 'Close' : 'Go back'} onPress={back} />
          <Text variant="bodyStrong" numberOfLines={1} style={styles.headerTitle} accessibilityRole="header">
            {title ?? ''}
          </Text>
          <View style={styles.headerRight}>{headerRight}</View>
        </View>
      ) : null}
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView style={styles.flex} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {body}
          </ScrollView>
        ) : (
          <View style={[styles.flex, styles.scroll]}>{body}</View>
        )}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerTitle: { flex: 1, textAlign: 'center' },
  headerRight: { minWidth: layout.minTouch, alignItems: 'flex-end' },
  scroll: { flexGrow: 1, alignItems: 'center' },
  content: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: spacing.huge,
    gap: spacing.lg,
  },
  footer: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
    gap: spacing.sm,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
});
