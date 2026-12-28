'use client';

import { SiteEvents } from '../SiteEvents';
import { usePathname } from 'next/navigation';
import { Container } from '../Layout';
import type { SiteConfig } from '../../lib/site-config';
import { uiStringsFor } from '../../lib/ui-strings';

export function SiteHeader({config, currentPath}: {config: SiteConfig; currentPath?: string}) {
  const t = uiStringsFor(config.language);
  const pathname = usePathname();
  const normalize = (value: string) => value.replace(/\/$/, '') || '/';
  const path = normalize(currentPath ?? pathname ?? '/');
  const navLink = ({href,label}: SiteConfig["nav"][number]) => <a key={href} href={href} aria-current={normalize(href) === path ? 'page' : undefined}>{label}</a>;
  const links = config.nav.map(navLink);
  const desktopLinks = config.nav.filter(({ href }) => normalize(href) !== "/").map(navLink);
  return <><SiteEvents /><a className="site-skip" href="#main-content">{t.skipContent}</a><header className="site-header"><Container className="site-header-row"><a className="site-brand" href="/">{config.brandLogo && <img src={config.brandLogo} alt="" width="30" height="30"/>}{config.brandName}</a><nav className="site-desktop" aria-label={t.mainNav}>{desktopLinks}</nav><details className="site-mobile"><summary>{t.openMenu}</summary><nav aria-label={t.mainNav}>{links}</nav></details></Container></header></>;
}

export function SiteFooter({config}: {config: SiteConfig}) {
  return <footer className="site-footer"><Container><div className="site-footer-grid"><strong>{config.brandName}</strong>{config.footerGroups?.map(group => <div key={group.title}><h2>{group.title}</h2><ul>{group.links.map(link => <li key={link.href}><a href={link.href}>{link.label}</a></li>)}</ul></div>)}</div>{config.footerNote && <p>{config.footerNote}</p>}</Container></footer>;
}
