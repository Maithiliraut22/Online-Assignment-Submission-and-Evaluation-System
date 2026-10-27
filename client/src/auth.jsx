import { createContext, useContext, useEffect, useState } from "react";
import api from "./api";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export const homeFor = (user) => (user?.role === "faculty" ? "/faculty" : "/student");

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("portal_token");
    if (!token) return setLoading(false);
    api
      .get("/auth/me")
      .then((r) => setUser(r.data))
      .catch(() => localStorage.removeItem("portal_token"))
      .finally(() => setLoading(false));
  }, []);

  // identifier = registered email (students) or email/ID (faculty).
  // loginType  = 'student' | 'faculty'
  const login = async (identifier, password, loginType) => {
    const { data } = await api.post("/auth/login", {
      username: identifier,
      password,
      loginType,
    });
    localStorage.setItem("portal_token", data.token);
    setUser(data.user);
    return data;
  };

  const logout = () => {
    localStorage.removeItem("portal_token");
    setUser(null);
  };

  return <AuthCtx.Provider value={{ user, loading, login, logout }}>{children}</AuthCtx.Provider>;
}
