"use client";

//ARCHIVE
//Not used in the most recent version of the deployed web app but may be a useful component for future features


import { useEffect, useRef } from "react";

export default function HorizontalScroll() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollHorizontally = (direction: "left" | "right") => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({
        left: direction === "right" ? 100 : -100,
        behavior: "smooth",
      });
    }
  };

  const handleKeyDown = (event: any) => {
    switch (event.key) {
      case "g":
        scrollHorizontally("left");
        break;
      case "v":
        scrollHorizontally("right");
        break;
      default:
        break;
    }
  };

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keydown", handleKeyDown);
  }, []);
  return (
    <div
      ref={scrollRef}
      style={{
        overflow: "auto",
        whiteSpace: "nowrap",
        width: "100%",
        border: "1px solid #ccc",
      }}
    ></div>
  );
}
