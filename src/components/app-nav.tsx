"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppThemeToggle } from "@/components/app-theme";
import { logoutAction } from "@/lib/actions";
import type { SessionUser } from "@/lib/auth";
import {
  canManageSettings,
  canManageUsers,
  canUpload,
} from "@/lib/roles";

type NavLink = { href: string; label: string };

const primaryLinks: NavLink[] = [
  { href: "/app", label: "Home" },
  { href: "/app/music", label: "Music" },
  { href: "/app/calendar", label: "Calendar" },
  { href: "/app/files", label: "Files" },
];

const moreMemberLinks: NavLink[] = [
  { href: "/app/announcements", label: "Announcements" },
  { href: "/app/suggestions", label: "Suggestions" },
];

function isCurrent(current: string, href: string) {
  return current === href;
}

function isMoreCurrent(current: string, moreHrefs: string[]) {
  return moreHrefs.some((href) => current === href);
}

function IconHome({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z"
      />
    </svg>
  );
}

function IconMusic({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 18a3 3 0 1 1-2-2.83V6.5L19 4v10.17A3 3 0 1 1 17 17V8.2L9 9.7V18Z"
      />
    </svg>
  );
}

function IconCalendar({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M7 4v2m10-2v2M5 9h14M6 6h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z"
      />
    </svg>
  );
}

function IconFiles({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M8 4h5l4 4v11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z"
      />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M13 4v4h4"
      />
    </svg>
  );
}

function IconMore({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M6 12a1.75 1.75 0 1 1-3.5 0A1.75 1.75 0 0 1 6 12Zm7.75 0a1.75 1.75 0 1 1-3.5 0 1.75 1.75 0 0 1 3.5 0ZM21.5 12a1.75 1.75 0 1 1-3.5 0 1.75 1.75 0 0 1 3.5 0Z"
      />
    </svg>
  );
}

const primaryIcons: Record<
  string,
  (props: { className?: string }) => ReactNode
> = {
  "/app": IconHome,
  "/app/music": IconMusic,
  "/app/calendar": IconCalendar,
  "/app/files": IconFiles,
};

function buildMoreLinks(role: SessionUser["role"]): NavLink[] {
  const links = [...moreMemberLinks];
  if (canUpload(role)) {
    links.push(
      { href: "/app/admin/music", label: "Public music" },
      { href: "/app/admin/live-recordings", label: "Live recordings" },
    );
  }
  if (canManageSettings(role)) {
    links.push({ href: "/app/admin/settings", label: "Site settings" });
  }
  if (canManageUsers(role)) {
    links.push({ href: "/app/admin", label: "Admin" });
  }
  return links;
}

export function AppNav({
  user,
  current,
}: {
  user: SessionUser;
  current: string;
}) {
  const moreLinks = buildMoreLinks(user.role);
  const moreHrefs = moreLinks.map((link) => link.href);
  const moreActive = isMoreCurrent(current, moreHrefs);
  const [moreOpen, setMoreOpen] = useState(false);
  const [isCompact, setIsCompact] = useState(false);
  const morePanelId = useId();
  const moreSheetId = `${morePanelId}-sheet`;
  const desktopMoreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 719px)");
    const sync = () => setIsCompact(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!moreOpen) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMoreOpen(false);
    }

    function onPointerDown(event: MouseEvent | TouchEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (desktopMoreRef.current?.contains(target)) return;
      const mobileSheet = document.getElementById(moreSheetId);
      if (mobileSheet?.contains(target)) return;
      const moreTriggers = document.querySelectorAll(
        "[data-app-nav-more-trigger]",
      );
      for (const trigger of moreTriggers) {
        if (trigger.contains(target)) return;
      }
      setMoreOpen(false);
    }

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, [moreOpen, moreSheetId]);

  useEffect(() => {
    setMoreOpen(false);
  }, [current]);

  return (
    <div className="app-nav-chrome">
      <div className="app-nav-header">
        <div className="app-nav-brand">
          <Link
            href="/app"
            className="brand-mark app-nav-logo"
            aria-label="Christian Choristers member home"
          >
            {/* Both marks ship in the DOM; CSS picks by data-app-theme so light
                mode never flashes the white logo (invisible on paper). */}
            <Image
              src="/brand-logo.png"
              alt=""
              width={160}
              height={72}
              className="brand-logo app-nav-logo__img app-nav-logo__img--ink"
              sizes="140px"
              priority
            />
            <Image
              src="/brand-logo-light.png"
              alt=""
              width={160}
              height={72}
              className="brand-logo brand-logo--light app-nav-logo__img app-nav-logo__img--light"
              sizes="140px"
              priority
            />
            <span className="sr-only">Christian Choristers</span>
          </Link>
          <p className="muted app-nav-signed-in">
            Signed in as {user.name} · {user.role}
          </p>
        </div>
        <div className="app-nav-header-actions">
          <AppThemeToggle />
          <form action={logoutAction}>
            <button className="btn btn-dark app-nav-logout" type="submit">
              Log out
            </button>
          </form>
        </div>
      </div>

      <nav className="app-nav app-nav--desktop" aria-label="Member">
        {primaryLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isCurrent(current, link.href) ? "page" : undefined}
          >
            {link.label}
          </Link>
        ))}
        <div className="app-nav-more" ref={desktopMoreRef}>
          <button
            type="button"
            className="app-nav-more__trigger"
            data-app-nav-more-trigger
            aria-expanded={moreOpen}
            aria-controls={morePanelId}
            aria-current={moreActive && !moreOpen ? "true" : undefined}
            onClick={() => setMoreOpen((open) => !open)}
          >
            More
          </button>
          {moreOpen && !isCompact ? (
            <div
              id={morePanelId}
              className="app-nav-more__panel"
              role="menu"
              aria-label="More destinations"
            >
              {moreLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  role="menuitem"
                  aria-current={
                    isCurrent(current, link.href) ? "page" : undefined
                  }
                  onClick={() => setMoreOpen(false)}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </nav>

      <nav className="app-bottom-nav" aria-label="Member">
        {primaryLinks.map((link) => {
          const Icon = primaryIcons[link.href];
          return (
            <Link
              key={link.href}
              href={link.href}
              className="app-bottom-nav__item"
              aria-current={isCurrent(current, link.href) ? "page" : undefined}
            >
              {Icon ? <Icon className="app-bottom-nav__icon" /> : null}
              <span>{link.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          className="app-bottom-nav__item"
          data-app-nav-more-trigger
          aria-expanded={moreOpen}
          aria-controls={moreSheetId}
          aria-current={moreActive ? "true" : undefined}
          onClick={() => setMoreOpen((open) => !open)}
        >
          <IconMore className="app-bottom-nav__icon" />
          <span>More</span>
        </button>
      </nav>

      {moreOpen && isCompact ? (
        <div className="app-nav-sheet" role="presentation">
          <button
            type="button"
            className="app-nav-sheet__backdrop"
            aria-label="Close menu"
            onClick={() => setMoreOpen(false)}
          />
          <div
            id={moreSheetId}
            className="app-nav-sheet__panel"
            role="dialog"
            aria-modal="true"
            aria-label="More destinations"
          >
            <div className="app-nav-sheet__handle" aria-hidden="true" />
            <p className="app-nav-sheet__title">More</p>
            <ul className="app-nav-sheet__list">
              {moreLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={
                      isCurrent(current, link.href) ? "page" : undefined
                    }
                    onClick={() => setMoreOpen(false)}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}
