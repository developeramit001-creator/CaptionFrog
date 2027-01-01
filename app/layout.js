import './globals.css';
import './cf-updates.css';
const UI_FONTS = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Manrope:wght@400;500;600;700;800&family=Instrument+Serif:ital@0;1&display=swap';

import Script from 'next/script';
import SliderGuard from '../components/SliderGuard';

const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
export const metadata = {
  metadataBase: new URL('https://www.captionfrog.com'),
  title: { default: 'CaptionFrog – Free AI Video Caption Generator', template: '%s | CaptionFrog' },
  description: 'CaptionFrog (Caption Frog) is a free AI video caption and subtitle generator. Create animated captions in Hindi, English and Hinglish. Export MP4 or SRT.',
  applicationName: 'CaptionFrog',
  icons: { icon: [{ url: '/favicon-96.png', sizes: '96x96', type: 'image/png' }, { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' }, { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' }], apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }] },
  manifest: '/site.webmanifest',
  openGraph: { siteName: 'CaptionFrog', type: 'website', locale: 'en_US', images: [{ url: '/captionfrog-social.png', width: 1200, height: 630, alt: 'CaptionFrog' }] },
  twitter: { card: 'summary_large_image', images: ['/captionfrog-social.png'] },
  robots: { index: true, follow: true },
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: [{ media: '(prefers-color-scheme: dark)', color: '#111216' }, { media: '(prefers-color-scheme: light)', color: '#f8f7f5' }] };

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "(function(){try{var t=localStorage.getItem('cf-theme');document.documentElement.dataset.theme=(t==='light'||t==='dark')?t:(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark')}catch(e){document.documentElement.dataset.theme='dark'}})();" }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href={UI_FONTS} rel="stylesheet" />
      </head>
      <body>{children}<SliderGuard />{gaId && /^G-[A-Z0-9]+$/.test(gaId) && <>
        <Script id="ga-init" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});gtag('js',new Date());gtag('config',${JSON.stringify(gaId)});`}</Script>
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
      </>}</body>
    </html>
  );
}
