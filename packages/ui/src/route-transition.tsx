"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { PageTransition } from "./page-transition";

export const RouteTransition = ({ children }: { children: ReactNode }) => (
  <PageTransition page={usePathname()}>{children}</PageTransition>
);
