"use client";
import { FiTag } from "react-icons/fi";
import { LogoMark } from "@/components/LogoMark";
import { useState,useEffect } from "react";
import Link from "next/link";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { usePathname, useRouter } from "next/navigation";
import { FaTiktok, FaXTwitter, FaInstagram, FaWhatsapp, FaTelegram, FaFacebook, FaYoutube } from "react-icons/fa6";
import { SOCIAL_LINKS } from "@/lib/social";
import { supabase } from "@/lib/supabase";
import { markHasAccount, hasAccountHint } from "@/lib/account-hint";
import { TownLinks } from "@/components/TownPicker";



const navLinks = [
  { href: "/", label: "Home" },
  { href: "/this-weekend", label: "This Weekend" },
  { href: "/events", label: "Events" },
  { href: "/experiences", label: "Things to do" },
  { href: "/clubs", label: "Clubs" },
  { href: "/movies", label: "Movies" },
  { href: "/sports", label: "Sports" },
  { href: "/saved", label: "Saved" },
  { href: "/planners", label: "Planners" },
  { href: "/contact", label: "Contact" },
];

export default function SiteShell({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [showWelcome, setShowWelcome] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [hasAccount, setHasAccount] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) markHasAccount();
      setUserEmail(data.user?.email ?? null);
      setHasAccount(hasAccountHint());
      setAuthChecked(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        markHasAccount();
        setHasAccount(true);
      }
      setUserEmail(session?.user?.email ?? null);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  async function handleLogout() {
    await supabase.auth.signOut();
    setMenuOpen(false);
    router.push("/");
  }

  useEffect(() => {
    // Disabled: this used to auto-pop a welcome/login prompt 2s after
    // load, but Google's OAuth verification review flagged it as making
    // the homepage "behind a login page" even though it was dismissible.
    // Leaving showWelcome permanently false for now.
  }, []);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close the mobile menu after navigating (adjusting state during render
  // when the path changes, instead of in an effect).
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMenuOpen(false);
  }

  const closeWelcome = () => {
    localStorage.setItem("ticketwave-welcome", "true");
    setShowWelcome(false);
  };

  const isActive = (href: string) => {
    if (href === "/") return pathname === href;
    return pathname.startsWith(href);
  };

  return (
    <>

        {/* NAVBAR */}
        <nav className={"sticky top-0 z-50 px-4 md:px-6 py-3 transition-all duration-300 " + (scrolled ? "border-b border-gray-200 bg-white/95 backdrop-blur-xl shadow-lg shadow-gray-200/50" : "bg-transparent")}>
          <div className="mx-auto flex max-w-7xl items-center justify-between">

            {/* LOGO */}
            <Link href="/" className="flex items-center gap-2 flex-shrink-0">
              <LogoMark size={32} />
              <span className="text-lg font-bold tracking-tight text-gray-900 md:text-xl">
                TicketWave<span className="text-red-600">KE</span>
              </span>
            </Link>

            {/* DESKTOP NAV */}
            <div className="hidden items-center gap-0.5 xl:gap-1 lg:flex">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={"px-2 xl:px-3.5 py-2 rounded-full text-[13px] xl:text-sm whitespace-nowrap transition " +
                    // Contact is also in the footer; drop it on mid-size screens so the bar fits.
                    (link.href === "/contact" ? "hidden xl:inline " : "") + (isActive(link.href)
                    ? "text-gray-900 bg-gray-100 font-medium"
                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-50")}>
                  {link.label}
                </Link>
              ))}
            </div>

            {/* RIGHT ACTIONS */}
            <div className="flex items-center gap-2">
              {authChecked && userEmail ? (
                <>
                  <Link
                    href="/my-tickets"
                    className="hidden lg:block text-sm whitespace-nowrap text-gray-600 hover:text-gray-900 transition px-3 py-2 rounded-full hover:bg-gray-50">
                    My Tickets
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="hidden lg:flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-white bg-red-600 px-4 py-2 rounded-full hover:bg-red-700 hover:scale-105 transition-all shadow-lg shadow-red-600/20">
                    Logout
                  </button>
                </>
              ) : authChecked ? (
                <>
                  <Link
                    href="/login"
                    className="hidden lg:block text-sm whitespace-nowrap text-gray-600 hover:text-gray-900 transition px-3 py-2 rounded-full hover:bg-gray-50">
                    Login
                  </Link>
                  {!hasAccount && <Link
                    href="/register"
                    className="hidden lg:flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-white bg-red-600 px-4 py-2 rounded-full hover:bg-red-700 hover:scale-105 transition-all shadow-lg shadow-red-600/20">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
                    Sign Up
                  </Link>}
                </>
              ) : null}
              <Link
                href="/tickets"
                className="text-xs lg:text-sm font-bold text-white bg-red-600 px-3 lg:px-4 py-2 rounded-full hover:bg-red-700 transition whitespace-nowrap lg:hidden">
                Tickets
              </Link>
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="lg:hidden flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg border border-gray-200 text-gray-900 hover:bg-gray-50 transition"
                aria-label="Toggle navigation">
                {menuOpen ? "✕" : "☰"}
              </button>
            </div>
          </div>

          {/* MOBILE MENU */}
          {menuOpen && (
            <div className="mx-auto mt-3 flex max-w-7xl flex-col gap-1 rounded-2xl border border-gray-200 bg-white p-2 lg:hidden shadow-xl">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={"rounded-xl px-4 py-3 text-sm transition " + (isActive(link.href)
                    ? "bg-gray-100 text-gray-900 font-medium"
                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-900")}>
                  {link.label}
                </Link>
              ))}
              <div className="border-t border-gray-200 mt-1 pt-1 flex flex-col gap-1">
                {authChecked && userEmail ? (
                  <>
                    <Link href="/my-tickets" className="rounded-xl px-4 py-3 text-sm text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition">
                      My Tickets
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="rounded-xl px-4 py-3 text-sm font-bold text-white bg-red-600 hover:bg-red-700 transition text-center">
                      Logout
                    </button>
                  </>
                ) : authChecked ? (
                  <>
                    <Link href="/login" className={"rounded-xl px-4 py-3 text-sm transition " + (hasAccount ? "font-bold text-white bg-red-600 hover:bg-red-700 text-center" : "text-gray-600 hover:bg-gray-50 hover:text-gray-900")}>
                      Login
                    </Link>
                    {!hasAccount && <Link href="/register" className="rounded-xl px-4 py-3 text-sm font-bold text-white bg-red-600 hover:bg-red-700 transition text-center">
                      Sign Up Free
                    </Link>}
                  </>
                ) : null}
              </div>
            </div>
          )}
        </nav>

        {/* PAGE CONTENT */}
        <main className="flex-1">{children}</main>

        {/* FOOTER */}
        <footer className="border-t border-gray-200 bg-white px-6 py-12">
          <div className="mx-auto max-w-6xl">
            <div className="mb-10 bg-gray-50 border border-gray-200 rounded-[20px] p-5 md:p-6">
              <NewsletterSignup />
            </div>
            <div className="mb-10 grid grid-cols-1 gap-10 md:grid-cols-4">

              {/* BRAND */}
              <div className="md:col-span-2">
                <div className="flex items-center gap-2 mb-4">
                  <LogoMark size={32} />
                  <span className="text-xl font-bold text-gray-900">
                    TicketWave<span className="text-red-600">KE</span>
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-gray-500 max-w-xs mb-6">
                  Kenya&apos;s modern events platform. Discover events, reserve your spot, and create unforgettable memories — for every age, across counties.
                </p>
                <div className="flex gap-3">
                  {[
                    { Icon: FaTiktok, label: "TikTok", href: SOCIAL_LINKS.tiktok },
                    { Icon: FaWhatsapp, label: "WhatsApp", href: SOCIAL_LINKS.whatsapp },
                    { Icon: FaInstagram, label: "Instagram", href: SOCIAL_LINKS.instagram },
                    { Icon: FaXTwitter, label: "X (Twitter)", href: SOCIAL_LINKS.x },
                    { Icon: FaTelegram, label: "Telegram", href: SOCIAL_LINKS.telegram },
                    { Icon: FaFacebook, label: "Facebook", href: SOCIAL_LINKS.facebook },
                    { Icon: FaYoutube, label: "YouTube", href: SOCIAL_LINKS.youtube },
                  ].filter((s) => s.href).map(({ Icon, label, href }) => (
                    <a key={label}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={label}
                      aria-label={`TicketWave KE on ${label}`}
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 text-gray-600 transition hover:border-red-600/40 hover:text-red-600 hover:bg-red-600/5">
                      <Icon size={15} />
                    </a>
                  ))}
                </div>
              </div>

              {/* LINKS */}
              <div className="flex gap-16">
                <div>
                  <p className="text-gray-900 text-sm font-semibold mb-4">Platform</p>
                  <div className="flex flex-col gap-2">
                    <Link href="/" className="text-gray-500 text-sm hover:text-gray-900 transition">Home</Link>
                    <Link href="/events" className="text-gray-500 text-sm hover:text-gray-900 transition">Events</Link>
                    <Link href="/experiences" className="text-gray-500 text-sm hover:text-gray-900 transition">Things to do</Link>
                    <Link href="/collections" className="text-gray-500 text-sm hover:text-gray-900 transition">Ideas for you</Link>
                    <Link href="/clubs" className="text-gray-500 text-sm hover:text-gray-900 transition">Clubs & communities</Link>
                    <Link href="/promote" className="text-gray-500 text-sm hover:text-gray-900 transition">Promote your event</Link>
                    <Link href="/gallery" className="text-gray-500 text-sm hover:text-gray-900 transition">Gallery</Link>
                    <Link href="/tickets" className="text-gray-500 text-sm hover:text-gray-900 transition">Get Tickets</Link>
                  </div>
                </div>
                <div>
                  <p className="text-gray-900 text-sm font-semibold mb-4">Company</p>
                  <div className="flex flex-col gap-2">
                    <Link href="/planners" className="text-gray-500 text-sm hover:text-gray-900 transition">For Planners</Link>
                    <Link href="/submit" className="text-gray-500 text-sm hover:text-gray-900 transition">Share an event poster</Link>
                    <Link href="/contact" className="text-gray-500 text-sm hover:text-gray-900 transition">Contact</Link>
                  </div>
                </div>
              </div>

              {/* SUPPORT */}
              <div>
                <p className="mb-4 text-sm font-semibold text-gray-900">Support</p>
                <div className="flex flex-col gap-2.5">
                  <Link href="/contact" className="text-sm text-gray-500 transition hover:text-gray-900">Help Center</Link>
                  <Link href="/privacy" className="text-sm text-gray-500 transition hover:text-gray-900">Privacy Policy</Link>
                  <Link href="/terms" className="text-sm text-gray-500 transition hover:text-gray-900">Terms of Service</Link>
                  <Link href="/register" className="text-sm text-gray-500 transition hover:text-gray-900">Create Account</Link>
                </div>
                <div className="mt-6 bg-red-600/10 border border-red-600/20 rounded-2xl p-4">
                  <p className="text-xs font-semibold text-red-600 mb-1">List your event</p>
                  <p className="text-xs text-gray-500 mb-3">Reach thousands of people across Kenya</p>
                  <Link href="/planners" className="text-xs font-bold text-white bg-red-600 px-4 py-2 rounded-full hover:bg-red-700 transition inline-block">
                    Get Started
                  </Link>
                </div>
              </div>
            </div>

            {/* BOTTOM */}
            {/* Events by town — helps people (and Google) find city pages */}
            <div className="border-t border-gray-200 pt-6 pb-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
              <Link href="/towns" className="text-gray-900 font-semibold mr-1 hover:underline">What&apos;s on in:</Link>
              <TownLinks className="text-gray-500 hover:text-gray-900 transition" />
            </div>

            {/* Data credits required by our data providers' terms */}
            <p className="text-[11px] text-gray-500 pb-4">
              Football data provided by the{" "}
              <a href="https://www.football-data.org/" target="_blank" rel="noopener noreferrer" className="hover:text-gray-900 underline">Football-Data.org API</a>.
            </p>

            <div className="border-t border-gray-200 pt-6 flex flex-col md:flex-row items-center justify-between gap-2">
              <p className="text-gray-500 text-xs">2026 TicketWave KE. All rights reserved.</p>
              <p className="text-gray-500 text-xs">
                Built by <span className="text-red-600 font-medium">Felix Muthoka</span>
              </p>
            </div>
          </div>
        </footer>

        {/* WELCOME MODAL */}
        {showWelcome && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center px-4 pb-4 sm:pb-0">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeWelcome} />
            <div className="relative w-full max-w-md rounded-3xl border border-gray-200 bg-white p-7 shadow-2xl shadow-gray-300/50 z-10">
              <button
                onClick={closeWelcome}
                className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition text-sm">
                ✕
              </button>
              <div className="flex items-center gap-3 mb-5">
                <div className="w-12 h-12 bg-red-600/10 border border-red-600/20 rounded-2xl flex items-center justify-center text-2xl flex-shrink-0">
                  <FiTag className="w-6 h-6 text-red-600" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-red-600 mb-0.5">Welcome</p>
                  <h2 className="text-lg font-bold text-gray-900">Welcome to TicketWave<span className="text-red-600">KE</span></h2>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-gray-600 mb-6">
                Create your free account to book tickets faster, save your favorite events, receive exclusive offers, and manage all your bookings in one place.
              </p>
              <div className="flex flex-col gap-3">
                <Link
                  href="/register"
                  onClick={closeWelcome}
                  className="w-full text-center bg-red-600 text-white py-3 rounded-full font-bold text-sm hover:bg-red-700 hover:scale-105 transition-all shadow-lg shadow-red-600/20">
                  Sign Up 
                </Link>
                <button
                  onClick={closeWelcome}
                  className="w-full border border-gray-200 text-gray-600 py-3 rounded-full text-sm hover:bg-gray-50 hover:text-gray-900 transition">
                  Maybe Later
                </button>
              </div>
              <p className="text-center text-xs text-gray-400 mt-4">
                Already have an account?{" "}
                <Link href="/login" onClick={closeWelcome} className="text-red-600 hover:underline">Login</Link>
              </p>
            </div>
          </div>
        )}

    </>
  );
}
