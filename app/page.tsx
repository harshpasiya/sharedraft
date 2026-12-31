import { redirect } from "next/navigation";
import { SignIn } from "@/components/sign-in";
import { currentUser } from "@/lib/session";
import { DEMO_USERS } from "@/lib/schema";

export default async function Home() {
  if (await currentUser()) redirect("/documents");
  return (
    <main className="signin">
      <h1>Sharedraft</h1>
      <p>Write a document, import one you already have, and share it with someone who can read or edit it.</p>
      <SignIn users={DEMO_USERS.map((u) => ({ ...u }))} />
      <p className="hint">
        These are demo accounts with no password. Anyone with this link can open them, so please don&apos;t add private
        information. To test sharing, sign in as a second person in a private window.
      </p>
    </main>
  );
}
