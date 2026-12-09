import AppRouter from "@/router";
import { ThemeLayer } from "@/components/ThemeSwitcher";

export default function App() {
  return (
    <>
      <AppRouter />
      <ThemeLayer />
    </>
  );
}
