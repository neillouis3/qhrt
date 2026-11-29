'use client';

import { createContext, useContext } from 'react';

export interface NavLink {
  name: string;
  path: string;
}

export interface NavGroup {
  name: string;
  items: NavLink[];
}

export type NavItem = NavLink | NavGroup;

export function isNavGroup(item: NavItem): item is NavGroup {
  return 'items' in item;
}

export interface NavbarLinksContextValue {
  adminLinks?: NavItem[];
}

const NavbarLinksContext = createContext<NavbarLinksContextValue>({});

export function useNavbarLinks() {
  return useContext(NavbarLinksContext);
}

export default function NavbarProvider({
  children,
  value,
}: {
  children: React.ReactNode;
  value: NavbarLinksContextValue;
}) {
  return <NavbarLinksContext.Provider value={value}>{children}</NavbarLinksContext.Provider>;
}
