import { PricingTable } from "@clerk/nextjs";

export default function PricingPage() {
  return (
    <main className="min-h-screen bg-background bg-noise">
      <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="max-w-4xl mx-auto space-y-8">
          <div className="text-center space-y-2">
            <h1 className="text-2xl sm:text-3xl font-bold">Plans & Pricing</h1>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Choose a plan that fits your creative workflow. Upgrade or
              downgrade anytime.
            </p>
          </div>

          <PricingTable />
        </div>
      </div>
    </main>
  );
}
