import { DemoStudio } from "@/features/demo/demo-studio";
import { readAccountWardrobe } from "@/server/wardrobe-actions";
import { accountServices } from "@/server/auth";

export const dynamic = "force-dynamic";

export default async function Home() {
  const accountsEnabled = Boolean(accountServices());
  let account = null;
  let unavailable = false;
  if (accountsEnabled) {
    try {
      account = await readAccountWardrobe();
    } catch {
      unavailable = true;
    }
  }
  return <DemoStudio key={account?.id ?? "guest"} account={account} accountsEnabled={accountsEnabled} unavailable={unavailable} />;
}
