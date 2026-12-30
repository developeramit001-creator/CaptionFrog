import ToolLanding, { toolMetadata } from '../../components/tools/ToolLanding';

export const metadata = toolMetadata({ path: '/audio-noise-remover', title: "Free AI Audio Noise Remover & Voice Enhancer", description: "Remove background noise from audio online, enhance speech clarity, compare before and after, and download MP3. Free browser-based voice cleanup." });

const content = {
  path: '/audio-noise-remover',
  name: "CaptionFrog Audio Noise Remover",
  heading: "Free audio noise remover",
  intro: "Clean up a voice recording, compare it with the original, and save it as MP3. Processing runs in your browser, so your file is not uploaded to our servers.",
  tool: "denoise",
  videoOnly: false,
  steps: ["Select an audio file, or a video to take its audio.", "Keep Balanced, or choose Light, Strong or Studio Voice.", "Press Remove noise, switch between Before and After, then download."],
  about: [["Studio Voice enhancement", "Choose Studio Voice for spoken recordings that need local neural speech enhancement. It runs locally and does not reconstruct missing speech or reliably remove room echo. Compare the result with the original before downloading."], ["What it can and cannot do", "It is built for speech. It reduces fan, AC, hiss, hum, keyboard and much street noise behind a voice. It cannot separate another person talking, and music in the recording will be lowered or distorted. Very loud noise may remain. It uses a DeepFilterNet3 AI noise model that runs on your device."], ["Getting a better result", "Start with Balanced. If the voice sounds thin or cut, try Light. If noise is still there, try Strong."]],
  faqs: [["Is my recording uploaded?", "No. It is processed on your device."], ["Will the length change?", "The cleaned audio keeps the length of the original, apart from a few milliseconds of encoder padding in MP3."], ["Is the original overwritten?", "No. You always keep your original file."]],
  related: [["/video-noise-remover", "Video noise remover"], ["/video-to-mp3", "Video to MP3"], ["/", "AI caption generator"]],
};

export default function Page() {
  return <ToolLanding {...content} />;
}
