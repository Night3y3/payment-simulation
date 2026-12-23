import { NotFoundMessage } from "@repo/ui/not-found-message";
import { Shell } from "@repo/ui/shell";

export default function NotFound() {
  return (
    <Shell brand="PaySim Merchant">
      <NotFoundMessage />
    </Shell>
  );
}
