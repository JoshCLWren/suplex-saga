// Only the local --serve bundle can enable this. Production receives false.
declare const __LOCAL_DEV__: boolean;
export function requestsIndiePlaytest(dev: boolean, url: URL): boolean {
  return (
    dev && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) && url.searchParams.get('playtest') === 'indie'
  );
}
const sessionIsDisposable =
  typeof __LOCAL_DEV__ !== 'undefined' &&
  __LOCAL_DEV__ &&
  typeof location !== 'undefined' &&
  requestsIndiePlaytest(true, new URL(location.href));

export function indiePlaytestActive(): boolean {
  return sessionIsDisposable;
}

export function localDevEnabled(): boolean {
  return (
    typeof __LOCAL_DEV__ !== 'undefined' &&
    __LOCAL_DEV__ &&
    typeof location !== 'undefined' &&
    ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)
  );
}
