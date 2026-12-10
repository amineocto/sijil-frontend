import { isApiError } from "@/shared/api";

import { Button, Notice, TextLink } from "@/shared/ui";
import { useNewVersion } from "@/features/catalogue/shared/newVersion";
import { useCatalogueType } from "@/shared/typeQueries";

export function NoDraft({ code }: { code: string }) {
  const sheet = useCatalogueType(code);
  const newVersion = useNewVersion(code);
  return (
    <Notice tone="info" title="Aucun brouillon en cours" role="note">
      <div className="flex flex-col gap-3">
        <p>
          Ce type n&apos;a pas de version en préparation.{" "}
          {sheet.data?.canEdit
            ? "Ouvrez-en une : elle reprend la dernière version, que vous modifiez ensuite."
            : "Seul un contributeur de son parcours peut en ouvrir une."}{" "}
          Voir <TextLink to={`/catalogue/types/${code}`}>sa fiche</TextLink>.
        </p>
        {sheet.data?.canEdit && (
          <div>
            <Button
              loading={newVersion.isPending}
              onClick={() => {
                newVersion.mutate();
              }}
            >
              Nouvelle version
            </Button>
          </div>
        )}
        {isApiError(newVersion.error) && <p className="text-red-700">{newVersion.error.message}</p>}
      </div>
    </Notice>
  );
}
