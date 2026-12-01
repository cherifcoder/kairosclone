"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "./AuthProvider";

const links = [
  { href: "/", label: "Accueil", icon: "🏠" },
  { href: "/entrainement", label: "Entraînement", icon: "🎙️" },
  { href: "/conversation", label: "Conversation IA", icon: "🤖" },
  { href: "/programmes", label: "Programmes", icon: "🗓️" },
  { href: "/exercices", label: "Exercices", icon: "🧩" },
  { href: "/progres", label: "Progrès", icon: "📈" },
  { href: "/profil", label: "Profil", icon: "👤" },
];

export default function Nav() {
  const pathname = usePathname();
  const { user, logout, online } = useAuth();

  return (
    <>
      <header className="topbar">
        <Link href="/" className="brand">
          <span className="brand-mark">K</span>
          <span>Kairos <b>Clone</b></span>
        </Link>
        <nav className="topnav">
          {links.slice(1, 6).map((link) => (
            <Link key={link.href} href={link.href} className={pathname === link.href ? "active" : ""}>
              <span>{link.icon}</span> {link.label}
            </Link>
          ))}
        </nav>
        <div className="topbar-right">
          <span className={`connection ${online ? "ok" : "off"}`} title="Connexion aux données">
            {online ? "● en ligne" : "● hors ligne"}
          </span>
          {user ? (
            <>
              <Link href="/profil" className="avatar" title={user.name}>{user.name.slice(0, 1).toUpperCase()}</Link>
              <button className="link-btn" onClick={() => void logout()}>Déconnexion</button>
            </>
          ) : (
            <Link href="/login" className="btn small primary">Se connecter</Link>
          )}
        </div>
      </header>

      <nav className="bottomnav">
        {links.map((link) => (
          <Link key={link.href} href={link.href} className={pathname === link.href ? "active" : ""}>
            <span>{link.icon}</span>
            <small>{link.label.split(" ")[0]}</small>
          </Link>
        ))}
      </nav>
    </>
  );
}
