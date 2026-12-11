import {
  BarChart3,
  Bell,
  Briefcase,
  CreditCard,
  GraduationCap,
  HeartPulse,
  Layers,
  LayoutDashboard,
  Lock,
  MessageSquare,
  Plug,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Store,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import { FeatureCatalogItem } from '../../types/analysis';

export const SIDEBAR_CATEGORIES = [
  'Authentication',
  'User Management',
  'Dashboard',
  'Payments',
  'E-commerce',
  'Communication',
  'AI & Automation',
  'Security',
  'Analytics',
  'Integrations',
  'Notifications',
  'Other Features',
] as const;

export type SidebarCategory = (typeof SIDEBAR_CATEGORIES)[number];

export interface CategoryVisualTheme {
  icon: LucideIcon;
  hex: string;
  softHex: string;
  cardBg: string;
  selectedBg: string;
  borderClass: string;
  selectedBorder: string;
  iconBg: string;
  iconText: string;
  badgeBg: string;
  badgeText: string;
  dotBg: string;
  addBtn: string;
  selectedBtn: string;
}

export const CATEGORY_THEMES: Record<SidebarCategory, CategoryVisualTheme> = {
  Authentication: {
    icon: Lock,
    hex: '#4F6BED',
    softHex: '#EAF0FF',
    cardBg: 'bg-[#EAF0FF]/55 hover:bg-[#EAF0FF]/80 border-[#4F6BED]/20',
    selectedBg: 'bg-white border-[#4F6BED] ring-2 ring-[#4F6BED]/20',
    borderClass: 'border-[#4F6BED]/25',
    selectedBorder: 'border-[#4F6BED]',
    iconBg: 'bg-[#EAF0FF]',
    iconText: 'text-[#4F6BED]',
    badgeBg: 'bg-[#EAF0FF]',
    badgeText: 'text-[#4F6BED]',
    dotBg: 'bg-[#4F6BED]',
    addBtn: 'bg-[#4F6BED] text-white hover:bg-[#3F59D4]',
    selectedBtn: 'bg-[#EAF0FF] text-[#4F6BED] border border-[#4F6BED]/35',
  },
  'User Management': {
    icon: Users,
    hex: '#8064D8',
    softHex: '#F1EBFF',
    cardBg: 'bg-[#F1EBFF]/55 hover:bg-[#F1EBFF]/80 border-[#8064D8]/20',
    selectedBg: 'bg-white border-[#8064D8] ring-2 ring-[#8064D8]/20',
    borderClass: 'border-[#8064D8]/25',
    selectedBorder: 'border-[#8064D8]',
    iconBg: 'bg-[#F1EBFF]',
    iconText: 'text-[#8064D8]',
    badgeBg: 'bg-[#F1EBFF]',
    badgeText: 'text-[#8064D8]',
    dotBg: 'bg-[#8064D8]',
    addBtn: 'bg-[#8064D8] text-white hover:bg-[#6E52C5]',
    selectedBtn: 'bg-[#F1EBFF] text-[#8064D8] border border-[#8064D8]/35',
  },
  Dashboard: {
    icon: LayoutDashboard,
    hex: '#159D91',
    softHex: '#E4F7F3',
    cardBg: 'bg-[#E4F7F3]/55 hover:bg-[#E4F7F3]/85 border-[#159D91]/20',
    selectedBg: 'bg-white border-[#159D91] ring-2 ring-[#159D91]/20',
    borderClass: 'border-[#159D91]/25',
    selectedBorder: 'border-[#159D91]',
    iconBg: 'bg-[#E4F7F3]',
    iconText: 'text-[#159D91]',
    badgeBg: 'bg-[#E4F7F3]',
    badgeText: 'text-[#159D91]',
    dotBg: 'bg-[#159D91]',
    addBtn: 'bg-[#159D91] text-white hover:bg-[#10867B]',
    selectedBtn: 'bg-[#E4F7F3] text-[#159D91] border border-[#159D91]/35',
  },
  Payments: {
    icon: CreditCard,
    hex: '#399B70',
    softHex: '#E7F6ED',
    cardBg: 'bg-[#E7F6ED]/60 hover:bg-[#E7F6ED]/90 border-[#399B70]/20',
    selectedBg: 'bg-white border-[#399B70] ring-2 ring-[#399B70]/20',
    borderClass: 'border-[#399B70]/25',
    selectedBorder: 'border-[#399B70]',
    iconBg: 'bg-[#E7F6ED]',
    iconText: 'text-[#399B70]',
    badgeBg: 'bg-[#E7F6ED]',
    badgeText: 'text-[#399B70]',
    dotBg: 'bg-[#399B70]',
    addBtn: 'bg-[#399B70] text-white hover:bg-[#2F845E]',
    selectedBtn: 'bg-[#E7F6ED] text-[#399B70] border border-[#399B70]/35',
  },
  'E-commerce': {
    icon: ShoppingBag,
    hex: '#E99A42',
    softHex: '#FFF2E2',
    cardBg: 'bg-[#FFF2E2]/60 hover:bg-[#FFF2E2]/90 border-[#E99A42]/25',
    selectedBg: 'bg-white border-[#E99A42] ring-2 ring-[#E99A42]/20',
    borderClass: 'border-[#E99A42]/25',
    selectedBorder: 'border-[#E99A42]',
    iconBg: 'bg-[#FFF2E2]',
    iconText: 'text-[#C87922]',
    badgeBg: 'bg-[#FFF2E2]',
    badgeText: 'text-[#C87922]',
    dotBg: 'bg-[#E99A42]',
    addBtn: 'bg-[#4F6BED] text-white hover:bg-[#3F59D4]',
    selectedBtn: 'bg-[#FFF2E2] text-[#C87922] border border-[#E99A42]/40',
  },
  Communication: {
    icon: MessageSquare,
    hex: '#D96B9B',
    softHex: '#FCEBF3',
    cardBg: 'bg-[#FCEBF3]/60 hover:bg-[#FCEBF3]/90 border-[#D96B9B]/20',
    selectedBg: 'bg-white border-[#D96B9B] ring-2 ring-[#D96B9B]/20',
    borderClass: 'border-[#D96B9B]/25',
    selectedBorder: 'border-[#D96B9B]',
    iconBg: 'bg-[#FCEBF3]',
    iconText: 'text-[#C24D81]',
    badgeBg: 'bg-[#FCEBF3]',
    badgeText: 'text-[#C24D81]',
    dotBg: 'bg-[#D96B9B]',
    addBtn: 'bg-[#D96B9B] text-white hover:bg-[#C25484]',
    selectedBtn: 'bg-[#FCEBF3] text-[#C24D81] border border-[#D96B9B]/35',
  },
  'AI & Automation': {
    icon: Sparkles,
    hex: '#8064D8',
    softHex: '#F1EBFF',
    cardBg: 'bg-[#F1EBFF]/65 hover:bg-[#F1EBFF]/90 border-[#8064D8]/25',
    selectedBg: 'bg-white border-[#8064D8] ring-2 ring-[#8064D8]/25',
    borderClass: 'border-[#8064D8]/25',
    selectedBorder: 'border-[#8064D8]',
    iconBg: 'bg-[#F1EBFF]',
    iconText: 'text-[#8064D8]',
    badgeBg: 'bg-[#F1EBFF]',
    badgeText: 'text-[#8064D8]',
    dotBg: 'bg-[#8064D8]',
    addBtn: 'bg-[#8064D8] text-white hover:bg-[#6E52C5]',
    selectedBtn: 'bg-[#F1EBFF] text-[#8064D8] border border-[#8064D8]/35',
  },
  Security: {
    icon: ShieldCheck,
    hex: '#159D91',
    softHex: '#E4F7F3',
    cardBg: 'bg-[#E4F7F3]/55 hover:bg-[#E4F7F3]/85 border-[#159D91]/20',
    selectedBg: 'bg-white border-[#159D91] ring-2 ring-[#159D91]/20',
    borderClass: 'border-[#159D91]/25',
    selectedBorder: 'border-[#159D91]',
    iconBg: 'bg-[#E4F7F3]',
    iconText: 'text-[#159D91]',
    badgeBg: 'bg-[#E4F7F3]',
    badgeText: 'text-[#159D91]',
    dotBg: 'bg-[#159D91]',
    addBtn: 'bg-[#159D91] text-white hover:bg-[#10867B]',
    selectedBtn: 'bg-[#E4F7F3] text-[#159D91] border border-[#159D91]/35',
  },
  Analytics: {
    icon: BarChart3,
    hex: '#4F6BED',
    softHex: '#EAF0FF',
    cardBg: 'bg-[#EAF0FF]/55 hover:bg-[#EAF0FF]/80 border-[#4F6BED]/20',
    selectedBg: 'bg-white border-[#4F6BED] ring-2 ring-[#4F6BED]/20',
    borderClass: 'border-[#4F6BED]/25',
    selectedBorder: 'border-[#4F6BED]',
    iconBg: 'bg-[#EAF0FF]',
    iconText: 'text-[#4F6BED]',
    badgeBg: 'bg-[#EAF0FF]',
    badgeText: 'text-[#4F6BED]',
    dotBg: 'bg-[#4F6BED]',
    addBtn: 'bg-[#4F6BED] text-white hover:bg-[#3F59D4]',
    selectedBtn: 'bg-[#EAF0FF] text-[#4F6BED] border border-[#4F6BED]/35',
  },
  Integrations: {
    icon: Plug,
    hex: '#E99A42',
    softHex: '#FFF2E2',
    cardBg: 'bg-[#FFF2E2]/55 hover:bg-[#FFF2E2]/85 border-[#E99A42]/20',
    selectedBg: 'bg-white border-[#E99A42] ring-2 ring-[#E99A42]/20',
    borderClass: 'border-[#E99A42]/25',
    selectedBorder: 'border-[#E99A42]',
    iconBg: 'bg-[#FFF2E2]',
    iconText: 'text-[#C87922]',
    badgeBg: 'bg-[#FFF2E2]',
    badgeText: 'text-[#C87922]',
    dotBg: 'bg-[#E99A42]',
    addBtn: 'bg-[#4F6BED] text-white hover:bg-[#3F59D4]',
    selectedBtn: 'bg-[#FFF2E2] text-[#C87922] border border-[#E99A42]/40',
  },
  Notifications: {
    icon: Bell,
    hex: '#D96B9B',
    softHex: '#FCEBF3',
    cardBg: 'bg-[#FCEBF3]/55 hover:bg-[#FCEBF3]/85 border-[#D96B9B]/20',
    selectedBg: 'bg-white border-[#D96B9B] ring-2 ring-[#D96B9B]/20',
    borderClass: 'border-[#D96B9B]/25',
    selectedBorder: 'border-[#D96B9B]',
    iconBg: 'bg-[#FCEBF3]',
    iconText: 'text-[#C24D81]',
    badgeBg: 'bg-[#FCEBF3]',
    badgeText: 'text-[#C24D81]',
    dotBg: 'bg-[#D96B9B]',
    addBtn: 'bg-[#D96B9B] text-white hover:bg-[#C25484]',
    selectedBtn: 'bg-[#FCEBF3] text-[#C24D81] border border-[#D96B9B]/35',
  },
  'Other Features': {
    icon: Layers,
    hex: '#399B70',
    softHex: '#E7F6ED',
    cardBg: 'bg-white hover:bg-[#EAF0FF]/45 border-[#EAECF2]',
    selectedBg: 'bg-white border-[#4F6BED] ring-2 ring-[#4F6BED]/20',
    borderClass: 'border-[#EAECF2]',
    selectedBorder: 'border-[#4F6BED]',
    iconBg: 'bg-[#EAF0FF]',
    iconText: 'text-[#4F6BED]',
    badgeBg: 'bg-[#E7F6ED]',
    badgeText: 'text-[#399B70]',
    dotBg: 'bg-[#399B70]',
    addBtn: 'bg-[#4F6BED] text-white hover:bg-[#3F59D4]',
    selectedBtn: 'bg-[#EAF0FF] text-[#4F6BED] border border-[#4F6BED]/35',
  },
};

export function getArchetypeVisual(archetypeId: string): {
  icon: LucideIcon;
  iconBg: string;
  iconText: string;
} {
  if (archetypeId.includes('ecommerce') || archetypeId.includes('fashion')) {
    return { icon: Store, iconBg: 'bg-[#FFF2E2]', iconText: 'text-[#C87922]' };
  }
  if (archetypeId.includes('restaurant') || archetypeId.includes('food')) {
    return { icon: UtensilsCrossed, iconBg: 'bg-[#FCEBF3]', iconText: 'text-[#C24D81]' };
  }
  if (archetypeId.includes('learning') || archetypeId.includes('education')) {
    return { icon: GraduationCap, iconBg: 'bg-[#F1EBFF]', iconText: 'text-[#8064D8]' };
  }
  if (archetypeId.includes('hospital') || archetypeId.includes('health')) {
    return { icon: HeartPulse, iconBg: 'bg-[#E4F7F3]', iconText: 'text-[#159D91]' };
  }
  if (archetypeId.includes('social')) {
    return { icon: Share2, iconBg: 'bg-[#EAF0FF]', iconText: 'text-[#4F6BED]' };
  }
  if (archetypeId.includes('cab') || archetypeId.includes('mobile') || archetypeId.includes('rental')) {
    return { icon: Smartphone, iconBg: 'bg-[#E7F6ED]', iconText: 'text-[#399B70]' };
  }
  return { icon: Briefcase, iconBg: 'bg-[#EAF0FF]', iconText: 'text-[#4F6BED]' };
}

const AUTH_IDS = new Set([
  'email_registration',
  'mobile_otp_login',
  'otp_verification',
  'google_login',
  'apple_login',
  'facebook_login',
  'two_factor_auth',
  'forgot_password',
  'guest_access',
  'social_login',
  'sso_saml',
]);

const PAYMENT_KEYWORDS = [
  'payment',
  'stripe',
  'razorpay',
  'paypal',
  'upi',
  'refund',
  'invoice',
  'billing',
  'subscription',
  'cod',
  'checkout',
  'currency',
  'fare',
];

const ANALYTICS_KEYWORDS = [
  'analytics',
  'revenue_reports',
  'sales_reports',
  'export_reports',
  'real_time_statistics',
  'attendance_tracking',
  'progress_tracking',
  'reporting',
  'predictive',
];

const NOTIFICATION_KEYWORDS = [
  'notification',
  'sms_',
  'push_',
  'email_notifications',
  'reminder',
  'alerts',
  'eta',
];

const INTEGRATION_KEYWORDS = [
  'integration',
  'maps',
  'calendar',
  'whatsapp',
  'webhook',
  'third_party',
  'social_media_integration',
  'video_hosting',
  'courier',
  'cloud_storage',
];

export function categorizeFeatureForSidebar(feature: FeatureCatalogItem): SidebarCategory {
  const id = feature.id.toLowerCase();
  const code = feature.category_code;

  if (AUTH_IDS.has(id) || id.includes('login') || id.includes('otp') || id.includes('2fa')) {
    return 'Authentication';
  }
  if (code === 'C') {
    return 'User Management';
  }
  if (code === 'G') {
    return 'AI & Automation';
  }
  if (code === 'I') {
    return 'Security';
  }
  if (NOTIFICATION_KEYWORDS.some((kw) => id.includes(kw)) || feature.completeness_domain === 'notifications') {
    return 'Notifications';
  }
  if (PAYMENT_KEYWORDS.some((kw) => id.includes(kw)) || feature.completeness_domain === 'payment_system') {
    return 'Payments';
  }
  if (ANALYTICS_KEYWORDS.some((kw) => id.includes(kw))) {
    return 'Analytics';
  }
  if (INTEGRATION_KEYWORDS.some((kw) => id.includes(kw))) {
    return 'Integrations';
  }
  if (code === 'E') {
    return 'Dashboard';
  }
  if (code === 'D') {
    return 'E-commerce';
  }
  if (code === 'F') {
    return 'Communication';
  }
  return 'Other Features';
}
