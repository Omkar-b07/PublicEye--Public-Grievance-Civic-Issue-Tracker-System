// Only a full document navigation enters or leaves the sandbox.
export const inDemo = /^\/demo\/?$/.test(window.location.pathname);
