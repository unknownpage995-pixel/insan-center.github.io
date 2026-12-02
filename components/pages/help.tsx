"use client";
import UserGuide from "@/components/user-guide";
import { useWorkspaceContext } from "@/components/workspace-context";
export default function HelpPage() {
  const { page, canManage, admin, navigate } = useWorkspaceContext();
  return (
    <>
      {page === "help" && (
        <UserGuide admin={admin} canManage={canManage} onNavigate={navigate} />
      )}
    </>
  );
}
