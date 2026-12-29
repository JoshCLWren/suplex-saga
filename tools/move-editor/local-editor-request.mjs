export function localEditorRequest(request, purpose) {
  const host = request.headers.host ?? '';
  if (!/^(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i.test(host)) return false;
  if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.socket.remoteAddress)) return false;
  // Normal JSON fetch from the editor, never a third-party form, cross-site fetch or DNS-rebound origin.
  if (
    request.headers.origin &&
    request.headers.origin !== 'http://' + host &&
    request.headers.origin !== 'https://' + host
  )
    return false;
  return (
    request.headers['x-suplex-editor'] === purpose &&
    !['cross-site', 'same-site'].includes(request.headers['sec-fetch-site'])
  );
}
