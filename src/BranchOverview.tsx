import { useEffect, useMemo, useState } from "react";
import { request, errorOf } from "./api";
import { HistoryGraph } from "./HistoryGraph";
import { Icon } from "./Icon";
import { ReadStatus } from "./ReadStatus";
import { ErrorMessage } from "./ErrorMessage";
import { useI18n } from "./i18n";
import type { Commit, GitError, Project, Snapshot } from "./types";
import "./branch-overview.css";

export type BranchOverviewData = {
  snapshot: Snapshot;
  commits: Commit[];
  truncated: boolean;
};

export function BranchOverview({
  project,
  active,
  onSelect,
  onHistory,
}: {
  project: Project;
  active: boolean;
  onSelect: (hash: string) => void;
  onHistory: () => void;
}) {
  const { t } = useI18n();
  const [state, setState] = useState<{
    owner: string;
    data: BranchOverviewData | null;
    error: GitError | null;
    loading: boolean;
  }>({ owner: "", data: null, error: null, loading: false });
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState<{
    owner: string;
    ref: string;
    hash: string;
  } | null>(null);
  const [locate, setLocate] = useState(0);
  const owner = project.repoId;
  const revision = project.snapshot.historyRevision;
  useEffect(() => {
    if (!active) return;
    let live = true;
    setState((old) => ({
      owner,
      data: old.owner === owner ? old.data : null,
      error: null,
      loading: true,
    }));
    request<BranchOverviewData>("get_branch_overview", {
      repoId: owner,
      expected: revision,
    })
      .then((data) => {
        if (live) setState({ owner, data, error: null, loading: false });
      })
      .catch((error) => {
        if (live)
          setState((old) => ({
            ...old,
            error: errorOf(error),
            loading: false,
          }));
      });
    return () => {
      live = false;
    };
  }, [owner, revision, active, retry]);
  const current = state.owner === owner ? state : null;
  const data = current?.data;
  // Use the snapshot read with the graph, including when a refresh fails.
  const snapshot = useMemo(
    () =>
      data && data.snapshot.historyRevision !== project.snapshot.historyRevision
        ? data.snapshot
        : data
          ? {
              ...data.snapshot,
              branch: project.snapshot.branch,
              worktrees: project.snapshot.worktrees,
            }
          : project.snapshot,
    [data, project.snapshot],
  );
  const refs = useMemo(
    () => snapshot.refs.filter((ref) => ref.kind !== "tag"),
    [snapshot.refs],
  );
  const counts = useMemo(() => {
    const result = new Map<string, number>();
    for (const ref of refs)
      result.set(ref.hash, (result.get(ref.hash) ?? 0) + 1);
    return result;
  }, [refs]);
  const selectedReference =
    selected?.owner === owner
      ? refs.find((ref) => ref.fullName === selected.ref)
      : undefined;
  const selection =
    selected?.owner !== owner
      ? null
      : selectedReference
        ? { ...selected, hash: selectedReference.hash }
        : selected?.ref === "HEAD" && !snapshot.branch && snapshot.head
          ? { ...selected, hash: snapshot.head }
          : null;
  const choose = (ref: string, hash: string) => {
    setSelected({ owner, ref, hash });
    setLocate((n) => n + 1);
  };
  return (
    <div className="branch-overview" aria-label={t("全仓库分支全景")}>
      <header className="overview-heading">
        <div>
          <strong>{t("全仓库分支全景")}</strong>
          <span>{t("{count} 个分支标识", { count: refs.length })}</span>
        </div>
        <button onClick={onHistory}>{t("查看真实提交图")}</button>
      </header>
      <p className="overview-note">
        {t(
          "每个分支独立列出；同一提交可有多个标识。下方关系图折叠中间提交，连线表示祖先关系，不代表创建来源。远程仅展示本地已有跟踪记录。",
        )}
      </p>
      {current?.error && (
        <div className="history-error" role="status">
          <ErrorMessage error={current.error} />{" "}
          {t("未更新，保留上次读取结果。")}{" "}
          <button onClick={() => setRetry((n) => n + 1)}>{t("重试")}</button>
        </div>
      )}
      <ReadStatus
        busy={!!current?.loading}
        requestKey={`${owner}\0${revision}\0${retry}`}
        label={t("正在读取分支全景…")}
      />
      <div className="overview-branches" aria-label={t("全部分支标识")}>
        {refs.map((ref) => {
          const worktrees = snapshot.worktrees.filter(
            (w) => !w.detached && ref.fullName === `refs/heads/${w.branch}`,
          );
          const isHead = ref.fullName === `refs/heads/${snapshot.branch}`;
          const sameTip = counts.get(ref.hash) ?? 0;
          return (
            <button
              key={ref.fullName}
              className={`overview-branch ${selection?.ref === ref.fullName ? "selected" : ""}`}
              aria-pressed={selection?.ref === ref.fullName}
              title={`${ref.fullName}\n${ref.hash}`}
              onClick={() => choose(ref.fullName, ref.hash)}
            >
              <span className="overview-branch-name">
                <Icon name="branch" size={14} />
                <strong>{ref.name}</strong>
                <span className="overview-kind">
                  {ref.kind === "remote" ? t("远程分支") : t("本地分支")}
                </span>
              </span>
              <span className="overview-branch-meta">
                <code>{ref.hash.slice(0, 7)}</code>
                {isHead && <b>HEAD</b>}
                {sameTip > 1 && (
                  <span>{t("{count} 个标识同指", { count: sameTip })}</span>
                )}
              </span>
              {worktrees.map((w) => (
                <span className="overview-worktree" key={w.id} title={w.path}>
                  <Icon name="folder" size={12} />
                  {w.current ? t("当前工作树") : t("工作树")} ·{" "}
                  {w.path.split(/[\\/]/).pop()}
                  {!w.available && ` · ${t("不可用")}`}
                </span>
              ))}
            </button>
          );
        })}
        {!refs.length && !current?.loading && (
          <p className="overview-note">{t("尚无分支标识")}</p>
        )}
        {!snapshot.branch && snapshot.head && (
          <button
            className="overview-branch"
            onClick={() => choose("HEAD", snapshot.head!)}
          >
            <strong>{t("分离 HEAD")}</strong>
            <code>{snapshot.head.slice(0, 7)}</code>
          </button>
        )}
      </div>
      {selection && (
        <div className="overview-selection" role="status">
          <span>
            {selection.ref.replace(/^refs\/(heads|remotes)\//, "")} ·{" "}
            <code title={selection.hash}>{selection.hash.slice(0, 7)}</code>
          </span>
          <button onClick={() => onSelect(selection.hash)}>
            {t("查看提交详情")}
          </button>
        </div>
      )}
      <div className="overview-graph-heading">
        <strong>{t("分支祖先关系")}</strong>
        <span>{t("点击分支定位 · 点击提交查看详情")}</span>
      </div>
      {data?.truncated && (
        <p className="overview-note" role="status">
          {t("关系图已截断；分支标识仍完整显示，未加载的父节点不视为根提交。")}
        </p>
      )}
      {data && data.commits.length > 0 && (
        <HistoryGraph
          commits={data.commits}
          snapshot={snapshot}
          selected={selection?.hash ?? null}
          onSelect={onSelect}
          locate={locate}
          locateHash={selection?.hash}
          resetKey={owner}
          active={active}
        />
      )}
    </div>
  );
}
