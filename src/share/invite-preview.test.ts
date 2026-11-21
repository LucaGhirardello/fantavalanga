import { describe, expect, it } from 'vitest';

import { cleanInviteCode, invitePreviewText } from './invite-preview';

describe('invite preview', () => {
  it('names the league and its teams', () => {
    expect(invitePreviewText('FantaValanga', { name: 'Amici della neve', members: 6, closed: false })).toEqual({
      title: 'Entra nella lega «Amici della neve» su FantaValanga!',
      description: '6 squadre già dentro. Il fantasy game gratuito della Coppa del Mondo di sci alpino: scegli 6 sciatori e sfida gli amici.',
    });
    expect(invitePreviewText('FantaValanga', { name: 'Solo io', members: 1, closed: false })?.description.startsWith('1 squadra')).toBe(true);
  });
  it('no preview for closed or unknown leagues (the generic one stays)', () => {
    expect(invitePreviewText('FantaValanga', { name: 'X', members: 3, closed: true })).toBeNull();
    expect(invitePreviewText('FantaValanga', null)).toBeNull();
  });
  it('cleans the code', () => {
    expect(cleanInviteCode(' k7px-3m ')).toBe('K7PX3M');
    expect(cleanInviteCode('ab')).toBeNull();
    expect(cleanInviteCode(null)).toBeNull();
  });
});
