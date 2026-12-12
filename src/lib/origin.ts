// Rejects POSTs sent from another site's page (#1). Browsers set Origin on
// cross-site POSTs; requests without it (e.g. curl) are allowed.
export function isCrossOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  return !!origin && new URL(origin).host !== req.headers.get("host");
}
