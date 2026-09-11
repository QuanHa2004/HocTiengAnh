import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Nunito: chữ bo tròn, thân thiện, và có subset "vietnamese" nên dấu tiếng Việt
// hiển thị đúng thay vì rơi về font dự phòng. Tự host qua @fontsource, không gọi
// Google Fonts lúc chạy.
import "@fontsource/nunito/400.css";
import "@fontsource/nunito/600.css";
import "@fontsource/nunito/700.css";
import "@fontsource/nunito/800.css";
import "./index.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
