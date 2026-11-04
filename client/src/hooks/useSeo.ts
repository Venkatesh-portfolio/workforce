import { useEffect } from 'react';

const SITE = 'WORKFORCE';
const ORIGIN = (import.meta as any).env?.VITE_PUBLIC_SITE_URL || (typeof window !== 'undefined' ? window.location.origin : '');

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = content;
}

/** Per-page title, description, canonical, Open Graph, robots and optional JSON-LD. */
export function useSeo(opts: { title: string; description?: string; path?: string; noindex?: boolean; jsonLd?: object }) {
  useEffect(() => {
    const title = `${opts.title} | ${SITE} — Find Work. Find Workers. Build Trust.`;
    document.title = title;
    const desc = opts.description || 'WORKFORCE connects workers and employers directly with AI matching, transparent wages and phone-call job access.';
    setMeta('name', 'description', desc);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', desc);
    setMeta('property', 'og:type', 'website');
    setMeta('property', 'og:site_name', SITE);
    setMeta('name', 'robots', opts.noindex ? 'noindex, nofollow' : 'index, follow');
    const url = `${ORIGIN}${opts.path ?? window.location.pathname}`;
    setMeta('property', 'og:url', url);
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'canonical';
      document.head.appendChild(link);
    }
    link.href = url;

    let script = document.getElementById('page-jsonld') as HTMLScriptElement | null;
    if (opts.jsonLd) {
      if (!script) {
        script = document.createElement('script');
        script.id = 'page-jsonld';
        script.type = 'application/ld+json';
        document.head.appendChild(script);
      }
      script.textContent = JSON.stringify(opts.jsonLd);
    } else if (script) {
      script.remove();
    }
  }, [opts.title, opts.description, opts.path, opts.noindex, opts.jsonLd]);
}
