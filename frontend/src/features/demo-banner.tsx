export function DemoBanner() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-[60] border-t border-amber-300/20 bg-[#15120a]/95 px-3 py-2 text-center text-xs text-amber-100 shadow-lg backdrop-blur">
      <strong>Portfolio Demo</strong>
      <span className="mx-2 text-amber-300/70">|</span>
      Sample data. No real transactions.
      <span className="hidden sm:inline"> GhostPlay is no longer an active marketplace.</span>
    </div>
  );
}
