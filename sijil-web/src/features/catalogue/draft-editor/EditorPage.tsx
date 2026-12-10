import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { api, call } from "@/shared/api";
import { Page } from "@/shared/ui/page";
import { QueryState } from "@/shared/QueryState";
import { NoDraft } from "@/features/catalogue/shared/NoDraft";
import { EditorForm } from "@/features/catalogue/draft-editor/EditorForm";

export function EditorPage() {
  const code = useParams()["code"] ?? "";
  const editor = useQuery({
    queryKey: ["editor", code],
    queryFn: () => call(api.GET("/api/types/{code}/editor", { params: { path: { code } } })),
  });
  return (
    <Page
      title={`Brouillon du type ${code}`}
      subtitle="La version publiée reste en vigueur pour les dépôts jusqu'à la publication de ce brouillon."
      width="wide"
    >
      <QueryState query={editor} notFound={<NoDraft code={code} />}>
        {(data) => <EditorForm key={String(data.version)} initial={data} />}
      </QueryState>
    </Page>
  );
}
