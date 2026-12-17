import { usePublishedType } from "@/shared/typeQueries";
import { Notice } from "@/shared/ui";

export function VerificationNotice({
  declared,
  detected,
  compact,
}: {
  declared: string;
  detected?: string | undefined;
  compact: boolean;
}) {
  if (compact)
    return (
      <p
        role="status"
        className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm text-amber-900"
      >
        <strong>Type à vérifier</strong> :{" "}
        {detected ? (
          <DetectedType code={detected} declared={declared} short />
        ) : (
          "aucun type reconnu."
        )}
      </p>
    );
  return (
    <Notice tone="warning" title="Type à vérifier" role="status">
      {detected ? (
        <DetectedType code={detected} declared={declared} />
      ) : (
        `Les traitements n'ont reconnu aucun type de document dans ce contenu : rien ne confirme qu'il s'agit d'un document de type « ${declared} ».`
      )}{" "}
      Le parcours doit vérifier le type, et le corriger s&apos;il le faut.
    </Notice>
  );
}

function DetectedType({
  code,
  declared,
  short = false,
}: {
  code: string;
  declared: string;
  short?: boolean;
}) {
  const definition = usePublishedType(code).data?.definition as
    { labels?: { fr?: string } } | undefined;
  const detected = definition?.labels?.fr;
  if (short) return detected ? `« ${detected} » détecté.` : "autre type détecté.";
  return detected
    ? `Les traitements ont détecté un document de type « ${detected} », et non « ${declared} ».`
    : `Les traitements ont détecté un autre type de document que « ${declared} ».`;
}
