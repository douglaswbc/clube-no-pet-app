"use client";
import LegalDocumentsCard from "./LegalDocumentsCard";
import { useAdminQuery, QueryStatus } from "./useAdminQuery";
import type { LegalDocuments } from "./shared";
export default function DocumentsPanel() {
  const query = useAdminQuery<LegalDocuments>("/api/admin/legal");
  return (
    <>
      <QueryStatus {...query} />
      {query.data && <LegalDocumentsCard data={query.data} onSaved={query.setData} />}
    </>
  );
}
