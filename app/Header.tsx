"use client";
import { ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";
export default function Header() {
  const [count, set] = useState(0);
  useEffect(() => {
    set(Number(localStorage.getItem("count")) || 0);
  }, []);
  return (
    <header>
      <a href="/">
        <img alt="TryPure home" src="/logo-360.webp" width="145" />
      </a>
      <nav>
        <a href="/">Home</a>
        <a href="/#shop">Shop spices</a>
        <a href="/#story">Our story</a>
      </nav>
      <a className="bag" href="/cart">
        <ShoppingBag size={19} />
        Cart <b>{count}</b>
      </a>
    </header>
  );
}
