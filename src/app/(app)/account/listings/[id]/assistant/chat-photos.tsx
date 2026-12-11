"use client";

import { useRef, useState } from "react";
import { getApi } from "@/lib/http/api";
import { withCsrf } from "@/lib/http/csrf";
import { UPLOAD_TIMEOUT_MS, withTimeout } from "@/lib/forms/forms";
import { uploadErrorMessage } from "@/lib/forms/upload-errors";
import { IMAGES_FORBIDDEN, MAX_IMAGES, UPLOAD_CONFLICT_MESSAGES } from "@/lib/listing/listing-messages";
import { thrownMessage } from "@/lib/http/request-errors";

const ALLOWED_TYPES = "image/jpeg,image/png,image/webp";

/**
 * Photos added without leaving the chat: the same upload as the Draft page, one file at a time. Reordering and the cover stay on the
 * Draft page. File names are never kept or logged.
 */
export function ChatPhotos({
  listingId,
  onUploaded,
  label = "Choose photos",
}: {
  listingId: string;
  onUploaded: () => Promise<void>;
  /** Names the file input; two of these can be on screen. */
  label?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const running = useRef(false);
  const [progress, setProgress] = useState("");
  const [problem, setProblem] = useState("");

  async function upload(file: File): Promise<string> {
    const api = await getApi();
    const { error, response } = await withCsrf((csrf) =>
      withTimeout((signal) => {
        const form = new FormData();
        form.append("file", file);
        return api.POST("/api/v1/listings/{listing_id}/images", {
          params: { path: { listing_id: listingId } },
          body: { file: "" },
          bodySerializer: () => form,
          headers: { "X-CSRFToken": csrf },
          signal,
        });
      }, UPLOAD_TIMEOUT_MS),
    );
    if (response.ok) return "";
    return uploadErrorMessage({
      status: response.status,
      error,
      retryAfter: response.headers.get("Retry-After"),
      suspended: false,
      forbidden: IMAGES_FORBIDDEN,
      conflicts: UPLOAD_CONFLICT_MESSAGES,
    });
  }

  async function onChoose(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []).slice(0, MAX_IMAGES);
    event.currentTarget.value = "";
    if (files.length === 0 || running.current) return;
    running.current = true;
    setProblem("");
    let added = 0;
    try {
      for (const [index, file] of files.entries()) {
        setProgress(`Uploading photo ${index + 1} of ${files.length}…`);
        const refused = await upload(file);
        if (refused) setProblem(refused);
        else added += 1;
      }
    } catch (error) {
      setProblem(thrownMessage(error));
    } finally {
      running.current = false;
      setProgress("");
    }
    if (added > 0) await onUploaded();
  }

  return (
    <div className="grid gap-2" data-testid="chat-photos">
      <input ref={input} type="file" accept={ALLOWED_TYPES} multiple className="sr-only" tabIndex={-1} aria-label={label} onChange={onChoose} />
      <p>
        <button type="button" className="primary-button m-0" aria-disabled={progress ? true : undefined} onClick={() => !running.current && input.current?.click()}>
          Add photos
        </button>
      </p>
      <p role="status" className={progress ? "text-[0.875rem] text-muted" : "sr-only"}>
        {progress}
      </p>
      {problem && (
        <p role="alert" className="text-[0.875rem] font-semibold text-error">
          {problem}
        </p>
      )}
    </div>
  );
}
