import Link from "next/link";

interface BrandMarkProps {
  href?: string;
  showTagline?: boolean;
  size?: "compact" | "default";
}

/**
 * Renders the unmodified official Hidden Brains logo assets retrieved from
 * https://www.hiddenbrains.com/ alongside the clean HB Pulse publication wordmark.
 * Never distorts, recolors, or modifies the official vector paths.
 */
export function BrandMark({
  href = "/today",
  showTagline = false,
  size = "default",
}: BrandMarkProps) {
  const logoHeight = size === "compact" ? "h-6" : "h-7";
  const wordmarkSize = size === "compact" ? "text-[1.05rem]" : "text-[1.15rem]";

  const content = (
    <span className="inline-flex items-center gap-2.5 sm:gap-3">
      {/* Unmodified official Hidden Brains logos swapped via CSS color-scheme */}
      <span className="inline-flex shrink-0 items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/hb-logo-dark.svg"
          alt="Hidden Brains"
          width={226}
          height={50}
          className={`hb-logo-light-mode ${logoHeight} w-auto select-none`}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/hb-logo-white.svg"
          alt="Hidden Brains"
          width={226}
          height={50}
          className={`hb-logo-dark-mode ${logoHeight} w-auto select-none`}
        />
      </span>

      <span
        aria-hidden="true"
        className="h-5 w-px bg-[var(--border-strong)] shrink-0"
      />

      <span className="inline-flex flex-col leading-none">
        <span
          className={`font-editorial font-bold tracking-tight text-ink ${wordmarkSize}`}
        >
          Pulse
        </span>
        {showTagline && (
          <span className="mt-1 text-[0.7rem] tracking-wide text-ink-muted">
            Stay informed. Think ahead.
          </span>
        )}
      </span>
    </span>
  );

  if (!href) {
    return <div className="inline-flex items-center">{content}</div>;
  }

  return (
    <Link
      href={href}
      className="inline-flex items-center rounded-sm focus-visible:outline-offset-4"
      aria-label="HB Pulse — Go to Today"
    >
      {content}
    </Link>
  );
}
