import type { Metadata } from 'next';
import './globals.css';
import { SpoilerProvider } from '@/components/SpoilerProvider';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { wikiIndex } from '@/lib/wiki-data';
import { buildCanonicalUrl } from '@/lib/asset-url';

export const metadata: Metadata = {
  title: {
    default: '《九霄劍錄》萬世百科全書｜When Heaven Falls Silent',
    template: '%s｜《九霄劍錄》萬世百科全書',
  },
  description:
    '《九霄劍錄》（When Heaven Falls Silent）官方互動式百科全書，平級收錄前傳（11卷）、正傳（9卷）、後傳《未寄之海》（Undelivered）與《無鎖極北》（Unchained North），含 22 冊四面書衣、萬世圖鑑、場景畫廊與互動關係圖譜。',
  alternates: {
    canonical: buildCanonicalUrl('/'),
  },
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
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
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
