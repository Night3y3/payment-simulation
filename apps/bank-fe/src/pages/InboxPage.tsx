import { Notice } from "@repo/ui/notice";
import { useResource } from "../use-resource";

interface Message {
  id: number;
  recipient: string;
  subject: string;
  link: string;
}

export const InboxPage = () => {
  const { data: messages, error } = useResource<Message[]>("/mailbox");

  return (
    <>
      <h1>Simulated inbox</h1>
      <p className="mb-8 mt-2 max-w-prose text-muted">
        Every email the bank would send arrives here instead, for all customers.
      </p>
      {error && <Notice tone="negative">{error}</Notice>}
      {messages?.length === 0 && (
        <p>No messages yet. Open an account to receive one.</p>
      )}
      {messages && messages.length > 0 && (
        <ul className="divide-y divide-line border-y border-line">
          {messages.map(({ id, recipient, subject, link }) => (
            <li
              key={id}
              className="flex flex-wrap items-center justify-between gap-3 py-4"
            >
              <div>
                <p className="font-medium">{subject}</p>
                <p className="text-muted">To {recipient}</p>
              </div>
              <a href={link} className="font-medium text-accent underline">
                Verify email
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};
