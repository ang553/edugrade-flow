"use client";

import {
  ClipboardList,
  Eye,
  FileEdit,
  Layers,
  Lock,
  RotateCcw,
  Search,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { TeacherPortalAssignmentItem } from "@/lib/auth";

export type TeacherAssignmentsPanelProps = {
  assignments: TeacherPortalAssignmentItem[];
};

type WindowQuickFilter = "all" | "open" | "unavailable";

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function formatTargetDisplay(
  targetLabel: string,
  isEnglish: boolean,
): string {
  if (isEnglish) {
    return targetLabel;
  }
  return targetLabel.replace(/\s+(Preparatoria|Secundaria)$/i, "").trim();
}

function renderCaptureAvailabilityPill(item: TeacherPortalAssignmentItem) {
  if (item.windowStatus === "active") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-success-border bg-success-bg px-2.5 py-0.5 text-[11px] font-semibold text-success-fg">
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-success-fg"
        />
        <span>Ventana activa</span>
      </span>
    );
  }

  if (
    item.canEditCapture &&
    item.submissionStatus === "correction_requested"
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-danger-border bg-danger-bg px-2.5 py-0.5 text-[11px] font-semibold text-danger-fg">
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-danger-fg"
        />
        <span>Reabierta por corrección</span>
      </span>
    );
  }

  if (item.windowStatus === "closed") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-warning-border bg-warning-bg px-2.5 py-0.5 text-[11px] font-medium text-warning-fg">
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-warning-fg"
        />
        <span>Cerrada</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-neutral-border bg-neutral-bg px-2.5 py-0.5 text-[11px] font-medium text-neutral-fg">
      <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>Bloqueada</span>
    </span>
  );
}

function renderDeliveryStatusCell(item: TeacherPortalAssignmentItem) {
  const {
    submissionStatus,
    capturedStudentsCount,
    draftEntriesCount,
    expectedStudentsCount,
  } = item;

  if (submissionStatus === "validated") {
    return (
      <div className="flex flex-col items-start gap-0.5">
        <StatusBadge status="Validada" />
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {capturedStudentsCount}/{expectedStudentsCount} completos
        </span>
      </div>
    );
  }

  if (submissionStatus === "submitted") {
    return (
      <div className="flex flex-col items-start gap-0.5">
        <StatusBadge status="Enviada por revisar" />
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {capturedStudentsCount}/{expectedStudentsCount} completos
        </span>
      </div>
    );
  }

  if (submissionStatus === "correction_requested") {
    return (
      <div className="flex flex-col items-start gap-0.5">
        <Badge tone="danger" dot>
          Corrección solicitada
        </Badge>
        <span className="text-[11px] font-medium text-danger-fg tabular-nums">
          {capturedStudentsCount}/{expectedStudentsCount} completos
        </span>
      </div>
    );
  }

  if (submissionStatus === "draft") {
    const partialExtra =
      draftEntriesCount > capturedStudentsCount
        ? ` · ${draftEntriesCount} con avance`
        : "";
    return (
      <div className="flex flex-col items-start gap-0.5">
        <Badge tone="info" dot>
          En borrador
        </Badge>
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {capturedStudentsCount}/{expectedStudentsCount} completos
          {partialExtra}
        </span>
      </div>
    );
  }

  return (
    <Badge tone="neutral" dot>
      Sin envío registrado
    </Badge>
  );
}

function renderAssignmentActionButton(item: TeacherPortalAssignmentItem) {
  const captureHref = `/maestro/captura/${encodeURIComponent(item.assignmentId)}`;

  if (item.canEditCapture) {
    const label =
      item.submissionStatus === "draft"
        ? "Continuar borrador"
        : item.submissionStatus === "correction_requested"
          ? "Atender corrección"
          : "Capturar";

    return (
      <Button
        href={captureHref}
        variant="primary"
        size="sm"
        className="h-8! px-3! text-xs whitespace-nowrap"
        leadingIcon={<FileEdit className="h-3.5 w-3.5" />}
      >
        {label}
      </Button>
    );
  }

  return (
    <Button
      href={captureHref}
      variant="secondary"
      size="sm"
      className="h-8! px-3! text-xs whitespace-nowrap"
      leadingIcon={<Eye className="h-3.5 w-3.5" />}
    >
      Consultar
    </Button>
  );
}

export function TeacherAssignmentsPanel({
  assignments,
}: TeacherAssignmentsPanelProps) {
  const [windowFilter, setWindowFilter] = useState<WindowQuickFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const hasEnglishAssignment = useMemo(
    () => assignments.some((item) => item.isEnglish),
    [assignments],
  );

  // Ordenar mostrando primero las asignaciones editables o con ventana activa
  const orderedAssignments = useMemo(() => {
    return [...assignments].sort((a, b) => {
      const editDiff =
        (a.canEditCapture ? 0 : 1) - (b.canEditCapture ? 0 : 1);
      if (editDiff !== 0) {
        return editDiff;
      }
      return (
        (a.windowStatus === "active" ? 0 : 1) -
        (b.windowStatus === "active" ? 0 : 1)
      );
    });
  }, [assignments]);

  const searchFilteredAssignments = useMemo(() => {
    const normalizedQuery = normalizeText(searchQuery);
    if (!normalizedQuery) {
      return orderedAssignments;
    }

    return orderedAssignments.filter((item) => {
      const compactTarget = formatTargetDisplay(
        item.targetLabel,
        item.isEnglish,
      );
      const searchable = normalizeText(
        `${item.subjectName} ${item.targetLabel} ${compactTarget} ${item.levelLabel} ${item.scaleLabel}`,
      );
      return searchable.includes(normalizedQuery);
    });
  }, [orderedAssignments, searchQuery]);

  const windowCounts = useMemo(() => {
    let open = 0;
    let unavailable = 0;
    for (const item of searchFilteredAssignments) {
      if (item.windowStatus === "active" || item.canEditCapture) {
        open += 1;
      } else {
        unavailable += 1;
      }
    }
    return {
      all: searchFilteredAssignments.length,
      open,
      unavailable,
    };
  }, [searchFilteredAssignments]);

  const filteredAssignments = useMemo(() => {
    if (windowFilter === "all") {
      return searchFilteredAssignments;
    }
    if (windowFilter === "open") {
      return searchFilteredAssignments.filter(
        (item) => item.windowStatus === "active" || item.canEditCapture,
      );
    }
    return searchFilteredAssignments.filter(
      (item) => item.windowStatus !== "active" && !item.canEditCapture,
    );
  }, [searchFilteredAssignments, windowFilter]);

  const hasActiveFilter =
    windowFilter !== "all" || searchQuery.trim().length > 0;

  const handleResetFilters = () => {
    setWindowFilter("all");
    setSearchQuery("");
  };

  const cardDescription =
    assignments.length === 0
      ? "Consulta los grupos oficiales y niveles asignados a tu perfil docente."
      : "Accede a la captura de calificaciones por asignación, guarda borradores parciales o consulta entregas enviadas.";

  const quickPills: ReadonlyArray<{
    key: WindowQuickFilter;
    label: string;
    count: number;
  }> = [
    { key: "all", label: "Todas", count: windowCounts.all },
    { key: "open", label: "Ventana activa", count: windowCounts.open },
    {
      key: "unavailable",
      label: "Ventana cerrada/bloqueada",
      count: windowCounts.unavailable,
    },
  ];

  return (
    <Card
      icon={<Layers className="h-4 w-4" />}
      title="Mis asignaciones activas"
      description={cardDescription}
      className="p-4"
      actions={
        <Badge tone="info">
          {assignments.length}{" "}
          {assignments.length === 1 ? "asignación" : "asignaciones"}
        </Badge>
      }
    >
      {assignments.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-5 w-5" />}
          title="Aún no tienes materias o grupos asignados"
          description="Tu cuenta institucional se encuentra activa, pero aún no hay materias, grupos oficiales o niveles de Inglés registrados para tu perfil en el ciclo escolar actual. Secretaría Académica asignará tu carga correspondiente."
        />
      ) : (
        <div className="space-y-3">
          {/* Avisos contextuales operativos */}
          <Alert variant="institutional" className="py-2.5">
            <p>
              Selecciona una asignación con captura habilitada para configurar
              la distribución de puntos, pegar desde Excel, guardar borradores
              parciales o enviar tu entrega definitiva a Secretaría Académica.
            </p>
            {hasEnglishAssignment ? (
              <p className="mt-1 font-medium text-foreground">
                Para Inglés, la captura se realiza por nivel, pero los reportes
                oficiales (actas y boletas) se generarán por grupo oficial.
              </p>
            ) : null}
          </Alert>

          {/* Filtros rápidos ligeros cuando hay más de una asignación */}
          {assignments.length > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Filtrar asignaciones por disponibilidad de ventana"
                className="flex flex-wrap items-center gap-1.5"
              >
                {quickPills.map((pill) => {
                  const isActive = windowFilter === pill.key;
                  return (
                    <button
                      key={pill.key}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setWindowFilter(pill.key)}
                      className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary ${
                        isActive
                          ? "border-transparent bg-brand-primary font-semibold text-white shadow-xs"
                          : "border-border bg-surface-subtle font-medium text-muted-foreground hover:border-border-strong hover:text-foreground"
                      }`}
                    >
                      <span>{pill.label}</span>
                      <span
                        className={`tabular-nums ${
                          isActive ? "text-white/90" : "text-muted-foreground"
                        }`}
                      >
                        ({pill.count})
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                <div className="w-full sm:w-60">
                  <Input
                    id="teacher-assignments-search"
                    type="search"
                    aria-label="Filtrar por materia o grupo"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Filtrar por materia o grupo..."
                    leadingIcon={<Search className="h-3.5 w-3.5" />}
                    className="h-[32px]! text-xs sm:text-sm"
                  />
                </div>

                {hasActiveFilter ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleResetFilters}
                    leadingIcon={<RotateCcw className="h-3.5 w-3.5" />}
                    className="h-7! px-2.5! text-xs text-muted-foreground hover:text-foreground"
                  >
                    Limpiar filtro
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Tabla protagonista de asignaciones */}
          {filteredAssignments.length === 0 ? (
            <EmptyState
              compact
              title="Sin coincidencias en tus asignaciones"
              description="Ninguna materia o grupo asignado coincide con el filtro actual."
              action={
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleResetFilters}
                  leadingIcon={<RotateCcw className="h-3.5 w-3.5" />}
                >
                  Mostrar todas las asignaciones
                </Button>
              }
            />
          ) : (
            <div className="space-y-2">
              <div className="edu-table-wrapper">
                <table className="edu-table min-w-[900px]">
                  <thead>
                    <tr>
                      <th>Materia</th>
                      <th>Grupo oficial / Nivel</th>
                      <th>Nivel educativo</th>
                      <th>Escala</th>
                      <th>Alumnos</th>
                      <th>Disponibilidad de captura</th>
                      <th>Estado de entrega</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAssignments.map((item) => {
                      const targetDisplay = formatTargetDisplay(
                        item.targetLabel,
                        item.isEnglish,
                      );

                      return (
                        <tr key={item.assignmentId}>
                          <td className="whitespace-nowrap">
                            <div className="flex items-center gap-2 whitespace-nowrap">
                              <span className="text-sm font-semibold text-foreground">
                                {item.subjectName}
                              </span>
                              {item.isEnglish ? (
                                <span className="inline-flex items-center whitespace-nowrap rounded border border-institutional-border bg-institutional-bg px-1.5 py-0.5 text-[11px] font-medium text-brand-deep">
                                  Por niveles
                                </span>
                              ) : null}
                            </div>
                          </td>

                          <td className="whitespace-nowrap font-medium text-foreground">
                            {targetDisplay}
                          </td>

                          <td className="w-[1%] whitespace-nowrap">
                            <span
                              className={`inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium ${
                                item.academicLevel === "preparatoria"
                                  ? "border-brand-primary/20 bg-brand-primary/10 text-brand-deep"
                                  : "border-institutional-border bg-institutional-bg text-brand-deep"
                              }`}
                            >
                              {item.levelLabel}
                            </span>
                          </td>

                          <td className="w-[1%] whitespace-nowrap">
                            <span className="inline-flex items-center whitespace-nowrap rounded-md border border-border bg-surface-subtle px-2 py-0.5 text-xs font-semibold tabular-nums text-foreground">
                              {item.scaleLabel}
                            </span>
                          </td>

                          <td className="w-[1%] whitespace-nowrap tabular-nums text-foreground/90">
                            {item.expectedStudentsCount}
                          </td>

                          <td className="w-[1%] whitespace-nowrap">
                            {renderCaptureAvailabilityPill(item)}
                          </td>

                          <td className="w-[1%] whitespace-nowrap">
                            {renderDeliveryStatusCell(item)}
                          </td>

                          <td className="w-[1%] whitespace-nowrap">
                            {renderAssignmentActionButton(item)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {assignments.length > 1 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
                  <p>
                    Mostrando{" "}
                    <span className="font-semibold text-foreground">
                      {filteredAssignments.length}
                    </span>{" "}
                    de{" "}
                    <span className="font-semibold text-foreground">
                      {assignments.length}
                    </span>{" "}
                    asignaciones activas
                  </p>
                  {hasActiveFilter ? (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="font-medium text-brand-primary hover:underline"
                    >
                      Restablecer vista completa
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
