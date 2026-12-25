import { useCallback } from "react";
import { StyleSheet, View } from "react-native";

import { usePanelStyle } from "@/components/panel";
import { Button } from "@/components/button";
import { Snowball } from "@/components/snowball";
import { ThemedText } from "@/components/themed-text";
import { strings } from "@/constants/strings";
import { EmptyState, SnowcatScene } from '@/features/empty/empty-states';
import { Radius, Spacing } from "@/constants/theme";
import { shownLeagueName, useBlocks } from "@/features/block/blocks";
import { LeaguePhoto } from "@/features/league-photo/league-photo";
import { loadMyLeagues } from "@/features/leagues/api";
import { useAsync } from "@/hooks/use-async";
import { useTheme } from "@/hooks/use-theme";
import { useAuth } from "@/lib/auth";

import { loadSuperLeague } from "./more-api";

const t = strings.superLeague;

/** Super Lega: the leagues ranked by the average points of their teams (public). */
export function SuperLeagueList() {
  const theme = useTheme();
  const panel = usePanelStyle();
  const { session } = useAuth();
  const blocks = useBlocks();
  const load = useCallback(async () => {
    const [rows, mine] = await Promise.all([
      loadSuperLeague(),
      session ? loadMyLeagues().catch(() => []) : Promise.resolve([]),
    ]);
    return { rows, mine: new Set(mine.map((l) => l.id)) };
  }, [session]);
  const { data, error, reload } = useAsync(load, { refreshOnFocus: true });

  if (error) {
    return (
      <View style={styles.block}>
        <ThemedText>{t.loadError}</ThemedText>
        <Button
          label={strings.athletes.retry}
          variant="secondary"
          onPress={reload}
        />
      </View>
    );
  }
  if (!data) {
    return (
      <View style={styles.center}>
        <Snowball />
      </View>
    );
  }
  return (
    <View style={styles.block}>
      <ThemedText type="small" themeColor="textSecondary">
        {t.intro}
      </ThemedText>
      {data.rows.length === 0 && <EmptyState scene={<SnowcatScene />} title={strings.empty.noPointsTitle} text={strings.empty.noPointsText} />}
      {data.rows.length > 0 && (
        <View style={[styles.panel, ...panel]}>
          {data.rows.map((row) => {
            const mine = data.mine.has(row.league_id);
            // Leagues created by a player you blocked: neutral name, no photo (23/12/2026).
            const hidden = blocks.leagues.has(row.league_id);
            const name = shownLeagueName(blocks, row.league_id, row.league_name);
            return (
              <View
                key={row.league_id}
                style={[
                  styles.row,
                  { borderBottomColor: theme.backgroundSelected },
                  mine && { backgroundColor: theme.backgroundElement },
                ]}
              >
                <ThemedText type="smallBold" style={styles.rank}>
                  {row.rank <= 3 ? ["🥇", "🥈", "🥉"][row.rank - 1] : row.rank}
                </ThemedText>
                {/* The league's rounded square (Luca, 11/12): its photo or the initials on blue. */}
                <LeaguePhoto url={hidden ? null : (row.foto_url ?? null)} name={name} size={36} />
                <View style={styles.flex}>
                  <ThemedText
                    type={mine ? "smallBold" : "small"}
                    numberOfLines={1}
                  >
                    {name}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {[t.members(row.members), mine ? t.mine : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </ThemedText>
                </View>
                <ThemedText type="smallBold">
                  {t.average(Number(row.points))}
                </ThemedText>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: Spacing.two,
  },
  center: {
    alignItems: "center",
    padding: Spacing.four,
  },
  panel: {
    borderRadius: Radius.card,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
  },
  rank: {
    width: 32,
    textAlign: "center",
  },
  flex: {
    flex: 1,
  },
});
