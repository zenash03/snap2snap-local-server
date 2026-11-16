import type { ReactNode } from "react";

import { EventRouteProvider } from "@/components/organizer/event-route-context";

export default function EventSlugLayout({ children }: { children: ReactNode }) {
  return <EventRouteProvider>{children}</EventRouteProvider>;
}