import './globals.css';
export const metadata = { title: 'CaptionForge — free auto captions', description: 'Auto subtitles for Hindi, English and Hinglish. Runs fully in your browser.' };
export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Anton&family=Bebas+Neue&family=Hind:wght@600;700&family=Lato:wght@700;900&family=Pacifico&family=Poppins:wght@600;700;800&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
