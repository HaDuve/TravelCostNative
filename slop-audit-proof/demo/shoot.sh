#!/bin/bash
# shoot.sh <udid> <phone|ipad> <en|de> <outdir>: one picture per screen
set -e
U=$1; K=$2; L=$3; mkdir -p "$4"; O=$(cd "$4" && pwd); . "$(dirname "$0")/common.sh"
shot() { xcrun simctl io "$U" screenshot --type=png "$O/$1.png" 2>/dev/null; [ $K = ipad ] && magick "$O/$1.png" -rotate 270 "$O/$1.png"; echo "$1"; }
go() { send "$2"; sleep "${3:-4}"; shot "$1"; }
home() { echo "\"nav\":[\"Home\",{\"screen\":\"$1\"}]"; }
TXT=$([ $L = de ] && echo Mango-Shake || echo "Mango shake"); Q=$([ $L = de ] && echo zug || echo train)
go today '"period":"day"'; go week '"period":"week"'; go month '"period":"month"'
go overview_month "$(home Overview)" 6
go overview_today '"period":"day"' 5
go pie_categories '"bars":false,"period":"month"' 5; go pie_nomads '"pie":1' 5; go pie_countries '"pie":2' 5; go pie_currencies '"pie":3' 5
go finder "$(home Finder)"; go findersearch "\"query\":\"$Q\""
go financial "$(home Financial)"; go profile "$(home Profile)"
send '"period":"day"'; sleep 2; send "$(home RecentExpenses)"; sleep 3
go cats '"nav":["CategoryPick"]'
send '"nav":["ManageExpense",{"pickedCat":"coffee"}]'; sleep 3; send '"amount":"95"'; sleep 2; go add "\"text\":\"$TXT\"" 4
go added '"submit":true' 5
