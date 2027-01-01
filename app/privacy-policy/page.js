import PublicHeader from '../../components/PublicHeader';
import PublicFooter from '../../components/PublicFooter';
const title = 'Privacy Policy';
const description = 'How CaptionFrog handles local media, transcription, translation, feedback and analytics.';
const images = [{ url: '/captionfrog-social.png', width: 1200, height: 630, alt: 'CaptionFrog' }];
export const metadata = { title, description, alternates: { canonical: '/privacy-policy' }, openGraph: { title: `${title} | CaptionFrog`, description, url: '/privacy-policy', siteName: 'CaptionFrog', type: 'website', images }, twitter: { card: 'summary_large_image', title, description, images: ['/captionfrog-social.png'] } };
export default function Page() {
    return <><PublicHeader /><main className="cf-legal"><h1>Privacy Policy</h1>
        <p>CaptionFrog provides browser-based video and audio tools. This notice describes how the tools handle information.</p>
        <h2>Local files and projects</h2><p>Noise removal, audio extraction, resizing and caption video rendering process media on your device. Your browser may store media, captions, exports, preferences and project data in IndexedDB or local storage. Remove projects using the available controls or clear site data in your browser to remove local copies. Clearing site data may permanently remove your work.</p>
        <h2>Transcription and translation</h2><p>When you request automatic captions or transcription, audio is sent to Deepgram, directly or through our API. For Hinglish captions, if the transcript is returned in Devanagari script, its text may also be sent to Google Gemini for conversion. Translation may send caption text to Microsoft Azure Translator or Google Gemini for language conversion. These providers process information under their own applicable terms and privacy policies. Do not submit sensitive content unless you have the necessary permission.</p>
        <h2>Feedback and technical information</h2><p>If you submit feedback, your rating, message, device category and any contact details you provide may be sent to our configured feedback storage service. Hosting and API services may process request information such as IP addresses for delivery, security and abuse prevention.</p>
        <h2>Analytics and external resources</h2><p>Where Google Analytics is configured, the current implementation sets analytics and advertising storage consent to denied by default. Google Analytics may still receive cookieless signals. Fonts, media engine resources and model assets may be fetched from external services, which receive ordinary network request information.</p>
        <h2>Retention and choices</h2><p>Local data remains subject to browser storage limits and project cleanup. Third-party processing and retention depend on the applicable service configuration and provider policies. You can avoid optional transcription, translation and feedback requests, and manage site data through your browser.</p>
        <h2>Contact</h2><p>For privacy questions or requests, contact the developer through the links on the <a href="/about">About page</a>.</p>
    </main><PublicFooter /></>;
}
