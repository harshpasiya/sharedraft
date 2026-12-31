import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { JoinButton } from "@/components/join-button";
import { SignIn } from "@/components/sign-in";
import { getDb } from "@/lib/db";
import { getInvitation } from "@/lib/documents";
import { AppError } from "@/lib/errors";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Shared document", referrer: "no-referrer", robots: { index: false } };

export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const user = await currentUser();
  const invitation = await getInvitation(await getDb(), token).catch((error) => {
    if (error instanceof AppError) return null;
    throw error;
  });
  if (!invitation) {
    return (
      <main className="message">
        <h1>This link doesn&apos;t work any more</h1>
        <p>The owner may have turned it off. Ask them to send you a new one.</p>
        <Link className="button" href="/">Go to Sharedraft</Link>
      </main>
    );
  }
  const { title, ownerName, role } = invitation;
  return (
    <main className="invite">
      <Brand />
      <h1>{ownerName} shared “{title}” with you</h1>
      <p className="lead">You can {role === "editor" ? "read and edit" : "read"} this document.</p>
      {user ? <JoinButton token={token} name={user.name} /> : (
        <>
          <p>Create a free account or sign in to open it.</p>
          <SignIn joinToken={token} />
        </>
      )}
    </main>
  );
}
