import React from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function Page() {
  return (
    <main className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-white px-4">
      <div className="relative z-20 mx-auto flex max-w-xl flex-col items-center text-center">
        <h1 className="text-8xl leading-[1.2] tracking-tight text-neutral-900 sm:text-5xl md:text-[56px]">
          ระบบประมูลนะครับ
          <br />
          นายฐปกร คำบ่อ
        </h1>

        <p className="mt-4 max-w-md text-sm text-neutral-500 sm:text-base">
          Lorem ipsum dolor sit amet consectetur adipisicing elit. Sapiente, officiis.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/auth">
            <Button className="h-11 rounded-full bg-neutral-900 px-7 text-sm font-medium text-white hover:bg-neutral-800 hover:cursor-pointer">
              เริ่มเลย
            </Button>
          </Link>

          <Button
            variant="outline"
            className="h-11 rounded-full border-neutral-200 bg-white px-6 text-sm font-medium text-neutral-800 hover:bg-neutral-50 hover:cursor-pointer"
          >
            ดูการประมูล
          </Button>
        </div>
      </div>

      <div className="absolute bottom-6 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-1 text-neutral-400">
        <span className="text-xs animate-bounce">เลื่อนลง</span>
        <ChevronDown className="h-4 w-4 animate-bounce" />
      </div>
    </main>
  );
}   