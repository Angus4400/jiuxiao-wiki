import type { Metadata } from 'next';
import './globals.css';
import { SpoilerProvider } from '@/components/SpoilerProvider';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { wikiIndex } from '@/lib/wiki-data';

export const metadata: Metadata = {
  title: {
    default: '《九霄劍錄》萬世百科全書',
    template: '%s｜《九霄劍錄》萬世百科全書',
  },
  description:
    '《九霄劍錄》官方互動式百科全書，收錄正傳六俠、九大神獸、九大 ASI 與九大機關生命正史典籍與互動關聯圖譜。',
};

const THEME_INIT_SCRIPT = `try{var s=localStorage.getItem("color-scheme");if(s==="light"||s==="dark"){var m=document.querySelector('meta[name="color-scheme"]');if(m)m.content=s;}}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-HK" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&family=Noto+Serif+TC:wght@500;700;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="ink-canvas-bg flex min-h-dvh flex-col antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-[var(--bg-surface)] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--fg-primary)] focus:ring-2 focus:ring-[var(--accent-gold)]"
        >
          跳至主要內容
        </a>
        <SpoilerProvider>
          <SiteHeader authorMode={wikiIndex.authorMode} />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <SiteFooter totalEntries={wikiIndex.totalEntries} generatedAt={wikiIndex.generatedAt} />
        </SpoilerProvider>
      </body>
    </html>
  );
}
