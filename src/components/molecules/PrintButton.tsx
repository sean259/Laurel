"use client";

import { Button } from "../atoms/Button";

export function PrintButton() {
  return (
    <Button variant="primary" onClick={() => window.print()}>
      Print poster
    </Button>
  );
}
