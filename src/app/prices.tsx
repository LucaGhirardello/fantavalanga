import { Screen } from '@/components/screen';
import { AthletePicker } from '@/features/athletes/athlete-list';

/** The price list, readable by everyone. */
export default function PricesScreen() {
  return (
    <Screen keyboardShouldPersistTaps="handled">
      <AthletePicker />
    </Screen>
  );
}
