/** The static /editor route has no server-side inbox, even when previewed on loopback. */
export function hasLocalInbox(): boolean {
  return (
    ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) &&
    ['http:', 'https:'].includes(location.protocol) &&
    !/^\/editor(?:\/|$)/.test(location.pathname)
  );
}
