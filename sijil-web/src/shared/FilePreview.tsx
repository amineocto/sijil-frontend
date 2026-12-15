import { useEffect, useRef, useState } from "react";
import { Button, Muted } from "@/shared/ui";
import { Drawer } from "@/shared/ui/Drawer";
import { IconButton } from "@/shared/ui/IconButton";

const PICTURES = ["image/png", "image/jpeg"];
const ZOOM = { min: 50, max: 200, step: 25 };

function useLocalSource<T extends HTMLImageElement | HTMLIFrameElement>(file: File) {
  const node = useRef<T>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (node.current) node.current.src = url;
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);
  return node;
}

function Picture({ file, label }: { file: File; label: string }) {
  const node = useLocalSource<HTMLImageElement>(file);
  return <img ref={node} alt={label} className="max-h-[60vh] rounded-lg shadow" />;
}

function Pdf({ file, label }: { file: File; label: string }) {
  const node = useLocalSource<HTMLIFrameElement>(file);
  return <iframe ref={node} title={label} className="h-[60vh] w-full rounded-lg bg-white" />;
}

function Shown({ file, zoom, turn }: { file: File; zoom: number; turn: number }) {
  const label = `Aperçu de ${file.name}`;
  if (file.type === "application/pdf") return <Pdf file={file} label={label} />;
  if (!PICTURES.includes(file.type)) return <Muted>Ce format ne s&apos;affiche pas ici.</Muted>;
  return (
    <div
      data-testid="apercu-local"
      className="origin-center transition-transform"
      style={{ transform: `scale(${String(zoom / 100)}) rotate(${String(turn * 90)}deg)` }}
    >
      <Picture file={file} label={label} />
    </div>
  );
}

export function FilePreview({ file }: { file: File }) {
  const [zoom, setZoom] = useState(100);
  const [turn, setTurn] = useState(0);
  const [enlarged, setEnlarged] = useState(false);
  const by = (delta: number) => {
    setZoom((z) => Math.min(ZOOM.max, Math.max(ZOOM.min, z + delta)));
  };
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1">
        <IconButton
          label="Zoom arrière"
          onClick={() => {
            by(-ZOOM.step);
          }}
        >
          −
        </IconButton>
        <span className="px-1 text-sm text-gray-700">{zoom} %</span>
        <IconButton
          label="Zoom avant"
          onClick={() => {
            by(ZOOM.step);
          }}
        >
          +
        </IconButton>
        <IconButton
          label="Pivoter"
          onClick={() => {
            setTurn((t) => (t + 1) % 4);
          }}
        >
          ↻
        </IconButton>
        <Button
          variant="ghost"
          onClick={() => {
            setEnlarged(true);
          }}
        >
          Agrandir
        </Button>
      </div>
      <div className="flex min-h-80 items-center justify-center overflow-auto rounded-lg bg-gray-100 p-4">
        <Shown file={file} zoom={zoom} turn={turn} />
      </div>
      {enlarged && (
        <Drawer
          label={`Aperçu de ${file.name}`}
          width="max-w-none"
          onClose={() => {
            setEnlarged(false);
          }}
        >
          <div className="flex h-full items-center justify-center bg-gray-100 p-6">
            <Shown file={file} zoom={zoom} turn={turn} />
          </div>
        </Drawer>
      )}
    </div>
  );
}
