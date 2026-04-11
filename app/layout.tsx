import { Toaster } from "@/components/ui/toaster";
import {
  ClerkProvider,
  SignInButton,
  SignUpButton,
  SignedIn,
  SignedOut,
  UserButton,
  OrganizationSwitcher,
} from "@clerk/nextjs";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import { NavLink } from "@/components/NavLink";
import { PostHogProvider } from "./providers";
import PostHogPageView from "./PostHogPageView";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Cena - AI Video Generator",
  description: "Generate videos using Veo3 API and store them in Cloudflare R2",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body className={inter.className}>
          <PostHogProvider>
          <PostHogPageView />
          <header className="sticky top-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
            <div className="container mx-auto px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-4 sm:gap-6">
                <Link href="/" className="flex items-center gap-2 group">
                  <span className="text-lg font-bold tracking-tight text-primary">Cena</span>
                  <span className="hidden sm:inline text-[11px] text-muted-foreground/70 uppercase tracking-widest">
                    Studio
                  </span>
                </Link>
                <nav className="flex items-center gap-1">
                  <NavLink href="/">Home</NavLink>
                  <NavLink href="/workspaces">Workspaces</NavLink>
                  <NavLink href="/pricing">Pricing</NavLink>
                </nav>
              </div>
              <div className="flex items-center gap-2 sm:gap-4">
                <SignedOut>
                  <div className="flex items-center gap-2">
                    <SignInButton mode="modal">
                      <button className="text-xs sm:text-sm text-muted-foreground hover:text-foreground transition-colors">
                        Sign In
                      </button>
                    </SignInButton>
                    <SignUpButton mode="modal">
                      <button className="px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium text-primary-foreground bg-primary rounded-md hover:bg-primary/90 transition-colors">
                        Sign Up
                      </button>
                    </SignUpButton>
                  </div>
                </SignedOut>
                <SignedIn>
                  <div className="hidden md:block">
                    <OrganizationSwitcher />
                  </div>
                  <UserButton />
                </SignedIn>
              </div>
            </div>
          </header>
          {children}
          <Toaster />
          </PostHogProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
