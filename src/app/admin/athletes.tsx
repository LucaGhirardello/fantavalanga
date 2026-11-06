import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { Message, Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { automaticPhoto, loadAthletes, removePhoto, replacePhoto, saveAthlete, type AdminAthlete } from '@/features/admin/api';
import { Avatar } from '@/features/team/team-builder';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';

const t = strings.admin.athletesScreen;

export default function AdminAthletes() {
  const theme = useTheme();
  const { data, error, reload } = useAsync(loadAthletes);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<{ athlete: AdminAthlete; price: string; note: string; active: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [commons, setCommons] = useState('');
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return (data ?? []).filter((a) => `${a.first_name} ${a.last_name}`.toLowerCase().includes(q)).slice(0, 20);
  }, [data, search]);

  if (error) {
    return (
      <Message text={strings.admin.error(error)}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;

  async function photoAction(action: () => Promise<void>, done: string = strings.admin.saved) {
    if (!editing) return;
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setEditing(null);
      setCommons('');
      await reload();
      setMessage({ text: done, error: false });
    } catch (e) {
      const code = e instanceof Error ? e.message : String(e);
      setMessage({ text: t.photoErrors[code] ?? strings.admin.error(code), error: true });
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!editing) return;
    const price = Number(editing.price);
    const priceChanged = price !== editing.athlete.price;
    if (priceChanged && (!Number.isInteger(price) || price < 5 || price > 35)) {
      setMessage({ text: t.invalidPrice, error: true });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await saveAthlete(editing.athlete.id, {
        active: editing.active,
        price_note: editing.note.trim() || null,
        // The price is fixed once the athlete has raced (SPEC 3.2).
        ...(priceChanged && !editing.athlete.has_raced ? { price } : {}),
      });
      setEditing(null);
      await reload();
      setMessage({ text: strings.admin.saved, error: false });
    } catch (e) {
      setMessage({ text: strings.admin.error(e instanceof Error ? e.message : String(e)), error: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <TextField value={search} onChangeText={setSearch} placeholder={t.search} autoCorrect={false} />
      {message && <ThemedText style={message.error ? { color: theme.danger } : undefined}>{message.text}</ThemedText>}
      {visible.map((a) =>
        editing?.athlete.id === a.id ? (
          <Card key={a.id} outlined style={styles.form}>
            <ThemedText type="smallBold">
              {a.first_name} {a.last_name} ({a.nation})
            </ThemedText>
            {a.has_raced ? (
              <ThemedText type="small" themeColor="textSecondary">
                {strings.athletes.credits}: {a.price} · {t.locked}
              </ThemedText>
            ) : (
              <TextField
                label={t.price}
                value={editing.price}
                keyboardType="number-pad"
                maxLength={2}
                onChangeText={(price) => setEditing({ ...editing, price })}
              />
            )}
            <TextField label={t.priceNote} value={editing.note} onChangeText={(note) => setEditing({ ...editing, note })} />
            <View style={styles.row}>
              <Chip label={t.active} selected={editing.active} onPress={() => setEditing({ ...editing, active: !editing.active })} />
            </View>
            <Button label={strings.admin.save} onPress={save} loading={busy} />
            <Button label={strings.admin.cancel} variant="secondary" onPress={() => setEditing(null)} />

            {/* Photo: Wikimedia Commons only (SPEC 3.2). */}
            <View style={[styles.photoBox, { borderTopColor: theme.backgroundSelected }]}>
              <ThemedText type="smallBold">{t.photo}</ThemedText>
              <View style={styles.photoRow}>
                <Avatar athlete={a} size={64} />
                <View style={styles.flex}>
                  <ThemedText type="small">
                    {a.photo_path ? `${a.photo_file} · ${a.photo_author} · ${a.photo_license}` : t.noPhoto}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {t.photoModes[a.photo_mode] ?? a.photo_mode}
                  </ThemedText>
                </View>
              </View>
              {a.photo_path && (
                <Button label={t.removePhoto} variant="secondary" loading={busy} onPress={() => void photoAction(() => removePhoto(a))} />
              )}
              <TextField
                label={t.replaceLabel}
                value={commons}
                onChangeText={setCommons}
                placeholder={t.replacePlaceholder}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Button
                label={t.replacePhoto}
                variant="secondary"
                loading={busy}
                disabled={commons.trim() === ''}
                onPress={() => void photoAction(() => replacePhoto(a, commons))}
              />
              {a.photo_mode !== 'auto' && (
                <Button
                  label={t.autoPhoto}
                  variant="secondary"
                  loading={busy}
                  onPress={() => void photoAction(() => automaticPhoto(a.id), t.autoPhotoDone)}
                />
              )}
            </View>
          </Card>
        ) : (
          <Card
            key={a.id}
            onPress={() => setEditing({ athlete: a, price: String(a.price), note: a.price_note ?? '', active: a.active })}
            style={styles.photoRow}>
            <Avatar athlete={a} size={36} />
            <View style={styles.flex}>
            <ThemedText type="smallBold">
              {a.first_name} {a.last_name} ({a.nation}) · {a.price} {strings.athletes.credits}
            </ThemedText>
            {(!a.active || a.price_note) && (
              <ThemedText type="small" themeColor="textSecondary">
                {[a.active ? null : `${t.active}: no`, a.price_note].filter(Boolean).join(' · ')}
              </ThemedText>
            )}
            </View>
          </Card>
        ),
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  photoBox: {
    borderTopWidth: 1,
    paddingTop: Spacing.three,
    gap: Spacing.two,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  form: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
  },
});
