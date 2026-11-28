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

/** Kerala-style two-tier sloping roof with a finial. Also the brand mark. */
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

function small({ size = 16, ...rest }: IconProps) {
  return {
    width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
    strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const,
    "aria-hidden": true, focusable: false, ...rest,
  };
}

export const SearchIcon = (p: IconProps) => (<svg {...small(p)}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>);
export const ArrowIcon = (p: IconProps) => (<svg {...small(p)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>);
export const ExternalIcon = (p: IconProps) => (<svg {...small(p)}><path d="M14 5h5v5M19 5l-8 8M11 7H6a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-5" /></svg>);
export const PinIcon = (p: IconProps) => (<svg {...small(p)}><path d="M12 21s7-6.200 7-11.5a7 7 0 0 0-14 0C5 14.800 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>);
export const ChevronIcon = (p: IconProps) => (<svg {...small(p)}><path d="m6 9 6 6 6-6" /></svg>);
export const InfoIcon = (p: IconProps) => (<svg {...small(p)}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.5v.5" /></svg>);
export const MenuIcon = (p: IconProps) => (<svg {...small(p)}><path d="M4 7h16M4 12h16M4 17h16" /></svg>);

// Evidence status glyphs: shape differs as well as colour, so they do not rely on colour alone.
export const CheckIcon = (p: IconProps) => (<svg {...small(p)}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>);
export const LayersIcon = (p: IconProps) => (<svg {...small(p)}><path d="m12 4 8 4-8 4-8-4z" /><path d="m4 12 8 4 8-4M4 16l8 4 8-4" /></svg>);
export const DocIcon = (p: IconProps) => (<svg {...small(p)}><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4M10 13h5M10 17h5" /></svg>);
export const ScrollIcon = (p: IconProps) => (<svg {...small(p)}><path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" /><path d="M6 6a2 2 0 0 0-2 2v2h2M10 9h5M10 13h5" /></svg>);
export const SplitIcon = (p: IconProps) => (<svg {...small(p)}><path d="M12 21v-7M12 14 6 8V3M12 14l6-6V3M3.5 5.5 6 3l2.5 2.5M15.5 5.5 18 3l2.5 2.5" /></svg>);
export const ClockIcon = (p: IconProps) => (<svg {...small(p)}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>);
