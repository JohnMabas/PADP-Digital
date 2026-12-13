export interface NavItem {
  label: string;
  href: string;
  description?: string;
  requiresAuth?: boolean;
}

export const publicNavItems: NavItem[] = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Announcements', href: '/announcements' },
  { label: 'Information Centre', href: '/information' },
];

export const dashboardNavItems: NavItem[] = [
  { label: 'Overview', href: '/dashboard' },
  { label: 'Farmers', href: '/farmers' },
  { label: 'Extension', href: '/extension' },
  { label: 'Programmes', href: '/programmes' },
  { label: 'Reports', href: '/reports' },
  { label: 'Notifications', href: '/notifications' },
  { label: 'Customer Care', href: '/customer-care' },
  { label: 'Profile', href: '/profile' },
];
