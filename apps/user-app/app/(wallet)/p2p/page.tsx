import { getBalance } from "@repo/wallet";
import type { Metadata } from "next";
import { SendView } from "../../../components/SendView";
import { requireUser } from "../../../lib/auth";
import { recordPage } from "../../../lib/recorder";

export const metadata: Metadata = { title: "Send money" };

export default recordPage("Send money", async function SendPage() {
  const user = await requireUser("/p2p");
  const { amount } = await getBalance(user.id);

  return <SendView userId={user.id} available={amount} />;
});
