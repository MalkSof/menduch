import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { offersApp, PLAY_URL } from './lib/in-app';

const root = join(import.meta.dirname, '../public');
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const PHONE = 'Mozilla/5.0 (Linux; Android 16) Chrome/142.0 Mobile';

describe('the Android app', () => {
  afterEach(() => {
    sessionStorage.clear();
    document.documentElement.className = '';
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('is offered only once published, to Android phones, and not inside itself', () => {
    const url = 'https://play.google.com/store/apps/details?id=com.menduch.app';
    expect(offersApp(url, PHONE, false)).toBe(true);
    expect(offersApp('', PHONE, false)).toBe(false);
    expect(offersApp(url, PHONE, true)).toBe(false);
    expect(offersApp(url, 'Mozilla/5.0 (iPhone)', false)).toBe(false);
    expect(PLAY_URL === '' || PLAY_URL === url).toBe(true);
  });

  it.each(['android-app://com.menduch.app/', ''])(
    'is recognised by the pages of public/ (%s)',
    async (referrer) => {
      vi.stubGlobal('navigator', { sendBeacon: () => true });
      vi.spyOn(document, 'referrer', 'get').mockReturnValue(referrer);
      const run = () => {
        vi.resetModules();
        // @ts-expect-error plain script of public/, without types
        return import('../public/hit.js');
      };
      await run();
      const inside = referrer !== '';
      expect(document.documentElement.classList.contains('en-app')).toBe(inside);
      // The next page comes from our own site: the tab remembers.
      document.documentElement.className = '';
      vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://menduch.com/');
      await run();
      expect(document.documentElement.classList.contains('en-app')).toBe(inside);
    },
  );

  it('and the site agree on who they are', () => {
    const gradle = readFileSync(join(root, '../../../android/app/build.gradle'), 'utf8');
    expect(gradle).toContain("applicationId = 'com.menduch.app'");
    const [link] = JSON.parse(read('.well-known/assetlinks.json')) as [
      { target: { package_name: string; sha256_cert_fingerprints: string[] } },
    ];
    expect(link.target.package_name).toBe('com.menduch.app');
    for (const print of link.target.sha256_cert_fingerprints) {
      expect(print).toMatch(/^(?:[0-9A-F]{2}:){31}[0-9A-F]{2}$/);
    }
    expect(read('sw.js')).toContain('/app/sin-conexion.html');
    expect(existsSync(join(root, 'app/sin-conexion.html'))).toBe(true);
  });
});
