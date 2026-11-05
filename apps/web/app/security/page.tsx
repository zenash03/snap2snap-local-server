import type { Metadata } from "next";
import { LegalPageLayout } from "@/components/legal/legal-page-layout";

export const metadata: Metadata = {
  title: "Security — Snap2Snap",
  description: "How Snap2Snap protects your data and your guests' uploads.",
};

export default function SecurityPage() {
  return (
    <LegalPageLayout
      title="Security"
      numbered={false}
      showTemplateNotice={false}
      sections={[
        {
          heading: "Personnel",
          paragraphs: [
            "All contractors and team members sign confidentiality agreements before gaining access to our codebase or data. Our hiring process includes a code review, portfolio review, and interviews before anyone joins the team.",
          ],
        },
        {
          heading: "Data Access",
          paragraphs: [
            "The Snap2Snap web app and API run on Vercel. Event photos and videos are stored in Cloudflare R2. Event and account records are stored in PostgreSQL. Access to infrastructure dashboards is limited to the team and protected by each provider's account security.",
          ],
        },
        {
          heading: "Code Practices",
          paragraphs: [
            "We maintain code quality with automated tests and code review for every change. Changes go through a staging environment before being deployed to production.",
          ],
        },
        {
          heading: "End to End Encryption",
          paragraphs: [
            "Snap2Snap encrypts data in transit using TLS. Data at rest is encrypted using the storage encryption provided by Vercel, Cloudflare R2, and our PostgreSQL host. You can read more in [Cloudflare R2's documentation](https://developers.cloudflare.com/r2/) and [Vercel's security overview](https://vercel.com/security).",
          ],
        },
        {
          heading: "Password Encryption",
          paragraphs: [
            "Organizer passwords and gallery passwords are stored using a salted hashing algorithm — never in plain text.",
          ],
        },
        {
          heading: "Payments",
          paragraphs: [
            "Payments are processed by Whop, our third-party payment provider. We do not store full billing details on our servers. You can read more in [Whop's documentation](https://docs.whop.com).",
          ],
        },
        {
          heading: "Data center and backups",
          subsections: [
            {
              heading: "Data Center",
              paragraphs: [
                "Snap2Snap is hosted on Vercel, with media in Cloudflare R2. You can read more about their security practices in [Vercel's security overview](https://vercel.com/security) and [Cloudflare's trust hub](https://www.cloudflare.com/trust-hub/).",
              ],
            },
            {
              heading: "Physical Access Control",
              paragraphs: [
                "Physical security for our infrastructure is handled by Vercel and Cloudflare, who maintain their own data center access controls.",
              ],
            },
            {
              heading: "Backups",
              paragraphs: [
                "PostgreSQL backups are handled by our database host. Object storage versioning and retention follow the settings configured on our Cloudflare R2 bucket.",
              ],
            },
          ],
        },
        {
          heading: "Data privacy",
          subsections: [
            {
              heading: "Data Belongs to You",
              paragraphs: [
                "We believe your data belongs to you. You can modify, export, or delete it whenever you want. Read more about what data we collect and how we use it in our [Privacy Policy](/privacy-policy).",
              ],
            },
          ],
        },
        {
          heading: "Availability and business continuity",
          subsections: [
            {
              heading: "Availability",
              paragraphs: [
                "We rely on Vercel and Cloudflare for edge hosting and storage. Live status is published on the [Vercel status page](https://www.vercel-status.com/) and the [Cloudflare status page](https://www.cloudflarestatus.com/).",
              ],
            },
            {
              heading: "Attack Prevention & Mitigation",
              paragraphs: [
                "Vercel and Cloudflare provide edge DDoS protection in front of the application. The API also rate-limits sign-in, gallery unlock, guest uploads, likes, and downloads, and issues short-lived, single-use download tickets instead of streaming files through the server.",
              ],
            },
            {
              heading: "Security Incidents",
              paragraphs: [
                "Have you noticed any abuse, a bug, or a security issue? Please report it to [support@snap2snap.app](mailto:support@snap2snap.app). In the event of a security incident, we will contact affected customers and work with you throughout.",
              ],
            },
            {
              heading: "Business Continuity",
              paragraphs: [
                "If production data is lost, we would restore event and account records from PostgreSQL backups and recover media from Cloudflare R2 according to the retention configured on the bucket.",
              ],
            },
          ],
        },
      ]}
    />
  );
}
