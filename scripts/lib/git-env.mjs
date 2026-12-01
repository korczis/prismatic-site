// Git exports repository-local variables (GIT_DIR, GIT_INDEX_FILE, ...) to the hooks it runs. A
// gate or test that inherits them and runs `git init` or `git commit` in a fixture directory writes
// into the real repository instead: on 2026-12-01 a pre-push run committed fixture commits onto
// master and set core.bare=true. Every child process of the gates runs without them.

// `git rev-parse --local-env-vars` (git 2.55), the set git itself clears for a nested repository.
export const LOCAL_GIT_ENV = [
  'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_CONFIG', 'GIT_CONFIG_PARAMETERS', 'GIT_CONFIG_COUNT',
  'GIT_OBJECT_DIRECTORY', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_IMPLICIT_WORK_TREE', 'GIT_GRAFT_FILE',
  'GIT_INDEX_FILE', 'GIT_NO_REPLACE_OBJECTS', 'GIT_REPLACE_REF_BASE', 'GIT_PREFIX',
  'GIT_SHALLOW_FILE', 'GIT_COMMON_DIR',
];

/** A copy of `env` without the repository-local git variables (and their GIT_CONFIG_KEY_n/VALUE_n). */
export function cleanGitEnv(env) {
  const out = {};
  for (const [k, v] of Object.entries(env)) {
    if (LOCAL_GIT_ENV.includes(k) || /^GIT_CONFIG_(KEY|VALUE)_\d+$/.test(k)) continue;
    out[k] = v;
  }
  return out;
}
