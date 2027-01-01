export default function sitemap() {
  const paths = ['', '/features', '/about', '/tools', '/video-to-mp3', '/video-noise-remover', '/resize-video', '/audio-noise-remover'];
  paths.push('/video-to-text', '/privacy-policy', '/terms', '/ai-caption-generator');
  return paths.map(path => ({ url: `https://www.captionfrog.com${path || '/'}` }));
}
