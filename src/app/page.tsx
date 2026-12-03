import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import LandingView from "@/components/LandingView";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ gmail_error?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) {
    redirect("/dashboard");
  }

  const params = await searchParams;
  return <LandingView errorMessage={params.gmail_error || null} />;
}
