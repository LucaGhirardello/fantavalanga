import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { Message, Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { loadCatalog, saveBonusType, type JuryBonusType } from '@/features/admin/api';
import { validBonusType } from '@/features/admin/validate';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';

const t = strings.admin.catalogScreen;
type Editing = Omit<JuryBonusType, 'updated_at' | 'points'> & { points: string; isNew: boolean };

export default function AdminCatalog() {
  const theme = useTheme();
  const { data, error, reload } = useAsync(loadCatalog);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  if (error) {
    return (
      <Message text={strings.admin.error(error)}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;

  async function save() {
    if (!editing) return;
    if (!validBonusType(editing)) {
      setMessage({ text: t.invalid, error: true });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const { isNew, points, ...type } = editing;
      await saveBonusType({ ...type, label: type.label.trim(), points: Number(points) }, isNew);
      setEditing(null);
      await reload();
      setMessage({ text: strings.admin.saved, error: false });
    } catch (e) {
      setMessage({ text: strings.admin.error(e instanceof Error ? e.message : String(e)), error: true });
    } finally {
      setBusy(false);
    }
  }

  const form = editing && (
    <Card outlined style={styles.form}>
      {editing.isNew && (
        <TextField
          label={t.code}
          value={editing.code}
          autoCapitalize="characters"
          onChangeText={(code) => setEditing({ ...editing, code: code.toUpperCase().replace(/[^A-Z0-9_]/g, '') })}
        />
      )}
      <TextField label={t.label} value={editing.label} maxLength={60} onChangeText={(label) => setEditing({ ...editing, label })} />
      <TextField
        label={t.description}
        value={editing.description}
        onChangeText={(description) => setEditing({ ...editing, description })}
      />
      <TextField
        label={t.points}
        value={editing.points}
        keyboardType="number-pad"
        maxLength={2}
        onChangeText={(points) => setEditing({ ...editing, points })}
      />
      <View style={styles.row}>
        <Chip label={t.active} selected={editing.active} onPress={() => setEditing({ ...editing, active: !editing.active })} />
      </View>
      <Button label={strings.admin.save} onPress={save} loading={busy} />
      <Button label={strings.admin.cancel} variant="secondary" onPress={() => setEditing(null)} />
    </Card>
  );

  const nextOrder = Math.max(0, ...data.map((d) => d.sort_order)) + 1;

  return (
    <Screen>
      <ThemedText type="small" themeColor="textSecondary">
        {t.hint}
      </ThemedText>
      {message && <ThemedText style={message.error ? { color: theme.danger } : undefined}>{message.text}</ThemedText>}
      {editing?.isNew ? (
        form
      ) : (
        <Button
          label={t.add}
          variant="secondary"
          onPress={() =>
            setEditing({ code: '', label: '', description: '', points: '5', active: true, sort_order: nextOrder, isNew: true })
          }
        />
      )}
      {data.map((type) =>
        editing && !editing.isNew && editing.code === type.code ? (
          <View key={type.code}>{form}</View>
        ) : (
          <Card
            key={type.code}
            onPress={() => setEditing({ ...type, points: String(type.points), isNew: false })}
            style={!type.active && styles.inactive}>
            <ThemedText type="smallBold">
              {type.label} · +{type.points}
              {type.active ? '' : ` · ${t.inactive}`}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {type.description}
            </ThemedText>
          </Card>
        ),
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
  },
  inactive: {
    opacity: 0.6,
  },
});
