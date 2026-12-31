import { hit } from './hit';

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

export const malkaWhatsapp = `https://wa.me/5491169014504?text=${encodeURIComponent('Hola MalkaDigital, vengo de Menduch.')}`;

/** Where other businesses ask to advertise on Menduch. */
export const advertiseWhatsapp = `https://wa.me/5491169014504?text=${encodeURIComponent('Hola MalkaDigital, vengo de Menduch y quiero publicitar mi negocio.')}`;

/** Counts clicks on the ads and on every link to MalkaDigital, for the ads table of /admin. */
export function countMalkaClicks(): void {
  document.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return;
    if (e.target.closest('.publicita')) return hit('/aviso/publicitar');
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
