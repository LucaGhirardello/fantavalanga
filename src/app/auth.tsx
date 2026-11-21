import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { Message } from '@/components/screen';
import { strings } from '@/constants/strings';
import { useAuth } from '@/lib/auth';

/**
 * fantavalanga://auth: where the email link and Google bring people back in the apps.
 * The session is read by the AuthProvider; this page waits for it, then opens the app
 * (or goes back to the sign-in page if the link was no longer valid).
 */
export default function AuthReturnScreen() {
  const { session } = useAuth();
  const [late, setLate] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setLate(true), 8000);
    return () => clearTimeout(id);
  }, []);
  if (session) return <Redirect href="/" />;
  if (late) return <Redirect href="/login" />;
  return <Message text={strings.login.signingIn} />;
}
