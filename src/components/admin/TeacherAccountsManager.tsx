"use client";

import { useActionState, useState } from "react";
import {
  createTeacherAccountAction,
  resetTeacherPasswordAction,
  toggleTeacherAccountStatusAction,
  type AccountManagementActionState,
} from "@/app/admin/cuentas/actions";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { TeacherAccountSummary } from "@/lib/auth/account-service";

type TeacherAccountsManagerProps = {
  accounts: TeacherAccountSummary[];
};

const emptyState: AccountManagementActionState = {};

export function TeacherAccountsManager({
  accounts,
}: TeacherAccountsManagerProps) {
  const [createState, createFormAction, isCreating] = useActionState(
    createTeacherAccountAction,
    emptyState,
  );
  const [toggleState, toggleFormAction, isToggling] = useActionState(
    toggleTeacherAccountStatusAction,
    emptyState,
  );
  const [resetState, resetFormAction, isResetting] = useActionState(
    resetTeacherPasswordAction,
    emptyState,
  );

  const [resettingUserId, setResettingUserId] = useState<string | null>(null);

  const feedbackBanner =
    createState?.error ||
    toggleState?.error ||
    resetState?.error ? (
      <div
        role="alert"
        className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
      >
        {createState?.error ?? toggleState?.error ?? resetState?.error}
      </div>
    ) : createState?.message ||
      toggleState?.message ||
      resetState?.message ? (
      <div
        role="status"
        className="rounded-md border border-green-200 bg-green-50 px-3.5 py-2.5 text-sm text-green-800"
      >
        {createState?.message ?? toggleState?.message ?? resetState?.message}
      </div>
    ) : null;

  return (
    <div className="space-y-6">
      {feedbackBanner}

      <Card
        title="Alta de nueva cuenta docente"
        description="Registra una cuenta de acceso y su perfil docente 1:1 en el catálogo académico."
      >
        <form
          action={createFormAction}
          className="grid gap-4 lg:grid-cols-[1.3fr_1.3fr_1fr_auto] lg:items-end"
        >
          <div>
            <label
              htmlFor="create-fullName"
              className="block text-xs font-medium uppercase tracking-wide text-slate-700"
            >
              Nombre completo del docente
            </label>
            <input
              id="create-fullName"
              name="fullName"
              type="text"
              required
              minLength={3}
              maxLength={120}
              placeholder="Ej. Docente Ficticio 05"
              className="mt-1.5 block h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="create-email"
              className="block text-xs font-medium uppercase tracking-wide text-slate-700"
            >
              Correo institucional
            </label>
            <input
              id="create-email"
              name="email"
              type="email"
              required
              placeholder="docente05@demo.edugrade.local"
              className="mt-1.5 block h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="create-password"
              className="block text-xs font-medium uppercase tracking-wide text-slate-700"
            >
              Contraseña inicial
            </label>
            <input
              id="create-password"
              name="password"
              type="password"
              required
              minLength={8}
              maxLength={128}
              placeholder="Mínimo 8 caracteres"
              className="mt-1.5 block h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <Button type="submit" disabled={isCreating}>
              {isCreating ? "Registrando..." : "Crear cuenta docente"}
            </Button>
          </div>
        </form>
      </Card>

      <Card
        title="Directorio de cuentas docentes"
        description="En caso de rotación o baja docente, desactive la cuenta para revocar el acceso sin eliminar asignaciones ni calificaciones históricas."
        actions={
          <Badge tone="slate">Sin eliminación irreversible</Badge>
        }
      >
        {accounts.length === 0 ? (
          <p className="text-sm text-slate-600">
            No existen cuentas docentes registradas en la base de datos.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                  <th className="px-3 py-3">Docente</th>
                  <th className="px-3 py-3">Correo electrónico</th>
                  <th className="px-3 py-3">Estado de acceso</th>
                  <th className="px-3 py-3">Credencial</th>
                  <th className="px-3 py-3">Historial conservado</th>
                  <th className="px-3 py-3">Acciones administrativas</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((item) => {
                  const isResetOpen = resettingUserId === item.userId;

                  return (
                    <tr
                      key={item.userId}
                      className="border-b border-slate-100 align-top"
                    >
                      <td className="px-3 py-3">
                        <p className="font-medium text-slate-900">
                          {item.fullName}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-slate-500">
                          {item.teacherId || "Sin perfil"}
                        </p>
                      </td>

                      <td className="px-3 py-3 text-slate-700">{item.email}</td>

                      <td className="px-3 py-3">
                        <Badge tone={item.isActive ? "green" : "slate"}>
                          {item.accessStatusLabel}
                        </Badge>
                      </td>

                      <td className="px-3 py-3">
                        <Badge tone={item.hasCredential ? "blue" : "amber"}>
                          {item.credentialStatusLabel}
                        </Badge>
                      </td>

                      <td className="px-3 py-3 text-xs text-slate-700">
                        <p>{item.activeAssignmentsCount} asignaciones activas</p>
                        <p className="mt-0.5 text-slate-500">
                          {item.historicalSubmissionsCount} entregas •{" "}
                          {item.historicalGradesCount} calificaciones
                        </p>
                      </td>

                      <td className="px-3 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <form action={toggleFormAction}>
                            <input
                              type="hidden"
                              name="userId"
                              value={item.userId}
                            />
                            <input
                              type="hidden"
                              name="nextActive"
                              value={item.isActive ? "false" : "true"}
                            />
                            <Button
                              type="submit"
                              variant="secondary"
                              disabled={isToggling}
                            >
                              {item.isActive
                                ? "Desactivar cuenta"
                                : "Reactivar cuenta"}
                            </Button>
                          </form>

                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() =>
                              setResettingUserId(
                                isResetOpen ? null : item.userId,
                              )
                            }
                          >
                            {isResetOpen
                              ? "Cancelar"
                              : "Restablecer contraseña"}
                          </Button>
                        </div>

                        {isResetOpen ? (
                          <form
                            action={async (formData) => {
                              await resetFormAction(formData);
                              setResettingUserId(null);
                            }}
                            className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-slate-200 bg-slate-50 p-2.5"
                          >
                            <input
                              type="hidden"
                              name="userId"
                              value={item.userId}
                            />
                            <input
                              type="hidden"
                              name="teacherLabel"
                              value={item.fullName}
                            />
                            <label
                              htmlFor={`reset-pw-${item.userId}`}
                              className="sr-only"
                            >
                              Nueva contraseña para {item.fullName}
                            </label>
                            <input
                              id={`reset-pw-${item.userId}`}
                              name="newPassword"
                              type="password"
                              required
                              minLength={8}
                              maxLength={128}
                              placeholder="Nueva contraseña (mín. 8)"
                              className="h-9 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                            />
                            <Button type="submit" disabled={isResetting}>
                              {isResetting
                                ? "Guardando..."
                                : "Guardar contraseña"}
                            </Button>
                          </form>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
