import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { completeSignIn } from './native-auth';
import { setSentryUser } from './sentry';
import { supabase } from './supabase';

interface AuthState {
  session: Session | null;
  /** True until the stored session has been read at startup. */
  loading: boolean;
}

const AuthContext = createContext<AuthState>({ session: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, loading: true });

  useEffect(() => {
    // Fires once with the stored session, then on every sign-in / sign-out.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({ session, loading: false });
      setSentryUser(session?.user.id ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Phone apps: the email link (and Google) open fantavalanga://auth with the session in
  // the address; read it whenever the app is opened that way.
  const url = Linking.useLinkingURL();
  useEffect(() => {
    if (Platform.OS === 'web' || !url) return;
    if (/[#?&](access_token|code)=/.test(url)) void completeSignIn(url);
  }, [url]);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
