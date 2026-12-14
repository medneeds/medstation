#!/usr/bin/env bash
# Publica no backend da VPS o link individual da Black reaberta (14/12/2026).
# Roda como root na VPS srv2195948. Para antes de mexer em qualquer coisa se
# a VPS tiver edição manual nos arquivos que serão trocados.
set -euo pipefail

BR=claude/black-reaberta-vps
FN=/etc/dokploy/compose/medstation-supabase-xbmw7h/files/volumes/functions
DB=medstation-supabase-xbmw7h-db-1
FX=medstation-supabase-xbmw7h-functions-1

TMP=$(mktemp -d)
curl -fsSL "https://codeload.github.com/medneeds/medstation/tar.gz/refs/heads/$BR" | tar -xz -C "$TMP" --strip-components=1
SRC="$TMP/supabase/functions"

# 1. Os arquivos da VPS precisam ser os mesmos da branch medstation-new (19738b2).
check() {
  local h; h=$(sha256sum "$FN/$1" | cut -c1-16)
  if [ "$h" != "$2" ]; then
    echo "PARADO: $1 na VPS é diferente do GitHub ($h). Nada foi alterado."
    exit 1
  fi
}
check guest-checkout/index.ts 45f56da5e07acd36
check _shared/one-time-purchase.ts 855d1bffc2a7ecc3
echo "OK: arquivos da VPS iguais ao GitHub."

# 2. Backup das funções atuais.
BK=/root/backup-funcoes-$(date +%Y%m%d-%H%M%S)
cp -a "$FN" "$BK"
echo "OK: backup em $BK"

# 3. Banco: tabela dos links (idempotente).
docker exec -i "$DB" psql -v ON_ERROR_STOP=1 -U postgres -d postgres < "$TMP/drizzle/migrations/0019_offer_passes.sql"
docker exec "$DB" psql -U postgres -d postgres -tc "select 'OK: tabela offer_passes com ' || count(*) || ' linhas' from public.offer_passes"

# 4. Funções.
cp -r "$SRC/offer-pass" "$SRC/admin-offer-pass" "$FN/"
cp "$SRC/guest-checkout/index.ts" "$FN/guest-checkout/index.ts"
cp "$SRC/_shared/offer-pass.ts" "$SRC/_shared/one-time-purchase.ts" "$FN/_shared/"
docker restart "$FX" >/dev/null
echo "OK: funções copiadas e serviço reiniciado."

rm -rf "$TMP"
echo
echo "PRONTO. Para desfazer as funções: rm -rf $FN && cp -a $BK $FN && docker restart $FX"
