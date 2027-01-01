import ToolLanding, { toolMetadata } from '../../components/tools/ToolLanding';

const LOCAL = process.env.NEXT_PUBLIC_ENABLE_LOCAL_TRANSCRIPTION === 'true';

export const metadata = toolMetadata({ path: '/video-to-text', title: "Video to Text Converter – Hindi, English & Hinglish", description: "Convert video to text online. Make an editable Hindi, English or Hinglish transcript and download TXT, SRT or VTT subtitle files.", index: true });

const content = {
  path: '/video-to-text',
  name: "CaptionFrog Video to Text",
  heading: "Video to text converter for Hindi, English and Hinglish",
  intro: LOCAL ? "Get an editable, timestamped transcript of the speech in your video in Hindi, English or Hinglish." : "Turn the captions you generate in CaptionFrog into an editable transcript with timestamps.",
  tool: "text",
  videoOnly: true,
  steps: ['Upload your video.', 'In the editor, generate the captions.', 'Open Text, pick a language and download TXT, SRT, VTT or ASS.'],
  about: [["Accuracy", "Speech recognition makes mistakes, especially with noise, strong accents, fast speech or mixed languages. Always read the transcript before publishing it."], ["Already made captions?", "If you generated captions for the same file in the CaptionFrog editor on this device, you can turn them into a transcript instantly."]],
  faqs: [["Which files can I download?", "TXT, plus SRT and VTT when timestamps are available."], ["Is my file uploaded?", "Caption generation in the editor uses an external transcription provider."], ["Can I edit the text?", "Yes. Every line can be edited before you copy or download it."]],
  related: [["/video-to-mp3", "Video to MP3"], ["/audio-noise-remover", "Audio noise remover"], ["/ai-caption-generator", "AI caption generator"]],
};

export default function Page() {
  return <ToolLanding {...content} />;
}
