import type { SVGProps } from "react";
import type { SiteType } from "@/lib/types";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 24, ...rest }: IconProps) {
  return {
    width: size, height: size, viewBox: "0 0 48 48", fill: "none", stroke: "currentColor",
    strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const,
    "aria-hidden": true, focusable: false, ...rest,
  };
}

// Marks drawn for this project: the shapes Lucide does not have. Every other icon comes from lucide-react.

/**
 * The brand mark in its compact cut: a two-tier Kerala roof on two pillars with a standing lamp
 * lit between them. Roof and pillars take the text colour; the lamp is always brass.
 * The full logo files, and the script that draws them, are in `/brand` at the repository root.
 */
export function BrandMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="4 3 112 106" fill="currentColor" aria-hidden focusable={false} {...props}>
      <path d="M60 3C60.38 6.15 63.2 7.83 63.2 10.56C63.2 12.35 61.76 13.5 60 13.5C58.24 13.5 56.8 12.35 56.8 10.56C56.8 7.83 59.62 6.15 60 3Z" />
      <path d="M58.9 15.5H61.1C69.18 22.76 76.36 28.45 81.5 30.9L79.6 32H40.4L38.5 30.9C43.64 28.45 50.82 22.76 58.9 15.5Z" />
      <path d="M38 35.5H82C95.67 48.1 107.7 59.45 116 62.4L114.1 63.5H76C70.56 58.4 63.2 51.6 60 46.5C56.8 51.6 49.44 58.4 44 63.5H5.9L4 62.4C12.3 59.45 24.33 48.1 38 35.5Z" />
      <path d="M21.5 67.5h10V102h57V67.5h10V102h9.5v7H12v-7h9.5z" />
      <g fill="var(--color-accent-bright)">
        <path d="M60 50C60.82 56.9 66.8 60.58 66.8 66.56C66.8 70.47 63.74 73 60 73C56.26 73 53.2 70.47 53.2 66.56C53.2 60.58 59.18 56.9 60 50Z" />
        <path d="M45.5 76.5h29c-1.3 4.3-6.3 6.8-14.5 6.8s-13.2-2.5-14.5-6.8z" />
        <path d="M57 82.5h6V94h-6z" />
        <path d="M48 102c.5-5 4.8-8.6 12-8.6s11.5 3.6 12 8.6z" />
      </g>
    </svg>
  );
}

/** Kerala-style two-tier sloping roof with a finial, as a line icon for lists and empty states. */
export function TempleMark(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M24 4.5v4.5" />
      <path d="M11 20 24 9l13 11z" />
      <path d="M5 32l8.5-11h21L43 32z" />
      <path d="M12 32.5V43h24V32.5" />
      <path d="M20.5 43v-5.5a3.5 3.5 0 0 1 7 0V43" />
    </svg>
  );
}

export function GroveMark(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M24 43V25" />
      <path d="M24 31l-6-5M24 27l6-5" />
      <path d="M24 5c7 0 12 5 12 11.5S31 28 24 28 12 23 12 16.5 17 5 24 5z" />
      <path d="M8 43h32" />
      <path d="M36 43v-5.5M34 37.5h4" />
    </svg>
  );
}

export function CaveMark(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M4 42c1-14 6-30 20-30s19 16 20 30z" />
      <path d="M17 42V31a7 7 0 0 1 14 0v11" />
      <path d="M24 12V7" />
    </svg>
  );
}

export function LampMark(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M24 5c2.5 3 3.5 5 3.5 7a3.5 3.5 0 0 1-7 0c0-2 1-4 3.5-7z" />
      <path d="M12 20h24c0 5-5 8-12 8s-12-3-12-8z" />
      <path d="M24 28v9" />
      <path d="M15 43c1-4 4-6 9-6s8 2 9 6z" />
    </svg>
  );
}

/** The mark for a kind of sacred place. */
export function TypeMark({ type, ...props }: IconProps & { type: SiteType }) {
  switch (type) {
    case "kavu": return <GroveMark {...props} />;
    case "cave_temple": return <CaveMark {...props} />;
    case "shrine": return <LampMark {...props} />;
    default: return <TempleMark {...props} />;
  }
}
