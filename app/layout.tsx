import "./style.css";
import Header from "./Header";
export const metadata = {
  title: "Mazel | North East Trade & Culture Expo",
  description:
    "Vendor registration for the Mazel North East Trade & Culture Expo. Demonstration portal with ₹1 sandbox registration.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" data-scroll-behavior="smooth">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <div className="demo-bar">
          ASSESSMENT DEMONSTRATION{" "}
          <span>
            Sample event details · ₹1 sandbox payment · No real charge
          </span>
        </div>
        <Header />
        {children}
        <footer className="site-footer">
          <div>
            <b>MAZEL</b>
            <span>Connecting enterprise. Celebrating the North East.</span>
          </div>
          <div>
            <span>Demonstration portal · 2027</span>
            <a href="/admin">Administrator access ↗</a>
          </div>
        </footer>
      </body>
    </html>
  );
}
