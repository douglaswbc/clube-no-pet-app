"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import { input, AdminUser, requestJson } from "./shared";

export default function DeleteUserDialog({
  user,
  onCancel,
  onDeleted,
}: {
  user: AdminUser;
  onCancel: () => void;
  onDeleted: () => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const matches = email.trim().toLowerCase() === user.email.toLowerCase();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  async function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!matches || deleting) return;
    setError("");
    setDeleting(true);
    try {
      await requestJson(`/api/admin/users/${encodeURIComponent(user.id)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      await onDeleted();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Não foi possível excluir o usuário.");
      setDeleting(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="delete-user-heading"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-5 text-[#533827] shadow-xl backdrop:bg-black/45"
      onCancel={(event) => {
        event.preventDefault();
        if (!deleting) onCancel();
      }}
    >
      <h2 id="delete-user-heading" className="font-heading text-xl font-bold text-[#934620]">
        Excluir usuário
      </h2>
      <p className="mt-2 break-words text-sm">
        A exclusão remove permanentemente a conta de <strong>{user.nome}</strong>, os pets cadastrados, os lembretes e
        os links dos QR Codes.
      </p>
      <p className="mt-2 text-sm text-[#533827]/80">Se houver cobrança recorrente, gerencie-a no Mercado Pago.</p>
      <form onSubmit={remove} className="mt-4 space-y-3">
        <label htmlFor="admin-delete-confirmation" className="block break-all text-sm font-semibold">
          Digite {user.email} para confirmar.
        </label>
        <input
          id="admin-delete-confirmation"
          type="email"
          required
          autoComplete="off"
          autoFocus
          className={`${input} w-full`}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={deleting}
        />
        {error && (
          <p role="alert" className="text-sm text-[#934620]">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="club-button club-button-secondary" disabled={deleting} onClick={onCancel}>
            Cancelar
          </button>
          <button type="submit" className="club-button club-button-primary" disabled={!matches || deleting}>
            {deleting ? "Excluindo…" : "Excluir definitivamente"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
