import { PageEnter } from "@/components/page-enter";

export default function OrganizerTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PageEnter>{children}</PageEnter>;
}
