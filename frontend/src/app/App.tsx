import { useLocation } from "react-router";
import { AppRoutes } from "./router";
import { WakeScreen } from "@/features/system/WakeScreen";

export function App() {
  const { pathname } = useLocation();
  return (
    <>
      {!/^\/dev\/ui\/*$/i.test(pathname) && <WakeScreen />}
      <AppRoutes />
    </>
  );
}
