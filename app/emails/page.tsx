import Page from "../page";
export const dynamic = "force-dynamic";
export default function Emails({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  return <Page section="emails" searchParams={searchParams} />;
}
