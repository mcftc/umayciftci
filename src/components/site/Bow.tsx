/** The mark of the site: the gingham bow on Umay's hat. */
export function Bow({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 44" className={className} aria-hidden="true">
      <defs>
        <pattern id="bow-check" width="9" height="9" patternUnits="userSpaceOnUse">
          <rect width="9" height="9" fill="#fff8f0" />
          <rect width="4.5" height="9" fill="#d92d33" fillOpacity=".55" />
          <rect width="9" height="4.5" fill="#d92d33" fillOpacity=".55" />
        </pattern>
      </defs>
      <g stroke="#b32329" strokeWidth="1.6" strokeLinejoin="round" fill="url(#bow-check)">
        <path d="M29 24 L18 41 L27 40 L33 27 Z" />
        <path d="M35 24 L46 41 L37 40 L31 27 Z" />
        <path d="M31 21 C22 4 5 1 3 9 C1 17 4 31 11 32 C18 33 26 27 31 21 Z" />
        <path d="M33 21 C42 4 59 1 61 9 C63 17 60 31 53 32 C46 33 38 27 33 21 Z" />
      </g>
      <ellipse cx="32" cy="21" rx="6.4" ry="7.4" fill="#d92d33" stroke="#b32329" strokeWidth="1.6" />
    </svg>
  );
}
