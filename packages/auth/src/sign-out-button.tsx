"use client";

import { Button } from "@repo/ui/components/button";
import { signOut } from "next-auth/react";

export const SignOutButton = () => (
  <Button variant="outline" onClick={() => signOut({ callbackUrl: "/signin" })}>
    Sign out
  </Button>
);
