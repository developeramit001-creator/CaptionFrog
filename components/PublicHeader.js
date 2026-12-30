import ThemeToggle from './ThemeToggle';
import PublicNav from './PublicNav';
export default function PublicHeader({ current }) {
  return <header className="top cf-public-top"><a className="brand cf-brand-link" href="/"><i className="logo" />CaptionFrog</a><div className="row tight top-actions"><ThemeToggle /></div><PublicNav current={current} /></header>;
}
