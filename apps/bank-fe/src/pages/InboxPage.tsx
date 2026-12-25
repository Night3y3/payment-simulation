import { Card } from "@repo/ui/components/card";
import { useLoaderData } from "react-router-dom";

interface Message {
  id: number;
  recipient: string;
  subject: string;
  link: string;
}

export const InboxPage = () => {
  const messages = useLoaderData<Message[]>();

  return (
    <>
      <h1>Simulated inbox</h1>
      <p className="mb-8 mt-2 max-w-prose text-muted-foreground">
        Emails the bank would send you arrive here instead. Only the browser you
        signed up with can see them.
      </p>
      {messages.length === 0 ? (
        <p>No messages for you yet. Open an account to receive one.</p>
      ) : (
        <Card>
          <ul className="divide-y divide-border/70 px-5 sm:px-6">
            {messages.map(({ id, recipient, subject, link }) => (
              <li
                key={id}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div>
                  <p className="font-medium">{subject}</p>
                  <p className="text-muted-foreground">To {recipient}</p>
                </div>
                <a href={link} className="font-medium text-primary underline">
                  Verify email
                </a>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
};
