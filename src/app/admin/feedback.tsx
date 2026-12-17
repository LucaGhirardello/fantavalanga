import { useEffect, useState } from 'react';

import { Card } from '@/components/card';
import { Message, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { formatDateTime } from '@/lib/format';
import { supabase } from '@/lib/supabase';

const t = strings.admin.feedback;

interface Item {
  id: number;
  message: string;
  language: string | null;
  platform: string | null;
  created_at: string;
  team_name: string | null;
}

/** Admin → Feedback dei giocatori (17/12/2026): the latest 200 messages, newest first. */
export default function AdminFeedback() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    supabase.rpc('admin_feedback').then(({ data, error: e }) => {
      if (e) setError(true);
      else setItems((data as unknown as Item[]) ?? []);
    });
  }, []);

  if (error) return <Message text={t.loadError} />;
  if (!items) return <Message />;
  if (items.length === 0) return <Message text={t.empty} />;

  return (
    <Screen>
      <ThemedText type="small" themeColor="textSecondary">
        {t.count(items.length)}
      </ThemedText>
      {items.map((f) => (
        <Card key={f.id}>
          <ThemedText type="smallBold">
            {f.team_name ?? t.noTeam} · {formatDateTime(f.created_at)}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {[f.language, f.platform].filter(Boolean).join(' · ')}
          </ThemedText>
          <ThemedText selectable>{f.message}</ThemedText>
        </Card>
      ))}
    </Screen>
  );
}
