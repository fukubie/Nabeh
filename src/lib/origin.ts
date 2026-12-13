// Rejects POSTs sent from another site's page (#1). Browsers set Origin on
// cross-site POSTs; requests without it (e.g. curl) are allowed. An Origin
// that isn't a URL (e.g. "null" from sandboxed iframes) counts as cross-origin.
export function isCrossOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host !== req.headers.get("host");
  } catch {
    return true;
  }
}
