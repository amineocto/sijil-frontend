import { useParams } from "react-router";
import { useDraft } from "@/shared/typeQueries";
import { Page } from "@/shared/ui/page";
import { typeName } from "@/features/catalogue/shared/typeName";
import { QueryState } from "@/shared/QueryState";
import { NoDraft } from "@/features/catalogue/shared/NoDraft";
import { EditorForm } from "@/features/catalogue/draft-editor/EditorForm";

export function EditorPage() {
  const code = useParams()["code"] ?? "";
  const editor = useDraft(code);
  return (
    <Page
      title={`Brouillon du type ${editor.data ? typeName(editor.data.definition, code) : code}`}
      subtitle="La version publiée reste en vigueur pour les dépôts jusqu'à la publication de ce brouillon."
      width="wide"
    >
      <QueryState query={editor} notFound={<NoDraft code={code} />}>
        {(data) => <EditorForm key={String(data.version)} initial={data} />}
      </QueryState>
    </Page>
  );
}
