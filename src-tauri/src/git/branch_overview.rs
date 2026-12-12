//! A bounded, Git-simplified ancestry graph. Edges may span omitted commits;
//! they never imply branch creation or an immediate parent relationship.
use super::*;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BranchOverview {
    pub snapshot: Snapshot,
    pub commits: Vec<Commit>,
    pub truncated: bool,
}

impl Git {
    pub fn branch_overview(&self, repo: &Path, expected: &str) -> Result<BranchOverview> {
        self.reject_partial_clone(repo)?;
        let snapshot = self.snapshot(repo)?;
        if !expected.is_empty() && snapshot.history_revision != expected {
            return Err(Error::new("staleHistory", "提交历史已变化，正在重新加载。"));
        }
        let mut commits = vec![];
        let mut truncated = false;
        if snapshot.head.is_some() || snapshot.refs.iter().any(|r| r.kind != "tag") {
            let mut args = vec![
                "log",
                "--topo-order",
                "--simplify-by-decoration",
                "--parents",
                "--decorate-refs=refs/heads/*",
                "--decorate-refs=refs/remotes/*",
                "-2001",
                "--format=%H%x00%P%x00%an%x00%ae%x00%cn%x00%ce%x00%aI%x00%s",
                "--branches",
                "--remotes",
            ];
            if snapshot.head.is_some() {
                args.push("HEAD");
            }
            args.push("--");
            let output = self.run(repo, &args, READ_LIMIT, false)?;
            truncated = output.truncated;
            // A cap in the middle of a record must not invent a commit.
            let end = output
                .bytes
                .iter()
                .rposition(|b| *b == b'\n')
                .map_or(0, |i| i + 1);
            commits = String::from_utf8_lossy(&output.bytes[..end])
                .lines()
                .filter_map(parse_commit)
                .collect();
            truncated |= commits.len() > 2000;
            commits.truncate(2000);
        }
        let (_, _, after) = self.history_state(repo)?;
        if after != snapshot.history_revision {
            return Err(Error::new("staleHistory", "提交历史已变化，正在重新加载。"));
        }
        Ok(BranchOverview {
            snapshot,
            commits,
            truncated,
        })
    }
}
