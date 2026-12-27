import Image from "next/image";
import Link from "next/link";

const links = [
  { href: "/music", label: "Music" },
  { href: "/live-recordings", label: "Live Recordings" },
  { href: "/login", label: "Login" },
];

export function SiteHeader({ solid = false }: { solid?: boolean }) {
  // Use a real light PNG over the hero. CSS invert filters are unreliable on
  // iOS Safari and left the dark ink mark unreadable on the choir photo.
  const logoSrc = solid ? "/brand-logo.png" : "/brand-logo-light.png";

  return (
    <header className={`site-header ${solid ? "site-header--solid" : ""}`}>
      <div className="site-header__inner">
        <Link href="/" className="brand-mark" aria-label="Christian Choristers home">
          <Image
            src={logoSrc}
            alt="Christian Choristers"
            width={160}
            height={72}
            className={`brand-logo${solid ? "" : " brand-logo--light"}`}
            priority
          />
        </Link>
        <nav className="site-nav" aria-label="Primary">
          {links.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
