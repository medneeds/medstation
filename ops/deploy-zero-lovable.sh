#!/usr/bin/env bash
# Publica na VPS (srv2195948, como root) as edge functions sem Lovable e com o
# cliente OpenRouter com reserva (conserta o Mediscuss). Inclui a Black reaberta.
# Para sem mexer em nada se a pasta da VPS tiver edição manual desconhecida.
set -euo pipefail

NEW=medstation-new
FN=/etc/dokploy/compose/medstation-supabase-xbmw7h/files/volumes/functions
SECRETS=/etc/dokploy/compose/medstation-supabase-xbmw7h/files/app-secrets.env
DB=medstation-supabase-xbmw7h-db-1
FX=medstation-supabase-xbmw7h-functions-1

TMP=$(mktemp -d)
get() { mkdir -p "$TMP/$2"; curl -fsSL "https://codeload.github.com/medneeds/medstation/tar.gz/$1" | tar -xz -C "$TMP/$2" --strip-components=1; }
get refs/heads/$NEW new
get 19738b2 base            # funções antes da Black reaberta
get d7656b2 black           # funções com a Black reaberta
SRC="$TMP/new/supabase/functions"

# 1. A pasta da VPS tem de ser igual a uma das versões conhecidas do GitHub.
same() { diff -rq -x deno.lock -x AGENTS.md -x hello "$FN" "$TMP/$1/supabase/functions" >/dev/null 2>&1; }
if same base; then echo "OK: VPS igual ao GitHub (antes da Black reaberta)."
elif same black; then echo "OK: VPS igual ao GitHub (com a Black reaberta)."
else
  echo "PARADO: a VPS tem arquivos diferentes do GitHub. Nada foi alterado. Diferenças:"
  diff -rq -x deno.lock -x AGENTS.md -x hello "$FN" "$TMP/black/supabase/functions" | head -40 || true
  exit 1
fi

# 2. Backup das funções e dos segredos.
BK=/root/backup-funcoes-$(date +%Y%m%d-%H%M%S)
cp -a "$FN" "$BK"
cp -a "$SECRETS" "$BK.app-secrets.env"
echo "OK: backup em $BK"

# 3. Banco: tabela dos links da Black reaberta (idempotente).
docker exec -i "$DB" psql -v ON_ERROR_STOP=1 -U postgres -d postgres < "$TMP/new/drizzle/migrations/0019_offer_passes.sql" >/dev/null
echo "OK: tabela offer_passes pronta."

# 4. Funções: a pasta passa a ser exatamente a do GitHub.
find "$FN" -mindepth 1 -maxdepth 1 ! -name deno.lock ! -name hello -exec rm -rf {} +
cp -a "$SRC/." "$FN/"
echo "OK: funções copiadas ($(ls "$FN" | wc -l) itens)."

# 5. Segredos: sai tudo da Lovable.
if grep -q '^LOVABLE_' "$SECRETS"; then
  sed -i '/^LOVABLE_/d' "$SECRETS"
  echo "OK: chaves LOVABLE_* removidas do app-secrets.env."
fi
grep -q '^OPENROUTER_API_KEY=.\+' "$SECRETS" && echo "OK: OPENROUTER_API_KEY presente." || echo "ATENÇÃO: OPENROUTER_API_KEY ausente!"

# 6. Recria o serviço de funções. "docker restart" NÃO relê o app-secrets.env (env_file
#    só entra quando o container é criado), então a troca de chaves acima não valeria.
COMPOSE_DIR=/etc/dokploy/compose/medstation-supabase-xbmw7h/code
(cd "$COMPOSE_DIR" && docker compose -p medstation-supabase-xbmw7h --env-file .env up -d --no-deps --force-recreate functions) >/dev/null
sleep 8
docker ps --filter "name=$FX" --format 'OK: {{.Names}} {{.Status}}'

rm -rf "$TMP"
echo
echo "PRONTO. Para desfazer: rm -rf $FN && cp -a $BK $FN && cp -a $BK.app-secrets.env $SECRETS && (cd $COMPOSE_DIR && docker compose -p medstation-supabase-xbmw7h --env-file .env up -d --no-deps --force-recreate functions)"
