import { getPaymentRequests } from "@repo/wallet";
import { PaymentsView } from "../../components/PaymentsView";
import { requireMerchant } from "../../lib/auth";
import { recordPage } from "../../lib/recorder";

export default recordPage("Payments", async function PaymentsPage() {
  const merchant = await requireMerchant();
  const requests = await getPaymentRequests(merchant.id);

  return (
    <PaymentsView
      real={{
        merchant,
        requests: requests.map(({ id, amount, description, status }) => ({
          id,
          amount,
          description,
          status,
        })),
      }}
      walletUrl={process.env.USER_APP_URL}
    />
  );
});
