import { describe, expect, it } from 'vitest';

import { centerSquare, teamInitials } from './initials';

describe('team photo helpers', () => {
  it('cuts the middle square', () => {
    expect(centerSquare(4000, 3000)).toEqual({ originX: 500, originY: 0, width: 3000, height: 3000 });
    expect(centerSquare(1080, 1920)).toEqual({ originX: 0, originY: 420, width: 1080, height: 1080 });
  });
  it('initials of the team', () => {
    expect(teamInitials('Valanga Rosa')).toBe('VR');
    expect(teamInitials('  i paletti della domenica ')).toBe('ID');
    expect(teamInitials('Sciatori')).toBe('SC');
  });
});
