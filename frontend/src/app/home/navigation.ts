export type HomeNavItem = {
  label: string;
  icon: string;
  route: string;
  exact: boolean;
};

export const HOME_NAV_ITEMS: HomeNavItem[] = [
  { label: 'Home', icon: 'home-outline', route: '/home', exact: true },
  { label: 'Gigs', icon: 'search-outline', route: '/home/gigs', exact: true },
  { label: 'Produits', icon: 'storefront-outline', route: '/home/products', exact: true },
  { label: 'Chat', icon: 'chatbox-outline', route: '/home/chat', exact: true },
  { label: 'Profil', icon: 'person-outline', route: '/home/profile', exact: true },
];
