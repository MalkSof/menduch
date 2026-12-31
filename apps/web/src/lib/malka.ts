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
