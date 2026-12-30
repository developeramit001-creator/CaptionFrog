import ToolLanding, { toolMetadata } from '../../components/tools/ToolLanding';

export const metadata = toolMetadata({ path: '/video-noise-remover', title: "Remove Background Noise from Video Online, Free", description: "Reduce fan, AC and hiss noise in a video and download it with cleaner audio. The picture is copied without re-encoding when the format allows." });

const content = {
  path: '/video-noise-remover',
  name: "CaptionFrog Video Noise Remover",
  heading: "Remove background noise from video",
  intro: "Make the voice in your video easier to hear and download the same video with the cleaner sound. Processing runs in your browser, so your file is not uploaded to our servers.",
  tool: "denoise",
  videoOnly: true,
  steps: ['Upload your video.', 'In the editor, choose a strength and press Remove noise.', 'Compare Before and After.', 'Use the clean audio in your project, or download the video.'],
  about: [["Studio Voice enhancement", "Choose Studio Voice for spoken recordings that need local neural speech enhancement. It runs locally and does not reconstruct missing speech or reliably remove room echo. Compare the result with the original before downloading."], ["Your picture quality", "The video stream is copied as it is, keeping resolution, frame rate and orientation. It is converted only if MP4 cannot hold the original format, and the page tells you when that happens. Only the first audio track is cleaned and kept."], ["What it can and cannot do", "It is built for speech. It reduces fan, AC, hiss, hum, keyboard and much street noise behind a voice. It cannot separate another person talking, and music in the recording will be lowered or distorted. Very loud noise may remain."]],
  faqs: [["Does it work on phones?", "It runs in current mobile browsers, but long or high-resolution videos can exceed a phone’s memory. A computer is more reliable for large files."], ["How long can the video be?", "Noise removal accepts up to 30 minutes per file and files up to 1 GB."], ["Is my video uploaded?", "No. It is processed on your device."]],
  related: [["/audio-noise-remover", "Audio noise remover"], ["/video-to-mp3", "Video to MP3"], ["/", "AI caption generator"]],
};

export default function Page() {
  return <ToolLanding {...content} />;
}
