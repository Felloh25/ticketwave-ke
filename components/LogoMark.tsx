// The TicketWave KE logo: a W drawn as two waves in a green square.
// Colours are fixed (not theme classes) so it looks the same everywhere.
export function LogoMark({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="4 4 56 56" className={"flex-shrink-0 " + className} aria-hidden="true">
      <rect x="4" y="4" width="56" height="56" rx="16" fill="#4ade80" />
      <path d="M14 22q4 22 9 22t9-16q4 16 9 16t9-22" fill="none" stroke="#0a0a0a" strokeWidth={size < 24 ? 8 : 6} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
