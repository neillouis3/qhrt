'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Button, Dropdown, buttonVariants } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown01Icon } from '@hugeicons/core-free-icons';
import useNavigationGuard from '@/hooks/useNavigationGuard';
import { isNavGroup, type NavGroup, type NavItem, type NavLink } from '@/components/nav/NavbarProvider';
import Logo from '@/components/ui/Logo';

export type { NavItem };

export interface NavbarProps {
  logo?: string;
  logoHref?: string;
  links: NavItem[];
  rightContent?: React.ReactNode;
}

function isLinkActive(link: NavLink, pathname: string): boolean {
  if (link.path.includes('#')) return false;
  return pathname === link.path || pathname.startsWith(`${link.path}/`);
}

function NavDropdown({
  group,
  pathname,
  onNavigate,
}: {
  group: NavGroup;
  pathname: string;
  onNavigate: (path: string) => void;
}) {
  const active = group.items.some((item) => isLinkActive(item, pathname));
  return (
    <Dropdown>
      <Dropdown.Trigger
        className={`${buttonVariants({ size: 'sm', variant: active ? 'secondary' : 'ghost' })} inline-flex flex-row items-center gap-1 whitespace-nowrap data-[pressed=true]:bg-(--button-bg)! data-[pressed=true]:transform-none! active:bg-(--button-bg)! active:transform-none!`}
      >
        <span>{group.name}</span>
        <HugeiconsIcon icon={ArrowDown01Icon} size={14} strokeWidth={1.75} className="shrink-0" />
      </Dropdown.Trigger>
      <Dropdown.Popover placement="bottom start" className="min-w-44">
        <Dropdown.Menu aria-label={group.name} onAction={(key) => onNavigate(String(key))}>
          {group.items.map((item) => (
            <Dropdown.Item
              key={item.path}
              id={item.path}
              textValue={item.name}
              className={isLinkActive(item, pathname) ? 'bg-default/50' : undefined}
            >
              <span className="text-sm">{item.name}</span>
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

export default function Navbar({
  logo = 'Living with Deliberate Intention',
  logoHref = '/',
  links,
  rightContent,
}: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const navigate = useNavigationGuard();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isHome = pathname === '/home';

  const mobileLink = (link: NavLink, indent = false) => (
    <Link
      key={link.path}
      href={link.path}
      role="menuitem"
      onClick={(e) => {
        if (!navigate(link.path)) e.preventDefault();
        setMobileMenuOpen(false);
      }}
      className={`block py-2 text-sm transition-colors ${indent ? 'ps-7 pe-4' : 'px-4'} ${
        isLinkActive(link, pathname) ? 'bg-default/50 text-foreground' : 'text-foreground hover:bg-muted/5'
      }`}
    >
      {link.name}
    </Link>
  );

  return (
    <header
      className={`sticky top-0 z-40 flex h-[var(--app-navbar-height)] w-full translate-z-0 flex-row items-center justify-between px-6 ${
        isHome
          ? 'border-b border-border/15 bg-transparent backdrop-blur-xl backdrop-saturate-150 supports-[backdrop-filter]:bg-white/[0.03] dark:supports-[backdrop-filter]:bg-black/[0.08]'
          : 'border-b border-transparent bg-background/55 backdrop-blur-md dark:bg-background/45'
      }`}
    >
      <div className="flex items-center gap-6">
        <Link
          href={logoHref}
          aria-label={logo}
          onClick={(e) => {
            if (!navigate(logoHref)) e.preventDefault();
          }}
          className="flex items-center text-foreground hover:opacity-70 transition-opacity"
        >
          <Logo decorative />
        </Link>
        <nav className="hidden lg:flex items-center gap-1">
          {links.map((link) =>
            isNavGroup(link) ? (
              <NavDropdown
                key={link.name}
                group={link}
                pathname={pathname}
                onNavigate={(path) => {
                  if (navigate(path)) router.push(path);
                }}
              />
            ) : (
              <Link
                key={link.path}
                href={link.path}
                onClick={(e) => {
                  if (!navigate(link.path)) e.preventDefault();
                  setMobileMenuOpen(false);
                }}
                className={buttonVariants({
                  size: 'sm',
                  variant: isLinkActive(link, pathname) ? 'secondary' : 'ghost',
                })}
              >
                {link.name}
              </Link>
            )
          )}
        </nav>
      </div>
      <div className="flex items-center gap-2">
        {rightContent}
        {links.length > 0 && (
          <div className="relative lg:hidden">
            <Button
              isIconOnly
              size="sm"
              variant="ghost"
              aria-label="Toggle menu"
              aria-haspopup="menu"
              aria-expanded={mobileMenuOpen}
              onPress={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? (
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </Button>
            {mobileMenuOpen && (
              <div
                role="menu"
                aria-label="Navigation"
                className="absolute right-0 mt-2 w-48 rounded-lg border border-border bg-background py-1 shadow-lg z-50"
              >
                {links.map((link) =>
                  isNavGroup(link) ? (
                    <div key={link.name} role="group" aria-label={link.name}>
                      <p className="px-4 pt-2 pb-1 text-xs text-muted">{link.name}</p>
                      {link.items.map((item) => mobileLink(item, true))}
                    </div>
                  ) : (
                    mobileLink(link)
                  )
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
