import type { Metadata } from "next";
import Link from "next/link";
import { StatusScreen, statusPrimaryButton, statusSecondaryButton } from "@/components/status-screen";

export const metadata: Metadata = {
  title: "Page not found · Snap2Snap",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <StatusScreen
      code="404"
      title="This page wandered off."
      description="The link may be mistyped, or the page has moved. If someone sent you an event link, ask them to check it or scan the event's QR code again."
      actions={
        <>
          <Link href="/" className={statusPrimaryButton}>
            Back to home
          </Link>
          <Link href="/help" className={statusSecondaryButton}>
            Help center
          </Link>
        </>
      }
    />
  );
}
