import { createContext, useContext } from "react";

const AuthContext = createContext({
  user: null,
  loading: true,
  login: async () => {},
  register: async () => {},
  logout: () => {},
});

function useAuthContext() {
  return useContext(AuthContext);
}

export { AuthContext, useAuthContext };
