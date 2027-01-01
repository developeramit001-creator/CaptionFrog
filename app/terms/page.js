import PublicHeader from '../../components/PublicHeader';
import PublicFooter from '../../components/PublicFooter';
const title = 'Terms & Conditions';
const description = 'Terms for using CaptionFrog video, audio and caption tools.';
const images = [{ url: '/captionfrog-social.png', width: 1200, height: 630, alt: 'CaptionFrog' }];
export const metadata = { title, description, alternates: { canonical: '/terms' }, openGraph: { title: `${title} | CaptionFrog`, description, url: '/terms', siteName: 'CaptionFrog', type: 'website', images }, twitter: { card: 'summary_large_image', title, description, images: ['/captionfrog-social.png'] } };
export default function Page() {
    return <><PublicHeader /><main className="cf-legal"><h1>Terms &amp; Conditions</h1>
        <p>These terms describe the conditions for using CaptionFrog and its online tools.</p>
        <h2>Your content</h2><p>Use only media you own or have permission to process. You retain your rights in your content and authorize the processing needed to perform the tools you select. Do not upload unlawful material or infringe the rights or privacy of others.</p>
        <h2>Acceptable use</h2><p>Do not abuse the service, bypass usage limits, interfere with other users, or attempt unauthorized access to systems or credentials.</p>
        <h2>Tool availability and accuracy</h2><p>Tools are provided as available. AI captions, translations and noise reduction may contain errors or produce imperfect results. Review outputs before publishing. Browser capabilities, device memory, third-party availability and usage limits may affect processing.</p>
        <h2>Keep your originals</h2><p>Keep independent copies of your original media and important exports. Browser storage can be cleared or evicted and is not a guaranteed backup.</p>
        <h2>Liability and changes</h2><p>To the extent permitted by applicable law, CaptionFrog is not responsible for losses caused by reliance on inaccurate outputs or unavailable local files. Nothing in these terms limits rights that cannot lawfully be excluded. Features and terms may change as the service develops.</p>
        <h2>Privacy and contact</h2><p>See the <a href="/privacy-policy">Privacy Policy</a> for information about data processing. Contact the developer through the <a href="/about">About page</a> with questions.</p>
    </main><PublicFooter /></>;
}
