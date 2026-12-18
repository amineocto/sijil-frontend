#!/usr/bin/env bash
# Preuve de vérification liée au contenu exact du code (rétrospective du 2026-12-18) :
# make ci l'enregistre seulement s'il réussit sans que le code change pendant la vérification ;
# le hook pre-push refuse un push dont le contenu n'a pas de preuve. Le code de retour n'a plus
# à être lu : c'est la preuve qui fait foi.
set -euo pipefail

proofs="$(git rev-parse --git-common-dir)/ci-pass"
mkdir -p "$proofs"

worktree_tree() {
  local index
  index="$(mktemp)"
  cp "$(git rev-parse --git-dir)/index" "$index"
  GIT_INDEX_FILE="$index" git add -A >/dev/null 2>&1
  GIT_INDEX_FILE="$index" git write-tree
  rm -f "$index"
}

case "${1:-}" in
  start)
    worktree_tree > "$proofs/started"
    ;;
  record)
    started="$(cat "$proofs/started" 2>/dev/null || true)"
    now="$(worktree_tree)"
    if [ "$started" != "$now" ]; then
      echo "Le code a changé pendant la vérification : aucune preuve enregistrée, relancez make ci." >&2
      exit 1
    fi
    touch "$proofs/$now"
    echo "$(date '+%Y-%m-%d %H:%M') $now $(git rev-parse --short HEAD)" >> "$proofs/journal"
    echo "CI OK : contenu $now vérifié."
    ;;
  check)
    tree="$(git rev-parse "${2:?commit attendu}^{tree}")"
    [ -f "$proofs/$tree" ]
    ;;
  *)
    echo "usage : ci-proof.sh start | record | check <commit>" >&2
    exit 2
    ;;
esac
