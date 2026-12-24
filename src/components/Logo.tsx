export default function Logo() {
  return (
    <span className="flex items-center gap-2 text-2xl font-bold tracking-tight whitespace-nowrap">
      <svg viewBox="0 0 30 20" className="h-5 w-7.5" aria-hidden>
        <path d="M1 1h28v5.500a3.500 3.500 0 0 0 0 7V19H1v-5.500a3.500 3.500 0 0 0 0-7z" fill="var(--marigold)" />
        <path d="M11 3v14" stroke="#2b1d00" strokeWidth="2" strokeDasharray="2.500 2" />
      </svg>
      TourMate BD
    </span>
  );
}
