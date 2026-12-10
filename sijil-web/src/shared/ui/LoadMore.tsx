import { Button } from "@/shared/ui/Button";
import { Notice } from "@/shared/ui/layout";

export const LOAD_MORE = "Charger plus";
export const RETRY = "Réessayer";

export function LoadMore({
  more,
  loading,
  failed = false,
  onMore,
}: {
  more: boolean;
  loading: boolean;
  failed?: boolean;
  onMore: () => void;
}) {
  return (
    <>
      {failed && (
        <Notice tone="danger" role="alert" title="Suite de la liste indisponible">
          La suite n&apos;a pas pu être chargée ; ce qui est affiché reste valable.
        </Notice>
      )}
      {more && (
        <div>
          <Button variant="secondary" loading={loading} onClick={onMore}>
            {failed ? RETRY : LOAD_MORE}
          </Button>
        </div>
      )}
    </>
  );
}
