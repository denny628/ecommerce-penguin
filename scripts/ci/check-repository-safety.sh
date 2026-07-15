#!/usr/bin/env bash
set -euo pipefail

while IFS= read -r file; do
  case "$file" in
    */bin/*|*/obj/*|*/node_modules/*|*/.next/*|Backend/ECommerce.API/wwwroot/uploads/*|代購檔案/*|*client_secret*.json|*.pfx|*.p12|*.pem|*.key|*.xlsx|*.xls|suiyou_home_canvas_mock.html)
      echo "Forbidden repository path: $file" >&2
      exit 1
      ;;
  esac

  if [[ "$file" != "scripts/ci/check-repository-safety.sh" ]] &&
     grep -Iq . "$file" 2>/dev/null &&
     grep -En 'BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|"client_secret"[[:space:]]*:[[:space:]]*"[^$]' "$file"; then
    echo "A private key or OAuth client secret appears in: $file" >&2
    exit 1
  fi
done < <(git ls-files --cached --others --exclude-standard)

if git grep -I -n -E --cached 'BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|"client_secret"[[:space:]]*:[[:space:]]*"[^$]' -- . ':!scripts/ci/check-repository-safety.sh'; then
  echo 'A private key or OAuth client secret appears in tracked content.' >&2
  exit 1
fi

echo 'Repository safety check passed.'
