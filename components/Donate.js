'use client';
import useBackClose from '../lib/useBackClose';
import { useEffect, useState } from 'react';

// Set these in .env.local (all optional):
//   NEXT_PUBLIC_UPI_ID=yourname@okhdfcbank      NEXT_PUBLIC_UPI_NAME=Your Name
//   NEXT_PUBLIC_DONATE_URL=https://rzp.io/...   (Razorpay payment page, later)
// Put your Google Pay QR image at  public/donate-qr.png  (it is used first). Without it, a QR is generated from the UPI ID.
const UPI = process.env.NEXT_PUBLIC_UPI_ID || '';
const NAME = process.env.NEXT_PUBLIC_UPI_NAME || 'CaptionFrog';
const PAGE = process.env.NEXT_PUBLIC_DONATE_URL || '';
const upiLink = UPI ? `upi://pay?pa=${encodeURIComponent(UPI)}&pn=${encodeURIComponent(NAME)}&cu=INR&tn=${encodeURIComponent('CaptionFrog support')}` : '';

const PATHS = {
    coffee: 'M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9zm13 1h1.5a2.5 2.5 0 0 1 0 5H17M8 2v3M12 2v3M4 22h13',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    phone: 'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm3 17h2',
    copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
};
const Icon = ({ name }) => <svg className="donate-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>;

export function DonateCard({ title = 'Free captions. No watermark.' }) {
    const [img, setImg] = useState(true);
    const [amount, setAmount] = useState(0);
    const paymentLink = upiLink && amount ? `${upiLink}&am=${amount}` : upiLink;
    const [gen, setGen] = useState('');
    const [copied, setCopied] = useState(false);
    useEffect(() => {
        if (!img && paymentLink) import('qrcode').then((Q) => Q.toDataURL(paymentLink, { margin: 1, width: 260 })).then(setGen).catch(() => { });
    }, [img, paymentLink]);
    const copy = async () => { try { await navigator.clipboard.writeText(UPI); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { } };
    return (
        <div className="donate donate-pro">
            <div className="donate-head">
                <span className="donate-badge"><Icon name="coffee" /></span>
                <b>{title}</b>
            </div>
            <ul className="donate-perks">{['Free editor', 'No watermark', 'Optional support'].map(p => <li key={p}><Icon name="check" />{p}</li>)}</ul>
            <div className="donate-qr">
                {img ? <img src="/donate-qr.png" alt="UPI QR code" onError={() => setImg(false)} /> : gen ? <img src={gen} alt="UPI QR code" /> : <div className="qr-empty">Support payments not configured</div>}
                <small>Scan with any UPI app</small>
            </div>
            <div className="donate-body">
                <p className="donate-pitch">AI captions cost us money on every video. If CaptionFrog saved you editing time, a chai helps keep it free for the next creator. Totally optional.</p>
                {UPI && <div className="donate-amounts">{[0, 29, 99, 199].map(a => <button key={a} className="btn ghost sm" aria-pressed={amount === a} onClick={() => { setAmount(a); setImg(false); setGen(''); }}>{a ? <><Icon name="coffee" />₹{a}</> : 'Any amount'}</button>)}</div>}<div className="row" style={{ marginTop: 8 }}>
                    {upiLink && <a className="btn sm" href={paymentLink}><Icon name="phone" />Pay with UPI app</a>}
                    {UPI && <button className="btn ghost sm" onClick={copy}><Icon name={copied ? 'check' : 'copy'} />{copied ? 'Copied' : `Copy ${UPI}`}</button>}
                    {PAGE && <a className="btn ghost sm" href={PAGE} target="_blank" rel="noreferrer">Support online</a>}
                </div>
            </div>
        </div>
    );
}

export function DonateModal({ open, onClose, children }) {
    useBackClose(open, onClose);
    useEffect(() => {
        if (!open) return;
        const k = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
    }, [open, onClose]);
    if (!open) return null;
    return (
        <div className="modal" onClick={onClose}>
            <div className="sheet" role="dialog" aria-modal="true" aria-label="Support" onClick={(e) => e.stopPropagation()}>
                <button className="x" onClick={onClose} aria-label="Close">×</button>
                <h3>Your video is ready!</h3>
                <p className="mute">Your download has started. Enjoy your video! If you found the editor useful, you can support its next chapter — no obligation.</p>
                <DonateCard title="Support CaptionFrog" />
                {children}
            </div>
        </div>
    );
}
