import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { ReactNode } from 'react';

const REGISTER_SW = `if ('serviceWorker' in navigator && (location.hostname !== 'localhost' || location.search.includes('sw=1'))) {
  addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}`;

export default function Html({ children }: { children: ReactNode }) {
  // Expo puts the page's styles and scripts in these. Without them nothing loads.
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();
  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <meta name="apple-mobile-web-app-title" content="Viyadam" />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#DDE5EE" />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0D1424" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: 'body{background:#DDE5EE}@media(prefers-color-scheme:dark){body{background:#0D1424}}' }} />
        <script dangerouslySetInnerHTML={{ __html: REGISTER_SW }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
