import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import Nav from "@/components/Nav";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Kairos Clone — Entraînez votre voix",
  description: "Entraînement à l'oral avec agents IA gratuits : prise de parole, entretien, débat et conversation.",
  applicationName: "Kairos Clone",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f1220",
  interactiveWidget: "resizes-content",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <AuthProvider>
          <Nav />
          <main className="container">{children}</main>
          <footer className="footer">
            <div className="container footer-inner">
              <span>© {new Date().getFullYear()} Kairos Clone — projet d'apprentissage.</span>
              <span className="row gap">
                <Link href="/confidentialite">Confidentialité</Link>
                <Link href="/conditions">Conditions</Link>
                <Link href="/assistance">Assistance</Link>
              </span>
            </div>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
