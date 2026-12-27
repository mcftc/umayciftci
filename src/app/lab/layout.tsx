import "../globals.css";
import { fonts } from "../fonts";
export default function L({ children }: { children: React.ReactNode }) {
  return <html lang="tr" className={fonts}><body>{children}</body></html>;
}
