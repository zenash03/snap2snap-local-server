import { PageEnter } from "@/components/page-enter";

export default function FullscreenTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PageEnter>{children}</PageEnter>;
}
