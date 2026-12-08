import { DndContext, type DragEndEvent, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { GripVertical, RotateCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@astryxdesign/core/Badge';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { cn } from '@/lib/utils';
import { categoryLabel, categoryTone, label } from '../referential';

/** Classes complètes : Tailwind ne compile pas les classes construites dynamiquement. */
const TONE_BORDER = { teal: 'border-t-teal', ochre: 'border-t-ochre', olive: 'border-t-olive', plum: 'border-t-plum' } as const;
const TONE_TEXT = { teal: 'text-teal', ochre: 'text-ochre', olive: 'text-olive', plum: 'text-plum' } as const;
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
      className={cn('flex w-64 shrink-0 snap-start flex-col gap-3 rounded-sm border border-border border-t-[3px] bg-muted/30 p-3 transition-colors', isOver && 'ring-2 ring-ring', closed && 'opacity-90', TONE_BORDER[tone])}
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

function KanbanCard({ application, index, stageId, stages, onSelectStage }: KanbanCardProps) {
  const { setNodeRef: setHandleRef, attributes, listeners, transform, isDragging } = useDraggable({ id: `app-${application.id}`, data: { application } });
  const { setNodeRef: setDropRef, isOver } = useDroppable({ id: `card-${application.id}`, data: { stageId, index } });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;

  return (
    <li ref={setDropRef} className={cn('rounded-sm', isOver && 'ring-2 ring-ring')}>
      <article style={style} className={cn('rounded-sm', isDragging && 'opacity-70')}>
        <Card padding={3}>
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
          <Text type="supporting" display="block">{application.company.name}</Text>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="neutral" label={label(application.origin)} />
            {application.priority === 'haute' && <Badge variant="neutral" label="Priorité haute" />}
            {application.needsFollowUp && (
              <Badge variant="warning" icon={<RotateCw aria-hidden="true" className="size-3" />} label="À relancer" />
            )}
            {application.sentDateMissing && <Badge variant="warning" label="Date d’envoi manquante" />}
            {application.archived && <Badge variant="neutral" label="Archivée" />}
          </div>
          <div className="grid gap-1 text-xs text-muted-foreground">
            <span>Étape</span>
            <Selector
              label={`Étape de ${application.title}`}
              options={stages.map((stage) => ({ value: stage.id, label: stage.label }))}
              value={application.stage.id || undefined}
              onChange={(v) => onSelectStage(application, v ?? '')}
              isLabelHidden
            />
          </div>
          </div>
        </Card>
      </article>
    </li>
  );
}
