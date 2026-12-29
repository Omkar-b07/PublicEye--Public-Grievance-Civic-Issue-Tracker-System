import { useEffect, useRef, useState } from 'react';

let loading;
let receive;
function loadIdentity(clientId) {
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = () => {
        const identity = window.google?.accounts?.id;
        if (!identity) return reject();
        identity.initialize({ client_id: clientId, callback: result => receive?.(result.credential) });
        resolve(identity);
      };
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }
  return loading;
}

export default function GoogleButton({ clientId, onCredential, busy }) {
  const ref = useRef(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    receive = onCredential;
    return () => { receive = undefined; };
  }, [onCredential]);

  useEffect(() => {
    const target = ref.current;
    let active = true;
    let observer;
    loadIdentity(clientId).then(identity => {
      if (!active) return;
      let width;
      observer = new ResizeObserver(() => {
        const size = Math.min(400, target.clientWidth);
        if (!size || size === width) return;
        width = size;
        target.replaceChildren();
        identity.renderButton(target, {
          theme: 'outline', type: 'standard', size: 'large', text: 'continue_with', width, logo_alignment: 'center',
        });
      });
      observer.observe(target);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; observer?.disconnect(); target.replaceChildren(); };
  }, [clientId]);

  return <>
    {!failed && <div className="or">or</div>}
    <div className="google" inert={busy}>
      {failed ? <small role="alert">Google sign-in is unavailable. Reload to try again.</small>
        : <div ref={ref} aria-label="Continue with Google" />}
    </div>
  </>;
}
