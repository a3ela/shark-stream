import { themeBootstrapScript } from "@/lib/theme";

export default function ThemeBootstrap() {
  return <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />;
}
