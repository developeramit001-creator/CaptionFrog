'use client';
import useBackClose from '../lib/useBackClose';
import { useEffect, useState } from 'react';
import { clearKey, getKey, setKey, transferLink } from '../lib/keystore';

export default function KeyDialog({ open, onClose, onChange }) {
  useBackClose(open, onClose);
    const [v, setV] = useState('');
    const [show, setShow] = useState(false);
    const [saved, setSaved] = useState('');
    const [qr, setQr] = useState('');
    const [msg, setMsg] = useState('');

    useEffect(() => { if (open) { const k = getKey(); setV(k); setSaved(k); setQr(''); setMsg(''); setShow(false); } }, [open]);
    useEffect(() => {
        if (!open) return;
        const k = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
    }, [open, onClose]);
    if (!open) return null;

    const save = () => {
        if (v.trim().length < 20) return setMsg('That does not look like a valid API key.');
        setKey(v); setSaved(v.trim()); setMsg('Saved locally. API access will be checked during generation.'); onChange?.(true);
    };
    const remove = () => { clearKey(); setV(''); setSaved(''); setQr(''); setMsg('Key removed.'); onChange?.(false); };
    const showQr = async () => { try { const Q = await import('qrcode'); setQr(await Q.toDataURL(transferLink(saved), { margin: 1, width: 240 })); } catch { setMsg("Could not create QR. Try copying the link."); } };
    const copyLink = async () => { try { await navigator.clipboard.writeText(transferLink(saved)); setMsg('Link copied. Open it on your phone.'); } catch { } };

    return (
        <div className="modal" onClick={onClose}>
            <div className="sheet" role="dialog" aria-modal="true" aria-label="API key" onClick={(e) => e.stopPropagation()}>
                <button className="x" onClick={onClose} aria-label="Close">×</button>
                <div className="key-kicker">INTEGRATIONS · OPTIONAL</div><h3>Connect Gemini</h3>
                <p className="mute">Gemini is used for Hinglish conversion. Hindi and English transcription use Deepgram. Your key is saved in this browser and sent with generation requests.</p>
                <div className="key-intro">{saved ? "Key saved on this device" : "Optional · Hinglish enhancement"}</div><ol className="key-steps"><li>Open Google AI Studio and create an API key.</li><li>Paste the key below and save it.</li><li>Generate a caption to verify that the key works.</li></ol><label className="key-label" htmlFor="gemini-key">Gemini API key</label><div className="f"><input id="gemini-key" aria-label="Gemini API key" type={show ? 'text' : 'password'} value={v} onChange={(e) => setV(e.target.value)} placeholder="AIza…" autoComplete="off" spellCheck={false} />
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
