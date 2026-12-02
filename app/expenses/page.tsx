import Page from "../page";
export const dynamic = "force-dynamic";
export default function Expenses({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  return <Page section="expenses" searchParams={searchParams} />;
}
