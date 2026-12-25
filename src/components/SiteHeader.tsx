import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" href="/">
          Groww Finora
        </Link>
        <p className="header-note">Independent prototype. Not an official Groww product.</p>
      </div>
    </header>
  );
}
