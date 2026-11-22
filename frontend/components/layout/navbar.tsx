import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Target } from "lucide-react";

export default function Navbar() {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 flex w-full justify-center px-4 pt-4 pointer-events-none">
      <nav className="pointer-events-auto flex h-17 w-full max-w-[943px] items-center justify-between rounded-full backdrop-blur-xl  px-5 ">
        <Link href="/" className="text-xl font-bold tracking-tig">
          โลโก้ดิวะไอ้ส้าสสสสส
        </Link>

        <div className="flex items-center gap-2 ">
          <Link href="/auth">
            <Button
              variant="default"
              className="flex h-12 items-center  rounded-full px-5 font-medium text-white hover:cursor-pointer"
            >
              <span className="text-[15px] font-medium">เริ่มเลย</span>
            </Button>
          </Link>
        </div>
      </nav>
    </header>
  );
}