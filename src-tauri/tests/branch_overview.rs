use between_commits_lib::git::Git;
use std::{fs, path::Path};
use tempfile::tempdir;

fn cmd(git: &Git, path: &Path, args: &[&str]) -> String {
    git.text(path, args, false).unwrap()
}
fn commit(git: &Git, path: &Path, name: &str) -> String {
    fs::write(path.join(format!("{name}.txt")), name).unwrap();
    cmd(git, path, &["add", "."]);
    cmd(git, path, &["commit", "-m", name]);
    cmd(git, path, &["rev-parse", "HEAD"])
}

#[test]
fn overview_keeps_nine_collinear_and_shared_tips_and_real_merge_ancestry() {
    let temp = tempdir().unwrap();
    let canonical = dunce::canonicalize(temp.path()).unwrap();
    let path = canonical.as_path();
    let git = Git::discover().unwrap().0;
    cmd(&git, path, &["init", "-b", "main"]);
    cmd(&git, path, &["config", "user.name", "Fixture"]);
    cmd(
        &git,
        path,
        &["config", "user.email", "fixture@example.invalid"],
    );
    let base = commit(&git, path, "base");
    for i in 1..=4 {
        cmd(&git, path, &["branch", &format!("base-{i}")]);
    }
    commit(&git, path, "intermediate");
    let tip = commit(&git, path, "tip");
    for i in 1..=4 {
        cmd(&git, path, &["branch", &format!("tip-{i}")]);
    }
    cmd(
        &git,
        path,
        &["update-ref", "refs/remotes/origin/main", &tip],
    );
    let before_index = fs::read(path.join(".git/index")).unwrap();
    let before_config = fs::read(path.join(".git/config")).unwrap();
    let snapshot = git.snapshot(path).unwrap();
    let view = git
        .branch_overview(path, &snapshot.history_revision)
        .unwrap();
    assert_eq!(
        view.snapshot
            .refs
            .iter()
            .filter(|r| r.kind == "branch")
            .count(),
        9
    );
    assert!(view.snapshot.refs.iter().any(|r| r.name == "origin/main"));
    assert_eq!(
        view.commits.len(),
        2,
        "non-tip intermediate commits are collapsed"
    );
    assert_eq!(view.commits[0].hash, tip);
    assert_eq!(view.commits[0].parents, vec![base.clone()]);
    assert_eq!(fs::read(path.join(".git/index")).unwrap(), before_index);
    assert_eq!(fs::read(path.join(".git/config")).unwrap(), before_config);
    cmd(&git, path, &["checkout", "-b", "topic", &base]);
    let topic = commit(&git, path, "topic");
    cmd(&git, path, &["checkout", "main"]);
    cmd(&git, path, &["merge", "--no-ff", "topic", "-m", "merge"]);
    let merged = git.branch_overview(path, "").unwrap();
    assert_eq!(merged.commits[0].parents.len(), 2);
    assert!(merged.commits[0].parents.contains(&topic));
    assert!(merged.commits[0].parents.contains(&tip));
    assert_eq!(
        git.branch_overview(path, &snapshot.history_revision)
            .err()
            .unwrap()
            .kind,
        "staleHistory"
    );
}

#[test]
fn unborn_repository_has_empty_graph_and_detached_head_is_retained() {
    let temp = tempdir().unwrap();
    let canonical = dunce::canonicalize(temp.path()).unwrap();
    let path = canonical.as_path();
    let git = Git::discover().unwrap().0;
    cmd(&git, path, &["init", "-b", "main"]);
    cmd(&git, path, &["config", "user.name", "Fixture"]);
    cmd(
        &git,
        path,
        &["config", "user.email", "fixture@example.invalid"],
    );
    assert!(git.branch_overview(path, "").unwrap().commits.is_empty());
    let head = commit(&git, path, "initial");
    cmd(&git, path, &["checkout", "--detach"]);
    let result = git.branch_overview(path, "").unwrap();
    assert!(result.snapshot.branch.is_none());
    assert_eq!(result.commits[0].hash, head);
}
