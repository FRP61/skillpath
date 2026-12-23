import { useLocation } from "react-router";
import { AppRoutes } from "./router";
import { WakeScreen } from "@/features/system/WakeScreen";

export function App() {
  const { pathname } = useLocation();
  const gallery = import.meta.env.DEV && /^\/dev\/ui\/*$/i.test(pathname);
  return (
    <>
      {!gallery && <WakeScreen />}
      <AppRoutes />
    </>
  );
}
