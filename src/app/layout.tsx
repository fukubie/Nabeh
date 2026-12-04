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
        {/* Runs before first paint so a saved dark theme does not flash white */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem("nabeh.theme")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`,
          }}
        />
      </head>
      {/* Browser extensions (e.g. Grammarly) inject attributes on <body> before React hydrates */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
