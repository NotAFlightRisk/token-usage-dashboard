/** The first snapshot can contain only part of a history. Check the cheap health
 * endpoint until the page has a completed scan, without overlapping requests. */
export function watchFirstScan(refresh: () => Promise<void>) {
  let stopped = false;
  let timer = setTimeout(check, 2000);

  async function check() {
    try {
      const response = await fetch('/healthz');
      if (response.ok && (await response.json()).scannedAt && !stopped) await refresh();
    } catch {
      // A transient network error must not leave the first snapshot on screen.
    }
    if (!stopped) timer = setTimeout(check, 2000);
  }

  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
