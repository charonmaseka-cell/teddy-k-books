/**
 * Teddy K Books logo as SVG: an open book with a K cut into the right page
 * and an amber bookmark.
 *
 * variant="onLight": teal book + teal wordmark, for the cream page.
 * variant="onDark": white book + white wordmark, for the teal sidebar.
 * The PNG in docs/design/ is a reference only; it is not used in the app.
 */
export function Logo({
  variant = "onLight",
  withWordmark = true,
  className = "",
}: {
  variant?: "onLight" | "onDark";
  withWordmark?: boolean;
  className?: string;
}) {
  const book = variant === "onDark" ? "#FFFFFF" : "#0D4042";
  const cut = variant === "onDark" ? "#0D4042" : "#F8F5EE";
  const text = variant === "onDark" ? "text-white" : "text-teal";

  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <svg
        width="44"
        height="48"
        viewBox="0 0 64 60"
        role="img"
        aria-label="Teddy K Books logo"
        className="shrink-0"
      >
        {/* Left page */}
        <path
          d="M6 16 C14 11 23 11 30 15 V49 C23 45 14 45 6 50 Z"
          fill={book}
        />
        {/* Right page */}
        <path
          d="M58 16 C50 11 41 11 34 15 V49 C41 45 50 45 58 50 Z"
          fill={book}
        />
        {/* Text lines on the left page */}
        <g stroke={cut} strokeWidth="2.4" strokeLinecap="round">
          <path d="M11 23.5 L25 22" />
          <path d="M11 30.5 L25 29" />
          <path d="M11 37.5 L25 36" />
        </g>
        {/* K cut out of the right page */}
        <g stroke={cut} strokeWidth="3.6" strokeLinecap="butt" fill="none">
          <path d="M41 24 V43" />
          <path d="M53 24 L44 33.5 L53 43" />
        </g>
        {/* Amber bookmark */}
        <path d="M47 6 H56 V27 L51.5 22.5 L47 27 Z" fill="#EDA439" />
      </svg>
      {withWordmark && (
        <span className={`font-display font-semibold leading-tight ${text}`}>
          <span className="block text-xl">Teddy K</span>
          <span className="block text-xl">Books</span>
        </span>
      )}
    </span>
  );
}
