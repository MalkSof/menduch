import { hit } from './hit';
import { locale } from './locale';

/**
 * Links to MalkaDigital (the studio behind Menduch), tagged with UTM parameters so
 * each placement can be measured in analytics.
 */
export type MalkaPlacement = 'footer' | 'lobby' | 'agents' | 'consent' | 'result';

export function malkaUrl(placement: MalkaPlacement): string {
  const params = new URLSearchParams({
    utm_source: 'menduch',
    utm_medium: placement,
    utm_campaign: 'menduch-launch',
  });
  return `https://malkadigital.com/?${params.toString()}`;
}

export const malkaWhatsapp = `https://wa.me/5491169014504?text=${encodeURIComponent(locale === 'en' ? 'Hi MalkaDigital, I found you on Menduch.' : 'Hola MalkaDigital, vengo de Menduch.')}`;

/** The page that shows other businesses their sign inside the games. */
export const ADVERTISE = '/publicidad-en-los-juegos/';

/** Where they ask for it. */
export const advertiseWhatsapp = `https://wa.me/5491169014504?text=${encodeURIComponent(locale === 'en' ? 'Hi MalkaDigital, I found you on Menduch and I want to advertise my business.' : 'Hola MalkaDigital, vengo de Menduch y quiero publicitar mi negocio.')}`;

/** MalkaDigital's channel: programming, starting a business and personal growth. */
export const malkaYoutube = 'https://www.youtube.com/@Malka_Digital';

/** Counts clicks on the ads, the YouTube channel and every link to MalkaDigital, for the ads table of /admin. */
export function countMalkaClicks(): void {
  document.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return;
    if (e.target.closest('.pedir-aviso')) return hit('/aviso/publicitar');
    if (e.target.closest(`a[href="${malkaYoutube}"]`)) return hit('/aviso/youtube');
    const link = e.target.closest<HTMLAnchorElement>(
      '.malka-ad a, a[href^="https://malkadigital.com"]',
    );
    if (!link) return;
    const place =
      link.closest<HTMLElement>('.malka-ad')?.dataset.place ??
      new URL(link.href).searchParams.get('utm_medium');
    if (place) hit(`/aviso/${place}`);
  });
}
