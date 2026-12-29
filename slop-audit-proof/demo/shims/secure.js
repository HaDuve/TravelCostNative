const P = "secure:";
export const getItemAsync = async (k) => localStorage.getItem(P + k);
export const setItemAsync = async (k, v) => localStorage.setItem(P + k, v);
export const deleteItemAsync = async (k) => localStorage.removeItem(P + k);
