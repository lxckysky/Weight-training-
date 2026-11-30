import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Wat-Weight • Weight & Home Training Tracker",
    short_name: "Wat-Weight",
    description:
      "บันทึกตารางซ้อมเวทและบอดี้เวทแบบ Local-First พร้อมซิงก์ Room Key ข้ามอุปกรณ์",
    start_url: "/",
    display: "standalone",
    background_color: "#F6F5F0",
    theme_color: "#F6F5F0",
    icons: [
      {
        src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 192 192'%3E%3Crect width='192' height='192' rx='44' fill='%23161615'/%3E%3Cpath d='M42 96h108M60 64v64M132 64v64M46 76v40M146 76v40' stroke='%23D94E1F' stroke-width='13' stroke-linecap='round' fill='none'/%3E%3C/svg%3E",
        sizes: "192x192",
        type: "image/svg+xml",
      },
    ],
  };
}
