import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function svgProps(size = 18, className?: string): SVGProps<SVGSVGElement> {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.85,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    className,
  };
}

export function DashboardIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </svg>
  );
}

export function UsersIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

export function PaymentsIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <line x1="2" y1="10" x2="22" y2="10" />
      <line x1="6" y1="15" x2="10" y2="15" />
    </svg>
  );
}

export function ShieldCheckIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export function ClockIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15 14" />
    </svg>
  );
}

export function PendingActionsIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <rect x="4" y="4" width="16" height="17" rx="2" />
      <path d="M9 2h6v3H9z" />
      <path d="M12 10v4l2.5 1.5" />
    </svg>
  );
}

export function BadgeIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="9" cy="11.5" r="2" />
      <path d="M6.5 16c.6-1.2 1.5-1.8 2.5-1.8s1.9.6 2.5 1.8" />
      <line x1="14" y1="10" x2="18" y2="10" />
      <line x1="14" y1="14" x2="18" y2="14" />
    </svg>
  );
}

export function StorefrontIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <path d="M3 9 4.5 4h15L21 9" />
      <path d="M4 9v11h16V9" />
      <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
    </svg>
  );
}

export function SwapIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <path d="M7 16V4m0 0L3 8m4-4 4 4" />
      <path d="M17 8v12m0 0 4-4m-4 4-4-4" />
    </svg>
  );
}

export function HubIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <circle cx="12" cy="12" r="3" />
      <circle cx="5" cy="6" r="2" />
      <circle cx="19" cy="6" r="2" />
      <circle cx="5" cy="18" r="2" />
      <circle cx="19" cy="18" r="2" />
      <path d="M6.6 7.4 9.8 10.2M17.4 7.4l-3.2 2.8M6.6 16.6l3.2-2.8M17.4 16.6l-3.2-2.8" />
    </svg>
  );
}

export function ForecastIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <path d="M3 3v18h18" />
      <path d="m7 14 4-4 4 3 5-6" />
    </svg>
  );
}

export function AnalyticsIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  );
}

export function BoxIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
    </svg>
  );
}

export function SupportIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

export function SchoolIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <path d="M22 10 12 5 2 10l10 5 10-5z" />
      <path d="M6 12v5c0 2 3 3 6 3s6-1 6-3v-5" />
    </svg>
  );
}

export function BriefcaseIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <rect x="2" y="7" width="20" height="14" rx="2" />
      <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
    </svg>
  );
}

export function OrgTreeIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <rect x="9" y="3" width="6" height="4" rx="1" />
      <rect x="3" y="17" width="6" height="4" rx="1" />
      <rect x="15" y="17" width="6" height="4" rx="1" />
      <path d="M12 7v5M6 17v-5h12v5" />
    </svg>
  );
}

export function LoginIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
      <polyline points="10 17 15 12 10 7" />
      <line x1="15" y1="12" x2="3" y2="12" />
    </svg>
  );
}

export function LogoutIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

export function PlusIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

export function SearchIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

export function ArrowRightIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </svg>
  );
}

export function AlertTriangleIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

export function LockIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

export function CloudOffIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <path d="M22.61 16.95A5 5 0 0 0 18 10h-1.26a8 8 0 0 0-7.05-6M5 5a8 8 0 0 0 4 15h9a5 5 0 0 0 1.7-.3" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

export function BuildingIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <rect x="4" y="2" width="16" height="20" rx="2" />
      <path d="M9 22v-4h6v4" />
      <path d="M8 6h.01M16 6h.01M12 6h.01M8 10h.01M16 10h.01M12 10h.01M8 14h.01M16 14h.01M12 14h.01" />
    </svg>
  );
}

export function DownloadIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

export function TrashIcon({ size, className, ...rest }: IconProps) {
  return (
    <svg {...svgProps(size, className)} {...rest}>
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}
