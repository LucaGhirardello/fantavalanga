import { describe, expect, it } from 'vitest';

import { calendarUrl, webcalUrl } from './file';

describe('calendar file address', () => {
  it('is the public storage URL, and webcal:// for subscribing', () => {
    expect(calendarUrl('https://abc.supabase.co')).toBe('https://abc.supabase.co/storage/v1/object/public/calendar/fantavalanga.ics');
    expect(webcalUrl('https://abc.supabase.co')).toBe('webcal://abc.supabase.co/storage/v1/object/public/calendar/fantavalanga.ics');
  });
});
