import ToolLanding, { toolMetadata } from '../../components/tools/ToolLanding';
import CaptionMotion, { CaptionLooks } from '../../components/tools/CaptionMotion';
import { STYLES } from '../../lib/styles';

export const metadata = toolMetadata({ path: '/ai-caption-generator', title: 'AI Subtitle Generator for Reels & Shorts – Hindi & Hinglish', description: 'Add animated AI captions to Reels, Shorts and videos in Hindi, English and Hinglish. Edit every word, pick a style and export MP4 or SRT.' });

const content = {
  path: '/ai-caption-generator',
  name: 'CaptionFrog AI Caption Generator',
  heading: 'AI caption generator for Reels, Shorts and videos',
  intro: 'Upload a video and get word-by-word captions in Hindi, English or Hinglish. Fix any word, choose an animated style and export.',
  tool: 'captions',
  videoOnly: true,
  steps: ['Upload your video. It opens in the caption editor.', 'Pick the spoken language and generate the captions.', 'Fix any words, choose a style, then export MP4 or download SRT.'],
  about: [['Made for Indian creators', 'Write Hindi speech in Devanagari, or as Hinglish in Roman letters. English and more languages are available too.'], ['You stay in control', 'Edit text and timing, split or merge lines, lock the captions you have fixed and style important words on their own.'], ['Check before you post', 'AI can make mistakes with noise, strong accents, fast speech or mixed languages. Read the captions once before publishing.']],
  faqs: [['Is the AI caption generator free?', 'Yes. No sign-up is needed and exports have no watermark. Usage limits may apply.'], ['Is my video uploaded?', 'The video is rendered on your device. For automatic captions, the audio is sent to a transcription provider.'], ['Can I get only a subtitle file?', 'Yes. Download SRT and add it to YouTube or your video editor.']],
  related: [['/video-noise-remover', 'Video noise remover'], ['/video-to-text', 'Video to text'], ['/features', 'All caption features']],
};

export default function Page() {
  return <ToolLanding {...content} visual={<CaptionMotion />} extra={<CaptionLooks count={STYLES.length} />} />;
}
