import { redirect } from "next/navigation";
import { getAuthorizedUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function RootPage() {
  const user = await getAuthorizedUser();
  if (user) {
    redirect("/today");
  }
  redirect("/sign-in");
}
