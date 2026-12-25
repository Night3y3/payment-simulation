import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
  createBrowserRouter,
  redirect,
  RouterProvider,
} from "react-router-dom";
import { load, post } from "./api";
import { Layout } from "./components/Layout";
import { LoadError } from "./components/LoadError";
import { AccountPage } from "./pages/AccountPage";
import { InboxPage } from "./pages/InboxPage";
import { LoginPage } from "./pages/LoginPage";
import { PaymentError, PaymentPage } from "./pages/PaymentPage";
import { SignupPage } from "./pages/SignupPage";

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      {
        path: "/",
        loader: (args) => load("/account", args),
        element: <AccountPage />,
        errorElement: <LoadError />,
        hydrateFallbackElement: <></>,
      },
      { path: "/login", element: <LoginPage /> },
      { path: "/signup", element: <SignupPage /> },
      {
        path: "/inbox",
        loader: (args) => load("/mailbox", args),
        element: <InboxPage />,
        errorElement: <LoadError />,
        hydrateFallbackElement: <></>,
      },
      {
        path: "/verify",
        loader: async ({ request }) => {
          const token = new URL(request.url).searchParams.get("token") ?? "";
          await post("/auth/verify", { token });
          return redirect("/login?verified");
        },
        errorElement: <LoadError />,
        hydrateFallbackElement: <p role="status">Verifying your email…</p>,
      },
      {
        path: "/pay/:id",
        loader: (args) => load(`/payments/${args.params.id}`, args),
        element: <PaymentPage />,
        errorElement: <PaymentError />,
        hydrateFallbackElement: <></>,
      },
      { path: "*", loader: () => redirect("/"), hydrateFallbackElement: <></> },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
