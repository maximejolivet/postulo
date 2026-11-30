import { DndContext, type DragEndEvent, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { Link } from 'react-router-dom';
import { categoryLabel, label } from '../referential';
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
      <div className="board" role="list" aria-label="Pipeline des candidatures">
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

  return (
    <section ref={setNodeRef} role="listitem" aria-labelledby={`col-${column.id}`} className={isOver ? 'column over' : 'column'}>
      <h2 id={`col-${column.id}`}>
        {column.label} <span className="count">({column.applications.length})</span>
        <span className="category"> · {categoryLabel(column.category)}</span>
      </h2>
      <ul className="cards">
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
    <li ref={setDropRef} className={isOver ? 'card-drop' : undefined}>
      <article style={style} className={isDragging ? 'card dragging' : 'card'}>
        <div className="card-head">
          <h3>
            <Link to={`/candidatures/${application.id}`}>{application.title}</Link>
          </h3>
          <button ref={setHandleRef} type="button" className="drag-handle secondary" {...attributes} {...listeners} aria-label={`Déplacer « ${application.title} » (glisser)`}>
            ⠿
          </button>
        </div>
        <p>{application.company.name}</p>
        <p className="meta">
          <span>{label(application.origin)}</span>
          <span> · Priorité : {label(application.priority)}</span>
          {application.sentDateMissing && <span className="warning"> · Date d’envoi manquante</span>}
          {application.needsFollowUp && <span className="warning"> · À relancer</span>}
          {application.archived && <span> · Archivée</span>}
        </p>
        <label className="card-stage">
          <span>Étape</span>
          <select value={application.stage.id} onChange={(event) => onSelectStage(application, event.target.value)} aria-label={`Étape de ${application.title}`}>
            {stages.map((stage) => (
              <option key={stage.id} value={stage.id}>
                {stage.label}
              </option>
            ))}
          </select>
        </label>
      </article>
    </li>
  );
}
