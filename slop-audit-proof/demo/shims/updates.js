export const isEnabled = false, isEmbeddedLaunch = true, updateId = null, createdAt = new Date("2026-12-20"), channel = "production", runtimeVersion = "1.3.006", manifest = {};
export const checkForUpdateAsync = async () => ({ isAvailable: false }); export const fetchUpdateAsync = async () => ({ isNew: false }); export const reloadAsync = async () => {};
export const useUpdates = () => ({ currentlyRunning: {}, isUpdateAvailable: false, isUpdatePending: false });
