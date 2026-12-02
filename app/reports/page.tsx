import Page from "../page";
export const dynamic = "force-dynamic";
export default function Reports({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  return <Page section="reports" searchParams={searchParams} />;
}
