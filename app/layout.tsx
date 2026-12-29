import "./style.css";
import { Truck } from "lucide-react";
export const metadata = {
  title: "TryPure — The Spice Pantry",
  description: "Shop whole seeds and spices for your kitchen.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>
        <div className="promo">
          <Truck size={17} />
          Free delivery across India on every order
        </div>
        {children}
        <footer>© TryPure · Whole spices from India</footer>
      </body>
    </html>
  );
}
