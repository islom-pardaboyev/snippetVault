import { useNavigate } from "react-router-dom";
import { useSnippets } from "../hooks/snippets";
import { useToast } from "../hooks/ui";
import { useModal } from "../components/Modal";
import { Icon } from "../components/Icon";
import { EmptyState } from "./Library";
import { TRASH_DAYS, daysLeft } from "../lib/trash";
import { langColor, timeAgo } from "../lib/utils";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function Trash() {
  const { trashed, loaded, restore, purge, emptyTrash } = useSnippets();
  const toast = useToast();
  const nav = useNavigate();
  const { confirm } = useModal();

  const restoreOne = (id: string, title: string) => {
    restore(id);
    toast("Restored", { desc: `“${title}” is back in your library.`, kind: "success", action: { label: "Open", run: () => nav(`/s/${id}`) } });
  };

  const deleteForever = async (id: string, title: string) => {
    const ok = await confirm({
      title: "Delete forever?",
      description: `“${title}” and its images and history will be removed permanently. This can't be undone.`,
      confirmLabel: "Delete forever",
      danger: true,
    });
    if (!ok) return;
    purge(id);
    toast("Deleted forever", { kind: "error" });
  };

  const empty = async () => {
    const ok = await confirm({
      title: "Empty the Trash?",
      description: `${plural(trashed.length, "snippet")} will be removed permanently. This can't be undone.`,
      confirmLabel: "Empty Trash",
      danger: true,
    });
    if (!ok) return;
    emptyTrash();
    toast("Trash emptied");
  };

  const restoreAll = () => {
    const ids = trashed.map((s) => s.id);
    restore(ids);
    toast(`${plural(ids.length, "snippet")} restored`);
  };

  return (
    <div className="anim-rise mx-auto flex max-w-[900px] flex-col gap-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[220px] flex-1">
          <h1 className="text-[30px] font-bold leading-[1.1] tracking-[-0.04em]">Trash</h1>
          <p className="mt-1 text-[13.5px] text-muted">Deleted snippets stay here for {TRASH_DAYS} days, then they're removed for good.</p>
        </div>
        {trashed.length > 0 && (
          <div className="flex gap-2">
            {trashed.length > 1 && <button className="btn h-9" onClick={restoreAll}><Icon name="undo" size={15} />Restore all</button>}
            <button className="btn btn-danger h-9" onClick={empty}><Icon name="trash" size={15} />Empty Trash</button>
          </div>
        )}
      </div>

      {!loaded ? (
        <div className="grid gap-2.5">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-[68px] rounded-card" />)}
        </div>
      ) : trashed.length === 0 ? (
        <EmptyState icon="trash" title="Trash is empty" text={`When you delete a snippet it waits here for ${TRASH_DAYS} days, so you can restore it if you change your mind.`} />
      ) : (
        <ul className="grid gap-2.5">
          {trashed.map((s) => {
            const left = daysLeft(s.deleted_at ?? "");
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface p-3.5 [animation:rise_.3s_both]">
                <div className="flex min-w-[180px] flex-1 items-center gap-3">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: langColor(s.language) }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{s.title || "Untitled"}</div>
                    <div className="truncate text-[13px] text-muted">
                      Deleted {timeAgo(s.deleted_at ?? "")} ·{" "}
                      <span className={left <= 3 ? "text-danger-text" : left <= 7 ? "text-warn" : undefined}>
                        {left === 0 ? "removed today" : `${plural(left, "day")} left`}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button className="btn btn-md" onClick={() => restoreOne(s.id, s.title)}>
                    <Icon name="undo" size={14} /> Restore
                  </button>
                  <button className="btn btn-md btn-danger w-[34px] px-0" aria-label={`Delete “${s.title}” forever`} title="Delete forever"
                    onClick={() => void deleteForever(s.id, s.title)}>
                    <Icon name="trash" size={14} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
