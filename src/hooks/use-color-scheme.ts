import { useAppearance, type Scheme } from '@/lib/appearance';

/** The scheme in use: the phone's, or the one forced from Profile. */
export function useColorScheme(): Scheme {
  return useAppearance().scheme;
}
