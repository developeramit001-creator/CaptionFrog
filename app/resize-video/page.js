import ToolLanding, { toolMetadata } from '../../components/tools/ToolLanding';

export const metadata = toolMetadata({ path: '/resize-video', title: "Video Resizer for Reels, Shorts & YouTube – Free", description: "Resize video online to 9:16, 4:5, 1:1 or 16:9. Use a blurred background, black borders or crop. Free, processed in your browser." });

const content = {
  path: '/resize-video',
  name: 'CaptionFrog Video Resizer',
  heading: 'Resize video for Reels, Shorts and YouTube',
  intro: 'Change the frame of your video without uploading it to our servers.',
  tool: 'frame',
  videoOnly: true,
  steps: ['Upload your video.', 'In the editor, pick a frame size and what fills the empty space.', 'Create the video, then download it.'],
  about: [['Quality', 'The video is re-encoded to H.264 MP4. The short side follows your source, between 480 and 1080 pixels.']],
  faqs: [['Is my video uploaded?', 'No. It is processed on your device.'], ['Can I add captions afterwards?', 'Yes. Press Open in caption editor after the new video is ready.']],
  related: [['/video-noise-remover', 'Video noise remover'], ['/video-to-mp3', 'Video to MP3'], ['/ai-caption-generator', 'AI caption generator']],
};

export default function Page() {
  return <ToolLanding {...content} />;
}
