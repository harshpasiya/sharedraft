import { redirect } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { Brand } from "@/components/brand";
import { SignIn } from "@/components/sign-in";
import { currentUser } from "@/lib/session";
import { DEMO_USERS } from "@/lib/schema";

export default async function Home() {
  if (await currentUser()) redirect("/documents");
  return (
    <main className="welcome">
      <div className="welcome-text">
        <Brand />
        <h1>Write it together. <mark>Lose nothing.</mark></h1>
        <p className="lead">Start a document or bring one from Word. Share it, and choose who can edit and who can only read.</p>
        <h2>Choose a person to try it as</h2>
        <SignIn users={DEMO_USERS.map((u) => ({ ...u }))} />
        <p className="hint">
          Demo accounts have no password and anyone with this link can open them, so please don&apos;t add private
          information. To test sharing, open a private window as a second person.
        </p>
      </div>
      <Example />
    </main>
  );
}

/** A picture of the product built from the same styles, so it adds no image to download. */
function Example() {
  return (
    <div className="example" aria-hidden="true">
      <div className="example-page tiptap">
        <h1>Launch plan</h1>
        <p>We open to the first <strong>50 customers</strong> on Monday. Keep the message short and clear.</p>
        <h3>Before Monday</h3>
        <ul>
          <li>Final copy for the home page</li>
          <li>Reply templates for support</li>
          <li><u>One</u> person on call each day</li>
        </ul>
      </div>
      <ul className="example-people">
        <li><Avatar name="Asha Rao" /> Asha <span>Owner</span></li>
        <li><Avatar name="Ben Carter" /> Ben <span>Can edit</span></li>
        <li><Avatar name="Chen Li" /> Chen <span>Can view</span></li>
      </ul>
    </div>
  );
}
