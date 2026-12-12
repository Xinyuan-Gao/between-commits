// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { BranchOverview, type BranchOverviewData } from "./BranchOverview";
import { request } from "./api";
import type { Project } from "./types";
vi.mock("./api", async () => ({
  ...(await vi.importActual("./api")),
  request: vi.fn(),
}));
vi.mock("./HistoryGraph", () => ({
  HistoryGraph: (props: any) => (
    <div
      data-testid="ancestry"
      data-owner={props.resetKey}
      data-selected={props.selected}
    >
      {props.commits.map((c: any) => (
        <button key={c.hash} onClick={() => props.onSelect(c.hash)}>
          {c.subject}
        </button>
      ))}
    </div>
  ),
}));
const tip = "a".repeat(40),
  base = "b".repeat(40);
function project(owner = "one"): Project {
  return {
    repoId: owner,
    snapshot: {
      path: "/fixture",
      name: "fixture",
      branch: "main",
      head: tip,
      historyRevision: "h1",
      changesRevision: "c1",
      refs: [
        ...Array.from({ length: 9 }, (_, i) => ({
          name: i ? `topic-${i}` : "main",
          fullName: `refs/heads/${i ? `topic-${i}` : "main"}`,
          hash: i < 5 ? tip : base,
          kind: "branch" as const,
        })),
        {
          name: "origin/main",
          fullName: "refs/remotes/origin/main",
          hash: tip,
          kind: "remote",
        },
      ],
      files: [],
      worktrees: [
        {
          id: "wt",
          path: "/fixture",
          branch: "main",
          current: true,
          available: true,
          bare: false,
        },
      ],
      upstream: null,
      ahead: 0,
      behind: 0,
      operation: null,
      stashes: [],
    },
  };
}
const result = (p: Project): BranchOverviewData => ({
  snapshot: p.snapshot,
  truncated: false,
  commits: [
    {
      hash: tip,
      parents: [base],
      subject: "Tip",
      author: "Fixture",
      date: "2026-01-01",
    },
    {
      hash: base,
      parents: [],
      subject: "Base",
      author: "Fixture",
      date: "2026-01-01",
    },
  ],
});
let pending: {
  resolve: (value: BranchOverviewData) => void;
  reject: (error: unknown) => void;
}[];
beforeEach(() => {
  pending = [];
  vi.mocked(request).mockImplementation(
    () =>
      new Promise((resolve, reject) =>
        pending.push({ resolve: resolve as any, reject }),
      ),
  );
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("lists nine collinear branch identities independently, plus remote, current branch and worktree, and locates shared tips", async () => {
  const p = project(),
    select = vi.fn(),
    history = vi.fn();
  render(
    <BranchOverview project={p} active onSelect={select} onHistory={history} />,
  );
  await act(async () => pending[0].resolve(result(p)));
  const cards = within(screen.getByLabelText("全部分支标识")).getAllByRole(
    "button",
  );
  expect(cards).toHaveLength(10);
  expect(within(cards[0]).getByText("HEAD")).toBeTruthy();
  expect(within(cards[0]).getByText(/当前工作树/)).toBeTruthy();
  fireEvent.click(cards[2]);
  expect(cards[2].getAttribute("aria-pressed")).toBe("true");
  expect(cards[0].getAttribute("aria-pressed")).toBe("false");
  expect(screen.getByTestId("ancestry").getAttribute("data-selected")).toBe(
    tip,
  );
  expect(select).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "查看提交详情" }));
  expect(select).toHaveBeenCalledWith(tip);
  fireEvent.click(screen.getByRole("button", { name: "查看真实提交图" }));
  expect(history).toHaveBeenCalledOnce();
});
it("rejects late responses from an old repository and retains owned content on refresh failure", async () => {
  const p = project(),
    q = project("two"),
    props = { active: true, onSelect: vi.fn(), onHistory: vi.fn() };
  const view = render(<BranchOverview project={p} {...props} />);
  view.rerender(<BranchOverview project={q} {...props} />);
  await act(async () => pending[0].resolve(result(p)));
  expect(screen.queryByTestId("ancestry")).toBeNull();
  await act(async () => pending[1].resolve(result(q)));
  expect(screen.getByTestId("ancestry").getAttribute("data-owner")).toBe("two");
  view.rerender(
    <BranchOverview
      project={{ ...q, snapshot: { ...q.snapshot, historyRevision: "h2" } }}
      {...props}
    />,
  );
  await act(async () =>
    pending[2].reject({ kind: "io", message: "read failed" }),
  );
  expect(screen.getByText(/未更新，保留上次读取结果/)).toBeTruthy();
  expect(screen.getByTestId("ancestry").getAttribute("data-owner")).toBe("two");
});
it("does not issue reads while hidden", () => {
  render(
    <BranchOverview
      project={project()}
      active={false}
      onSelect={vi.fn()}
      onHistory={vi.fn()}
    />,
  );
  expect(request).not.toHaveBeenCalled();
});
