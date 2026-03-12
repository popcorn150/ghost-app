export function buildLoginRedirect(nextPath?: string) {
  const safeNext = nextPath && nextPath.startsWith("/") ? nextPath : "/dashboard";
  return `/?login=1&next=${encodeURIComponent(safeNext)}`;
}
