import { useEffect, useState } from "react";

/**
 * Vignette de la version courante (lot 5), lue par le BFF puis affichée depuis la mémoire du
 * navigateur ; rien n'est affiché tant qu'elle n'existe pas (traitement en cours ou format sans
 * rendu). Une réponse refusée ou arrivée trop tard est vidée : le navigateur n'a que six
 * connexions par serveur, une réponse jamais lue en garde une (FRONT-THUMB).
 */
export function Thumbnail({ id, label }: { id: string; label: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const leaving = new AbortController();
    const left = () => leaving.signal.aborted;
    let objectUrl: string | null = null;
    void globalThis
      .fetch(`${globalThis.location.origin}/api/documents/${id}/thumbnail`, {
        credentials: "same-origin",
        signal: leaving.signal,
      })
      .then(async (response) => {
        if (!response.ok || left()) {
          await discard(response);
          return;
        }
        const image = await response.blob();
        if (left()) return;
        objectUrl = URL.createObjectURL(image);
        setUrl(objectUrl);
      })
      .catch(() => undefined);
    return () => {
      leaving.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);
  if (!url) return null;
  return <img src={url} alt={`Vignette ${label}`} className="size-16 object-contain" />;
}

async function discard(response: Response) {
  if (response.bodyUsed) return;
  await response.body?.cancel().catch(() => undefined);
}
