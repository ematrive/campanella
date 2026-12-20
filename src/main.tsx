import React, { type ErrorInfo, type ReactNode } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import "./lib/theme";
import { useUiLang } from "./i18n";

declare global {
  interface Window {
    /** Set once the interface is on screen (index.html says so if it never happens). */
    __campanellaStarted?: boolean;
    __campanellaFailed?: (what: string) => void;
  }
}

/** An error while drawing the interface: said in words (index.html's box), not an empty window. */
class Guard extends React.Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    window.__campanellaFailed?.(`${error.stack || error.message}\n${info.componentStack ?? ""}`);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** A change of language mounts the app again: every label is read once more. */
function Root() {
  const lang = useUiLang();
  return <App key={lang} />;
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <Guard>
      <Root />
    </Guard>
  </React.StrictMode>,
);
