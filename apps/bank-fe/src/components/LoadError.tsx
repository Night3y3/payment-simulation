import { Notice } from "@repo/ui/notice";
import { useRouteError } from "react-router-dom";
import { errorMessage } from "../api";

export const LoadError = () => (
  <Notice tone="negative">{errorMessage(useRouteError())}</Notice>
);
