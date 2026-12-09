import { DndContext, type DragEndEvent, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { GripVertical, RotateCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/surfaces';
import { Card } from '@/components/ui/surfaces';
import { Heading } from '@/components/ui/typography';
import { Text } from '@/components/ui/typography';
import { Button } from '@/components/ui/button';
import { Selector } from '@/components/ui/fields';
import { cn } from '@/lib/utils';
import { categoryLabel, categoryTone, label, originTag } from '../referential';
import { CompanyName } from './CompanyName';

/** Classes complètes : Tailwind ne compile pas les classes construites dynamiquement. */
const TONE_BORDER = { progress: 'border-t-tone-progress', paused: 'border-t-tone-paused', won: 'border-t-tone-won', lost: 'border-t-tone-lost' } as const;
const TONE_TINT = { progress: 'bg-tint-progress', paused: 'bg-tint-paused', won: 'bg-tint-won', lost: 'bg-tint-lost' } as const;
const TONE_TEXT = { progress: 'text-tone-progress', paused: 'text-tone-paused', won: 'text-tone-won', lost: 'text-tone-lost' } as const;
import type { ApplicationSummary, BoardColumn, Stage } from '../types';

export interface MoveRequest {
  application: ApplicationSummary;
  targetStageId: string;
  position: number;
}

interface KanbanBoardProps {
  columns: BoardColumn[];
  stages: Stage[];
  onRequestMove: (request: MoveRequest) => void;
}

/**
 * Pipeline Kanban (UC-06). Glisser-déposer à la souris ou au tactile ; l'alternative accessible est
 * la liste « Étape » de chaque carte. Les étapes de clôture passent par un motif (BR-19) : géré par le parent.
 */
export function KanbanBoard({ columns, stages, onRequestMove }: KanbanBoardProps) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) {
      return;
    }
    const application = active.data.current?.application as ApplicationSummary | undefined;
    const overData = over.data.current as { stageId: string; index?: number } | undefined;
    if (!application || !overData) {
      return;
    }
    const targetColumn = columns.find((column) => column.id === overData.stageId);
    const position = overData.index ?? targetColumn?.applications.length ?? 0;
    const sameColumn = application.stage.id === overData.stageId;
    if (sameColumn && overData.index === undefined) {
      return;
    }
    onRequestMove({ application, targetStageId: overData.stageId, position: sameColumn ? Math.min(position, (targetColumn?.applications.length ?? 1) - 1) : position });
  }

  /** Alternative accessible au glisser-déposer : la position est la fin de la colonne cible. */
  function selectStage(application: ApplicationSummary, stageId: string) {
    if (application.stage.id === stageId) {
      return;
    }
    const target = columns.find((column) => column.id === stageId);
    onRequestMove({ application, targetStageId: stageId, position: target?.applications.length ?? 0 });
  }

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div role="list" aria-label="Pipeline des candidatures" className="mr-0 flex snap-x gap-3 overflow-x-auto pb-4 pr-0 after:block after:w-6 after:shrink-0 after:content-['']">
        {columns.map((column) => (
          <KanbanColumn key={column.id} column={column} stages={stages} onSelectStage={selectStage} />
        ))}
      </div>
    </DndContext>
  );
}

interface KanbanColumnProps {
  column: BoardColumn;
  stages: Stage[];
  onSelectStage: (application: ApplicationSummary, stageId: string) => void;
}

function KanbanColumn({ column, stages, onSelectStage }: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: `stage-${column.id}`, data: { stageId: column.id } });
  const closed = column.category === 'gagnée' || column.category === 'perdue';
  const tone = categoryTone(column.category);

  return (
    <section
      ref={setNodeRef}
      role="listitem"
      aria-labelledby={`col-${column.id}`}
      className={cn('flex w-64 shrink-0 snap-start flex-col gap-3 rounded-sm border border-border border-t-[3px] p-3 transition-colors', TONE_TINT[tone], isOver && 'ring-2 ring-ring', closed && 'opacity-90', TONE_BORDER[tone])}
    >
      <header className="border-b border-border pb-2">
        <h2 id={`col-${column.id}`} className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <span className="font-semibold">{column.label}</span>
          <span className={cn('flex items-baseline gap-2 text-xs font-semibold', TONE_TEXT[tone])}>
            <span className="tabular-nums text-muted-foreground">({column.applications.length})</span>
            <span>{categoryLabel(column.category)}</span>
          </span>
        </h2>
      </header>
      <ul className="grid gap-2">
        {column.applications.map((application, index) => (
          <KanbanCard key={application.id} application={application} index={index} stageId={column.id} stages={stages} onSelectStage={onSelectStage} />
        ))}
      </ul>
    </section>
  );
}

interface KanbanCardProps {
  application: ApplicationSummary;
  index: number;
  stageId: string;
  stages: Stage[];
  onSelectStage: (application: ApplicationSummary, stageId: string) => void;
}

/** Ancienneté de la dernière modification, en jours calendaires : une carte oubliée se repère d'un coup d'œil. */
function daysSinceLabel(updatedAt: string): string {
  const days = Math.floor((Date.now() - Date.parse(updatedAt)) / 86_400_000);
  if (days <= 0) return 'Mise à jour aujourd’hui';
  return `Mise à jour il y a ${days} j`;
}

function KanbanCard({ application, index, stageId, stages, onSelectStage }: KanbanCardProps) {
  const { setNodeRef: setHandleRef, attributes, listeners, transform, isDragging } = useDraggable({ id: `app-${application.id}`, data: { application } });
  const { setNodeRef: setDropRef, isOver } = useDroppable({ id: `card-${application.id}`, data: { stageId, index } });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;

  return (
    <li ref={setDropRef} className={cn('rounded-sm', isOver && 'ring-2 ring-ring')}>
      <article style={style} className={cn('rounded-sm', isDragging && 'opacity-70')}>
        <Card>
          <div className="grid gap-2">
          <div className="flex items-start justify-between gap-2">
            <Heading level={3}>
              <Link to={`/candidatures/${application.id}`} className="font-semibold underline-offset-4 hover:underline">
                {application.title}
              </Link>
            </Heading>
            <span className="-mr-1 -mt-1 cursor-grab">
              <Button ref={setHandleRef} type="button" variant="ghost" isIconOnly icon={<GripVertical />} {...attributes} {...listeners} label={`Déplacer « ${application.title} » (glisser)`} />
            </span>
          </div>
          <Text tone="secondary"><CompanyName company={application.company} /></Text>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant={originTag(application.origin)} label={label(application.origin)} />
            {application.priority === 'haute' && <Badge variant="red" label="Priorité haute" />}
            {application.needsFollowUp && (
              <Badge variant="warning" icon={<RotateCw aria-hidden="true" className="size-3" />} label="À relancer" />
            )}
            {application.sentDateMissing && <Badge variant="warning" label="Date d’envoi manquante" />}
            {application.archived && <Badge variant="neutral" label="Archivée" />}
          </div>
          <p className="text-xs text-muted-foreground">
            <time dateTime={application.updatedAt}>{daysSinceLabel(application.updatedAt)}</time>
          </p>
          <div className="grid gap-1 text-xs text-muted-foreground">
            <span>Étape</span>
            <Selector
              label={`Étape de ${application.title}`}
              options={stages.map((stage) => ({ value: stage.id, label: stage.label }))}
              value={application.stage.id || undefined}
              onChange={(v) => onSelectStage(application, v ?? '')}
              hideLabel
            />
          </div>
          </div>
        </Card>
      </article>
    </li>
  );
}
