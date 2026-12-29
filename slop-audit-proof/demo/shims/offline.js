export const NetworkProvider = ({ children }) => children;
export const NetworkConsumer = ({ children }) => children({ isConnected: true });
export const useIsConnected = () => true;
