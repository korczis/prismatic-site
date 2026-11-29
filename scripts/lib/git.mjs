// Read-only git plumbing over the platform's repository at one ref. The miner never reads a
// working tree: what it publishes is what a commit holds, so a dirty checkout, a peer's
// uncommitted file or a local-only folder can never reach the site.
import { execFileSync } from 'node:child_process';

export function createRepo(root, ref) {
  const run = (args, { allowFail = false } = {}) => {
    try {
      return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (error) {
      if (allowFail) return null;
      throw new Error(`git ${args.join(' ')} failed: ${error.stderr || error.message}`);
    }
  };
  const commit = run(['rev-parse', '--verify', `${ref}^{commit}`]).trim();
  return {
    commit,
    run,
    // The commit's date (ISO, committer) and its short hash.
    meta() {
      const [date, short] = run(['show', '-s', '--format=%cI%x09%h', commit]).trim().split('\t');
      return { ref, commit, short, date };
    },
    // Every path under a prefix (recursive), with blob sizes.
    files(prefix = '') {
      const out = run(['ls-tree', '-r', '-l', '-z', commit, '--', prefix || '.']);
      return out.split('\0').filter(Boolean).map((line) => {
        const [info, path] = line.split('\t');
        const size = Number(info.trim().split(/\s+/)[3]) || 0;
        return { path, size };
      });
    },
    // Immediate children of a directory.
    list(dir) {
      const out = run(['ls-tree', '-z', commit, '--', `${dir.replace(/\/$/, '')}/`]);
      return out.split('\0').filter(Boolean).map((line) => {
        const [info, path] = line.split('\t');
        return { type: info.split(' ')[1], path, name: path.split('/').pop() };
      });
    },
    show(path) {
      return run(['show', `${commit}:${path}`], { allowFail: true });
    },
    // `git grep -c` over the commit: { path: count } for the files matching a pattern.
    grepCount(pattern, pathspecs) {
      const out = run(['grep', '-c', '-E', '-e', pattern, commit, '--', ...pathspecs], { allowFail: true }) || '';
      const counts = {};
      for (const line of out.split('\n').filter(Boolean)) {
        const rest = line.slice(commit.length + 1);
        const at = rest.lastIndexOf(':');
        counts[rest.slice(0, at)] = Number(rest.slice(at + 1));
      }
      return counts;
    },
    log(args) {
      return run(['log', commit, ...args]);
    },
  };
}
