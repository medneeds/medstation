#!/usr/bin/env bash
# Atualiza as edge functions da VPS para um commit do GitHub, conferindo antes
# que a pasta da VPS é exatamente a do commit anterior (sem edição manual).
# Uso (root na VPS srv2195948): sync-functions.sh <commit-atual-na-vps> <commit-novo>
set -euo pipefail
PREV=$1; NEXT=$2
FN=/etc/dokploy/compose/medstation-supabase-xbmw7h/files/volumes/functions
FX=medstation-supabase-xbmw7h-functions-1
TMP=$(mktemp -d)
get() { mkdir -p "$TMP/$2"; curl -fsSL "https://codeload.github.com/medneeds/medstation/tar.gz/$1" | tar -xz -C "$TMP/$2" --strip-components=1; }
get "$PREV" prev; get "$NEXT" next
if ! diff -rq -x deno.lock -x hello "$FN" "$TMP/prev/supabase/functions" >/dev/null 2>&1; then
  echo "PARADO: a VPS não está igual a $PREV. Nada foi alterado."
  diff -rq -x deno.lock -x hello "$FN" "$TMP/prev/supabase/functions" | head -30 || true
  exit 1
fi
BK=/root/backup-funcoes-$(date +%Y%m%d-%H%M%S); cp -a "$FN" "$BK"; echo "OK: backup em $BK"
find "$FN" -mindepth 1 -maxdepth 1 ! -name deno.lock ! -name hello -exec rm -rf {} +
cp -a "$TMP/next/supabase/functions/." "$FN/"
docker restart "$FX" >/dev/null; sleep 8
docker ps --filter "name=$FX" --format 'OK: {{.Names}} {{.Status}}'
rm -rf "$TMP"
echo "PRONTO. Para desfazer: rm -rf $FN && cp -a $BK $FN && docker restart $FX"
