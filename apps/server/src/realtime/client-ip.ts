/**
 * The visitor's address as the CDN saw it. CloudFront appends it to x-forwarded-for, so the last
 * entry is the one a client cannot forge: with the first one, anybody could dodge the limits.
 */
export function clientIp(socket: {
  handshake: { headers: Record<string, string | string[] | undefined>; address: string };
}): string {
  const forwarded = socket.handshake.headers['x-forwarded-for'];
  const last = (Array.isArray(forwarded) ? forwarded.at(-1) : forwarded)?.split(',').at(-1)?.trim();
  return last || socket.handshake.address;
}
