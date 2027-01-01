import ToolLanding, { toolMetadata } from '../../components/tools/ToolLanding';

export const metadata = toolMetadata({ path: '/audio-noise-remover', title: "Audio Noise Remover – Clean Voice Recordings Free", description: "Remove background noise from MP3, WAV, M4A and other voice recordings online. Free audio cleaner for voice-overs, podcasts and lectures." });

const content = {
  path: '/audio-noise-remover',
  name: "CaptionFrog Audio Noise Remover",
  heading: "Free audio noise remover",
  intro: "Clean up a voice recording, compare it with the original, and save it as MP3. Processing runs in your browser, so your file is not uploaded to our servers.",
  tool: "denoise",
  videoOnly: false,
  steps: ["Select an audio file (MP3, WAV, M4A, AAC, FLAC or OGG). For video, use the Video Noise Remover.", "Keep Balanced, or choose Light, Strong or Studio Voice.", "Press Remove noise, switch between Before and After, then download."],
  about: [["Studio Voice enhancement", "Choose Studio Voice for spoken recordings that need local neural speech enhancement. It runs locally and does not reconstruct missing speech or reliably remove room echo. Compare the result with the original before downloading."], ["What it can and cannot do", "It is built for speech. It reduces fan, AC, hiss, hum, keyboard and much street noise behind a voice. It cannot separate another person talking, and music in the recording will be lowered or distorted. Very loud noise may remain. It uses a DeepFilterNet3 AI noise model that runs on your device."], ["Getting a better result", "Start with Balanced. If the voice sounds thin or cut, try Light. If noise is still there, try Strong."]],
  faqs: [["Is my recording uploaded?", "No. It is processed on your device."], ["Will the length change?", "The cleaned audio keeps the length of the original, apart from a few milliseconds of encoder padding in MP3."], ["Is the original overwritten?", "No. You always keep your original file."]],
  related: [["/video-noise-remover", "Video noise remover"], ["/video-to-mp3", "Video to MP3"], ["/ai-caption-generator", "AI caption generator"]],
};

export default function Page() {
  return <ToolLanding {...content} />;
}
