'use client';
import { useEffect, useState } from 'react';

// Set these in .env.local (all optional):
//   NEXT_PUBLIC_UPI_ID=yourname@okhdfcbank      NEXT_PUBLIC_UPI_NAME=Your Name
//   NEXT_PUBLIC_DONATE_URL=https://rzp.io/...   (Razorpay payment page, later)
// Put your Google Pay QR image at  public/donate-qr.png  (it is used first). Without it, a QR is generated from the UPI ID.
const UPI = process.env.NEXT_PUBLIC_UPI_ID || '';
const NAME = process.env.NEXT_PUBLIC_UPI_NAME || 'CaptionForge';
const PAGE = process.env.NEXT_PUBLIC_DONATE_URL || '';
const upiLink = UPI ? `upi://pay?pa=${encodeURIComponent(UPI)}&pn=${encodeURIComponent(NAME)}&cu=INR&tn=${encodeURIComponent('CaptionForge support')}` : '';

export function DonateCard({ title = 'Free tool. Chai ke liye support karo ☕' }) {
    const [img, setImg] = useState(true);
    const [gen, setGen] = useState('');
    const [copied, setCopied] = useState(false);
    useEffect(() => {
        if (!img && upiLink) import('qrcode').then((Q) => Q.toDataURL(upiLink, { margin: 1, width: 260 })).then(setGen).catch(() => { });
    }, [img]);
    const copy = async () => { try { await navigator.clipboard.writeText(UPI); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { } };
    return (
        <div className="donate">
            <div className="donate-qr">
                {img ? <img src="/donate-qr.png" alt="UPI QR code" onError={() => setImg(false)} /> : gen ? <img src={gen} alt="UPI QR code" /> : <div className="qr-empty">Add public/donate-qr.png</div>}
            </div>
            <div className="donate-body">
                <b>{title}</b>
                <p>Building and hosting this takes time. Scan with Google Pay, PhonePe or any UPI app.</p>
                <div className="row" style={{ marginTop: 8 }}>
                    {upiLink && <a className="btn sm" href={upiLink}>Pay with UPI app</a>}
                    {UPI && <button className="btn ghost sm" onClick={copy}>{copied ? 'Copied ✓' : `Copy ${UPI}`}</button>}
                    {PAGE && <a className="btn ghost sm" href={PAGE} target="_blank" rel="noreferrer">Donate online</a>}
                </div>
            </div>
        </div>
    );
}

export function DonateModal({ open, onClose, children }) {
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
                <h3>Your video is ready ✅</h3>
                <p className="mute">The download has started. If CaptionForge saved you time, a small donation keeps it free.</p>
                <DonateCard title="Support CaptionForge" />
                {children}
            </div>
        </div>
    );
}
