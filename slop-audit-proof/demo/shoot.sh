#!/bin/bash
# shoot.sh <udid> <phone|ipad> <en|de> <outdir>: one picture per screen
set -e
U=$1; K=$2; L=$3; mkdir -p "$4"; O=$(cd "$4" && pwd); . "$(dirname "$0")/common.sh"
shot() { xcrun simctl io "$U" screenshot --type=png "$O/$1.png" 2>/dev/null; [ $K = ipad ] && magick "$O/$1.png" -rotate 270 "$O/$1.png"; echo "$1"; }
go() { send "$2"; sleep "${3:-4}"; shot "$1"; }
home() { echo "\"nav\":[\"Home\",{\"screen\":\"$1\"}]"; }
go today '"period":"day"'
go week "$(home Overview),\"bars\":false,\"period\":\"week\"" 8
go days '"bars":true,"period":"day"' 8
go split '"nav":["SplitSummary"]' 6
send '"back":true'; sleep 3
go trips "$(home Profile)" 6
send "$(home RecentExpenses)"; sleep 3
send '"nav":["ManageExpense",{"pickedCat":"food"}]'; sleep 4; send '"text":"Matcha"'; sleep 3; go add '"amount":"1500"' 4
