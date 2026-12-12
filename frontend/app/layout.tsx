import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces/opsz.css";
import "@fontsource-variable/fraunces/opsz-italic.css";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./globals.css";
import { Splash } from "@/components/splash";
import { ScrollProgress } from "@/components/scroll-progress";

export const metadata: Metadata = {
  title: "PaperTrail — read every paper closely",
  description: "Ask questions grounded strictly in your research papers.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4efe6" },
    { media: "(prefers-color-scheme: dark)", color: "#14110e" },
  ],
};

// Runs before first paint so there is no flash of the wrong theme or a replayed splash.
const bootScript = `(function(){try{var d=document.documentElement;var t=localStorage.getItem('pt-theme');if(!t)t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';d.classList.toggle('dark',t==='dark');if(sessionStorage.getItem('pt-splash'))d.dataset.splash='seen'}catch(e){}})()`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body>
        <Splash />
        <ScrollProgress />
        {children}
      </body>
    </html>
  );
}
