"use client";

import Link from "next/link";
import { useEffect } from "react";
import { StatusScreen, statusPrimaryButton, statusSecondaryButton } from "@/components/status-screen";

export default function ErrorPage({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusScreen
      code="Oops"
      title="Something went wrong."
      description="This one is on us, not you. Try again, and if it keeps happening, let us know through the help center."
      actions={
        <>
          <button type="button" onClick={() => unstable_retry()} className={statusPrimaryButton}>
            Try again
          </button>
          <Link href="/" className={statusSecondaryButton}>
            Back to home
          </Link>
        </>
      }
    />
  );
}
