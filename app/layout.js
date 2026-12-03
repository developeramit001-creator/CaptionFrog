import './globals.css';
import { GOOGLE_CSS } from '../lib/styles';

export const metadata = {
  title: 'CaptionForge — Creator Caption Studio',
  description: 'Animated subtitles for Hindi, English and Hinglish. Pick Shorts, Reels or YouTube frames and export.',
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: [{ media: '(prefers-color-scheme: dark)', color: '#111216' }, { media: '(prefers-color-scheme: light)', color: '#f8f7f5' }] };

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "(function(){try{var t=localStorage.getItem('cf-theme');document.documentElement.dataset.theme=(t==='light'||t==='dark')?t:(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark')}catch(e){document.documentElement.dataset.theme='dark'}})();" }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href={GOOGLE_CSS} rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
