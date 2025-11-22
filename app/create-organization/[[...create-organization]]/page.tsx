import { CreateOrganization } from "@clerk/nextjs";

export default function CreateOrganizationPage() {
  return (
    <div className="container mx-auto py-16 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Create Organization</h1>
          <p className="text-muted-foreground">
            Create an organization to start using workspaces and collaborate with
            your team.
          </p>
        </div>
        <CreateOrganization afterCreateOrganizationUrl="/workspaces" />
      </div>
    </div>
  );
}











