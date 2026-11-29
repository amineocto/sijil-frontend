import { useQuery } from "@tanstack/react-query";
import { LoadingState } from "@sijil/ui-kit";
import { api, call, isApiError } from "@/shared/api";
import { Notice } from "@/shared/ui";
import { Drawer } from "@/shared/ui/Drawer";
import { type Term } from "@/features/catalogue/dictionary/terms";
import { TermForm } from "@/features/catalogue/dictionary/TermForm";

/**
 * Volet de création ou de modification d'un terme (Data Office). Le nom technique et le format
 * se choisissent à la création et ne changent plus : un changement de sens crée un nouveau terme.
 */
export function TermDrawer({
  code,
  readOnly = false,
  onClose,
  onSaved,
}: {
  code: string | undefined;
  /** Consultation par un profil qui ne tient pas le dictionnaire. */
  readOnly?: boolean;
  onClose: () => void;
  onSaved: (term: Term) => void;
}) {
  const current = useQuery({
    queryKey: ["metadata-terms", code],
    queryFn: () =>
      call(api.GET("/api/metadata-terms/{code}", { params: { path: { code: code ?? "" } } })),
    enabled: code !== undefined,
  });
  const title = readOnly
    ? `Terme ${code ?? ""}`
    : code
      ? `Modifier le terme ${code}`
      : "Nouveau terme";
  return (
    <Drawer
      label={title}
      title={<h2 className="text-lg font-semibold text-gray-900">{title}</h2>}
      width="max-w-2xl"
      onClose={onClose}
    >
      <div className="p-5 sm:p-6">
        {code && !current.data ? (
          current.error ? (
            <Notice tone="danger" role="alert" title="Terme introuvable">
              {isApiError(current.error) ? current.error.message : "Une erreur est survenue."}
            </Notice>
          ) : (
            <LoadingState />
          )
        ) : (
          <TermForm
            current={current.data}
            readOnly={readOnly}
            onCancel={onClose}
            onSaved={onSaved}
          />
        )}
      </div>
    </Drawer>
  );
}
