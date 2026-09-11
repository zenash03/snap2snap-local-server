import { PageEnter } from "@/components/page-enter";

export default function OnboardingTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PageEnter>{children}</PageEnter>;
}
