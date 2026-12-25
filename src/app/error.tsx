"use client";

import { useState } from "react";
import { resetStore } from "@/lib/storage";

export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="page">
      <div className="page-head">
        <h1>This screen could not be shown</h1>
        <p className="lede">
          Something went wrong while working it out. Try again. If it keeps happening, the saved
          answers in this browser may be the cause.
        </p>
      </div>
      <div className="actions">
        <button type="button" className="btn btn-primary" onClick={() => retry()}>
          Try again
        </button>
        {confirm ? (
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              resetStore();
              retry();
            }}
          >
            Yes, delete my saved answers
          </button>
        ) : (
          <button type="button" className="btn btn-quiet" onClick={() => setConfirm(true)}>
            Clear saved answers
          </button>
        )}
      </div>
    </div>
  );
}
