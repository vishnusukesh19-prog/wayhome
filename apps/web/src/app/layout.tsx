import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/figtree';
import 'maplibre-gl/dist/maplibre-gl.css';
import './globals.css';

export const metadata: Metadata = { title: 'Wayhome · Get home, and let someone know you did', description: 'A quieter way to let your trusted people know you got home.', referrer: 'strict-origin-when-cross-origin' };
export const viewport: Viewport = { themeColor: '#F6F2EC', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
