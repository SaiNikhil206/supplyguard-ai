/** Still guide bot (SVG): used for prefers-reduced-motion, no WebGL, and while the 3D bot loads. */
export function StaticBot({ size = 176 }: { size?: number }) {
  return (
    <svg data-testid="guide-bot-static" role="img" aria-label="SupplyGuard guide bot" width={size} height={size} viewBox="0 0 120 120">
      <line x1="60" y1="14" x2="60" y2="28" stroke="#0F52BA" strokeWidth="3" />
      <circle cx="60" cy="12" r="5" fill="#ACDC04" />
      <rect x="30" y="28" width="60" height="44" rx="20" fill="#0F52BA" />
      <rect x="38" y="40" width="44" height="20" rx="10" fill="#0B2A5E" />
      <circle cx="51" cy="50" r="5" fill="#ACDC04" />
      <circle cx="69" cy="50" r="5" fill="#ACDC04" />
      <rect x="40" y="76" width="40" height="30" rx="14" fill="#0F52BA" />
      <circle cx="60" cy="90" r="4" fill="#ACDC04" />
      <rect x="24" y="78" width="12" height="22" rx="6" fill="#0F52BA" />
      <rect x="84" y="78" width="12" height="22" rx="6" fill="#0F52BA" />
    </svg>
  );
}
