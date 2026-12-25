"use client";

import { Inspector } from "@repo/inspector/inspector";
import { usePathname } from "next/navigation";
import { guides } from "../lib/guides";

export const AppInspector = () => (
  <Inspector guides={guides} pathname={usePathname()} />
);
