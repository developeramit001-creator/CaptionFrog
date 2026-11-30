// The user's own Gemini API key lives only in this browser (localStorage) and is sent per request.
const K = 'cf_gemini_key';
export const getKey = () => { try { return localStorage.getItem(K) || ''; } catch { return ''; } };
export const setKey = (v) => { try { localStorage.setItem(K, String(v).trim()); } catch { } };
export const clearKey = () => { try { localStorage.removeItem(K); } catch { } };

// Move a key to another device: open  https://your-site/#gk=<key>  there. The hash is never sent to the server.
export const transferLink = (key) => `${location.origin}/#gk=${encodeURIComponent(key)}`;
export function consumeHashKey() {
    try {
        const m = location.hash.match(/gk=([^&]+)/);
        if (!m) return false;
        setKey(decodeURIComponent(m[1]));
        history.replaceState(null, '', location.pathname + location.search);
        return true;
    } catch { return false; }
}
