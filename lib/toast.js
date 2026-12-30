// Tiny global toast bus. Any component can call toast('Done'); <ToastHost /> (mounted once in the Studio) shows it.
export const toast = (message, kind = 'ok') => {
  if (typeof window === 'undefined' || !message) return;
  window.dispatchEvent(new CustomEvent('cf-toast', { detail: { message: String(message), kind } }));
};
