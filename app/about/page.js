import CaptionsLink from '../../components/tools/CaptionsLink';

import PublicHeader from '../../components/PublicHeader';
import { STYLES, FONTS, STYLE_GROUPS } from '../../lib/styles';
import '../features/features.css';
import './about.css';

const base = 'https://www.captionfrog.com';

const title = 'About CaptionFrog – Built by a Creator, for Creators';

const description =
  'Meet Amit Kumar, the developer behind CaptionFrog (Caption Frog), a free AI video caption generator built to make animated subtitles accessible to creators.';

// Add your real photo path here in the future.
// Example: '/amit-kumar.webp'
const developerPhoto = null;

const profiles = [
  {
    name: 'LinkedIn',
    label: 'Professional profile',
    url: 'https://www.linkedin.com/in/amit-kumar-419890258/',
    type: 'linkedin',
  },
  {
    name: 'YouTube',
    label: 'Mast Aadmi',
    url: 'https://youtube.com/@mastaadmi001',
    type: 'youtube',
  },
  {
    name: 'Instagram',
    label: '@mastaadmi001',
    url: 'https://www.instagram.com/mastaadmi001/',
    type: 'instagram',
  },
];

export const metadata = {
  title: { absolute: title },
  description,

  alternates: {
    canonical: `${base}/about`,
  },

  openGraph: {
    title,
    description,
    url: `${base}/about`,
    siteName: 'CaptionFrog',
    type: 'website',
    images: [
      {
        url: `${base}/captionfrog-social.png`,
        width: 1200,
        height: 630,
        alt: 'About CaptionFrog AI Caption Generator',
      },
    ],
  },

  twitter: {
    card: 'summary_large_image',
    title,
    description,
    images: [`${base}/captionfrog-social.png`],
  },
};

const schema = {
  '@context': 'https://schema.org',

  '@graph': [
    {
      '@type': 'AboutPage',
      '@id': `${base}/about#page`,
      url: `${base}/about`,
      name: title,
      description,

      isPartOf: {
        '@id': `${base}/#website`,
      },

      about: [
        {
          '@id': `${base}/#application`,
        },
        {
          '@id': `${base}/about#developer`,
        },
      ],
    },

    {
      '@type': 'Person',
      '@id': `${base}/about#developer`,
      name: 'Amit Kumar',
      jobTitle: 'Software Developer',
      url: `${base}/about#developer`,

      sameAs: profiles.map((profile) => profile.url),

      ...(developerPhoto
        ? { image: `${base}${developerPhoto}` }
        : {}),
    },

    {
      '@type': 'WebApplication',
      '@id': `${base}/#application`,
      name: 'CaptionFrog',
      alternateName: 'Caption Frog',
      url: `${base}/`,

      creator: {
        '@id': `${base}/about#developer`,
      },
    },
  ],
};

function SocialIcon({ type }) {
  if (type === 'linkedin') {
    return (
      <svg
        viewBox="0 0 24 24"
        width="26"
        height="26"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.124 2.062 2.062 0 0 1 0 4.124zM7.119 20.452H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
      </svg>
    );
  }

  if (type === 'youtube') {
    return (
      <svg
        viewBox="0 0 24 24"
        width="29"
        height="29"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.016 3.016 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.121 2.136c1.872.505 9.377.505 9.377.505s7.505 0 9.376-.505a3.016 3.016 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    );
  }

  if (type === 'instagram') {
    return (
      <svg
        viewBox="0 0 24 24"
        width="27"
        height="27"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="2"
          y="2"
          width="20"
          height="20"
          rx="6"
          stroke="currentColor"
          strokeWidth="2.2"
        />

        <circle
          cx="12"
          cy="12"
          r="4.5"
          stroke="currentColor"
          strokeWidth="2.2"
        />

        <circle
          cx="18"
          cy="6"
          r="1.4"
          fill="currentColor"
        />
      </svg>
    );
  }

  return null;
}

function ArrowIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 17 17 7M7 7h10v10" />
    </svg>
  );
}

export default function AboutPage() {
  return (
    <div className="fx cf-about">
      <PublicHeader current="/about" />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schema).replace(/</g, '\\u003c'),
        }}
      />

      <main>
        {/* Hero Section */}

        <section className="fx-hero cf-about-hero">
          <small>THE STORY BEHIND CAPTIONFROG</small>

          <h1>
            Built by a creator,
            <br />
            <em>for creators.</em>
          </h1>

          <p>
            CaptionFrog (Caption Frog) is a free AI video
            caption and subtitle generator. Make every word
            count, from your first Reel to your next big story.
          </p>

          <CaptionsLink className="btn">
            Create free captions →
          </CaptionsLink>
        </section>

        {/* Dynamic Statistics */}

        <section
          className="cf-about-stats"
          aria-label="CaptionFrog features"
        >
          <div>
            <strong>{STYLES.length}</strong>
            <span>Caption styles</span>
          </div>

          <div>
            <strong>{Object.keys(FONTS).length}</strong>
            <span>Fonts</span>
          </div>

          <div>
            <strong>{STYLE_GROUPS.length}</strong>
            <span>Style categories</span>
          </div>
        </section>

        {/* Our Story */}

        <section className="cf-about-panel">
          <small>01 · OUR STORY</small>

          <h2>A real problem. A developer&apos;s solution.</h2>

          <p>
            While creating videos for Mast Aadmi on YouTube
            and Instagram, Amit found that the free caption
            tools he tried had restrictive limits. Access to
            more useful features often meant paying for
            another subscription.
          </p>

          <p>
            As a software developer, he decided to build his
            own solution. CaptionFrog began with that everyday
            need: a practical caption editor that could help
            him and other creators make expressive videos
            without the same barriers.
          </p>
        </section>

        {/* Product Features */}

        <section className="cf-about-panel">
          <small>02 · WHAT WE BUILD</small>

          <h2>Every word matters.</h2>

          <p>
            Generate automatic captions in Hindi, English
            and Hinglish, personalize individual words,
            edit timing on a timeline, and explore animated
            designs. Export captioned MP4 videos or SRT
            subtitle files.
          </p>

          <p>
            Our goal is to make creative caption editing
            accessible to everyone.
          </p>

          <a href="/features" className="btn ghost">
            Explore features →
          </a>
        </section>

        {/* Developer Profile */}

        <section
          id="developer"
          className="cf-about-panel cf-developer"
        >
          <small>03 · MEET THE DEVELOPER</small>

          <div className="cf-developer-name">
            <div className="cf-developer-avatar">
              {developerPhoto ? (
                <img
                  src={developerPhoto}
                  alt="Amit Kumar, Developer of CaptionFrog"
                  width={88}
                  height={88}
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <span aria-hidden="true">AK</span>
              )}
            </div>

            <div className="cf-developer-details">
              <h2>Amit Kumar</h2>

              <p>Developer of CaptionFrog</p>

              <div className="cf-developer-tags">
                <span>Software Developer</span>
                <span>Content Creator</span>
              </div>
            </div>
          </div>

          <p>
            Software developer and content creator behind
            Mast Aadmi. Passionate about building useful
            products, solving real-world problems and
            making technology accessible to everyone.
          </p>

          <div className="cf-social-heading">
            Connect with me
          </div>

          <div className="cf-social-grid">
            {profiles.map((profile) => (
              <a
                key={profile.type}
                href={profile.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`cf-social-card cf-social-${profile.type}`}
                aria-label={`Amit Kumar on ${profile.name} — opens in a new tab`}
              >
                <div className="cf-social-icon">
                  <SocialIcon type={profile.type} />
                </div>

                <div className="cf-social-info">
                  <strong>{profile.name}</strong>
                  <span>{profile.label}</span>
                </div>

                <div className="cf-social-arrow">
                  <ArrowIcon />
                </div>
              </a>
            ))}
          </div>
        </section>

        {/* Footer */}

        <footer className="cf-about-footer">
          <a href="/">Home</a>
          <a href="/features">Features</a>

          <span>
            CaptionFrog · Every word matters.
          </span>
        </footer>
      </main>
    </div>
  );
}
