'use client';
import { useEffect } from 'react';
import siteConfig from '../lib/site-config.json';
import { firstPartyOnly } from '../lib/shipsite-measure-mode';
import { mayReport } from '../lib/shipsite-events';

type Tags = { ga4?: string; gtm?: string; clarity?: string; cloudflare?: string; plausible?: {src: string; domain: string} };
type Queue = ((...args: unknown[]) => void) & {q?: IArguments[]};

export function ProductionAnalytics() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== 'production' || firstPartyOnly || !mayReport()) return;
    const {ga4, gtm, clarity, cloudflare, plausible}: Tags = siteConfig.analyticsTags || {};
    const w = window as Window & {dataLayer?: unknown[]; gtag?: Queue; clarity?: Queue};
    function load(src: string, setup?: (script: HTMLScriptElement) => void) {
      if (Array.from(document.scripts).some(s => s.src === src)) return;
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.referrerPolicy = 'no-referrer';
      setup?.(script);
      document.head.appendChild(script);
    }
    if (ga4) load(`https://www.googletagmanager.com/gtag/js?id=${ga4}`, () => {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function () { w.dataLayer!.push(arguments); };
      w.gtag('consent', 'default', {analytics_storage:'denied', ad_storage:'denied', ad_user_data:'denied', ad_personalization:'denied'});
      w.gtag('js', new Date());
      w.gtag('config', ga4, {page_location: location.origin + location.pathname, page_referrer:'', allow_google_signals:false,allow_ad_personalization_signals:false,form_start:false,form_submit:false});
    });
    if (gtm) load(`https://www.googletagmanager.com/gtm.js?id=${gtm}`, () => {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({'gtm.start': Date.now(), event:'gtm.js'});
    });
    if (clarity) load(`https://www.clarity.ms/tag/${clarity}`, () => {
      w.clarity = w.clarity || function () { (w.clarity!.q = w.clarity!.q || []).push(arguments); };
    });
    if (cloudflare) load('https://static.cloudflareinsights.com/beacon.min.js', script => {
      script.setAttribute('data-cf-beacon', JSON.stringify({token: cloudflare}));
    });
    if (plausible?.domain) {
      try {
        if (new URL(plausible.src).protocol === 'https:') load(plausible.src, script => script.setAttribute('data-domain', plausible.domain));
      } catch { /* Skip malformed configuration. */ }
    }
  }, []);
  return null;
}
