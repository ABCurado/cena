import { Toaster } from "@/components/ui/toaster";
import {
  ClerkProvider,
  OrganizationSwitcher,
  SignInButton,
  SignUpButton,
  SignedIn,
  SignedOut,
  UserButton,
} from "@clerk/nextjs";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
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
          <header className="border-b bg-background">
            <div className="container mx-auto px-4 py-3 sm:py-4 flex items-center justify-between">
              <div className="flex items-center gap-3 sm:gap-6">
                <Link href="/" className="flex items-center gap-2">
                  <h1 className="text-xl font-bold">Cena</h1>
                  <span className="hidden sm:inline text-sm text-muted-foreground">
                    AI Video Generator
                  </span>
                </Link>
                <nav className="hidden sm:flex items-center gap-4">
                  <Link
                    href="/"
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Home
                  </Link>
                  <Link
                    href="/workspaces"
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Workspaces
                  </Link>
                  <Link
                    href="/pricing"
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Pricing
                  </Link>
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
        </body>
      </html>
    </ClerkProvider>
  );
}
