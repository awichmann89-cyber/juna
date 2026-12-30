"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";
import type { NotesEditorProps } from "./notes-editor";

/** BlockNote läuft nur im Browser – daher ohne SSR nachladen. */
const NotesEditor = dynamic(() => import("./notes-editor"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-39 sm:min-h-71 flex-col gap-3 pt-7">
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-5 w-1/2" />
      <Skeleton className="h-5 w-3/5" />
    </div>
  ),
});

/**
 * Baut den Editor nur dann neu auf, wenn der Server einen fremden, neueren Stand liefert
 * (andere Person, „Von früherer Durchführung übernehmen“). Eigene Speicherungen erhöhen die Version ebenfalls –
 * dabei bleiben Editor, Cursor und Scrollposition erhalten.
 * Pro Aktion/Treffen einen eigenen `key` vergeben.
 */
export function NotesEditorLoader(props: NotesEditorProps) {
  const [known, setKnown] = useState(props.initialVersion);
  const [generation, setGeneration] = useState(0);
  if (props.initialVersion > known) {
    setKnown(props.initialVersion);
    if (!props.live) setGeneration(generation + 1);
  }
  return <NotesEditor key={generation} {...props} onVersionSaved={(v) => setKnown((k) => Math.max(k, v))} />;
}
