"use client";

import Link from "next/link";
import { formatWhen, organizerLabel } from "@/lib/admin-format";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type AdminEventRow = {
  id: string;
  name: string;
  slug: string;
  plan: string;
  paymentStatus: string;
  createdAt: string;
  organizerId: string;
  organizerName: string | null;
  organizerEmail: string;
};

export function AdminEventTable({ events }: { events: AdminEventRow[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Event</TableHead>
          <TableHead>Organizer</TableHead>
          <TableHead>Plan</TableHead>
          <TableHead>Payment</TableHead>
          <TableHead>Created</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {events.map((event) => (
          <TableRow key={event.id}>
            <TableCell>
              <Link href={`/admin/events/${event.id}`} className="font-medium hover:underline">
                {event.name}
              </Link>
              <div className="text-muted-foreground">{event.slug}</div>
            </TableCell>
            <TableCell>
              <Link href={`/admin/organizers/${event.organizerId}`} className="hover:underline">
                {organizerLabel(event.organizerName, event.organizerEmail)}
              </Link>
            </TableCell>
            <TableCell className="capitalize">{event.plan}</TableCell>
            <TableCell className="capitalize">{event.paymentStatus}</TableCell>
            <TableCell>{formatWhen(event.createdAt)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
