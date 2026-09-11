import { PageEnter } from "@/components/page-enter";

export default function AuthPagesTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PageEnter>{children}</PageEnter>;
}
