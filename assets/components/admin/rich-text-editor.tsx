import { useEffect, useId } from 'react';
import { useEditor, EditorContent, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import { Bold, Heading2, Italic, Link as LinkIcon, List, ListOrdered } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RichTextEditorProps {
  label: string;
  hint?: string;
  error?: string;
  value: string;
  onChange: (html: string) => void;
}

/** Vide = chaîne vide (et non « <p></p> »), pour ne pas enregistrer un contenu fantôme. */
function normalize(html: string): string {
  return html === '<p></p>' ? '' : html;
}

/**
 * Texte enrichi (descriptions d'annonces). Le collage depuis un site garde la mise en forme autorisée ;
 * le serveur nettoie ensuite le contenu (liste blanche, BR-60).
 */
export function RichTextEditor({ label, hint, error, value, onChange }: RichTextEditorProps) {
  const uid = useId();
  const labelId = `${uid}-label`;
  const hintId = `${uid}-hint`;
  const errorId = `${uid}-error`;
  const describedBy = [hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined;
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, codeBlock: false, code: false, strike: false }),
      Link.configure({ openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } }),
    ],
    content: value,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-labelledby': labelId,
        class: 'min-h-40 rounded-b-md px-3 py-2 text-sm leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring [&_h2]:mt-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mt-2 [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-brand-500 [&_a]:underline [&_p]:my-1.5 [&_blockquote]:border-l-2 [&_blockquote]:border-gray-300 [&_blockquote]:pl-3 [&_blockquote]:text-gray-500',
      },
    },
    onUpdate: ({ editor: current }: { editor: Editor }) => onChange(normalize(current.getHTML())),
  });

  // Les attributs d'aide et d'erreur changent après la création de l'éditeur : on les répercute sur le contenu éditable.
  useEffect(() => {
    const dom = editor?.view.dom;
    if (!dom) return;
    if (describedBy) dom.setAttribute('aria-describedby', describedBy);
    else dom.removeAttribute('aria-describedby');
    dom.setAttribute('aria-invalid', error ? 'true' : 'false');
  }, [editor, describedBy, error]);

  // Synchronise le contenu quand le formulaire change d'élément (sans boucle : on compare avant de remplacer).
  useEffect(() => {
    if (editor && normalize(editor.getHTML()) !== value) {
      editor.commands.setContent(value || '', { emitUpdate: false });
    }
  }, [value, editor]);

  if (!editor) {
    return <div aria-busy="true" className="min-h-40 rounded-[10px] border border-gray-500 bg-white dark:border-gray-400 dark:bg-gray-900" />;
  }

  function setLink() {
    const previous = editor?.getAttributes('link').href as string | undefined;
    const url = window.prompt('Adresse du lien (https://…)', previous ?? 'https://');
    if (url === null) return;
    if (url.trim() === '') {
      editor?.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor?.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
  }

  const tools = [
    { label: 'Gras', icon: Bold, active: editor.isActive('bold'), run: () => editor.chain().focus().toggleBold().run() },
    { label: 'Italique', icon: Italic, active: editor.isActive('italic'), run: () => editor.chain().focus().toggleItalic().run() },
    { label: 'Titre', icon: Heading2, active: editor.isActive('heading', { level: 2 }), run: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
    { label: 'Liste à puces', icon: List, active: editor.isActive('bulletList'), run: () => editor.chain().focus().toggleBulletList().run() },
    { label: 'Liste numérotée', icon: ListOrdered, active: editor.isActive('orderedList'), run: () => editor.chain().focus().toggleOrderedList().run() },
    { label: 'Lien', icon: LinkIcon, active: editor.isActive('link'), run: setLink },
  ];

  return (
    <div className="grid gap-1.5">
      <span id={labelId} className="text-sm font-medium text-gray-700 dark:text-gray-400">{label}</span>
      {hint && <p id={hintId} className="text-xs text-gray-600 dark:text-gray-400">{hint}</p>}
      <div className={cn('rounded-[10px] border bg-white dark:bg-gray-900', error ? 'border-red-600' : 'border-gray-500 dark:border-gray-400')}>
        <div role="toolbar" aria-label="Mise en forme" className="flex flex-wrap gap-1 border-b border-gray-200 p-1.5 dark:border-gray-800">
          {tools.map((tool) => (
            <button
              key={tool.label}
              type="button"
              aria-label={tool.label}
              title={tool.label}
              aria-pressed={tool.active}
              onClick={() => tool.run()}
              className={cn('inline-flex size-9 items-center justify-center rounded-md transition-colors [&_svg]:size-4', tool.active ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-800 dark:text-gray-400 dark:hover:bg-white/5')}
            >
              <tool.icon aria-hidden="true" />
            </button>
          ))}
        </div>
        <EditorContent editor={editor} />
      </div>
      {error && <p id={errorId} role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
