import { Screen } from '@/components/screen';
import { SuperLeagueList } from '@/features/standings/super-league-list';

/** Super Lega on its own page (old links); in the app it is a section of Standings since 21/11. */
export default function SuperLeagueScreen() {
  return (
    <Screen>
      <SuperLeagueList />
    </Screen>
  );
}
