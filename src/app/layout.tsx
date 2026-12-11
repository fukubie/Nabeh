import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nabeh",
  description: "A calm, second-monitor meeting whisperer and silent note-taker.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Runs before first paint so a dark theme does not flash white. With nothing saved, follow the system theme */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("nabeh.theme");if(t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.dataset.theme="dark"}catch(e){}`,
          }}
        />
      </head>
      {/* Browser extensions (e.g. Grammarly) inject attributes on <body> before React hydrates */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
