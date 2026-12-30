import ToolLanding, { toolMetadata } from '../../components/tools/ToolLanding';

export const metadata = toolMetadata({ path: '/video-to-mp3', title: "Free Video to MP3 Converter – Extract Audio from Video", description: "Extract audio from MP4, MOV, WebM or MKV video in your browser. Choose 128, 192 or 320 kbps MP3, or keep the original audio stream. Free." });

const content = {
  path: '/video-to-mp3',
  name: "CaptionFrog Video to MP3",
  heading: "Free video to MP3 converter",
  intro: "Pull the audio out of a video, listen to it, then download it. Processing runs in your browser, so your file is not uploaded to our servers.",
  tool: "mp3",
  videoOnly: true,
  steps: ['Upload your video.', 'In the editor, choose a quality. 192 kbps suits most voice and music.', 'Press Create MP3, listen, then download.'],
  about: [["Which quality should I pick?", "128 kbps makes the smallest file and is usually enough for speech. 192 kbps is a good default. 320 kbps makes a larger file; it cannot add detail that the source video does not have."], ["Keeping the original audio", "Choose “Original” to copy the sound exactly as it was recorded. You may get an M4A or OGG file, depending on what is inside the video."]],
  faqs: [["Is it free?", "Yes. There is no sign-up and no paid plan for this tool."], ["Is my video uploaded?", "No. The conversion happens on your device. Your browser downloads the conversion engine from a public CDN the first time."], ["Does it change the sound?", "No noise reduction, volume change or effect is applied. MP3 encoding is lossy, so use the original-audio option if you need an exact copy."]],
  related: [["/video-noise-remover", "Video noise remover"], ["/video-to-text", "Video to text"], ["/", "AI caption generator"]],
};

export default function Page() {
  return <ToolLanding {...content} />;
}
