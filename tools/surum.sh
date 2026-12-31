#!/bin/sh
# Sürüm numarası: her commit'te mutlaka artar = max(önceki sürüm, commit sayısı) + 1; tarih = şimdi. js/surum.js yazar, index.html'deki ?v= parametrelerini günceller.
cd "$(git rev-parse --show-toplevel)" || exit 1
SAY=$(git rev-list --count HEAD 2>/dev/null || echo 0)
ONCE=$(grep -o 'no: [0-9]*' js/surum.js 2>/dev/null | grep -o '[0-9]*' | head -1)
[ -z "$ONCE" ] && ONCE=0
N=$(( SAY > ONCE ? SAY + 1 : ONCE + 1 ))
T=$(date '+%Y-%m-%d %H:%M')
printf "// Otomatik üretilir (tools/surum.sh, pre-commit). Elle düzenleme.\nconst OYUN_SURUM = { no: %s, tarih: '%s' };\n" "$N" "$T" > js/surum.js
sed -i "s/\(src=\"js\/[a-z0-9]*\.js\)\(?v=[0-9]*\)\{0,1\}\"/\1?v=$N\"/; s/\(href=\"style\.css\)\(?v=[0-9]*\)\{0,1\}\"/\1?v=$N\"/" index.html
git add js/surum.js index.html
