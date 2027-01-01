import CaptionFonts from '../components/CaptionFonts';
import CaptionFrogStudio from './CaptionFrogStudio';
const title = 'CaptionFrog – Free AI Video Caption & Subtitle Generator';
const description = 'CaptionFrog (Caption Frog) is a free AI video caption and subtitle generator. Create animated captions in Hindi, English and Hinglish. Export MP4 or SRT.';
export const metadata = { title: { absolute: title }, description, alternates: { canonical: '/' }, openGraph: { title, description, url: '/', siteName: 'CaptionFrog', type: 'website', images: [{ url: '/captionfrog-social.png', width: 1200, height: 630, alt: 'CaptionFrog AI caption generator' }] }, twitter: { card: 'summary_large_image', title, description, images: ['/captionfrog-social.png'] } };
const schema = {
  '@context': 'https://schema.org', '@graph': [
    { '@type': 'Organization', '@id': 'https://www.captionfrog.com/#organization', name: 'CaptionFrog', alternateName: 'Caption Frog', url: 'https://www.captionfrog.com/', logo: 'https://www.captionfrog.com/captionfrog-logo.png', description },
    { '@type': 'WebSite', '@id': 'https://www.captionfrog.com/#website', name: 'CaptionFrog', alternateName: 'Caption Frog', url: 'https://www.captionfrog.com/', publisher: { '@id': 'https://www.captionfrog.com/#organization' } },
    { '@type': 'WebApplication', '@id': 'https://www.captionfrog.com/#application', publisher: { '@id': 'https://www.captionfrog.com/#organization' }, name: 'CaptionFrog', alternateName: 'Caption Frog', url: 'https://www.captionfrog.com/', creator: { '@id': 'https://www.captionfrog.com/about#developer' }, applicationCategory: 'MultimediaApplication', operatingSystem: 'Web browser', description, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }
  ]
};
export default function Page() {
  return <><CaptionFonts /><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} /><CaptionFrogStudio /></>;
}
// test
