"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Bell, MessageCircle, Menu, X, UserRound } from "lucide-react";
import "@fontsource/mukta/400.css";
import "@fontsource/mukta/500.css";
import "@fontsource/mukta/600.css";
import "@fontsource/mukta/700.css";
import "@fontsource/mukta/800.css";
import "@/components/home/LandingPage.css";
import "./pages.css";

const links = [
  ["/", "Home"],
  ["/campus-map", "Campus Map"],
  ["/find-location", "Find Location"],
  ["/scan-qr", "Scan QR"],
  ["/help", "Help"],
];

export default function SiteShell({ children }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const year = 2026;
  const close = () => setOpen(false);

  return (
    <div className="lpu-site">
      <header className="site-header">
        <div className="header-inner">
          <Link href="/" className="lpu-logo-wrap" onClick={close}>
            <Image src="/images/lpu-logo.png" alt="Lovely Professional University" width={306} height={78} priority loading="eager" />
          </Link>
          <span className="header-divider" />
          <Link href="/" className="wayfinding-logo-wrap" onClick={close}>
            <Image src="/images/wayfinding-logo.png" alt="Campus Wayfinding" width={220} height={78} priority />
          </Link>
          <nav className={`main-nav ${open ? "nav-open" : ""}`}>
            {links.map(([href, label]) => (
              <Link key={href} href={href} onClick={close} className={`nav-item ${path === href ? "selected" : ""}`}>
                {label}
              </Link>
            ))}
            <Link href="/admin/login" onClick={close} className="admin-button mobile-admin"><UserRound size={17} /> Admin Login</Link>
          </nav>
          <Link href="/admin/login" className="admin-button desktop-admin"><UserRound size={17} /> Admin Login</Link>
          <button className="menu-toggle" onClick={() => setOpen(!open)} aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </header>

      <main className="pg-main">{children}</main>

      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-brand">
            <Image src="/images/lpu-logo.png" alt="Lovely Professional University" width={306} height={78} />
            <p>Campus Wayfinding is a student project, not an official LPU navigation service.</p>
          </div>
          <div className="footer-column">
            <h3>Quick Links</h3>
            {links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
          </div>
          <div className="footer-column support-column">
            <h3>Support</h3>
            <Link href="/help"><Bell size={17} /> Report an Issue</Link>
            <Link href="/help"><MessageCircle size={17} /> Request Assistance</Link>
            <Link href="/help"><MessageCircle size={17} /> Contact Us</Link>
          </div>
          <div className="footer-column social-column">
            <h3>Follow LPU</h3>
            <div className="social-links">
              <a href="https://www.instagram.com/lpuuniversity/" aria-label="Instagram" target="_blank" rel="noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".8" fill="currentColor" stroke="none" /></svg></a>
              <a href="https://www.linkedin.com/school/lovely-professional-university/" aria-label="LinkedIn" target="_blank" rel="noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9v10M5 5v.01M9 19v-6a4 4 0 0 1 8 0v6M9 9v10" /></svg></a>
              <a href="https://www.youtube.com/user/LPUuniversity" aria-label="YouTube" target="_blank" rel="noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12s0-3-.4-4.4c-.2-.8-.8-1.4-1.6-1.6C18.6 5.6 12 5.6 12 5.6s-6.6 0-8 .4c-.8.2-1.4.8-1.6 1.6C2 9 2 12 2 12s0 3 .4 4.4c.2.8.8 1.4 1.6 1.6 1.4.4 8 .4 8 .4s6.6 0 8-.4c.8-.2 1.4-.8 1.6-1.6C22 15 22 12 22 12Z" /><path d="m10 9 5 3-5 3z" /></svg></a>
              <a href="https://x.com/lpuuniversity" aria-label="X" target="_blank" rel="noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.9 2H22l-6.8 7.8L23 22h-6.3l-4.9-7.4L5.4 22H2.2l7.3-8.4L1.6 2h6.5l4.4 6.8L18.9 2Zm-1.1 18h1.7L7 3.9H5.2L17.8 20Z" /></svg></a>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {year} Campus Wayfinding · Student project, not an official LPU navigation service.</span>
          <div><Link href="/privacy">Privacy Policy</Link><i /> <Link href="/terms">Terms of Use</Link></div>
        </div>
      </footer>
    </div>
  );
}
