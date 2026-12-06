import type { SVGProps } from "react";
import {
  AppWindow,
  BriefcaseBusiness,
  CalendarDays,
  CalendarPlus,
  Cloud,
  Code,
  Contact,
  FileText,
  FileUser,
  Globe,
  IndianRupee,
  Link2,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Navigation,
  Package,
  Phone,
  PenLine,
  Map as MapIcon,
  ClipboardList,
  Smartphone,
  Star,
  Ticket,
  Type,
  UtensilsCrossed,
  Wifi,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import type { IconName } from "@/lib/qr/registry";

/*
 * Simple brand glyphs drawn in the same 24px / 2px-stroke grid as Lucide
 * (Lucide no longer ships brand marks).
 */
type GlyphProps = SVGProps<SVGSVGElement>;
const base = {
  xmlns: "http://www.w3.org/2000/svg",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function YouTube(p: GlyphProps) {
  return (
    <svg {...base} {...p}>
      <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
      <path d="m10 15 5-3-5-3z" />
    </svg>
  );
}
function Instagram(p: GlyphProps) {
  return (
    <svg {...base} {...p}>
      <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.5 6.5h.01" />
    </svg>
  );
}
function LinkedIn(p: GlyphProps) {
  return (
    <svg {...base} {...p}>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect x="2" y="9" width="4" height="12" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  );
}
function GitHub(p: GlyphProps) {
  return (
    <svg {...base} {...p}>
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65S8.93 17.38 9 18v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  );
}
function Facebook(p: GlyphProps) {
  return (
    <svg {...base} {...p}>
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}

export { GitHub };

const ICONS: Record<IconName, LucideIcon | ((p: GlyphProps) => React.JSX.Element)> = {
  globe: Globe,
  youtube: YouTube,
  instagram: Instagram,
  linkedin: LinkedIn,
  github: GitHub,
  facebook: Facebook,
  links: Link2,
  contact: Contact,
  resume: FileUser,
  portfolio: BriefcaseBusiness,
  signature: PenLine,
  phone: Phone,
  mail: Mail,
  sms: MessageSquareText,
  whatsapp: MessageCircle,
  wifi: Wifi,
  "wifi-hidden": WifiOff,
  upi: IndianRupee,
  menu: UtensilsCrossed,
  product: Package,
  review: Star,
  feedback: ClipboardList,
  maps: MapIcon,
  gps: Navigation,
  address: MapPin,
  calendar: CalendarPlus,
  event: CalendarDays,
  registration: Ticket,
  pdf: FileText,
  cloud: Cloud,
  app: Smartphone,
  text: Type,
  custom: Code,
};

export function TypeIcon({ name, className }: { name: IconName; className?: string }) {
  const Icon = ICONS[name] ?? AppWindow;
  return <Icon className={className} aria-hidden="true" />;
}
