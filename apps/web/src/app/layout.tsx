import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/figtree';
import 'maplibre-gl/dist/maplibre-gl.css';
import './globals.css';

export const metadata: Metadata = { title: 'Wayhome · Trip update', description: 'A private live trip update shared with you.', referrer: 'strict-origin-when-cross-origin', robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: '#F6F2EC', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
