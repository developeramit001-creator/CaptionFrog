'use client';
import { useEffect, useState } from 'react';
import { clearKey, getKey, setKey, transferLink } from '../lib/keystore';

export default function KeyDialog({ open, onClose, onChange }) {
    const [v, setV] = useState('');
    const [show, setShow] = useState(false);
    const [saved, setSaved] = useState('');
    const [qr, setQr] = useState('');
    const [msg, setMsg] = useState('');

    useEffect(() => { if (open) { const k = getKey(); setV(k); setSaved(k); setQr(''); setMsg(''); } }, [open]);
    useEffect(() => {
        if (!open) return;
        const k = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
    }, [open, onClose]);
    if (!open) return null;

    const save = () => {
        if (v.trim().length < 20) return setMsg('That does not look like a valid API key.');
        setKey(v); setSaved(v.trim()); setMsg('Saved in this browser ✓'); onChange?.(true);
    };
    const remove = () => { clearKey(); setV(''); setSaved(''); setQr(''); setMsg('Key removed.'); onChange?.(false); };
    const showQr = async () => { const Q = await import('qrcode'); setQr(await Q.toDataURL(transferLink(saved), { margin: 1, width: 240 })); };
    const copyLink = async () => { try { await navigator.clipboard.writeText(transferLink(saved)); setMsg('Link copied. Open it on your phone.'); } catch { } };

    return (
        <div className="modal" onClick={onClose}>
            <div className="sheet" role="dialog" aria-modal="true" aria-label="API key" onClick={(e) => e.stopPropagation()}>
                <button className="x" onClick={onClose} aria-label="Close">×</button>
                <h3>Your Gemini API key</h3>
                <p className="mute">Captions are generated with your own free Google AI Studio key. It is saved only in this browser and sent with each request. We never store it.</p>
                <div className="f"><input type={show ? 'text' : 'password'} value={v} onChange={(e) => setV(e.target.value)} placeholder="AIza…" autoComplete="off" spellCheck={false} />
                    <button className="btn ghost sm" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button></div>
                <div className="row"><button className="btn sm" onClick={save}>Save key</button>
                    {saved && <button className="btn ghost sm" onClick={remove}>Remove</button>}
                    <a className="btn ghost sm" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Get a free key</a></div>
                {msg && <div className="note">{msg}</div>}
                {saved && (
                    <div className="xfer">
                        <b>Use it on your phone too</b>
                        <p className="mute">Keys are per browser (there is no login). To move yours, open the link below on the other device. It contains your key, so only use it on your own devices.</p>
                        <div className="row"><button className="btn ghost sm" onClick={showQr}>Show QR</button><button className="btn ghost sm" onClick={copyLink}>Copy link</button></div>
                        {qr && <img className="qr" src={qr} alt="QR code to transfer the key" />}
                    </div>
                )}
            </div>
        </div>
    );
}
