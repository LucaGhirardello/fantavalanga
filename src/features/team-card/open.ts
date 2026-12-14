import { router } from 'expo-router';
import { Alert } from 'react-native';

import { strings } from '@/constants/strings';

import { teamCardParams } from './team-card';

/**
 * Opens the team card. On the Android app build 8 a tap on another team did nothing
 * (11/12/2026): if opening fails, a message with the reason instead of nothing.
 */
export function openTeamCard(teamId: number, rank?: number, points?: number) {
  try {
    router.push(teamCardParams(teamId, rank, points));
  } catch (e) {
    Alert.alert(strings.teamCard.openError, e instanceof Error ? e.message : String(e));
  }
}

/** Opens the points of a team round by round and race by race (tap on the points, 14/12/2026). */
export function openTeamPoints(teamId: number, name?: string) {
  try {
    router.push({ pathname: '/team-points', params: name ? { id: String(teamId), name } : { id: String(teamId) } });
  } catch (e) {
    Alert.alert(strings.teamCard.openError, e instanceof Error ? e.message : String(e));
  }
}
