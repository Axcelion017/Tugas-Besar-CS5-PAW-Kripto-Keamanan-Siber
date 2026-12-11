"use client";

import { useActionState } from "react";
import { hapusItem, type ItemActionState } from "./actions";

const initialState: ItemActionState = {};

export function FormHapusItem({ id }: { id: string }) {
  const [state, formAction, pending] = useActionState(hapusItem, initialState);

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <form action={formAction}>
        <input type="hidden" name="id" value={id} />
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          {pending ? "Menghapus..." : "Hapus"}
        </button>
      </form>
      {state.error && (
        <p role="alert" className="text-[11px] font-medium text-red-600">
          {state.error}
        </p>
      )}
    </div>
  );
}
