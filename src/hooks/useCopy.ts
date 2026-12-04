import { useCallback } from "react";
import { useModal } from "../components/Modal";
import { useToast } from "./ui";
import { copyText, fillTemplate, isPage, templateVars } from "../lib/utils";
import { noteText } from "../lib/note";
import type { Snippet } from "../lib/types";

/** Copies a snippet; templates ({{var}}) ask for values first. Pages copy their text. */
export function useCopySnippet() {
  const { fill } = useModal();
  const toast = useToast();
  return useCallback(async (s: Snippet): Promise<boolean> => {
    const page = isPage(s.language);
    const vars = page ? [] : templateVars(s.code);
    let text = page ? noteText(s.notes) : s.code;
    if (vars.length) {
      const values = await fill({ title: s.title, vars });
      if (!values) return false;
      text = fillTemplate(s.code, values);
    }
    if (await copyText(text)) { toast(vars.length ? "Copied with your values" : "Copied to clipboard", { desc: s.title }); return true; }
    toast("Couldn't access the clipboard", { kind: "error", desc: "Select the code and copy it by hand." });
    return false;
  }, [fill, toast]);
}
