"use client";
import UserGuide from "@/components/user-guide";
import { useWorkspaceContext } from "@/components/workspace-context";
export default function HelpPage() {
  const { page, canOperate, admin, navigate } = useWorkspaceContext();
  return (
    <>
      {page === "help" && (
        <UserGuide admin={admin} canOperate={canOperate} onNavigate={navigate} />
      )}
    </>
  );
}
