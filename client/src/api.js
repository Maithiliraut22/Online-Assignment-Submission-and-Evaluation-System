import axios from "axios";

const api = axios.create({ baseURL: "/api" });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("portal_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && !err.config.url.includes("/auth/login")) {
      localStorage.removeItem("portal_token");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

// Opens an assignment's PDF in a new tab. The file route needs the login token,
// so it is fetched with axios (token attached) and shown from a temporary blob URL.
export async function openPdf(taskId) {
  const tab = window.open("", "_blank"); // opened first so the popup blocker allows it
  try {
    const { data } = await api.get(`/tasks/${taskId}/file`, { responseType: "blob" });
    const url = URL.createObjectURL(new Blob([data], { type: "application/pdf" }));
    if (tab) tab.location.href = url;
    else window.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch {
    if (tab) tab.close();
    alert("Could not open the PDF. It may have been removed.");
  }
}

export const errMsg = (e) => e.response?.data?.message || e.message || "Something went wrong";

// Same rule as the server: FAC + 4 digits = faculty ID
export const FACULTY_REGEX = /^FAC\d{4}$/;
// Leave empty to use the built-in student view (/student). Set only if you run a separate student app.
export const STUDENT_PORTAL_URL = process.env.REACT_APP_STUDENT_PORTAL_URL || "";

export default api;
