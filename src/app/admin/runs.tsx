import { useState } from 'react';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Message, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { loadRuns } from '@/features/admin/api';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { formatDateTime } from '@/lib/format';

const t = strings.admin.runsScreen;

export default function AdminRuns() {
  const theme = useTheme();
  const { data, error, reload, loading } = useAsync(loadRuns);
  const [open, setOpen] = useState<number | null>(null);

  if (error) {
    return (
      <Message text={strings.admin.error(error)}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;

  return (
    <Screen>
      <Button label={strings.athletes.retry} variant="secondary" onPress={reload} loading={loading} />
      {data.length === 0 && <ThemedText>{t.empty}</ThemedText>}
      {data.map((run) => {
        const log = ((run.summary as { log?: string[] } | null)?.log ?? []).filter((l) => typeof l === 'string');
        const state = run.ok === null ? t.running : run.ok ? t.ok : t.failed;
        return (
          <Card key={run.id} onPress={() => setOpen(open === run.id ? null : run.id)}>
            <ThemedText type="smallBold" style={run.ok === false ? { color: theme.danger } : undefined}>
              {formatDateTime(run.started_at)} · {state}
            </ThemedText>
            {(open === run.id ? log : log.slice(-1)).map((line, i) => (
              <ThemedText key={i} type="small" themeColor="textSecondary">
                {line}
              </ThemedText>
            ))}
          </Card>
        );
      })}
    </Screen>
  );
}
