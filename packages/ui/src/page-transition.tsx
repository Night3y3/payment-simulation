"use client";

import { type ReactNode, ViewTransition } from "react";

interface PageTransitionProps {
  page: string;
  children: ReactNode;
}

/** Fades from one page to the next. Data that refreshes on the same page does not animate */
export const PageTransition = ({ page, children }: PageTransitionProps) => (
  <ViewTransition key={page} default="none" enter="page" exit="page">
    <div>{children}</div>
  </ViewTransition>
);
