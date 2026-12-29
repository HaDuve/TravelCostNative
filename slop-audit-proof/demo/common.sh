# used by shoot.sh and record.sh: U=simulator udid, K=phone|ipad, L=en|de
H=$(cd "$(dirname "$0")" && pwd); C=$(mktemp -d); ID=com.budgetfornomads.app.demo; n=0
REGION=$([ "$L" = de ] && echo de_DE || echo en_US)
echo null > "$C/cmd"; python3 -m http.server 8099 --bind 127.0.0.1 --directory "$C" >/dev/null 2>&1 & S=$!; trap 'kill $S' EXIT
xcrun simctl bootstatus "$U" -b >/dev/null
if [ "$(xcrun simctl spawn "$U" defaults read -g AppleLocale 2>/dev/null)" != "$REGION" ]; then # the date in the iPad's status bar follows the simulator's language
  xcrun simctl spawn "$U" defaults write -g AppleLanguages -array "$L"; xcrun simctl spawn "$U" defaults write -g AppleLocale "$REGION"
  xcrun simctl shutdown "$U"; xcrun simctl boot "$U"; xcrun simctl bootstatus "$U" -b >/dev/null; sleep 5
fi
xcrun simctl status_bar "$U" override --time 21:41 --dataNetwork wifi --wifiMode active --wifiBars 3 --cellularMode active --cellularBars 4 --batteryState discharging --batteryLevel 100
xcrun simctl uninstall "$U" $ID 2>/dev/null || true
xcrun simctl install "$U" "$H"/../../TravelCostApp/ios/build/Build/Products/Release-iphonesimulator/BudgetDemo.app
xcrun simctl launch "$U" $ID -AppleLanguages "($L)" -AppleLocale $REGION
sleep 14
send() { n=$((n+1)); echo "{\"id\":$n,$1}" > "$C/cmd.new"; mv "$C/cmd.new" "$C/cmd"; }
