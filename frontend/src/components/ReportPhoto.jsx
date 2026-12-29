import { useEffect, useRef, useState } from 'react';
import api from '../api/axios';

// An ordinary <img> cannot attach the session header. Only send JWTs to
// known API paths, never to legacy absolute URLs or a URL in a query string.
export default function ReportPhoto({ src, ...props }) {
  if (!src) return null;
  if (/^https?:\/\//i.test(src)) return <Picture url={src} {...props} />;
  return <ProtectedPhoto key={src} path={src} {...props} />;
}

function Picture({ url, expand, ...props }) {
  const image = <img {...props} src={url} />;
  return expand ? <a href={url} target="_blank" rel="noreferrer">{image}</a> : image;
}

function ProtectedPhoto({ path, onError, ...props }) {
  const placeholder = useRef(null);
  const [url, setUrl] = useState('');
  const lazy = props.loading === 'lazy';

  useEffect(() => {
    const controller = new AbortController();
    let source;
    let observer;
    async function load() {
      observer?.disconnect();
      try {
        if (!/^\/(?:issues\/[\w-]+\/photo|static\/uploads\/[\w-]+\.(?:png|jpe?g|webp|gif))$/i.test(path)) {
          throw new Error('Invalid image path');
        }
        const { data } = await api.get(path, { signal: controller.signal, responseType: 'blob' });
        if (controller.signal.aborted) return;
        source = URL.createObjectURL(data);
        setUrl(source);
      } catch {
        if (!controller.signal.aborted) setUrl(null);
      }
    }
    if (lazy && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) load();
      }, { rootMargin: '300px' });
      observer.observe(placeholder.current);
    } else load();
    return () => {
      controller.abort();
      observer?.disconnect();
      if (source) URL.revokeObjectURL(source);
    };
  }, [path, lazy]);

  useEffect(() => {
    if (url === null) onError?.();
  }, [url, onError]);

  if (url === null) return <small role="status">Photo unavailable</small>;
  if (!url) return <span ref={placeholder} className={props.className} aria-busy="true" />;
  return <Picture url={url} onError={onError} {...props} />;
}
