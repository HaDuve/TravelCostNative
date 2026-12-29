#!/bin/bash
# shoot.sh <simulator udid> <en|de> <outdir>: one picture per screen
set -e
U=$1; L=$2; mkdir -p "$3"; O=$(cd "$3" && pwd); H=$(cd "$(dirname "$0")" && pwd); C=$(mktemp -d); ID=com.budgetfornomads.app.demo
REGION=$([ "$L" = de ] && echo de_DE || echo en_US)
echo null > "$C/cmd"; python3 -m http.server 8099 --bind 127.0.0.1 --directory "$C" >/dev/null 2>&1 & S=$!; trap 'kill $S' EXIT
xcrun simctl bootstatus "$U" -b >/dev/null
xcrun simctl status_bar "$U" override --time 9:41 --batteryState charged --batteryLevel 100 --wifiBars 3
xcrun simctl install "$U" "$H"/../../TravelCostApp/ios/build/Build/Products/Release-iphonesimulator/BudgetDemo.app
xcrun simctl launch --terminate-running-process "$U" $ID -AppleLanguages "($L)" -AppleLocale $REGION
sleep 14; n=0
shot() { xcrun simctl io "$U" screenshot --type=png "$O/$1.png" 2>/dev/null; echo "$1"; }
go() { n=$((n+1)); echo "{\"id\":$n,$2}" > "$C/cmd.new"; mv "$C/cmd.new" "$C/cmd"; sleep "${3:-5}"; shot "$1"; }
shot list
go overview '"nav":["Home",{"screen":"Overview"}]' 7
go finder '"nav":["Home",{"screen":"Finder"}]'
go findersearch "\"query\":\"$([ "$L" = de ] && echo zug || echo train)\""
go financial '"nav":["Home",{"screen":"Financial"}]'
go profile '"nav":["Home",{"screen":"Profile"}]'
go settings '"nav":["Settings"]'
go x1 '"back":true' 2
go categorypick '"nav":["CategoryPick"]'
go x2 '"back":true' 2
go addexpense '"nav":["ManageExpense",{"pickedCat":"food"}]'
go x3 '"back":true' 2
go editexpense '"nav":["ManageExpense",{"expenseId":"e010"}]'
rm -f "$O"/x?.png
