import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
export default function Header() {
  return (
    <header className="site-header">
      <Link href="/" className="brand" aria-label="Mazel home">
        <span className="brand-mark">
          M<span>↗</span>
        </span>
        <span>
          MAZEL<small>GROUP OF COMPANIES</small>
        </span>
      </Link>
      <nav aria-label="Main navigation">
        <Link href="/#event">The event</Link>
        <Link href="/#guide">How to register</Link>
        <Link href="/status">My registration</Link>
        <Link className="nav-cta" href="/register">
          Register as a vendor <ArrowUpRight size={16} />
        </Link>
      </nav>
    </header>
  );
}
