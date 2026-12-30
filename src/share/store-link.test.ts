import { describe, expect, it } from 'vitest';

import { STORE_LINKS } from '../constants/site';
import { appLinkTarget } from './store-link';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23B80 Instagram 400.0.0.0 (iPhone15,2; iOS 19_1; it_IT)';
const ANDROID = 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36 Instagram 400.0.0.0 Android';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

describe('appLinkTarget', () => {
  it('sends each phone to its own store, also from inside Instagram', () => {
    expect(appLinkTarget(IPHONE)).toBe(STORE_LINKS.ios);
    expect(appLinkTarget(ANDROID)).toBe(STORE_LINKS.android);
  });
  it('sends computers and unknown browsers to the page with both buttons', () => {
    expect(appLinkTarget(WINDOWS)).toBe('/scopri');
    expect(appLinkTarget('')).toBe('/scopri');
  });
  it('falls back to the page when a store address is missing', () => {
    expect(appLinkTarget(IPHONE, { ios: '', android: '' })).toBe('/scopri');
    expect(appLinkTarget(ANDROID, { ios: '', android: '' })).toBe('/scopri');
  });
});
