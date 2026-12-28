"use client";

import React from "react";

interface VerificationRejectModalProps {
  open: boolean;
  title: string;
  description: string;
  placeholder: string;
  reason: string;
  onChangeReason: (val: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}

export function VerificationRejectModal({
  open,
  title,
  description,
  placeholder,
  reason,
  onChangeReason,
  onCancel,
  onConfirm,
}: VerificationRejectModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4">
        <h3 className="text-base font-black text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500">{description}</p>
        <textarea
          rows={3}
          aria-label="Alasan penolakan"
          value={reason}
          onChange={(e) => onChangeReason(e.target.value)}
          placeholder={placeholder}
          className="w-full px-3 py-2 border rounded-xl text-xs"
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-bold rounded-xl cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 bg-red-600 text-white text-xs font-bold rounded-xl cursor-pointer"
          >
            Konfirmasi Tolak
          </button>
        </div>
      </div>
    </div>
  );
}
