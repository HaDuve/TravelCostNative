import React from "react";
import {
  useContext,
  useEffect,
  useState,
  useLayoutEffect,
  useRef,
} from "react";
import { View, Keyboard, Platform, AppState } from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaFrame,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import Purchases from "react-native-purchases";

import { StatusBar } from "expo-status-bar";
import {
  NavigationContainer,
  useIsFocused,
  useNavigation,
  useNavigationContainerRef,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import {
  createBottomTabNavigator,
} from "@react-navigation/bottom-tabs";
import * as SplashScreen from "expo-splash-screen";

import { NetworkProvider } from "react-native-offline";
import { Ionicons } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import SignupScreen from "./screens/SignupScreen";
import { Colors } from "./constants/theme";
import LoginScreen from "./screens/LoginScreen";

import ManageExpense from "./screens/ManageExpense";
import AuthContextProvider, { AuthContext } from "./store/auth-context";
import ExpensesContextProvider, {
  ExpensesContext,
} from "./store/expenses-context";
import ProfileScreen from "./screens/ProfileScreen";
import UserContextProvider, { UserContext } from "./store/user-context";
import {
  fetchUser,
  touchMyTraveler,
  dataResponseTime,
  updateUser,
  fetchTrip,
  getAllExpenses,
  getTravellers,
} from "./util/http";
import TripContextProvider, {
  TripContext,
  TripData,
} from "./store/trip-context";
import TripForm from "./components/ManageTrip/TripForm";
import JoinTrip from "./screens/JoinTrip";
import ShareTripButton from "./components/ProfileOutput/ShareTrip";
import OverviewScreen from "./screens/OverviewScreen";
import CategoryPickScreen from "./screens/CategoryPickScreen";
import CategoryEditorScreen from "./screens/CategoryEditorScreen";
import SplitSummaryScreen from "./screens/SplitSummaryScreen";
import SettingsScreen from "./screens/SettingsScreen";
import AboutMeScreen from "./screens/AboutMeScreen";
import {
  asyncStoreGetObject,
  asyncStoreSafeClear,
} from "./store/async-storage";
import LoadingOverlay from "./components/UI/LoadingOverlay";
import FilteredExpenses from "./screens/FilteredExpenses";
import { sendOfflineQueue } from "./util/offline-queue";

import { i18n } from "./i18n/i18n";

import ManageCategoryScreen from "./screens/ManageCategoryScreen";
import ToastComponent from "./components/UI/ToastComponent";
import {
  DEBUG_RESET_STORAGE,
  DEBUG_POLLING_INTERVAL,
} from "./confAppConstants";
import SplashScreenOverlay from "./components/UI/SplashScreenOverlay";
import CriticalUpdateHost from "./components/UI/CriticalUpdateHost";
import Toast from "react-native-toast-message";
import { useInterval } from "./components/Hooks/useInterval";
import {
  canAttemptOnlineSetup,
  initialOnlineSetupBackoff,
  recordOnlineSetupFailure,
} from "./util/online-setup-backoff";
import { isForeground } from "./util/appState";
import { getFocusedRouteName } from "./util/focused-route-name";
import { loadKeys, Keys } from "./components/Premium/PremiumConstants";
import PaywallScreen from "./components/Premium/PayWall";
import { SettingsProvider } from "./store/settings-context";
import { CriticalOtaProvider } from "./store/critical-ota-context";
import { UserData } from "./store/user-context";
import FilteredPieCharts from "./screens/FilteredPieCharts";
import {
  handleFirstStart,
  shouldPromptForRating,
} from "./components/Rating/firstStartUtil";
import RatingModal from "./screens/RatingModal";
import NetworkContextProvider from "./store/network-context";
import { secureStoreGetItem, secureStoreSetItem } from "./store/secure-storage";
import { isConnectionFastEnough } from "./util/connectionSpeed";
import FinderScreen from "./screens/FinderScreen";
import CustomerScreen from "./screens/CustomerScreen";
import GPTDealScreen from "./screens/ChatGPTDealScreen";
import { MemoizedRecentExpenses } from "./screens/RecentExpenses";
import TripSummaryScreen from "./screens/TripSummaryScreen";
import { versionCheck } from "./util/version";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import ChangelogScreen from "./screens/ChangelogScreen";
import LayoutHarnessScreen from "./screens/LayoutHarnessScreen";
import { ExpenseData } from "./util/expense";

import safeLogError from "./util/error";
import OrientationContextProvider from "./store/orientation-context";
import LayoutContextProvider, { useLayoutProfile } from "./store/layout-context";
import BottomInset from "./components/layout/BottomInset";
import AppTabBar from "./components/layout/AppTabBar";
import DesktopSidebar from "./components/layout/DesktopSidebar";
import {
  initializeVexo,
  identifyUser,
  VexoUserContext,
} from "./util/vexo-tracking";
import { VexoEvents } from "./util/vexo-constants";
import {
  activateTrip,
  activateTripFromLastKnown,
  canStartFromSavedTrip,
} from "./util/activate-trip";
import { getActiveTripId } from "./util/active-trip-id";
import { getMMKVObject, MMKV_KEYS, setMMKVObject } from "./store/mmkv";
import { Traveller } from "./util/traveler";
// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync();

const Stack = createNativeStackNavigator();
const AuthStack = createNativeStackNavigator();
const BottomTabs = createBottomTabNavigator();


/** Tear down tab content when blurred (RN7 replacement for removed unmountOnBlur). */
function UnmountOnBlur({ children }: { children: React.ReactNode }) {
  const isFocused = useIsFocused();
  if (!isFocused) {
    return null;
  }
  return <>{children}</>;
}

const prefix = Linking.createURL("/");

// SafeAreaWrapper component that handles safe area insets properly
function SafeAreaWrapper({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        flex: 1,
        paddingTop: insets.top,
        // No paddingBottom here: BottomInset paints that area in the color of what is above it
        paddingLeft: insets.left,
        paddingRight: insets.right,
        backgroundColor: Colors.canvas,
      }}
    >
      {children}
    </View>
  );
}
/**
 * A sheet has a safe area of its own: on an iPhone it starts below the status
 * bar, so the screen's top inset would leave an empty strip above its header.
 * The provider measures the sheet itself. Until it has, iOS gets the answer
 * that fits a sheet.
 */
function SheetSafeArea({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const frame = useSafeAreaFrame();
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame,
        insets: Platform.OS === "ios" ? { ...insets, top: 0 } : insets,
      }}
    >
      {children}
    </SafeAreaProvider>
  );
}

const sheetLayout = ({ children }: { children: React.ReactNode }) => (
  <SheetSafeArea>{children}</SheetSafeArea>
);

function NotAuthenticatedStack() {
  return (
    <AuthStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: Colors.brand2 },
        headerTintColor: Colors.ink,
        contentStyle: { backgroundColor: Colors.canvas },
      }}
    >
      <AuthStack.Screen
        name="Login"
        component={LoginScreen}
        options={{ headerShown: false }}
      />
      <AuthStack.Screen
        name="Signup"
        component={SignupScreen}
        options={{ headerShown: false }}
      />
    </AuthStack.Navigator>
  );
}

function AuthenticatedStack() {
  const navigation = useNavigation();
  return (
    <ExpensesContextProvider>
      <>
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: Colors.brand2 },
            headerTintColor: Colors.canvas,
          }}
        >
          <Stack.Screen
            name="Home"
            component={Home}
            options={{ headerShown: false }}
          />
          <Stack.Group screenLayout={sheetLayout}>
            <Stack.Screen
              name="ManageExpense"
              component={ManageExpense}
              options={{
                headerShown: false,
                presentation: "modal",
                headerBackButtonMenuEnabled: false,
              }}
            />
            <Stack.Screen
              name="CategoryPick"
              component={CategoryPickScreen}
              options={{
                headerShown: false,
                presentation: "modal",
              }}
            />
            <Stack.Screen
              name="ManageCategory"
              component={ManageCategoryScreen}
              options={{
                headerShown: false,
                presentation: "modal",
              }}
            />
            <Stack.Screen
              name="CategoryEditor"
              component={CategoryEditorScreen}
              options={{
                headerShown: false,
                presentation: "modal",
              }}
            />
            <Stack.Screen
              name="ManageTrip"
              component={TripForm}
              options={{
                headerShown: false,
                presentation: "modal",
              }}
            />
            <Stack.Screen
              name="Join"
              component={JoinTrip}
              options={{
                headerShown: false,
                presentation: "modal",
              }}
            />
            <Stack.Screen
              name="Paywall"
              component={PaywallScreen}
              options={{
                headerShown: false,
                presentation: "modal",
              }}
            />
            <Stack.Screen
              name="Share"
              component={ShareTripButton}
              options={{
                headerShown: false,
                presentation: "modal",
              }}
            />
            <Stack.Screen
              name="SplitSummary"
              component={SplitSummaryScreen}
              options={{
                headerShown: false,
                presentation: "modal",
              }}
            />
            <Stack.Screen
              name="TripSummary"
              component={TripSummaryScreen}
              options={{
                headerShown: false,
                presentation: "modal",
              }}
            />
            <Stack.Screen
              name="FilteredExpenses"
              component={FilteredExpenses}
              options={{
                headerShown: false,
                presentation: "modal",
              }}
            />
            <Stack.Screen
              name="FilteredPieCharts"
              component={FilteredPieCharts}
              options={{
                headerShown: false,
                presentation: "modal",
              }}
            />
            <Stack.Screen
              name="Finder"
              component={FinderScreen}
              options={{
                headerShown: false,
                presentation: "modal",
              }}
            />
            <Stack.Screen
              name="Customer"
              component={CustomerScreen}
              options={{
                headerShown: false,
                presentation: "modal",
              }}
            />
            <Stack.Screen
              name="GPTDeal"
              component={GPTDealScreen}
              options={{
                headerShown: false,
                presentation: "modal",
              }}
            />
            <Stack.Screen
              name="Settings"
              component={SettingsScreen}
              options={{
                headerShown: false,
                presentation: "modal",
              }}
            />
            <Stack.Screen
              name="AboutMe"
              component={AboutMeScreen}
              options={{
                headerShown: false,
                presentation: "modal",
              }}
            />
            {__DEV__ ? (
              <Stack.Screen
                name="LayoutHarness"
                component={LayoutHarnessScreen}
                options={{
                  headerShown: true,
                  title: "Layout harness",
                  presentation: "modal",
                }}
              />
            ) : null}

            <Stack.Screen
              name="Changelog"
              component={ChangelogScreen}
              options={{
                headerShown: false,
                presentation: "modal",
              }}
            />
          </Stack.Group>
        </Stack.Navigator>
      </>
    </ExpensesContextProvider>
  );
}

function Navigation() {
  const authCtx = useContext(AuthContext);
  const navigationRef = useNavigationContainerRef();
  const [focusedRouteName, setFocusedRouteName] = useState<
    string | undefined
  >();
  const linking = {
    // If you are using universal links, you need to add your domain to the prefixes as well:
    // prefixes: [Linking.createURL('/'), 'https://app.example.com'],
    prefixes: [prefix],
    config: {
      screens: {
        Join: {
          path: "join/:id",
          parse: {
            id: (id: string) => {
              return `${id}`;
            },
          },
        },
        Home: {
          screens: {
            RecentExpenses: "recent",
          },
        },
      },
    },
  };

  const syncFocusedRoute = (
    state: Parameters<typeof getFocusedRouteName>[0],
  ) => {
    setFocusedRouteName(getFocusedRouteName(state));
  };

  return (
    <NavigationContainer
      ref={navigationRef}
      linking={linking}
      onReady={() => {
        syncFocusedRoute(navigationRef.getRootState());
      }}
      onStateChange={(state) => {
        syncFocusedRoute(state);
      }}
      fallback={
        <View
          style={{
            flex: 1,
            backgroundColor: Colors.canvas,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <LoadingOverlay></LoadingOverlay>
        </View>
      }
    >
      {!authCtx.isAuthenticated && <NotAuthenticatedStack />}
      {authCtx.isAuthenticated && <AuthenticatedStack />}
      <CriticalUpdateHost focusedRouteName={focusedRouteName} />
    </NavigationContainer>
  );
}

function Home() {
  const { isShowingGraph, hasNewChanges } = useContext(UserContext);

  const FirstScreen = "RecentExpenses";
  const expCtx = useContext(ExpensesContext);
  const expenses = expCtx.expenses;
  const hasExp = expenses?.length > 0;
  const hasExpensesWithSplit = expenses?.some(
    (exp: ExpenseData) => exp.splitList?.length > 0,
  );
  const validSplitSummary = hasExp && hasExpensesWithSplit;

  const { isDesktop } = useLayoutProfile();

  return (
    <BottomTabs.Navigator
      initialRouteName={FirstScreen}
      backBehavior={"history"}
      detachInactiveScreens={true}
      // BottomInset paints the bottom safe area — don't pad tab bar again.
      safeAreaInsets={{ bottom: 0 }}
      tabBar={(props) =>
        isDesktop ? <DesktopSidebar {...props} /> : <AppTabBar {...props} />
      }
      screenOptions={{
        tabBarPosition: isDesktop ? "left" : "bottom",
        headerShown: false,
        lazy: true,
        sceneStyle: { backgroundColor: Colors.canvas },
      }}
    >
      <BottomTabs.Screen
        name="RecentExpenses"
        component={MemoizedRecentExpenses}
        options={{
          tabBarLabel: i18n.t("expensesTab"),
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              name={focused ? "wallet" : "wallet-outline"}
              size={size}
              color={color}
            />
          ),
        }}
      />

      <BottomTabs.Screen
        name="Overview"
        component={OverviewScreen}
        layout={({ children }) => <UnmountOnBlur>{children}</UnmountOnBlur>}
        options={{
          title: i18n.t("overviewTab"),
          tabBarLabel: i18n.t("overviewTab"),
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              name={
                isShowingGraph
                  ? focused
                    ? "bar-chart"
                    : "bar-chart-outline"
                  : focused
                    ? "pie-chart"
                    : "pie-chart-outline"
              }
              size={size}
              color={color}
            />
          ),
        }}
      />
      {hasExp && (
        <BottomTabs.Screen
          name="Finder"
          component={FinderScreen}
          options={{
            title: i18n.t("settingsTab"),
            tabBarLabel: i18n.t("finderTab"),
            tabBarIcon: ({ color, focused, size }) => (
              <Ionicons
                name={focused ? "search" : "search-outline"}
                size={size}
                color={color}
              />
            ),
          }}
        />
      )}
      {validSplitSummary && (
        <BottomTabs.Screen
          name="Financial"
          component={SplitSummaryScreen}
          layout={({ children }) => <UnmountOnBlur>{children}</UnmountOnBlur>}
          options={{
            title: i18n.t("settingsTab"),
            tabBarLabel: i18n.t("balancesTab"),
            tabBarIcon: ({ color, focused, size }) => (
              <Ionicons
                name={focused ? "cash" : "cash-outline"}
                size={size}
                color={color}
              />
            ),
          }}
        />
      )}
      <BottomTabs.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          title: i18n.t("profileTab"),
          tabBarLabel: i18n.t("budgetsTab"),
          tabBarIcon: ({ color, focused, size }) => (
            <View>
              <Ionicons
                name={focused ? "globe" : "globe-outline"}
                size={size}
                color={color}
              />
              {hasNewChanges && (
                <View
                  testID="tab-profile-badge"
                  style={{
                    position: "absolute",
                    top: -1,
                    right: -3,
                    width: 9,
                    height: 9,
                    borderRadius: 5,
                    borderWidth: 1.5,
                    borderColor: Colors.surface,
                    backgroundColor: Colors.negative,
                  }}
                />
              )}
            </View>
          ),
        }}
      />
    </BottomTabs.Navigator>
  );
}

function Root() {
  // NOTE: batchedBridge debugging global (keep this code in case batchedBridge bugs)
  // if (global.__fbBatchedBridge) {
  //   const origMessageQueue = global.__fbBatchedBridge;
  //   const modules = origMessageQueue._remoteModuleTable;
  //   const methods = origMessageQueue._remoteMethodTable;
  //   global.findModuleByModuleAndMethodIds = (moduleId, methodId) => {
  //   };
  // }

  const [appIsReady, setAppIsReady] = useState(false);
  const [isReviewModalVisible, setIsReviewModalVisible] = useState(false);
  const [onlineSetupDone, setOnlineSetupDone] = useState(false);
  const onlineSetupBackoff = useRef(initialOnlineSetupBackoff());
  // Set before the first await so a slow tick can't start a second full setup.
  const onlineSetupInFlight = useRef(false);

  const authCtx = useContext(AuthContext);
  const userCtx = useContext(UserContext);
  const tripCtx = useContext(TripContext);
  const expensesCtx = useContext(ExpensesContext);

  // check regularly
  useInterval(
    () => {
      if (isForeground() && authCtx.isAuthenticated) {
        const asyncQueue = async () => {
          await sendOfflineQueue(
            userCtx.isSendingOfflineQueueMutex,
            userCtx.setIsSendingOfflineQueueMutex,
            { updateExpenseId: expensesCtx.updateExpenseId },
          );
        };
        asyncQueue();

        const delayedOnlineSetup = async () => {
          if (
            !onlineSetupDone &&
            !onlineSetupInFlight.current &&
            canAttemptOnlineSetup(onlineSetupBackoff.current, Date.now())
          ) {
            onlineSetupInFlight.current = true;
            try {
              const { isFastEnough } = await isConnectionFastEnough();
              if (isFastEnough) {
                const storedUid = await secureStoreGetItem("uid");
                if (!storedUid) return;
                const checkUser = await fetchUser(storedUid);
                if (!checkUser) return;
                const locale = checkUser.locale;
                if (!locale) {
                  checkUser.locale = i18n.locale;
                  await updateUser(storedUid, checkUser);
                }
                // Authoritative Active trip id is secure storage (not server guesswork).
                const tripid = await getActiveTripId();
                if (!tripid) return;
                try {
                  setOnlineSetupDone(true);
                  await activateTrip(tripid, activateTripDeps(storedUid));
                  await onlineSetup(checkUser, tripid, storedUid);
                } catch (error) {
                  safeLogError(error, "App.tsx delayedOnlineSetup");
                  onlineSetupBackoff.current = recordOnlineSetupFailure(
                    onlineSetupBackoff.current,
                    Date.now(),
                  );
                  setOnlineSetupDone(false);
                }
              }
            } finally {
              onlineSetupInFlight.current = false;
            }
          }
        };

        delayedOnlineSetup();
      }
    },
    DEBUG_POLLING_INTERVAL * 1.7,
    false,
  );

  const showModalIfNeeded = async () => {
    if (await shouldPromptForRating()) {
      setIsReviewModalVisible(true);
    }
  };

  function activateTripDeps(uid: string) {
    return {
      uid,
      previousTripSnapshot: tripCtx.getcurrentTrip(),
      previousExpensesSnapshot: expensesCtx.expenses,
      fetchTrip,
      getTravellers,
      getAllExpenses,
      updateUser,
      secureStoreGetItem,
      secureStoreSetItem,
      setCurrentTrip: tripCtx.setCurrentTrip,
      saveTripDataInStorage: tripCtx.saveTripDataInStorage,
      saveTravellersInStorage: tripCtx.saveTravellersInStorage,
      setExpenses: expensesCtx.setExpenses,
      setExpensesCache: (nextExpenses: ExpenseData[]) =>
        setMMKVObject(MMKV_KEYS.EXPENSES, nextExpenses),
      setFreshlyCreatedTo: userCtx.setFreshlyCreatedTo,
    };
  }

  async function onlineSetup(
    checkUser: UserData,
    storedTripId: string,
    storedUid: string,
  ) {
    if (!storedTripId || storedTripId.length < 2) {
      return;
    }
    try {
      await loadKeys();
      await userCtx.addUserName(checkUser);
      await userCtx.loadCatListFromAsyncInCtx(storedTripId);
      await touchMyTraveler(storedTripId, storedUid);
    } catch (error) {
      await tripCtx.loadTripDataFromStorage();
    }
  }

  async function setupOfflineMount(
    isOfflineMode: boolean,
    storedToken: string,
    storedUid: string,
    storedTripId: string,
  ) {
    if (!isOfflineMode) {
      return null;
    }
    try {
      await userCtx.loadUserNameFromStorage();
      const lastKnownTrip = getMMKVObject(
        MMKV_KEYS.CURRENT_TRIP,
      ) as TripData | null;
      if (!lastKnownTrip) {
        // No cached trip payload — fall back to storage loaders rather than
        // hydrating an empty shell through the activate seam.
        await tripCtx.loadTripDataFromStorage();
        await tripCtx.loadTravellersFromStorage();
        await expensesCtx.loadExpensesFromStorage(true);
      } else {
        const lastKnownRoster =
          ((await asyncStoreGetObject("currentTravellers")) as Traveller[]) ??
          [];
        const lastKnownExpenses =
          (getMMKVObject(MMKV_KEYS.EXPENSES) as ExpenseData[]) ?? [];
        await activateTripFromLastKnown(
          storedTripId,
          {
            tripData: {
              ...lastKnownTrip,
              tripid: lastKnownTrip.tripid ?? storedTripId,
            },
            roster: lastKnownRoster,
            expenses: lastKnownExpenses,
          },
          // Omit server mirror — offline must not call updateUser.
          (({ updateUser: _skip, ...rest }) => rest)(
            activateTripDeps(storedUid),
          ),
        );
      }
      await userCtx.loadCatListFromAsyncInCtx("async");
      await authCtx.authenticate(storedToken);
    } catch (error) {}
  }

  useEffect(() => {
    async function onRootMount() {
      await handleFirstStart();
      if (DEBUG_RESET_STORAGE) await asyncStoreSafeClear();
      // offline check and set context
      const { isFastEnough } = await isConnectionFastEnough();
      const online = isFastEnough;
      if (isFastEnough) await versionCheck();
      // fetch token and trip
      const storedToken = await secureStoreGetItem("token");
      const storedUid = await secureStoreGetItem("uid");
      const storedTripId = await getActiveTripId();
      const freshlyCreated = await asyncStoreGetObject("freshlyCreated");

      let REVCAT_G, REVCAT_A, VEXO;
      try {
        // Add timeout to prevent hanging
        const keysPromise = loadKeys();
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(
            () => reject(new Error("loadKeys timeout after 5 seconds")),
            5000,
          ),
        );

        const keys = (await Promise.race([
          keysPromise,
          timeoutPromise,
        ])) as Keys;
        REVCAT_G = keys.REVCAT_G;
        REVCAT_A = keys.REVCAT_A;
        VEXO = keys.VEXO;
      } catch (error) {
        // Set default values or handle the error
        REVCAT_G = "";
        REVCAT_A = "";
        VEXO = "";
      }

      if (storedToken && storedUid && storedTripId) {
        // setup purchases
        if (Platform.OS === "android") {
          // Purchases
          Purchases.configure({
            apiKey: REVCAT_G,
            appUserID: storedUid,
          });
        } else if (Platform.OS === "ios" || Platform.OS === "macos") {
          // Purchases
          Purchases.configure({
            apiKey: REVCAT_A,
            appUserID: storedUid,
          });
        }
        Purchases.setLogLevel(Purchases.LOG_LEVEL.ERROR);
        await Purchases.collectDeviceIdentifiers();

        // Initialize Vexo for error and session tracking
        try {
          const vexoInitialized = await initializeVexo(VEXO);
          if (vexoInitialized) {
            await identifyUser(storedUid);
          }
        } catch (vexoError) {
          safeLogError(vexoError, "App.tsx", 692);
        }

        // check if user is online
        if (!online) {
          await setupOfflineMount(true, storedToken, storedUid, storedTripId);
          setAppIsReady(true);
          return;
        }

        if (freshlyCreated) {
          // Leftover gate flag with an Active trip: clear and ignore for routing
          await userCtx.setFreshlyCreatedTo(false);
        }
        // check if user was deleted
        const checkUser = await fetchUser(storedUid);
        if (!checkUser.userName) {
          Toast.show({
            type: "error",
            text1: i18n.t("toastAccountError1"),
            text2: i18n.t("toastAccountError1"),
            visibilityTime: 5000,
          });
          await asyncStoreSafeClear();
          setAppIsReady(true);
          return;
        }
        if (checkUser.userName && !checkUser.currentTrip) {
          // No Active trip on server: login/signup paths create an implicit default.
          // Do not re-enable Profile-first gate from boot.
          await userCtx.setFreshlyCreatedTo(false);
        }
        try {
          await activateTrip(storedTripId, activateTripDeps(storedUid));
          setOnlineSetupDone(true);
        } catch (error) {
          safeLogError(error);
          const savedTrip = getMMKVObject(
            MMKV_KEYS.CURRENT_TRIP,
          ) as TripData | null;
          if (canStartFromSavedTrip(error, savedTrip, storedTripId)) {
            // delayedOnlineSetup keeps retrying the download
            await setupOfflineMount(true, storedToken, storedUid, storedTripId);
            setAppIsReady(true);
            return;
          }
          Toast.show({
            type: "error",
            text1: i18n.t("toastLoginError1"),
            text2: i18n.t("toastLoginError2"),
            visibilityTime: 5000,
          });
          await asyncStoreSafeClear();
          authCtx.logout(tripCtx.tripid);
          setAppIsReady(true);
          return;
        }
        // setup context
        await authCtx.setUserID(storedUid);
        await onlineSetup(checkUser, storedTripId, storedUid);
        await authCtx.authenticate(storedToken);
        setAppIsReady(true);
      } else {
        tripCtx.setIsLoading(false);
        await asyncStoreSafeClear();
        authCtx.logout();
        setAppIsReady(true);
      }
      setAppIsReady(true);
    }
    const test_onRootMount = dataResponseTime(onRootMount);

    try {
      test_onRootMount();
    } catch (error) {
      safeLogError(error);
      setAppIsReady(true);
    }

    // Safety timeout - ensure app is ready after 10 seconds regardless
    setTimeout(() => {
      if (!appIsReady) {
        setAppIsReady(true);
      }
    }, 10000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // only ask for review if the app goes from background to active
    const handler = AppState.addEventListener("change", (nextAppState) => {
      if (nextAppState === "active") {
        showModalIfNeeded();
      }
    });
    return () => {
      handler.remove();
    };
  }, []);

  // Track appIsReady state changes
  useEffect(() => {}, [appIsReady]);

  useLayoutEffect(() => {
    async function hideSplashScreen() {
      await SplashScreen.hideAsync();
    }
    hideSplashScreen();
  }, [appIsReady]);

  if (!appIsReady) {
    return <SplashScreenOverlay></SplashScreenOverlay>;
  }

  return (
    <>
      <RatingModal
        setIsModalVisible={setIsReviewModalVisible}
        isModalVisible={isReviewModalVisible}
      />
      <Navigation />
    </>
  );
}

function handleUnhandledTouches() {
  Keyboard.dismiss();
  Toast.hide();
  return false;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <View
        style={{
          flex: 1,
        }}
        onStartShouldSetResponder={handleUnhandledTouches}
      >
        <SafeAreaWrapper>
          <StatusBar style="auto" />
          <AuthContextProvider>
            <NetworkContextProvider>
              <ExpensesContextProvider>
                <TripContextProvider>
                  <UserContextProvider>
                    <SettingsProvider>
                      <NetworkProvider>
                        <LayoutContextProvider>
                          <OrientationContextProvider>
                            <CriticalOtaProvider>
                              <GestureHandlerRootView style={{ flex: 1 }}>
                                <Root />

                                <ToastComponent />
                              </GestureHandlerRootView>
                              <BottomInset />
                            </CriticalOtaProvider>
                          </OrientationContextProvider>
                        </LayoutContextProvider>
                      </NetworkProvider>
                    </SettingsProvider>
                  </UserContextProvider>
                </TripContextProvider>
              </ExpensesContextProvider>
            </NetworkContextProvider>
          </AuthContextProvider>
        </SafeAreaWrapper>
      </View>
    </SafeAreaProvider>
  );
}
