import Link from "next/link";
import Logo from "./Logo";

const LINKS = [
  { href: "/tours", label: "Find a trip" },
  { href: "/tours/create", label: "Plan a trip" },
  { href: "/register", label: "Sign up" },
  { href: "/#safety", label: "Travel safely" },
];

export default function Footer() {
  return (
    <footer className="mt-20 border-t border-line bg-surface">
      <div className="container-page flex flex-col gap-8 py-10 md:flex-row md:items-start md:justify-between">
        <div>
          <Logo />
          <p className="mt-2 max-w-sm text-muted">
            Group trips around Bangladesh, planned by university and college students.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-7">
          {LINKS.map(({ href, label }) => (
            <Link key={href} href={href} className="flex min-h-11 items-center underline-offset-4 hover:underline">
              {label}
            </Link>
          ))}
        </nav>
      </div>
      <p className="container-page pb-8 text-base text-muted">© 2026 TourMate BD</p>
    </footer>
  );
}
