import './globals.css';
import { GOOGLE_CSS } from '../lib/styles';

export const metadata = {
  title: 'CaptionForge — free auto captions',
  description: 'Animated subtitles for Hindi, English and Hinglish. Pick Shorts, Reels or YouTube frames and export.',
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#0a0a10' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href={GOOGLE_CSS} rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
