"use client";

import {
  CalendarOff,
  Layers,
  Lock,
  RotateCcw,
  Search,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilterBar } from "@/components/ui/FilterBar";
import { Input } from "@/components/ui/Input";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { AdminDashboardTermRow } from "@/db";

export type AdminDeliveriesTrackerProps = {
  allTermRows: AdminDashboardTermRow[];
  hasActiveCaptureWindow: boolean;
  activeWindowLabels: string[];
};

type TrackerScope = "term" | "active_windows";
type DeliveryBucket = "pending" | "submitted" | "validated" | "incidencias";
type DeliveryTab = "all" | DeliveryBucket;

const compactLabelClass =
  "mb-1 block text-[11px] font-semibold text-muted-foreground";

function formatLevelLabel(
  level: AdminDashboardTermRow["academicLevel"],
): "Secundaria" | "Preparatoria" {
  return level === "secundaria" ? "Secundaria" : "Preparatoria";
}

function formatCompactGroupLabel(group: string): string {
  return group.replace(/\s+(Preparatoria|Secundaria)$/i, "").trim();
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Clasifica cada fila en exactamente una categoría mutuamente excluyente
 * para garantizar que la suma de contadores coincida siempre con "Todas".
 */
function classifyRowBucket(row: AdminDashboardTermRow): DeliveryBucket {
  if (
    row.status === "Con error" ||
    row.status === "Duplicado" ||
    row.submissionStatus === "correction_requested"
  ) {
    return "incidencias";
  }
  if (row.submissionStatus === "validated") {
    return "validated";
  }
  if (row.submissionStatus === "submitted") {
    return "submitted";
  }
  return "pending";
}

function renderRowWindowBadge(row: AdminDashboardTermRow) {
  if (row.windowStatus === "active") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-success-border bg-success-bg px-2 py-0.5 text-[11px] font-semibold text-success-fg">
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-success-fg"
        />
        <span>{row.windowStatusLabel}</span>
      </span>
    );
  }

  if (row.windowStatus === "closed") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-warning-border bg-warning-bg px-2 py-0.5 text-[11px] font-medium text-warning-fg">
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-warning-fg"
        />
        <span>{row.windowStatusLabel}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-neutral-border bg-neutral-bg px-2 py-0.5 text-[11px] font-medium text-neutral-fg">
      <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{row.windowStatusLabel}</span>
    </span>
  );
}

function renderRowValidationBadge(row: AdminDashboardTermRow) {
  if (row.status === "Con error") {
    return <StatusBadge status="Con error" />;
  }
  if (row.status === "Duplicado") {
    return <StatusBadge status="Duplicado" />;
  }
  if (row.submissionStatus === "validated") {
    return <StatusBadge status="Validada" />;
  }
  if (row.submissionStatus === "submitted") {
    return <StatusBadge status="Enviada por revisar" />;
  }
  if (row.submissionStatus === "correction_requested") {
    return (
      <Badge tone="danger" dot>
        Corrección solicitada
      </Badge>
    );
  }
  if (row.submissionStatus === "draft") {
    return (
      <Badge tone="neutral" dot>
        En borrador
      </Badge>
    );
  }
  return <StatusBadge status="Pendiente" />;
}

export function AdminDeliveriesTracker({
  allTermRows,
  hasActiveCaptureWindow,
  activeWindowLabels,
}: AdminDeliveriesTrackerProps) {
  const [scope, setScope] = useState<TrackerScope>("term");
  const [levelFilter, setLevelFilter] = useState<string>("all");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [teacherFilter, setTeacherFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeTab, setActiveTab] = useState<DeliveryTab>("all");

  const activeWindowRows = useMemo(
    () => allTermRows.filter((row) => row.windowStatus === "active"),
    [allTermRows],
  );

  const scopedRows = scope === "term" ? allTermRows : activeWindowRows;

  const handleScopeChange = (nextScope: TrackerScope) => {
    const nextRows = nextScope === "term" ? allTermRows : activeWindowRows;

    let nextLevel = levelFilter;
    if (
      nextLevel !== "all" &&
      !nextRows.some((row) => row.academicLevel === nextLevel)
    ) {
      nextLevel = "all";
      setLevelFilter("all");
    }

    const levelScopedRows =
      nextLevel === "all"
        ? nextRows
        : nextRows.filter((row) => row.academicLevel === nextLevel);

    if (
      groupFilter !== "all" &&
      !levelScopedRows.some((row) => row.group === groupFilter)
    ) {
      setGroupFilter("all");
    }

    if (
      subjectFilter !== "all" &&
      !levelScopedRows.some((row) => row.subject === subjectFilter)
    ) {
      setSubjectFilter("all");
    }

    if (
      teacherFilter !== "all" &&
      !nextRows.some((row) => row.teacher === teacherFilter)
    ) {
      setTeacherFilter("all");
    }

    setScope(nextScope);
  };

  const levelOptions = useMemo(() => {
    const presentLevels = Array.from(
      new Set(scopedRows.map((row) => row.academicLevel)),
    );
    return [
      { value: "all", label: "Todos" },
      ...presentLevels.map((lvl) => ({
        value: lvl,
        label: formatLevelLabel(lvl),
      })),
    ];
  }, [scopedRows]);

  const groupOptions = useMemo(() => {
    const filteredByLevel =
      levelFilter === "all"
        ? scopedRows
        : scopedRows.filter((row) => row.academicLevel === levelFilter);
    const unique = Array.from(
      new Set(filteredByLevel.map((row) => row.group)),
    ).sort((a, b) => a.localeCompare(b, "es"));
    return [
      { value: "all", label: "Todos" },
      ...unique.map((group) => ({ value: group, label: group })),
    ];
  }, [scopedRows, levelFilter]);

  const subjectOptions = useMemo(() => {
    const filteredByLevel =
      levelFilter === "all"
        ? scopedRows
        : scopedRows.filter((row) => row.academicLevel === levelFilter);
    const unique = Array.from(
      new Set(filteredByLevel.map((row) => row.subject)),
    ).sort((a, b) => a.localeCompare(b, "es"));
    return [
      { value: "all", label: "Todas" },
      ...unique.map((subject) => ({ value: subject, label: subject })),
    ];
  }, [scopedRows, levelFilter]);

  const teacherOptions = useMemo(() => {
    const unique = Array.from(
      new Set(scopedRows.map((row) => row.teacher)),
    ).sort((a, b) => a.localeCompare(b, "es"));
    return [
      { value: "all", label: "Todos" },
      ...unique.map((teacher) => ({ value: teacher, label: teacher })),
    ];
  }, [scopedRows]);

  const selectorFilteredRows = useMemo(() => {
    const normalizedQuery = normalizeText(searchQuery);

    return scopedRows.filter((row) => {
      if (levelFilter !== "all" && row.academicLevel !== levelFilter) {
        return false;
      }
      if (groupFilter !== "all" && row.group !== groupFilter) {
        return false;
      }
      if (subjectFilter !== "all" && row.subject !== subjectFilter) {
        return false;
      }
      if (teacherFilter !== "all" && row.teacher !== teacherFilter) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      const compactGroup = formatCompactGroupLabel(row.group);
      const levelText = formatLevelLabel(row.academicLevel);
      const searchable = normalizeText(
        `${row.subject} ${row.group} ${compactGroup} ${row.teacher} ${levelText} ${row.windowStatusLabel}`,
      );
      return searchable.includes(normalizedQuery);
    });
  }, [
    scopedRows,
    levelFilter,
    groupFilter,
    subjectFilter,
    teacherFilter,
    searchQuery,
  ]);

  const bucketCounts = useMemo(() => {
    const counts = {
      all: selectorFilteredRows.length,
      pending: 0,
      submitted: 0,
      validated: 0,
      incidencias: 0,
    };

    for (const row of selectorFilteredRows) {
      const bucket = classifyRowBucket(row);
      counts[bucket] += 1;
    }

    return counts;
  }, [selectorFilteredRows]);

  const filteredRows = useMemo(() => {
    if (activeTab === "all") {
      return selectorFilteredRows;
    }
    return selectorFilteredRows.filter(
      (row) => classifyRowBucket(row) === activeTab,
    );
  }, [selectorFilteredRows, activeTab]);

  const hasActiveFilters =
    levelFilter !== "all" ||
    groupFilter !== "all" ||
    subjectFilter !== "all" ||
    teacherFilter !== "all" ||
    searchQuery.trim().length > 0 ||
    activeTab !== "all";

  const handleResetFilters = () => {
    setLevelFilter("all");
    setGroupFilter("all");
    setSubjectFilter("all");
    setTeacherFilter("all");
    setSearchQuery("");
    setActiveTab("all");
  };

  const tabPills: ReadonlyArray<{
    key: DeliveryTab;
    label: string;
    count: number;
    hideWhenZero?: boolean;
  }> = [
    { key: "all", label: "Todas", count: bucketCounts.all },
    { key: "pending", label: "Pendientes", count: bucketCounts.pending },
    { key: "submitted", label: "Por revisar", count: bucketCounts.submitted },
    { key: "validated", label: "Validadas", count: bucketCounts.validated },
    {
      key: "incidencias",
      label: "Con observaciones",
      count: bucketCounts.incidencias,
      hideWhenZero:
        bucketCounts.incidencias === 0 && activeTab !== "incidencias",
    },
  ];

  const headerDescription =
    scope === "term"
      ? "Avance de captura, ventana por nivel y estado de validación de todas las asignaciones del trimestre."
      : hasActiveCaptureWindow
        ? `Asignaciones pertenecientes a niveles con ventana abierta (${activeWindowLabels.join(", ")}).`
        : "Ningún nivel educativo tiene ventana de captura activa en este momento.";

  return (
    <Card
      icon={<Layers className="h-4 w-4" />}
      title="Seguimiento de entregas"
      description={headerDescription}
      className="p-4"
      actions={
        <div
          role="group"
          aria-label="Alcance de asignaciones"
          className="inline-flex items-center rounded-lg border border-border bg-background p-0.5"
        >
          <button
            type="button"
            aria-pressed={scope === "term"}
            onClick={() => handleScopeChange("term")}
            className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary ${
              scope === "term"
                ? "bg-brand-deep font-semibold text-white shadow-xs"
                : "font-medium text-muted-foreground hover:text-foreground"
            }`}
          >
            <span>Todo el trimestre</span>
            <span
              className={`tabular-nums ${
                scope === "term" ? "text-brand-gold" : "text-muted-foreground"
              }`}
            >
              ({allTermRows.length})
            </span>
          </button>

          <button
            type="button"
            aria-pressed={scope === "active_windows"}
            onClick={() => handleScopeChange("active_windows")}
            className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary ${
              scope === "active_windows"
                ? "bg-brand-deep font-semibold text-white shadow-xs"
                : "font-medium text-muted-foreground hover:text-foreground"
            }`}
          >
            <span>Ventanas activas</span>
            <span
              className={`tabular-nums ${
                scope === "active_windows"
                  ? "text-brand-gold"
                  : "text-muted-foreground"
              }`}
            >
              ({activeWindowRows.length})
            </span>
          </button>
        </div>
      }
    >
      {scope === "active_windows" && !hasActiveCaptureWindow ? (
        <EmptyState
          compact
          icon={<CalendarOff className="h-5 w-5" />}
          title="Sin ventanas de captura activas en este momento"
          description="Ningún nivel educativo tiene ventana abierta actualmente. Puede consultar la totalidad de las asignaciones del trimestre."
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => handleScopeChange("term")}
            >
              Ver todo el trimestre ({allTermRows.length})
            </Button>
          }
        />
      ) : scopedRows.length === 0 ? (
        <EmptyState
          compact
          title="No hay asignaciones activas registradas"
          description="Este ciclo escolar aún no cuenta con asignaciones docentes activas para el alcance seleccionado."
        />
      ) : (
        <div className="space-y-2.5">
          {/* Barra de filtros en una sola fila desde lg: */}
          <FilterBar
            searchSlot={
              <div className="w-full">
                <label
                  htmlFor="admin-deliveries-search"
                  className={compactLabelClass}
                >
                  Búsqueda rápida
                </label>
                <Input
                  id="admin-deliveries-search"
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Buscar materia, grupo o maestro..."
                  leadingIcon={<Search className="h-4 w-4" />}
                  className="h-[34px]! text-sm"
                />
              </div>
            }
          >
            <Select
              label="Nivel educativo"
              labelClassName={compactLabelClass}
              value={levelFilter}
              onChange={(event) => {
                setLevelFilter(event.target.value);
                setGroupFilter("all");
                setSubjectFilter("all");
              }}
              options={levelOptions}
              className="h-[34px]!"
            />
            <Select
              label="Grupo / Nivel"
              labelClassName={compactLabelClass}
              value={groupFilter}
              onChange={(event) => setGroupFilter(event.target.value)}
              options={groupOptions}
              className="h-[34px]!"
            />
            <Select
              label="Materia"
              labelClassName={compactLabelClass}
              value={subjectFilter}
              onChange={(event) => setSubjectFilter(event.target.value)}
              options={subjectOptions}
              className="h-[34px]!"
            />
            <Select
              label="Maestro"
              labelClassName={compactLabelClass}
              value={teacherFilter}
              onChange={(event) => setTeacherFilter(event.target.value)}
              options={teacherOptions}
              className="h-[34px]!"
            />
          </FilterBar>

          {/* Píldoras rápidas mutuamente excluyentes + acción inline de limpieza */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Filtrar entregas por estado operativo"
              className="flex flex-wrap items-center gap-1.5"
            >
              {tabPills
                .filter((pill) => !pill.hideWhenZero)
                .map((pill) => {
                  const isActive = activeTab === pill.key;
                  return (
                    <button
                      key={pill.key}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setActiveTab(pill.key)}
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

            {hasActiveFilters ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                leadingIcon={<RotateCcw className="h-3.5 w-3.5" />}
                className="ml-auto h-7! px-2.5! text-xs text-muted-foreground hover:text-foreground"
              >
                Limpiar filtros
              </Button>
            ) : null}
          </div>

          {/* Tabla protagonista compacta sin duplicación (44–50 px por fila) */}
          {filteredRows.length === 0 ? (
            <EmptyState
              compact
              title="Sin coincidencias para los filtros aplicados"
              description="Ninguna asignación del alcance seleccionado coincide con la combinación actual de filtros o búsqueda."
              action={
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleResetFilters}
                  leadingIcon={<RotateCcw className="h-3.5 w-3.5" />}
                >
                  Restablecer filtros
                </Button>
              }
            />
          ) : (
            <div className="space-y-2">
              <div className="edu-table-wrapper">
                <table className="edu-table min-w-[860px]">
                  <thead>
                    <tr>
                      <th>Materia</th>
                      <th>Nivel</th>
                      <th>Grupo / Nivel</th>
                      <th>Maestro</th>
                      <th>Ventana</th>
                      <th>Avance de captura</th>
                      <th>Estado de validación</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.map((row) => {
                      const levelLabel = formatLevelLabel(row.academicLevel);
                      const compactGroup = formatCompactGroupLabel(row.group);

                      return (
                        <tr key={row.id}>
                          <td className="whitespace-nowrap">
                            <div className="flex items-center gap-2 whitespace-nowrap">
                              <span className="text-sm font-semibold text-foreground">
                                {row.subject}
                              </span>
                              {row.isEnglish ? (
                                <span className="inline-flex items-center whitespace-nowrap rounded border border-institutional-border bg-institutional-bg px-1.5 py-0.5 text-[11px] font-medium text-brand-deep">
                                  Por niveles
                                </span>
                              ) : null}
                            </div>
                          </td>

                          <td className="w-[1%] whitespace-nowrap">
                            <span
                              className={`inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium ${
                                row.academicLevel === "preparatoria"
                                  ? "border-brand-primary/20 bg-brand-primary/10 text-brand-deep"
                                  : "border-institutional-border bg-institutional-bg text-brand-deep"
                              }`}
                            >
                              {levelLabel}
                            </span>
                          </td>

                          <td className="whitespace-nowrap font-medium text-foreground">
                            {compactGroup}
                          </td>

                          <td className="whitespace-nowrap text-foreground/90">
                            {row.teacher}
                          </td>

                          <td className="w-[1%] whitespace-nowrap">
                            {renderRowWindowBadge(row)}
                          </td>

                          <td className="whitespace-nowrap">
                            <div className="flex items-center gap-2.5 whitespace-nowrap">
                              <div className="w-24 shrink-0">
                                <ProgressBar
                                  value={row.progress}
                                  variant={row.status}
                                />
                              </div>
                              <span className="w-9 text-right text-xs font-semibold tabular-nums text-foreground">
                                {row.progress}%
                              </span>
                              <span className="text-xs tabular-nums text-muted-foreground">
                                ({row.capturedStudentsCount}/
                                {row.expectedStudentsCount})
                              </span>
                            </div>
                          </td>

                          <td className="w-[1%] whitespace-nowrap">
                            {renderRowValidationBadge(row)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
                <p>
                  Mostrando{" "}
                  <span className="font-semibold text-foreground">
                    {filteredRows.length}
                  </span>{" "}
                  de{" "}
                  <span className="font-semibold text-foreground">
                    {scopedRows.length}
                  </span>{" "}
                  {scope === "term"
                    ? "asignaciones del trimestre"
                    : "asignaciones en ventana activa"}
                </p>
                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={handleResetFilters}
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
  );
}
