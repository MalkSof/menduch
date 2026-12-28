/** Behind CloudFront the viewer is the first address of x-forwarded-for. */
export function clientIp(socket: {
  handshake: { headers: Record<string, string | string[] | undefined>; address: string };
}): string {
  const forwarded = socket.handshake.headers['x-forwarded-for'];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim();
  return first || socket.handshake.address;
}
