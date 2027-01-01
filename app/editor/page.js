import CaptionFonts from '../../components/CaptionFonts';
import CaptionFrogStudio from '../CaptionFrogStudio';
export const metadata = { title: 'Caption Editor – CaptionFrog', robots: { index: false, follow: false }, alternates: { canonical: '/editor' } };
export default function EditorPage() {
  return <><CaptionFonts /><CaptionFrogStudio initialView="editor" /></>;
}
