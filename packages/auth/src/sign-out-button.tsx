"use client";

import { Button } from "@repo/ui/button";
import { signOut } from "next-auth/react";

export const SignOutButton = () => (
  <Button
    variant="secondary"
    onClick={() => signOut({ callbackUrl: "/signin" })}
  >
    Sign out
  </Button>
);
