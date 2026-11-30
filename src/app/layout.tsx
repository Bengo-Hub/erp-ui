import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { Toaster } from 'sonner';

import { PwaUpdateBanner } from '@/components/pwa/update-banner';
import { CHUNK_RELOAD_SCRIPT } from '@/lib/chunk-reload';
import { ThemeProvider } from '@/providers/theme-provider';
import '@bengo-hub/shared-ui-lib/contact/style.css';
import './globals.css';

const geistSans = Geist({ subsets: ['latin'], variable: '--font-geist-sans' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' });

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
    themeColor: '#9100b0'
};

export const metadata: Metadata = {
    title: 'Codevertex ERP',
    description: 'HR, payroll, time and attendance for the Codevertex platform',
    manifest: '/manifest.json',
    icons: {
        icon: [
            { url: '/favicon.svg', type: 'image/svg+xml' },
            { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }
        ],
        apple: '/icons/apple-touch-icon.png' // iOS "Add to Home Screen"
    },
    appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Codevertex ERP' }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return (
        <html lang="en" suppressHydrationWarning>
            <head>
                {/* Before any chunk loads: a page from another build reloads once instead of breaking. */}
                <script dangerouslySetInnerHTML={{ __html: CHUNK_RELOAD_SCRIPT }} />
            </head>
            <body className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}>
                <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
                    {children}
                    <PwaUpdateBanner />
                    <Toaster richColors position="top-right" />
                </ThemeProvider>
            </body>
        </html>
    );
}
