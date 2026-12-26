import { createFileRoute } from "@tanstack/react-router";
import { Studio } from "@/components/ultra/studio";

export const Route = createFileRoute("/")({ component: Studio });
