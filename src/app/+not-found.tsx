import { router } from 'expo-router';

import { EmptyState } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/Screen';

export default function NotFound() {
  return (
    <Screen title="Not found">
      <EmptyState icon="compass-outline" title="Page not found" message="That screen doesn’t exist." actionLabel="Go to Today" onAction={() => router.replace('/')} />
    </Screen>
  );
}
