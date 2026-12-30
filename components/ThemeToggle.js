'use client';
import { useEffect, useState } from 'react';

// Dark / light switch. Only touches the data-theme attribute and remembers the choice in this browser.
export default function ThemeToggle({ showLabel = false }) {
    const [theme, setTheme] = useState('dark');
    useEffect(() => { const sync = () => setTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'); sync(); window.addEventListener('cf-theme-change', sync); return () => window.removeEventListener('cf-theme-change', sync); }, []);
    const flip = () => {
        const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem('cf-theme', next); } catch { }
        setTheme(next); window.dispatchEvent(new Event('cf-theme-change'));
    };
    const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
    return (
        <button type="button" className={"theme-btn" + (showLabel ? " theme-labelled" : "")} onClick={flip} aria-label={label} title={label}>
            {showLabel && <span>Appearance</span>}{theme === 'dark' ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
            ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" /></svg>
            )}
        </button>
    );
}
