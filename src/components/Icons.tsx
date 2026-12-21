import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

function baseProps(props: IconProps): SVGProps<SVGSVGElement> {
  return {
    width: 16,
    height: 16,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    ...props,
  };
}

export function DeckIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <rect x="7" y="4" width="12" height="16" rx="2" />
      <path d="M5 7v11a2 2 0 0 0 2 2h9" />
    </svg>
  );
}

export function SoundOnIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M11 5L6 9H3v6h3l5 4V5z" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M18.8 5.2a9.5 9.5 0 0 1 0 13.6" />
    </svg>
  );
}

export function SoundOffIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M11 5L6 9H3v6h3l5 4V5z" />
      <path d="M21 9l-6 6" />
      <path d="M15 9l6 6" />
    </svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M18 6L6 18" />
      <path d="M6 6l12 12" />
    </svg>
  );
}

export function MirrorIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M7 10V7a5 5 0 0 1 9.33-2.5" />
      <path d="M16 2v4h-4" />
      <path d="M17 14v3a5 5 0 0 1-9.33 2.5" />
      <path d="M8 22v-4h4" />
    </svg>
  );
}

export function SlidersIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <line x1="4" y1="6" x2="20" y2="6" />
      <circle cx="9" cy="6" r="2" fill="var(--bg-surface, #12100e)" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <circle cx="15" cy="12" r="2" fill="var(--bg-surface, #12100e)" />
      <line x1="4" y1="18" x2="20" y2="18" />
      <circle cx="10" cy="18" r="2" fill="var(--bg-surface, #12100e)" />
    </svg>
  );
}

export function CutIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M4 9l8-4 8 4-8 4-8-4z" />
      <path d="M4 13.5l8 4 8-4" />
      <path d="M4 17.5l8 4 8-4" />
    </svg>
  );
}

export function ExportIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M12 3v12" />
      <path d="M8 7l4-4 4 4" />
      <path d="M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
    </svg>
  );
}

export function SparkIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M12 3l1.6 5.2L19 10l-5.4 1.8L12 17l-1.6-5.2L5 10l5.4-1.8L12 3z" />
      <path d="M19 17l.6 1.9L21.5 19.5l-1.9.6L19 22l-.6-1.9-1.9-.6 1.9-.6L19 17z" />
    </svg>
  );
}

export function ShuffleIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M16 3h5v5" />
      <path d="M4 20L21 3" />
      <path d="M21 16v5h-5" />
      <path d="M15 15l6 6" />
      <path d="M4 4l5 5" />
    </svg>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

export function EyeIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="2.6" />
    </svg>
  );
}

export function RefreshIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M20 12a8 8 0 1 1-2.34-5.66" />
      <path d="M20 4v5h-5" />
    </svg>
  );
}

export function AlignIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M6 19V5" />
      <path d="M12 19V5" />
      <path d="M18 19V5" />
      <path d="M4 19h16" />
    </svg>
  );
}
