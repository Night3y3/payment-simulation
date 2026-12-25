import { buttonVariants } from "./components/button";

export const NotFoundMessage = () => (
  <div className="mx-auto max-w-md space-y-6">
    <h1>We could not find that page</h1>
    <p>The link may be wrong, or the payment request may not exist.</p>
    <a href="/" className={buttonVariants()}>
      Go to your account
    </a>
  </div>
);
