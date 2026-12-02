import Page from "../page";
export const dynamic = "force-dynamic";
export default function Settings({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  return <Page section="settings" searchParams={searchParams} />;
}
