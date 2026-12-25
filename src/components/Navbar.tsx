"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useState, type ComponentProps } from "react";
import { Menu, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isVerified } from "@/lib/profile";
import { useAuth } from "./AuthProvider";
import Logo from "./Logo";
import { VerifiedMark } from "./ui";

const NAV_LINK =
  "flex min-h-11 items-center font-medium underline-offset-8 hover:underline aria-[current=page]:font-bold aria-[current=page]:text-brand-text";

function CurrentLink(props: ComponentProps<typeof Link>) {
  const pathname = usePathname();
  return <Link {...props} aria-current={pathname === props.href ? "page" : undefined} />;
}

/** The URL is only known at request time, so the page shell gets a plain link until it is. */
function NavLink(props: ComponentProps<typeof Link>) {
  return (
    <Suspense fallback={<Link {...props} className={NAV_LINK} />}>
      <CurrentLink {...props} className={NAV_LINK} />
    </Suspense>
  );
}

export default function Navbar() {
  const router = useRouter();
  const { user, profile, role, loading } = useAuth();
  const [open, setOpen] = useState(false);

  const links = [
    { href: "/tours", label: "Find a trip" },
    { href: "/tours/create", label: "Plan a trip" },
    ...(user ? [{ href: "/dashboard", label: "My trips" }] : []),
    ...(role ? [{ href: "/admin/verify", label: "Review IDs" }] : []),
    ...(role === "owner" ? [{ href: "/admin/team", label: "Admins" }] : []),
  ];

  const logOut = async () => {
    setOpen(false);
    await createClient().auth.signOut();
    router.push("/");
  };

  const navLinks = links.map(({ href, label }) => (
    <NavLink key={href} href={href} onClick={() => setOpen(false)}>
      {label}
    </NavLink>
  ));

  const account = loading ? null : user ? (
    <>
      <span className="max-w-48 truncate text-muted">
        {profile?.full_name ?? user.email} {isVerified(profile) && <VerifiedMark />}
      </span>
      <button type="button" onClick={logOut} className="btn btn-secondary">
        Log out
      </button>
    </>
  ) : (
    <>
      <Link href="/login" onClick={() => setOpen(false)} className="btn btn-secondary">
        Log in
      </Link>
      <Link href="/register" onClick={() => setOpen(false)} className="btn btn-primary">
        Sign up
      </Link>
    </>
  );

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-surface">
      <div className="container-page flex h-16 items-center gap-8">
        <Link href="/" onClick={() => setOpen(false)} className="mr-auto lg:mr-0">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden flex-1 gap-7 lg:flex">
          {navLinks}
        </nav>
        <div className="hidden min-h-11 items-center gap-3 lg:flex">{account}</div>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          className="-mr-2 grid size-11 place-items-center lg:hidden"
        >
          {open ? <X aria-hidden /> : <Menu aria-hidden />}
        </button>
      </div>
      {open && (
        <div id="mobile-menu" className="border-t border-line lg:hidden">
          <nav aria-label="Main" className="container-page py-2">
            {navLinks}
          </nav>
          <div className="container-page flex items-center gap-3 border-t border-line py-4">{account}</div>
        </div>
      )}
    </header>
  );
}
