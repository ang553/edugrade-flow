"use client";

import {
  ArrowLeft,
  Check,
  CheckCircle2,
  KeyRound,
  Mail,
  Power,
  RotateCcw,
  Search,
  User,
  UserPlus,
  Users,
  UserX,
} from "lucide-react";
import { useActionState, useMemo, useState } from "react";
import {
  createTeacherAccountAction,
  resetTeacherPasswordAction,
  toggleTeacherAccountStatusAction,
  type AccountManagementActionState,
} from "@/app/admin/cuentas/actions";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { MetricCard } from "@/components/ui/MetricCard";
import { Select } from "@/components/ui/Select";
import { SideDrawer } from "@/components/ui/SideDrawer";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { TeacherAccountSummary } from "@/lib/auth/account-service";

export type TeacherAccountsMetrics = {
  totalAccounts: number;
  activeAccounts: number;
  inactiveAccounts: number;
  pendingCredentials: number;
};

export type TeacherAccountsManagerProps = {
  accounts: TeacherAccountSummary[];
  metrics: TeacherAccountsMetrics;
};

type AccessFilter = "all" | "active" | "inactive";
type CredentialFilter = "all" | "configured" | "pending_reset";

type DirectoryFeedback = {
  variant: "success" | "danger";
  message: string;
};

const emptyState: AccountManagementActionState = {};
const compactLabelClass =
  "mb-1 block text-[11px] font-semibold text-muted-foreground";

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function getTeacherInitials(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "DC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function TeacherAccountsManager({
  accounts,
  metrics,
}: TeacherAccountsManagerProps) {
  // Estado de paneles y confirmaciones
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<TeacherAccountSummary | null>(
    null,
  );
  const [deactivateTarget, setDeactivateTarget] =
    useState<TeacherAccountSummary | null>(null);

  // Mensajes de operación y errores contextuales por formulario
  const [directoryFeedback, setDirectoryFeedback] =
    useState<DirectoryFeedback | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [deactivateError, setDeactivateError] = useState<string | null>(null);

  // Filtros del directorio
  const [searchQuery, setSearchQuery] = useState("");
  const [accessFilter, setAccessFilter] = useState<AccessFilter>("all");
  const [credentialFilter, setCredentialFilter] =
    useState<CredentialFilter>("all");

  // Server Actions conectadas mediante useActionState (React 19)
  const [, createFormAction, isCreating] = useActionState(
    async (
      prevState: AccountManagementActionState | undefined,
      formData: FormData,
    ) => {
      setCreateError(null);
      const result = await createTeacherAccountAction(prevState, formData);
      if (result.ok) {
        setIsCreateOpen(false);
        setDirectoryFeedback({
          variant: "success",
          message:
            result.message ?? "Cuenta docente registrada correctamente.",
        });
      } else if (result.error) {
        setCreateError(result.error);
      }
      return result;
    },
    emptyState,
  );

  const [, toggleFormAction, isToggling] = useActionState(
    async (
      prevState: AccountManagementActionState | undefined,
      formData: FormData,
    ) => {
      setDeactivateError(null);
      const isReactivating =
        String(formData.get("nextActive") ?? "") === "true";
      const result = await toggleTeacherAccountStatusAction(
        prevState,
        formData,
      );
      if (result.ok) {
        setDeactivateTarget(null);
        setDirectoryFeedback({
          variant: "success",
          message:
            result.message ??
            (isReactivating
              ? "Cuenta docente reactivada correctamente."
              : "Cuenta docente desactivada y sesiones activas revocadas."),
        });
      } else if (result.error) {
        if (isReactivating) {
          setDirectoryFeedback({
            variant: "danger",
            message: result.error,
          });
        } else {
          setDeactivateError(result.error);
        }
      }
      return result;
    },
    emptyState,
  );

  const [, resetFormAction, isResetting] = useActionState(
    async (
      prevState: AccountManagementActionState | undefined,
      formData: FormData,
    ) => {
      setResetError(null);
      const result = await resetTeacherPasswordAction(prevState, formData);
      if (result.ok) {
        setResetTarget(null);
        setDirectoryFeedback({
          variant: "success",
          message:
            result.message ??
            "Contraseña docente restablecida y sesiones previas cerradas.",
        });
      } else if (result.error) {
        setResetError(result.error);
      }
      return result;
    },
    emptyState,
  );

  const handleOpenCreateDrawer = () => {
    setCreateError(null);
    setDirectoryFeedback(null);
    setIsCreateOpen(true);
  };

  const handleOpenResetDrawer = (account: TeacherAccountSummary) => {
    setResetError(null);
    setDirectoryFeedback(null);
    setResetTarget(account);
  };

  const handleOpenDeactivateDialog = (account: TeacherAccountSummary) => {
    setDeactivateError(null);
    setDirectoryFeedback(null);
    setDeactivateTarget(account);
  };

  const searchFilteredAccounts = useMemo(() => {
    const normalizedQuery = normalizeText(searchQuery);
    if (!normalizedQuery) {
      return accounts;
    }

    return accounts.filter((item) => {
      const target = normalizeText(`${item.fullName} ${item.email}`);
      return target.includes(normalizedQuery);
    });
  }, [accounts, searchQuery]);

  const pillCounts = useMemo(() => {
    return {
      all: searchFilteredAccounts.length,
      active: searchFilteredAccounts.filter((item) => item.isActive).length,
      inactive: searchFilteredAccounts.filter((item) => !item.isActive).length,
      pendingReset: searchFilteredAccounts.filter((item) => !item.hasCredential)
        .length,
    };
  }, [searchFilteredAccounts]);

  const filteredAccounts = useMemo(() => {
    return searchFilteredAccounts.filter((item) => {
      if (accessFilter === "active" && !item.isActive) {
        return false;
      }
      if (accessFilter === "inactive" && item.isActive) {
        return false;
      }
      if (credentialFilter === "configured" && !item.hasCredential) {
        return false;
      }
      if (credentialFilter === "pending_reset" && item.hasCredential) {
        return false;
      }
      return true;
    });
  }, [searchFilteredAccounts, accessFilter, credentialFilter]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    accessFilter !== "all" ||
    credentialFilter !== "all";

  const handleClearFilters = () => {
    setSearchQuery("");
    setAccessFilter("all");
    setCredentialFilter("all");
  };

  const quickPills: ReadonlyArray<{
    key: string;
    label: string;
    count: number;
    isActive: boolean;
    onSelect: () => void;
  }> = [
    {
      key: "all",
      label: "Todas",
      count: pillCounts.all,
      isActive: accessFilter === "all" && credentialFilter === "all",
      onSelect: () => {
        setAccessFilter("all");
        setCredentialFilter("all");
      },
    },
    {
      key: "active",
      label: "Activas",
      count: pillCounts.active,
      isActive: accessFilter === "active" && credentialFilter === "all",
      onSelect: () => {
        setAccessFilter("active");
        setCredentialFilter("all");
      },
    },
    {
      key: "inactive",
      label: "Desactivadas",
      count: pillCounts.inactive,
      isActive: accessFilter === "inactive" && credentialFilter === "all",
      onSelect: () => {
        setAccessFilter("inactive");
        setCredentialFilter("all");
      },
    },
    {
      key: "pending_reset",
      label: "Sin contraseña activa",
      count: pillCounts.pendingReset,
      isActive:
        accessFilter === "all" && credentialFilter === "pending_reset",
      onSelect: () => {
        setAccessFilter("all");
        setCredentialFilter("pending_reset");
      },
    },
  ];

  return (
    <div className="space-y-3.5">
      {/* Encabezado principal coordinado con el drawer de alta */}
      <PageHeader
        title="Cuentas docentes"
        description="Administra el acceso institucional de los maestros, sus credenciales y el resguardo de su historial académico."
        actions={
          <>
            <Button
              href="/admin"
              variant="secondary"
              size="sm"
              leadingIcon={<ArrowLeft className="h-4 w-4" />}
            >
              Panel de control
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleOpenCreateDrawer}
              leadingIcon={<UserPlus className="h-4 w-4" />}
            >
              Crear cuenta docente
            </Button>
          </>
        }
      />

      {/* 4 KPIs compactos en una sola fila desde lg: */}
      <section
        aria-label="Indicadores de cuentas docentes"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <MetricCard
          title="Cuentas registradas"
          value={metrics.totalAccounts}
          helperText="Docentes en catálogo"
          tone="neutral"
          icon={<Users className="h-4 w-4" />}
        />

        <MetricCard
          title="Cuentas activas"
          value={metrics.activeAccounts}
          helperText="Con permiso de acceso"
          tone="success"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />

        <MetricCard
          title="Cuentas desactivadas"
          value={metrics.inactiveAccounts}
          helperText="Acceso revocado · historial intacto"
          tone={metrics.inactiveAccounts > 0 ? "warning" : "neutral"}
          icon={<UserX className="h-4 w-4" />}
        />

        <MetricCard
          title="Sin contraseña activa"
          value={metrics.pendingCredentials}
          helperText="Cuentas semilla por inicializar"
          tone={metrics.pendingCredentials > 0 ? "warning" : "info"}
          icon={<KeyRound className="h-4 w-4" />}
        />
      </section>

      {/* Confirmación de operaciones completadas en servidor */}
      {directoryFeedback ? (
        <Alert variant={directoryFeedback.variant}>
          {directoryFeedback.message}
        </Alert>
      ) : null}

      {/* Directorio docente principal */}
      <Card
        icon={<Users className="h-4 w-4" />}
        title="Directorio docente"
        description="En caso de rotación o baja, desactive la cuenta para revocar el acceso sin eliminar asignaciones ni calificaciones históricas."
        className="p-4"
        actions={<Badge tone="neutral">Sin eliminación irreversible</Badge>}
      >
        {accounts.length === 0 ? (
          <EmptyState
            compact
            icon={<Users className="h-5 w-5" />}
            title="No existen cuentas docentes registradas"
            description="Aún no se han dado de alta maestros en el catálogo local. Cree la primera cuenta docente para habilitar su acceso institucional."
            action={
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleOpenCreateDrawer}
                leadingIcon={<UserPlus className="h-4 w-4" />}
              >
                Crear cuenta docente
              </Button>
            }
          />
        ) : (
          <div className="space-y-2.5">
            {/* Barra de búsqueda y filtros en una sola fila desde lg: */}
            <div className="rounded-lg border border-border bg-background/55 p-2.5">
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[minmax(240px,1.6fr)_minmax(180px,1fr)_minmax(220px,1.2fr)] lg:items-end">
                <div className="sm:col-span-2 lg:col-span-1">
                  <label
                    htmlFor="teacher-directory-search"
                    className={compactLabelClass}
                  >
                    Buscar docente
                  </label>
                  <Input
                    id="teacher-directory-search"
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Buscar docente por nombre o correo..."
                    leadingIcon={<Search className="h-4 w-4" />}
                    className="h-[34px]! text-sm"
                  />
                </div>

                <Select
                  label="Estado de acceso"
                  labelClassName={compactLabelClass}
                  value={accessFilter}
                  onChange={(event) =>
                    setAccessFilter(event.target.value as AccessFilter)
                  }
                  options={[
                    { value: "all", label: "Todos los estados" },
                    { value: "active", label: "Activas" },
                    { value: "inactive", label: "Desactivadas" },
                  ]}
                  className="h-[34px]!"
                />

                <Select
                  label="Credencial"
                  labelClassName={compactLabelClass}
                  value={credentialFilter}
                  onChange={(event) =>
                    setCredentialFilter(event.target.value as CredentialFilter)
                  }
                  options={[
                    { value: "all", label: "Todas las credenciales" },
                    { value: "configured", label: "Configurada" },
                    {
                      value: "pending_reset",
                      label: "Requiere restablecer contraseña",
                    },
                  ]}
                  className="h-[34px]!"
                />
              </div>
            </div>

            {/* Píldoras rápidas + acción inline de limpieza */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Filtros rápidos de directorio docente"
                className="flex flex-wrap items-center gap-1.5"
              >
                {quickPills.map((pill) => (
                  <button
                    key={pill.key}
                    type="button"
                    aria-pressed={pill.isActive}
                    onClick={pill.onSelect}
                    className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary ${
                      pill.isActive
                        ? "border-transparent bg-brand-primary font-semibold text-white shadow-xs"
                        : "border-border bg-surface-subtle font-medium text-muted-foreground hover:border-border-strong hover:text-foreground"
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span
                      className={`tabular-nums ${
                        pill.isActive ? "text-white/90" : "text-muted-foreground"
                      }`}
                    >
                      ({pill.count})
                    </span>
                  </button>
                ))}
              </div>

              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleClearFilters}
                  leadingIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  className="ml-auto h-7! px-2.5! text-xs text-muted-foreground hover:text-foreground"
                >
                  Limpiar filtros
                </Button>
              ) : null}
            </div>

            {/* Tabla compacta del directorio */}
            {filteredAccounts.length === 0 ? (
              <EmptyState
                compact
                title="Sin coincidencias en el directorio docente"
                description="Ninguna cuenta registrada coincide con la combinación actual de búsqueda o filtros."
                action={
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleClearFilters}
                    leadingIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  >
                    Restablecer filtros
                  </Button>
                }
              />
            ) : (
              <div className="space-y-2">
                <div className="edu-table-wrapper">
                  <table className="edu-table min-w-[880px]">
                    <thead>
                      <tr>
                        <th>Docente</th>
                        <th>Estado de acceso</th>
                        <th>Credenciales</th>
                        <th>Asignaciones</th>
                        <th>Historial conservado</th>
                        <th>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAccounts.map((item) => (
                        <tr key={item.userId}>
                          <td>
                            <div className="flex items-center gap-2.5">
                              <span
                                aria-hidden="true"
                                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-institutional-border bg-institutional-bg text-xs font-semibold text-brand-deep"
                              >
                                {getTeacherInitials(item.fullName)}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-foreground">
                                  {item.fullName}
                                </p>
                                <p className="truncate text-xs text-muted-foreground">
                                  {item.email}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="w-[1%] whitespace-nowrap">
                            <StatusBadge status={item.accessStatusLabel} />
                          </td>

                          <td className="w-[1%] whitespace-nowrap">
                            {item.hasCredential ? (
                              <Badge
                                tone="info"
                                icon={<Check className="h-3 w-3" />}
                              >
                                Configurada
                              </Badge>
                            ) : (
                              <Badge
                                tone="warning"
                                icon={<KeyRound className="h-3 w-3" />}
                              >
                                Requiere restablecer contraseña
                              </Badge>
                            )}
                          </td>

                          <td className="whitespace-nowrap">
                            {item.activeAssignmentsCount > 0 ? (
                              <span className="text-sm font-medium text-foreground">
                                {item.activeAssignmentsCount}{" "}
                                {item.activeAssignmentsCount === 1
                                  ? "asignación activa"
                                  : "asignaciones activas"}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                Sin asignaciones
                              </span>
                            )}
                          </td>

                          <td className="whitespace-nowrap text-xs">
                            {item.historicalSubmissionsCount === 0 &&
                            item.historicalGradesCount === 0 ? (
                              <span className="text-muted-foreground">
                                Sin registros previos
                              </span>
                            ) : (
                              <span className="tabular-nums text-foreground/90">
                                {item.historicalSubmissionsCount}{" "}
                                {item.historicalSubmissionsCount === 1
                                  ? "entrega"
                                  : "entregas"}{" "}
                                · {item.historicalGradesCount}{" "}
                                {item.historicalGradesCount === 1
                                  ? "calificación"
                                  : "calificaciones"}
                              </span>
                            )}
                          </td>

                          <td className="w-[1%] whitespace-nowrap">
                            <div className="flex items-center gap-2 whitespace-nowrap">
                              {item.isActive ? (
                                <Button
                                  type="button"
                                  variant="danger"
                                  size="sm"
                                  onClick={() =>
                                    handleOpenDeactivateDialog(item)
                                  }
                                  leadingIcon={<Power className="h-3.5 w-3.5" />}
                                  className="h-8! px-2.5! text-xs"
                                >
                                  Desactivar
                                </Button>
                              ) : (
                                <form action={toggleFormAction}>
                                  <input
                                    type="hidden"
                                    name="userId"
                                    value={item.userId}
                                  />
                                  <input
                                    type="hidden"
                                    name="nextActive"
                                    value="true"
                                  />
                                  <Button
                                    type="submit"
                                    variant="secondary"
                                    size="sm"
                                    disabled={isToggling}
                                    leadingIcon={
                                      <RotateCcw className="h-3.5 w-3.5" />
                                    }
                                    className="h-8! px-2.5! text-xs"
                                  >
                                    Reactivar
                                  </Button>
                                </form>
                              )}

                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => handleOpenResetDrawer(item)}
                                leadingIcon={
                                  <KeyRound className="h-3.5 w-3.5" />
                                }
                                className="h-8! px-2.5! text-xs"
                              >
                                Restablecer contraseña
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
                  <p>
                    Mostrando{" "}
                    <span className="font-semibold text-foreground">
                      {filteredAccounts.length}
                    </span>{" "}
                    de{" "}
                    <span className="font-semibold text-foreground">
                      {accounts.length}
                    </span>{" "}
                    cuentas docentes registradas
                  </p>
                  {hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="font-medium text-brand-primary hover:underline"
                    >
                      Restablecer vista completa
                    </button>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Panel lateral derecho: Nueva cuenta docente */}
      <SideDrawer
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        disableClose={isCreating}
        icon={<UserPlus className="h-5 w-5" />}
        title="Nueva cuenta docente"
        description="Crea una cuenta de acceso institucional y vincúlala 1:1 al catálogo académico."
        footer={
          <div className="grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={isCreating}
              onClick={() => setIsCreateOpen(false)}
              className="w-full"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="create-teacher-form"
              variant="primary"
              size="md"
              disabled={isCreating}
              className="w-full font-semibold"
            >
              {isCreating ? "Registrando..." : "Crear cuenta"}
            </Button>
          </div>
        }
      >
        <form
          id="create-teacher-form"
          action={createFormAction}
          className="space-y-4"
        >
          {createError ? <Alert variant="danger">{createError}</Alert> : null}

          <Input
            id="create-fullName"
            name="fullName"
            type="text"
            label="Nombre completo del docente"
            required
            minLength={3}
            maxLength={120}
            placeholder="Ej. Docente Ficticio 06"
            leadingIcon={<User className="h-4 w-4" />}
            className="bg-input-surface"
          />

          <Input
            id="create-email"
            name="email"
            type="email"
            label="Correo institucional"
            required
            placeholder="docente06@demo.edugrade.local"
            leadingIcon={<Mail className="h-4 w-4" />}
            className="bg-input-surface"
          />

          <Input
            id="create-password"
            name="password"
            type="password"
            label="Contraseña inicial"
            required
            minLength={8}
            maxLength={128}
            placeholder="Mínimo 8 caracteres"
            enablePasswordToggle
            leadingIcon={<KeyRound className="h-4 w-4" />}
            className="bg-input-surface"
          />

          <Alert variant="institutional">
            La cuenta podrá desactivarse más adelante en caso de rotación
            docente sin perder entregas ni calificaciones históricas.
          </Alert>
        </form>
      </SideDrawer>

      {/* Panel lateral derecho: Restablecer contraseña docente */}
      <SideDrawer
        open={resetTarget !== null}
        onClose={() => setResetTarget(null)}
        disableClose={isResetting}
        icon={<KeyRound className="h-5 w-5" />}
        title="Restablecer contraseña"
        description="Asigna una nueva contraseña institucional y revoca las sesiones activas previas."
        footer={
          <div className="grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={isResetting}
              onClick={() => setResetTarget(null)}
              className="w-full"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="reset-password-form"
              variant="primary"
              size="md"
              disabled={isResetting}
              className="w-full font-semibold"
            >
              {isResetting ? "Guardando..." : "Guardar contraseña"}
            </Button>
          </div>
        }
      >
        {resetTarget ? (
          <form
            id="reset-password-form"
            action={resetFormAction}
            className="space-y-4"
          >
            <input type="hidden" name="userId" value={resetTarget.userId} />
            <input
              type="hidden"
              name="teacherLabel"
              value={resetTarget.fullName}
            />

            {resetError ? <Alert variant="danger">{resetError}</Alert> : null}

            {/* Resumen del docente seleccionado */}
            <div className="rounded-xl border border-border bg-background/70 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {resetTarget.fullName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {resetTarget.email}
                  </p>
                </div>
                <StatusBadge status={resetTarget.accessStatusLabel} />
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border pt-2 text-xs">
                <span className="text-muted-foreground">
                  Estado actual de credencial
                </span>
                {resetTarget.hasCredential ? (
                  <Badge tone="info" icon={<Check className="h-3 w-3" />}>
                    Configurada
                  </Badge>
                ) : (
                  <Badge
                    tone="warning"
                    icon={<KeyRound className="h-3 w-3" />}
                  >
                    Requiere restablecer contraseña
                  </Badge>
                )}
              </div>
            </div>

            <Input
              id="reset-newPassword"
              name="newPassword"
              type="password"
              label="Nueva contraseña institucional"
              required
              minLength={8}
              maxLength={128}
              placeholder="Mínimo 8 caracteres"
              enablePasswordToggle
              leadingIcon={<KeyRound className="h-4 w-4" />}
              className="bg-input-surface"
            />

            <Alert variant="institutional">
              Al guardar la nueva contraseña se cerrarán de inmediato las
              sesiones previas del docente y su credencial quedará marcada como
              configurada.
            </Alert>
          </form>
        ) : null}
      </SideDrawer>

      {/* Diálogo de confirmación: Desactivar cuenta docente */}
      <ConfirmationDialog
        open={deactivateTarget !== null}
        onClose={() => setDeactivateTarget(null)}
        disableClose={isToggling}
        tone="danger"
        icon={<Power className="h-5 w-5" />}
        title="Desactivar cuenta docente"
        description={
          deactivateTarget ? (
            <>
              Se bloqueará el inicio de sesión de{" "}
              <strong className="font-semibold text-foreground">
                {deactivateTarget.fullName}
              </strong>{" "}
              ({deactivateTarget.email}) y se revocarán de inmediato sus
              sesiones activas.
            </>
          ) : (
            ""
          )
        }
        actions={
          deactivateTarget ? (
            <>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isToggling}
                onClick={() => setDeactivateTarget(null)}
              >
                Cancelar
              </Button>
              <form action={toggleFormAction}>
                <input
                  type="hidden"
                  name="userId"
                  value={deactivateTarget.userId}
                />
                <input type="hidden" name="nextActive" value="false" />
                <Button
                  type="submit"
                  variant="danger"
                  size="sm"
                  disabled={isToggling}
                  leadingIcon={<Power className="h-3.5 w-3.5" />}
                >
                  {isToggling ? "Desactivando..." : "Desactivar cuenta"}
                </Button>
              </form>
            </>
          ) : null
        }
      >
        {deactivateTarget ? (
          <div className="space-y-3">
            {deactivateError ? (
              <Alert variant="danger">{deactivateError}</Alert>
            ) : null}

            <Alert
              variant="institutional"
              title="Historial académico resguardado"
            >
              Esta acción no elimina datos: se conservarán intactas sus{" "}
              <strong className="font-semibold text-foreground">
                {deactivateTarget.activeAssignmentsCount}
              </strong>{" "}
              asignaciones,{" "}
              <strong className="font-semibold text-foreground">
                {deactivateTarget.historicalSubmissionsCount}
              </strong>{" "}
              entregas y{" "}
              <strong className="font-semibold text-foreground">
                {deactivateTarget.historicalGradesCount}
              </strong>{" "}
              calificaciones históricas. Podrá reactivar la cuenta en cualquier
              momento.
            </Alert>
          </div>
        ) : null}
      </ConfirmationDialog>
    </div>
  );
}
