#!/bin/bash
# apply.sh <TravelCostApp copy>: turn a throwaway copy of the app into the demo build
set -e
H=$(cd "$(dirname "$0")" && pwd); cd "$1"
cp -r "$H/shims" "$H/demo.js" "$H/fixtures.js" "$H/metro.config.js" .
python3 - <<'PY'
def sub(p, *pairs):
    s=open(p).read()
    for a,b in pairs:
        assert s.count(a)==1,(p,a,s.count(a)); s=s.replace(a,b)
    open(p,"w").write(s)
sub("index.js",('import "./polyfills";\n','import "./polyfills";\nimport "./demo";\n'))
sub("App.tsx",("ref={navigationRef}","ref={((globalThis as any).__nav = navigationRef)}"))
sub("store/user-context.tsx",('useState("day");','useState("month");\n  (globalThis as any).__setPeriod = setPeriodName;'))
sub("screens/FinderScreen.tsx",("  const onChangeSearch = (query) => {","  (globalThis as any).__setQuery = (q) => onChangeSearch(q);\n  const onChangeSearch = (query) => {"))
sub("store/user-context.tsx",("  const [isShowingGraph, setIsShowingGraph] = useState(true);","  const [isShowingGraph, setIsShowingGraph] = useState(true);\n  (globalThis as any).__showBars = setIsShowingGraph;"))
sub("components/ExpensesOutput/ExpensesOverview.tsx",("  const [toggleGraphEnum, setToggleGraphEnum] = useState(0);","  const [toggleGraphEnum, setToggleGraphEnum] = useState(0);\n  (globalThis as any).__setPie = setToggleGraphEnum;"))
sub("components/ExpensesOutput/ExpensesList.tsx",("  const flatListRef = useRef(null);","  const flatListRef = useRef(null);\n  (globalThis as any).__list = flatListRef;"))
sub("components/ManageExpense/ExpenseForm.tsx",("  const currencyChosenByUserRef = useRef(false);","  (globalThis as any).__input = inputChangedHandler;\n  const currencyChosenByUserRef = useRef(false);"),("  async function submitHandler() {","  (globalThis as any).__submit = () => submitHandler();\n  async function submitHandler() {"))
sub("app.config.js",('orientation: "default",','orientation: process.env.DEMO_ORIENTATION ?? "landscape",'),('supportsTablet: true,','supportsTablet: true,\n      requireFullScreen: true,'),('updates: {','updates: {\n      enabled: false,'),('com.budgetfornomads.app','com.budgetfornomads.app.demo'),('name: "Budget",','name: "BudgetDemo",'))
PY
