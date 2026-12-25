import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

import { getDiscoveryRoute, imageAlt, robotsFor, SITE_NAME, SITE_URL } from '@/data/discovery';

const setMeta = (attribute: 'name' | 'property', key: string, content: string) => {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.append(element);
  }
  element.content = content;
};

/** Leaving a page hides it too; this long after, it is the visitor who left, and the page is still here. */
const AWAY_MS = 600;

/** In the tab while the visitor is in another: the film does pause, and the simple version just waits. */
const awayTitle = () => {
  const { experience, version } = document.documentElement.dataset;
  return `${experience === 'cinematic' || version === 'motion' ? 'Paused' : 'Still here'} | ${SITE_NAME}`;
};

export const RouteMetadata = () => {
  const { pathname } = useLocation();

  // Only a page that was in view and then left changes its title, so a crawler, a page opened in the background and
  // the browser's history keep the page's own.
  useEffect(() => {
    const { title } = getDiscoveryRoute(pathname);
    let timer: number | undefined;
    const onVisibility = () => {
      window.clearTimeout(timer);
      if (document.hidden) {
        timer = window.setTimeout(() => {
          document.title = awayTitle();
        }, AWAY_MS);
      } else document.title = title;
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [pathname]);

  useEffect(() => {
    const route = getDiscoveryRoute(pathname);
    const canonicalPath = route.kind === 'not-found' ? pathname : route.path;
    const canonicalUrl = new URL(canonicalPath, SITE_URL).href;

    document.title = route.title;
    document.documentElement.lang = 'en-GB';
    setMeta('name', 'description', route.description);
    setMeta('name', 'robots', robotsFor(route));
    setMeta('name', 'author', SITE_NAME);
    setMeta('property', 'og:type', route.kind === 'project' ? 'article' : 'website');
    setMeta('property', 'og:site_name', SITE_NAME);
    setMeta('property', 'og:locale', 'en_GB');
    setMeta('property', 'og:title', route.title);
    setMeta('property', 'og:description', route.description);
    setMeta('property', 'og:url', canonicalUrl);
    setMeta('property', 'og:image', route.image);
    setMeta('property', 'og:image:alt', imageAlt(route));
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', route.title);
    setMeta('name', 'twitter:description', route.description);
    setMeta('name', 'twitter:image', route.image);
    setMeta('name', 'twitter:image:alt', imageAlt(route));

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.append(canonical);
    }
    canonical.href = canonicalUrl;

    // What the document says of its own page to search engines (scripts/discovery) is not true of the next one.
    const structured = document.getElementById('portfolio-structured-data');
    if (structured?.dataset.page !== route.path) structured?.remove();
  }, [pathname]);

  return null;
};
