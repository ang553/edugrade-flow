"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilterBar } from "@/components/ui/FilterBar";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { AdminBatchValidation } from "@/components/admin/AdminBatchValidation";
import { ADMIN_BATCH_LIMIT } from "@/domain/academic/admin-validation-batch";
import { ADMIN_REVIEW_STATUS_LABELS, filterAdminReviewRows, type AdminReviewFilters, type AdminReviewInboxData } from "@/domain/academic/admin-review";

export function AdminReviewInbox({ data, initialFilters = {} }: { data: AdminReviewInboxData; initialFilters?: AdminReviewFilters }) {
  const defaults: AdminReviewFilters = { cycleId: data.defaultCycleId, termId: data.defaultTermId };
  const [filters, setFilters] = useState<AdminReviewFilters>({ ...defaults, ...initialFilters, ...(initialFilters.cycleId !== undefined && initialFilters.termId === undefined ? { termId: "all" } : {}) });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchLocked, setBatchLocked] = useState(false);
  const rows = useMemo(() => filterAdminReviewRows(data.rows, filters), [data.rows, filters]);
  const contextRows = filterAdminReviewRows(data.rows, { cycleId: filters.cycleId, termId: filters.termId });
  const optionMap = (entries: Array<{ id: string; name: string }>) => [{ value: "all", label: "Todos" }, ...[...new Map(entries.map((x) => [x.id, x])).values()].sort((a, b) => a.name.localeCompare(b.name, "es")).map((x) => ({ value: x.id, label: x.name }))];
  const change = (key: keyof AdminReviewFilters, value: string) => {
    if (batchLocked) return;
    setFilters((prev) => key === "cycleId" ? { cycleId: value, termId: "all" } : key === "termId" ? { cycleId: prev.cycleId, termId: value } : { ...prev, [key]: value });
  };
  const selectors: Array<{ key: keyof AdminReviewFilters; label: string; options: Array<{ value: string; label: string }> }> = [
    { key: "cycleId", label: "Ciclo escolar", options: optionMap(data.cycles) },
    { key: "termId", label: "Trimestre", options: optionMap(data.terms.filter((t) => !filters.cycleId || filters.cycleId === "all" || t.cycleId === filters.cycleId)) },
    { key: "academicLevel", label: "Nivel educativo", options: [{ value: "all", label: "Todos" }, { value: "secundaria", label: "Secundaria" }, { value: "preparatoria", label: "Preparatoria" }] },
    { key: "officialGroupId", label: "Grupo oficial", options: optionMap(contextRows.flatMap((r) => r.officialGroups.map((g) => ({ id: g.id, name: `${g.name} · ${r.academicLevel === "secundaria" ? "Secundaria" : "Preparatoria"}` })))) },
    { key: "englishLevelId", label: "Nivel de Inglés", options: optionMap(contextRows.filter((r) => r.englishLevelId).map((r) => ({ id: r.englishLevelId!, name: r.targetLabel }))) },
    { key: "teacherId", label: "Docente", options: optionMap(contextRows.map((r) => ({ id: r.teacherId, name: r.teacherName }))) },
    { key: "subjectId", label: "Materia", options: optionMap(contextRows.map((r) => ({ id: r.subjectId, name: `${r.subjectName} · ${r.academicLevel === "secundaria" ? "Secundaria" : "Preparatoria"}` }))) },
    { key: "status", label: "Estado de entrega", options: [{ value: "all", label: "Todos" }, ...Object.entries(ADMIN_REVIEW_STATUS_LABELS).map(([value, label]) => ({ value, label }))] },
  ];

  return <div className="space-y-4">
    <Alert variant="institutional">Consulta las entregas persistidas. Para validar varias, selecciónalas y revisa el resumen antes de confirmar; las calificaciones originales se conservan.</Alert>
    <AdminBatchValidation selectedIds={selectedIds} hiddenCount={selectedIds.filter((id) => !rows.some((row) => row.submissionId === id)).length} onLockChange={setBatchLocked} onClear={() => setSelectedIds([])} onCompleted={(ids) => setSelectedIds((current) => current.filter((id) => !ids.includes(id)))} />
    <Card title="Bandeja de entregas" description="Consulta los envíos y borradores persistidos, y las asignaciones que todavía no tienen una entrega.">
      <div className="space-y-3">
        <FilterBar onClear={() => { if (!batchLocked) setFilters(defaults); }} hasActiveFilters={Object.entries(filters).some(([k, v]) => v !== (defaults[k as keyof AdminReviewFilters] ?? "all") && !(k === "search" && !v))}>
          {selectors.map((selector) => <Select key={selector.key} disabled={batchLocked} label={selector.label} value={filters[selector.key] ?? "all"} onChange={(event) => change(selector.key, event.target.value)} options={selector.options} />)}
          <Input disabled={batchLocked} label="Buscar" placeholder="Materia, docente o identificador" value={filters.search ?? ""} onChange={(event) => change("search", event.target.value)} leadingIcon={<Search className="h-4 w-4" />} />
        </FilterBar>
        {filters.officialGroupId && filters.officialGroupId !== "all" ? <Alert variant="info">En Inglés se muestra la entrega completa del nivel que incluye al grupo seleccionado; el filtro no divide sus alumnos.</Alert> : null}
        <p className="text-xs text-muted-foreground" role="status">{rows.length} asignaciones o entregas coinciden con los filtros.</p>
        {rows.length === 0 ? <EmptyState compact title="Sin resultados" description="No hay registros para esta combinación de filtros." /> : <div className="edu-table-wrapper">
          <table className="edu-table min-w-[980px]">
            <thead><tr><th>Seleccionar</th><th>Materia y destino</th><th>Periodo</th><th>Docente</th><th>Estado</th><th>Filas registradas</th><th>Consulta</th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.key}>
              <td><input type="checkbox" className="h-4 w-4 accent-brand-primary" aria-label={`Seleccionar entrega de ${row.subjectName}, ${row.targetLabel}, ${row.termName}`} checked={Boolean(row.submissionId && selectedIds.includes(row.submissionId))} disabled={!row.submissionId || batchLocked || (selectedIds.length >= ADMIN_BATCH_LIMIT && !selectedIds.includes(row.submissionId))} onChange={(event) => { const id = row.submissionId; if (!id || batchLocked) return; const checked = event.target.checked; setSelectedIds((current) => checked ? current.includes(id) || current.length >= ADMIN_BATCH_LIMIT ? current : [...current, id] : current.filter((selected) => selected !== id)); }} />{!row.submissionId ? <span className="sr-only">Sin entrega para seleccionar</span> : null}</td>
              <td><p className="font-semibold">{row.subjectName} · {row.targetLabel}</p><p className="text-xs text-muted-foreground">{row.academicLevel === "secundaria" ? "Secundaria" : "Preparatoria"}{row.isEnglish ? " · Inglés por nivel" : ""}</p><p className="mt-1 text-[11px] text-muted-foreground break-all">Asignación: {row.assignmentId}</p></td>
              <td>{row.cycleName}<p className="text-xs text-muted-foreground">{row.termName}</p></td>
              <td>{row.teacherName}{!row.teacherActive ? <p className="mt-1"><Badge tone="neutral">Docente desactivado</Badge></p> : null}</td>
              <td><Badge tone={row.status === "submitted" ? "info" : row.status === "validated" ? "success" : row.status === "draft" ? "warning" : "neutral"}>{ADMIN_REVIEW_STATUS_LABELS[row.status]}</Badge>{row.submissionId ? <p className="mt-1 text-[11px] text-muted-foreground break-all">Entrega: {row.submissionId}</p> : null}</td>
              <td className="tabular-nums">{row.entryCount}<p className="text-xs text-muted-foreground">{row.expectedStudentCount} alumnos activos actuales</p></td>
              <td>{row.submissionId ? <Button href={`/admin/revision/${encodeURIComponent(row.submissionId)}`} variant="secondary" size="sm" aria-label={`Ver entrega de ${row.subjectName}, ${row.targetLabel}`}>Ver entrega</Button> : <span className="text-xs text-muted-foreground">Sin entrega para consultar</span>}</td>
            </tr>)}</tbody>
          </table>
        </div>}
      </div>
    </Card>
  </div>;
}
