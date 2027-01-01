import CaptionFonts from '../../components/CaptionFonts';
import CaptionFrogStudio from '../CaptionFrogStudio';
export const metadata = { title: 'Caption Editor – CaptionFrog', robots: { index: false, follow: false }, alternates: { canonical: '/editor' }, openGraph: { title: 'Caption Editor – CaptionFrog', url: '/editor', siteName: 'CaptionFrog', type: 'website', images: [{ url: '/captionfrog-social.png', width: 1200, height: 630, alt: 'CaptionFrog' }] } };
export default function EditorPage() {
  return <><CaptionFonts /><CaptionFrogStudio initialView="editor" /></>;
}
